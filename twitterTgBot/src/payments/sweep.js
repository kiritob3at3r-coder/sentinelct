/**
 * Sweep service — consolidates confirmed payments to main wallets.
 * Runs every hour. Moves crypto from deposit addresses to main wallet.
 */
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
const TgPayment = require('../models/TgPayment');
const { getEvmSigner, getSolKeypair } = require('./crypto');
const log = require('../utils/logger')('Sweep');

const { PAYMENT } = config;
const ERC20_ABI = [
  'function transfer(address to, uint256 amount) returns (bool)',
  'function balanceOf(address) view returns (uint256)',
];

let _interval = null;

async function sweepEvmNative(payment) {
  const signer = getEvmSigner(payment.walletIndex, payment.chain);
  const balance = await signer.provider.getBalance(signer.address);
  if (balance === 0n) return null;

  const gasPrice = (await signer.provider.getFeeData()).gasPrice;
  const gasCost = gasPrice * 21000n;
  const sendAmount = balance - gasCost;
  if (sendAmount <= 0n) return null;

  const tx = await signer.sendTransaction({
    to: PAYMENT.MAIN_WALLET_EVM,
    value: sendAmount,
    gasLimit: 21000n,
    gasPrice,
  });
  await tx.wait();
  return tx.hash;
}

async function sweepEvmUsdc(payment) {
  const signer = getEvmSigner(payment.walletIndex, payment.chain);
  const usdcContract = new ethers.Contract(PAYMENT.USDC[payment.chain], ERC20_ABI, signer);
  const usdcBalance = await usdcContract.balanceOf(signer.address);
  if (usdcBalance === 0n) return null;

  // Check native for gas
  const nativeBalance = await signer.provider.getBalance(signer.address);
  const gasPrice = (await signer.provider.getFeeData()).gasPrice;
  const gasCost = gasPrice * 65000n;

  if (nativeBalance < gasCost) {
    // Fund gas from HD index 0
    const mnemonic = ethers.Mnemonic.fromPhrase(PAYMENT.SEED_PHRASE);
    const hdNode = ethers.HDNodeWallet.fromMnemonic(mnemonic, `m/44'/60'/0'/0/0`);
    const fundSigner = hdNode.connect(signer.provider);
    const fundTx = await fundSigner.sendTransaction({
      to: signer.address,
      value: gasCost * 2n,
      gasLimit: 21000n,
    });
    await fundTx.wait();
  }

  const tx = await usdcContract.transfer(PAYMENT.MAIN_WALLET_EVM, usdcBalance);
  await tx.wait();
  return tx.hash;
}

async function sweepSolNative(payment) {
  const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
  const keypair = getSolKeypair(payment.walletIndex);
  const balance = await connection.getBalance(keypair.publicKey);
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
  return sendAndConfirmTransaction(connection, tx, [keypair]);
}

async function sweepSolUsdc(payment) {
  const connection = new Connection(PAYMENT.RPC.sol, 'confirmed');
  const keypair = getSolKeypair(payment.walletIndex);
  const usdcMint = new PublicKey(PAYMENT.USDC.sol);
  const mainPubkey = new PublicKey(PAYMENT.MAIN_WALLET_SOL);

  const sourceAta = await getAssociatedTokenAddress(usdcMint, keypair.publicKey);
  let sourceAccount;
  try {
    sourceAccount = await getAccount(connection, sourceAta);
  } catch {
    return null;
  }
  if (sourceAccount.amount === 0n) return null;

  const destAta = await getAssociatedTokenAddress(usdcMint, mainPubkey);
  const tx = new Transaction().add(
    createTransferInstruction(sourceAta, destAta, keypair.publicKey, sourceAccount.amount, [], TOKEN_PROGRAM_ID),
  );
  return sendAndConfirmTransaction(connection, tx, [keypair]);
}

async function sweepPayment(payment) {
  try {
    let txHash = null;
    if (payment.chain === 'sol') {
      txHash = payment.token === 'usdc' ? await sweepSolUsdc(payment) : await sweepSolNative(payment);
    } else {
      txHash = payment.token === 'usdc' ? await sweepEvmUsdc(payment) : await sweepEvmNative(payment);
    }

    if (txHash) {
      await TgPayment.updateOne({ _id: payment._id }, {
        status: 'credited',
        creditedAt: new Date(),
        txHash,
      });
      log.info('Sweep success', { paymentId: payment.paymentId, chain: payment.chain, txHash });
    }
  } catch (err) {
    log.error('Sweep error', { paymentId: payment.paymentId, error: err.message });
  }
}

async function runCycle() {
  try {
    const payments = await TgPayment.find({ status: 'confirmed' }).lean();
    if (payments.length === 0) return;
    log.info('Sweeping confirmed payments', { count: payments.length });
    for (const payment of payments) {
      await sweepPayment(payment);
    }
  } catch (err) {
    log.error('Sweep cycle error', { error: err.message });
  }
}

function start() {
  if (!PAYMENT.SEED_PHRASE) return;
  log.info('Sweep service started', { interval: '1h' });
  setTimeout(runCycle, 60000); // First run after 1 minute
  _interval = setInterval(runCycle, PAYMENT.SWEEP_INTERVAL);
}

function stop() {
  if (_interval) { clearInterval(_interval); _interval = null; }
}

module.exports = { start, stop };
