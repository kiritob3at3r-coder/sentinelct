const { ethers } = require('ethers');
const {
  Connection, PublicKey, Transaction, SystemProgram,
  sendAndConfirmTransaction,
} = require('@solana/web3.js');
const {
  getAssociatedTokenAddress, createTransferInstruction,
  getAccount, TOKEN_PROGRAM_ID,
} = require('@solana/spl-token');
const config = require('../config');
const log = require('../utils/logger');
const Payment = require('../db/models/Payment');
const walletService = require('./walletService');

const { PAYMENT } = config;

// Minimal ERC-20 ABI for transfer + balanceOf
const ERC20_ABI = [
  'function transfer(address to, uint256 amount) returns (bool)',
  'function balanceOf(address) view returns (uint256)',
];

let _interval = null;

/**
 * Sweep EVM native token to main wallet.
 */
async function sweepEvmNative(payment) {
  const signer = walletService.getEvmSigner(payment.hdIndex, payment.chain);
  const balance = await signer.provider.getBalance(signer.address);

  if (balance === 0n) return null;

  // Estimate gas and send balance - gas
  const gasPrice = (await signer.provider.getFeeData()).gasPrice;
  const gasLimit = 21000n;
  const gasCost = gasPrice * gasLimit;
  const sendAmount = balance - gasCost;

  if (sendAmount <= 0n) {
    log.warn('[Sweep] Insufficient balance for gas', { paymentId: payment._id, balance: balance.toString() });
    return null;
  }

  const tx = await signer.sendTransaction({
    to: PAYMENT.MAIN_WALLET_EVM,
    value: sendAmount,
    gasLimit,
    gasPrice,
  });

  await tx.wait();
  return tx.hash;
}

/**
 * Sweep EVM USDC to main wallet.
 * Requires gas — sends small native from main wallet first if needed.
 */
async function sweepEvmUsdc(payment) {
  const signer = walletService.getEvmSigner(payment.hdIndex, payment.chain);
  const provider = signer.provider;
  const usdcContract = new ethers.Contract(PAYMENT.USDC[payment.chain], ERC20_ABI, signer);

  const usdcBalance = await usdcContract.balanceOf(signer.address);
  if (usdcBalance === 0n) return null;

  // Check if deposit address has enough native for gas
  const nativeBalance = await provider.getBalance(signer.address);
  const gasPrice = (await provider.getFeeData()).gasPrice;
  const estimatedGas = 65000n; // ERC-20 transfer typical gas
  const gasCost = gasPrice * estimatedGas;

  if (nativeBalance < gasCost) {
    // Fund gas from main wallet
    const mainMnemonic = ethers.Mnemonic.fromPhrase(PAYMENT.SEED_PHRASE);
    const mainHd = ethers.HDNodeWallet.fromMnemonic(mainMnemonic, `m/44'/60'/0'/0/0`);
    const mainSigner = mainHd.connect(provider);

    // Use the main wallet env var if set, otherwise use index 0
    const gasAmount = gasCost * 2n; // 2x for safety
    const fundTx = await mainSigner.sendTransaction({
      to: signer.address,
      value: gasAmount,
      gasLimit: 21000n,
    });
    await fundTx.wait();
  }

  // Now transfer USDC
  const tx = await usdcContract.transfer(PAYMENT.MAIN_WALLET_EVM, usdcBalance);
  await tx.wait();
  return tx.hash;
}

/**
 * Sweep SOL native to main wallet.
 */
async function sweepSolNative(payment) {
  const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
  const keypair = walletService.getSolKeypair(payment.hdIndex);
  const balance = await connection.getBalance(keypair.publicKey);

  // Keep 5000 lamports for rent
  const sendAmount = balance - 5000;
  if (sendAmount <= 0) return null;

  const mainPubkey = new PublicKey(PAYMENT.MAIN_WALLET_SOL);
  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: keypair.publicKey,
      toPubkey: mainPubkey,
      lamports: sendAmount,
    }),
  );

  const sig = await sendAndConfirmTransaction(connection, tx, [keypair]);
  return sig;
}

/**
 * Sweep SOL USDC to main wallet.
 */
async function sweepSolUsdc(payment) {
  const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
  const keypair = walletService.getSolKeypair(payment.hdIndex);
  const usdcMint = new PublicKey(PAYMENT.USDC.sol);
  const mainPubkey = new PublicKey(PAYMENT.MAIN_WALLET_SOL);

  // Get source token account
  const sourceAta = await getAssociatedTokenAddress(usdcMint, keypair.publicKey);

  let sourceAccount;
  try {
    sourceAccount = await getAccount(connection, sourceAta);
  } catch {
    return null; // No token account
  }

  if (sourceAccount.amount === 0n) return null;

  // Get or create destination ATA
  const destAta = await getAssociatedTokenAddress(usdcMint, mainPubkey);

  const tx = new Transaction().add(
    createTransferInstruction(
      sourceAta,
      destAta,
      keypair.publicKey,
      sourceAccount.amount,
      [],
      TOKEN_PROGRAM_ID,
    ),
  );

  const sig = await sendAndConfirmTransaction(connection, tx, [keypair]);
  return sig;
}

/**
 * Sweep a single confirmed payment.
 */
async function sweepPayment(payment) {
  try {
    let txHash = null;

    if (payment.chain === 'sol') {
      txHash = payment.token === 'usdc'
        ? await sweepSolUsdc(payment)
        : await sweepSolNative(payment);
    } else {
      // EVM chains
      txHash = payment.token === 'usdc'
        ? await sweepEvmUsdc(payment)
        : await sweepEvmNative(payment);
    }

    if (txHash) {
      await Payment.updateOne({ _id: payment._id }, {
        sweepTxHash: txHash,
        sweptAt: new Date(),
        status: 'swept',
      });

      log.info('[Sweep] Success', {
        paymentId: payment._id,
        chain: payment.chain,
        token: payment.token,
        txHash,
      });
    }
  } catch (err) {
    log.error('[Sweep] Error', {
      paymentId: payment._id,
      chain: payment.chain,
      message: err.message,
    });
  }
}

/**
 * Run one sweep cycle.
 */
async function runCycle() {
  try {
    const payments = await Payment.find({
      status: 'confirmed',
      sweptAt: null,
    }).lean();

    if (payments.length === 0) return;

    log.info('[Sweep] Processing confirmed payments', { count: payments.length });

    for (const payment of payments) {
      await sweepPayment(payment);
    }
  } catch (err) {
    log.error('[Sweep] Cycle error', { message: err.message });
  }
}

/**
 * Start the sweep background worker.
 */
function start() {
  log.info('[Sweep] Starting (interval: 1hr)');
  // Run first cycle after a delay (let monitor confirm payments first)
  setTimeout(runCycle, 60000);
  _interval = setInterval(runCycle, PAYMENT.SWEEP_INTERVAL);
}

/**
 * Stop the sweep worker.
 */
function stop() {
  if (_interval) {
    clearInterval(_interval);
    _interval = null;
    log.info('[Sweep] Stopped');
  }
}

module.exports = { start, stop, runCycle };
