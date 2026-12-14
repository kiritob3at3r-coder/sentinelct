const { ethers } = require('ethers');
const bip39 = require('bip39');
const { derivePath } = require('ed25519-hd-key');
const { Keypair } = require('@solana/web3.js');
const config = require('../config');
const WalletCounter = require('../db/models/WalletCounter');

const { PAYMENT } = config;

/**
 * Derive an EVM address from the HD seed at the given index.
 * Path: m/44'/60'/0'/0/{index}
 */
function deriveEvmAddress(index) {
  const mnemonic = ethers.Mnemonic.fromPhrase(PAYMENT.SEED_PHRASE);
  const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonic, `m/44'/60'/0'/0/${index}`);
  return hdNode.address;
}

/**
 * Derive a Solana address from the HD seed at the given index.
 * Path: m/44'/501'/0'/{index}' (all segments hardened for ed25519)
 */
function deriveSolAddress(index) {
  const seed = bip39.mnemonicToSeedSync(PAYMENT.SEED_PHRASE);
  const path = `m/44'/501'/0'/${index}'`;
  const derived = derivePath(path, seed.toString('hex'));
  const keypair = Keypair.fromSeed(derived.key);
  return keypair.publicKey.toBase58();
}

/**
 * Get an ethers.Wallet (signer) for EVM chains at the given index.
 */
function getEvmSigner(index, chain) {
  const mnemonic = ethers.Mnemonic.fromPhrase(PAYMENT.SEED_PHRASE);
  const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonic, `m/44'/60'/0'/0/${index}`);
  const provider = new ethers.JsonRpcProvider(PAYMENT.RPC[chain]);
  return hdNode.connect(provider);
}

/**
 * Get a Solana Keypair for the given index (used for sweep).
 */
function getSolKeypair(index) {
  const seed = bip39.mnemonicToSeedSync(PAYMENT.SEED_PHRASE);
  const path = `m/44'/501'/0'/${index}'`;
  const derived = derivePath(path, seed.toString('hex'));
  return Keypair.fromSeed(derived.key);
}

/**
 * Get the next HD index for a chain type.
 * @param {'evm'|'sol'} type
 */
async function getNextIndex(type) {
  return WalletCounter.getNextIndex(type);
}

module.exports = {
  deriveEvmAddress,
  deriveSolAddress,
  getEvmSigner,
  getSolKeypair,
  getNextIndex,
};
