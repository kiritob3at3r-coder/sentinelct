/**
 * HD wallet derivation and payment creation.
 * Reuses the same seed phrase and WalletCounter as Product 1.
 */
const { ethers } = require('ethers');
const bip39 = require('bip39');
const { derivePath } = require('ed25519-hd-key');
const { Keypair } = require('@solana/web3.js');
const { v4: uuidv4 } = require('uuid');
const mongoose = require('mongoose');
const config = require('../config');
const TgPayment = require('../models/TgPayment');
const log = require('../utils/logger')('Crypto');

const { PAYMENT } = config;

// ── Shared WalletCounter model (same collection as Product 1) ─────
const walletCounterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  index: { type: Number, default: 0 },
});

walletCounterSchema.statics.getNextIndex = async function (chainType) {
  const doc = await this.findOneAndUpdate(
    { _id: chainType },
    { $inc: { index: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return doc.index;
};

// Use existing model if already registered (shared with Product 1's collection)
const WalletCounter = mongoose.models.WalletCounter ||
  mongoose.model('WalletCounter', walletCounterSchema);

// ── HD Wallet Derivation ──────────────────────────────────────────

function deriveEvmAddress(index) {
  const mnemonic = ethers.Mnemonic.fromPhrase(PAYMENT.SEED_PHRASE);
  const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonic, `m/44'/60'/0'/0/${index}`);
  return hdNode.address;
}

function deriveSolAddress(index) {
  const seed = bip39.mnemonicToSeedSync(PAYMENT.SEED_PHRASE);
  const path = `m/44'/501'/0'/${index}'`;
  const derived = derivePath(path, seed.toString('hex'));
  const keypair = Keypair.fromSeed(derived.key);
  return keypair.publicKey.toBase58();
}

function getEvmSigner(index, chain) {
  // chain may be RPC key ('eth') or full name ('ethereum')
  const rpcKey = PAYMENT.RPC[chain] ? chain : PAYMENT.CHAIN_TO_RPC[chain];
  const mnemonic = ethers.Mnemonic.fromPhrase(PAYMENT.SEED_PHRASE);
  const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonic, `m/44'/60'/0'/0/${index}`);
  const provider = new ethers.JsonRpcProvider(PAYMENT.RPC[rpcKey]);
  return hdNode.connect(provider);
}

function getSolKeypair(index) {
  const seed = bip39.mnemonicToSeedSync(PAYMENT.SEED_PHRASE);
  const path = `m/44'/501'/0'/${index}'`;
  const derived = derivePath(path, seed.toString('hex'));
  return Keypair.fromSeed(derived.key);
}

// ── Price Fetching ────────────────────────────────────────────────

async function getTokenPrice(chain) {
  const coinId = PAYMENT.COINGECKO_IDS[chain];
  if (!coinId) throw new Error(`Unknown chain: ${chain}`);

  const url = `${config.COINGECKO_API}/simple/price?ids=${coinId}&vs_currencies=usd`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`CoinGecko API error: ${res.status}`);

  const data = await res.json();
  const price = data[coinId]?.usd;
  if (!price) throw new Error(`No price data for ${coinId}`);
  return price;
}

// ── Payment Creation ──────────────────────────────────────────────

/**
 * Create a new payment.
 * @param {Object} opts
 * @param {number} opts.telegramUserId
 * @param {string} opts.type - 'subscription' | 'extra_pack' | 'upgrade'
 * @param {string} opts.plan - plan key (for subscription/upgrade)
 * @param {number} opts.extraAccountCount - count (for extra_pack)
 * @param {number} opts.priceUsd - price in USD
 * @param {string} opts.chain - 'ethereum' | 'base' | 'bsc' | 'avalanche' | 'solana'
 * @param {string} opts.tokenType - 'native' | 'usdc'
 * @param {string} [opts.promoCode]
 * @param {number} [opts.discountPercent]
 */
async function createPayment(opts) {
  const { telegramUserId, type, plan, extraAccountCount, priceUsd, chain, tokenType, promoCode, discountPercent } = opts;

  // Determine chain type for HD index
  const isSol = chain === 'solana';
  const chainType = isSol ? 'sol' : 'evm';

  // Get next HD index (atomic)
  const hdIndex = await WalletCounter.getNextIndex(chainType);

  // Derive deposit address
  const depositAddress = isSol ? deriveSolAddress(hdIndex) : deriveEvmAddress(hdIndex);

  // Get token price and calculate expected amount
  let tokenPrice = null;
  let expectedAmount;

  if (tokenType === 'usdc') {
    expectedAmount = priceUsd.toFixed(2);
    tokenPrice = 1;
  } else {
    tokenPrice = await getTokenPrice(chain);
    const rawAmount = priceUsd / tokenPrice;
    // Round to 6 significant digits
    expectedAmount = parseFloat(rawAmount.toPrecision(6)).toString();
  }

  const tokenSymbol = PAYMENT.TOKEN_SYMBOLS[chain]?.[tokenType === 'usdc' ? 'usdc' : 'native'];

  const payment = await TgPayment.create({
    paymentId: uuidv4(),
    telegramUserId,
    type,
    plan: plan || null,
    extraAccountCount: extraAccountCount || null,
    priceUsd,
    chain: PAYMENT.CHAIN_TO_RPC[chain], // Store as 'eth', 'base', 'sol', etc.
    token: tokenType === 'usdc' ? 'usdc' : 'native',
    depositAddress,
    walletIndex: hdIndex,
    expectedAmount,
    tokenPrice,
    tokenSymbol,
    promoCode: promoCode || null,
    discountPercent: discountPercent || 0,
    status: 'pending',
    expiresAt: new Date(Date.now() + PAYMENT.EXPIRY_MINUTES * 60 * 1000),
  });

  log.info('Payment created', {
    paymentId: payment.paymentId,
    telegramUserId,
    type,
    chain,
    amount: expectedAmount,
    symbol: tokenSymbol,
  });

  return payment;
}

module.exports = {
  createPayment,
  getTokenPrice,
  deriveEvmAddress,
  deriveSolAddress,
  getEvmSigner,
  getSolKeypair,
  WalletCounter,
};
