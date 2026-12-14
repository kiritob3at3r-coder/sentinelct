const express = require('express');
const router = express.Router();
const { ethers } = require('ethers');
const { Connection, PublicKey } = require('@solana/web3.js');
const { getAssociatedTokenAddress, getAccount } = require('@solana/spl-token');
const config = require('../../config');
const Payment = require('../../db/models/Payment');
const walletService = require('../../services/walletService');
const priceService = require('../../services/priceService');
const sweepService = require('../../services/sweepService');
const { successResponse, serverError } = require('../../utils/errors');
const log = require('../../utils/logger');

const { PAYMENT } = config;

const ERC20_ABI = ['function balanceOf(address) view returns (uint256)'];

// ── GET /admin/dashboard/wallets/balances ─────────────────────────────
router.get('/balances', async (req, res) => {
  try {
    const prices = await priceService.getPrices();
    const balances = [];

    // EVM balances on main wallet
    const evmChains = ['eth', 'base', 'bsc', 'avax'];
    const evmPromises = evmChains.map(async (chain) => {
      const chainMeta = PAYMENT.CHAINS[chain];
      const provider = new ethers.JsonRpcProvider(PAYMENT.RPC[chain]);
      const results = [];

      try {
        // Native balance
        const nativeBal = await provider.getBalance(PAYMENT.MAIN_WALLET_EVM);
        const nativeFormatted = parseFloat(ethers.formatEther(nativeBal));
        const geckoId = PAYMENT.COINGECKO_IDS[chain];
        const nativePrice = prices[geckoId]?.usd || 0;

        results.push({
          chain,
          chainName: chainMeta.name,
          token: 'native',
          symbol: chainMeta.nativeSymbol,
          balance: nativeFormatted,
          usdValue: nativeFormatted * nativePrice,
          price: nativePrice,
        });

        // USDC balance (if supported)
        if (PAYMENT.USDC[chain]) {
          const usdcContract = new ethers.Contract(PAYMENT.USDC[chain], ERC20_ABI, provider);
          const usdcBal = await usdcContract.balanceOf(PAYMENT.MAIN_WALLET_EVM);
          const usdcFormatted = parseFloat(ethers.formatUnits(usdcBal, 6));
          results.push({
            chain,
            chainName: chainMeta.name,
            token: 'usdc',
            symbol: 'USDC',
            balance: usdcFormatted,
            usdValue: usdcFormatted,
            price: 1,
          });
        }
      } catch (err) {
        log.warn(`[Wallets] Failed to fetch ${chain} balance`, { message: err.message });
        results.push({
          chain,
          chainName: chainMeta.name,
          token: 'native',
          symbol: chainMeta.nativeSymbol,
          balance: 0,
          usdValue: 0,
          price: 0,
          error: err.message,
        });
      }

      return results;
    });

    // SOL balances
    const solPromise = (async () => {
      const results = [];
      try {
        const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
        const pubkey = new PublicKey(PAYMENT.MAIN_WALLET_SOL);

        // SOL native
        const solBal = await connection.getBalance(pubkey);
        const solFormatted = solBal / 1e9;
        const solPrice = prices[PAYMENT.COINGECKO_IDS.sol]?.usd || 0;
        results.push({
          chain: 'sol',
          chainName: 'Solana',
          token: 'native',
          symbol: 'SOL',
          balance: solFormatted,
          usdValue: solFormatted * solPrice,
          price: solPrice,
        });

        // SOL USDC
        try {
          const usdcMint = new PublicKey(PAYMENT.USDC.sol);
          const ata = await getAssociatedTokenAddress(usdcMint, pubkey);
          const account = await getAccount(connection, ata);
          const usdcFormatted = Number(account.amount) / 1e6;
          results.push({
            chain: 'sol',
            chainName: 'Solana',
            token: 'usdc',
            symbol: 'USDC',
            balance: usdcFormatted,
            usdValue: usdcFormatted,
            price: 1,
          });
        } catch {
          results.push({
            chain: 'sol',
            chainName: 'Solana',
            token: 'usdc',
            symbol: 'USDC',
            balance: 0,
            usdValue: 0,
            price: 1,
          });
        }
      } catch (err) {
        log.warn('[Wallets] Failed to fetch SOL balance', { message: err.message });
        results.push({
          chain: 'sol',
          chainName: 'Solana',
          token: 'native',
          symbol: 'SOL',
          balance: 0,
          usdValue: 0,
          price: 0,
          error: err.message,
        });
      }
      return results;
    })();

    const allResults = await Promise.all([...evmPromises, solPromise]);
    for (const r of allResults) balances.push(...r);

    const totalUsd = balances.reduce((sum, b) => sum + (b.usdValue || 0), 0);

    return successResponse(res, {
      evmAddress: PAYMENT.MAIN_WALLET_EVM,
      solAddress: PAYMENT.MAIN_WALLET_SOL,
      balances,
      totalUsd,
    });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/dashboard/wallets/stats ────────────────────────────────
router.get('/stats', async (req, res) => {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekStart = new Date(todayStart);
    weekStart.setDate(weekStart.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    // Completed statuses
    const completedMatch = { status: { $in: ['confirmed', 'swept'] } };

    // Aggregation for revenue by day (last 30 days)
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const [dailyRevenue, byChain, byPack, totals, todayData, weekData, monthData] = await Promise.all([
      // Daily revenue last 30 days
      Payment.aggregate([
        { $match: { ...completedMatch, confirmedAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$confirmedAt' } },
            revenue: { $sum: { $ifNull: ['$finalPriceUsd', '$priceUsd'] } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),

      // Revenue by chain
      Payment.aggregate([
        { $match: completedMatch },
        {
          $group: {
            _id: '$chain',
            revenue: { $sum: { $ifNull: ['$finalPriceUsd', '$priceUsd'] } },
            count: { $sum: 1 },
          },
        },
      ]),

      // Revenue by pack
      Payment.aggregate([
        { $match: completedMatch },
        {
          $group: {
            _id: '$packId',
            revenue: { $sum: { $ifNull: ['$finalPriceUsd', '$priceUsd'] } },
            count: { $sum: 1 },
            priceUsd: { $first: '$priceUsd' },
          },
        },
        { $sort: { revenue: -1 } },
      ]),

      // All-time totals
      Payment.aggregate([
        { $match: completedMatch },
        {
          $group: {
            _id: null,
            revenue: { $sum: { $ifNull: ['$finalPriceUsd', '$priceUsd'] } },
            count: { $sum: 1 },
          },
        },
      ]),

      // Today
      Payment.aggregate([
        { $match: { ...completedMatch, confirmedAt: { $gte: todayStart } } },
        { $group: { _id: null, revenue: { $sum: { $ifNull: ['$finalPriceUsd', '$priceUsd'] } }, count: { $sum: 1 } } },
      ]),

      // This week
      Payment.aggregate([
        { $match: { ...completedMatch, confirmedAt: { $gte: weekStart } } },
        { $group: { _id: null, revenue: { $sum: { $ifNull: ['$finalPriceUsd', '$priceUsd'] } }, count: { $sum: 1 } } },
      ]),

      // This month
      Payment.aggregate([
        { $match: { ...completedMatch, confirmedAt: { $gte: monthStart } } },
        { $group: { _id: null, revenue: { $sum: { $ifNull: ['$finalPriceUsd', '$priceUsd'] } }, count: { $sum: 1 } } },
      ]),
    ]);

    // Count all created payments for conversion rate
    const totalCreated = await Payment.countDocuments();
    const totalCompleted = totals[0]?.count || 0;

    // Compute average payment size
    const totalRevenue = totals[0]?.revenue || 0;
    const avgPayment = totalCompleted > 0 ? totalRevenue / totalCompleted : 0;
    const conversionRate = totalCreated > 0 ? (totalCompleted / totalCreated) * 100 : 0;

    // Chain color map
    const chainColors = {
      eth: '#627EEA', base: '#0052FF', bsc: '#F0B90B', avax: '#E84142', sol: '#9945FF',
    };

    return successResponse(res, {
      dailyRevenue,
      byChain: byChain.map(c => ({
        chain: c._id,
        name: PAYMENT.CHAINS[c._id]?.name || c._id,
        revenue: c.revenue,
        count: c.count,
        color: chainColors[c._id] || '#8b949e',
      })),
      byPack,
      summary: {
        today: { revenue: todayData[0]?.revenue || 0, count: todayData[0]?.count || 0 },
        week: { revenue: weekData[0]?.revenue || 0, count: weekData[0]?.count || 0 },
        month: { revenue: monthData[0]?.revenue || 0, count: monthData[0]?.count || 0 },
        allTime: { revenue: totalRevenue, count: totalCompleted },
        avgPayment,
        conversionRate,
        totalCreated,
      },
    });
  } catch (err) {
    return serverError(res);
  }
});

// ── GET /admin/dashboard/wallets/unswept ──────────────────────────────
router.get('/unswept', async (req, res) => {
  try {
    const payments = await Payment.find({
      status: 'confirmed',
      sweptAt: null,
    })
      .populate('userId', 'email')
      .sort({ confirmedAt: -1 })
      .lean();

    return successResponse(res, payments.map(p => ({
      _id: p._id,
      paymentId: p._id,
      chain: p.chain,
      token: p.token,
      tokenSymbol: p.tokenSymbol,
      depositAddress: p.depositAddress,
      receivedAmount: p.receivedAmount,
      priceUsd: p.finalPriceUsd || p.priceUsd,
      userEmail: p.userId?.email || 'Unknown',
      status: p.status,
      confirmedAt: p.confirmedAt,
    })));
  } catch (err) {
    return serverError(res);
  }
});

// ── POST /admin/dashboard/wallets/sweep ───────────────────────────────
router.post('/sweep', async (req, res) => {
  try {
    // Trigger a sweep cycle manually
    const payments = await Payment.find({
      status: 'confirmed',
      sweptAt: null,
    }).lean();

    if (payments.length === 0) {
      return successResponse(res, { message: 'No payments to sweep', swept: 0 });
    }

    // Trigger sweep cycle immediately
    sweepService.runCycle().catch(err => {
      log.warn('[Wallets] Manual sweep cycle error', { message: err.message });
    });

    return successResponse(res, {
      message: `Sweep triggered for ${payments.length} payments`,
      count: payments.length,
    });
  } catch (err) {
    return serverError(res);
  }
});

module.exports = router;
