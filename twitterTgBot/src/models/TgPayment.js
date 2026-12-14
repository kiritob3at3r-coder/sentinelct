const mongoose = require('mongoose');

const tgPaymentSchema = new mongoose.Schema({
  paymentId:       { type: String, required: true, unique: true },
  telegramUserId:  { type: Number, required: true, index: true },

  // What they're buying
  type:              { type: String, enum: ['subscription', 'extra_pack', 'upgrade'], required: true },
  plan:              { type: String, default: null },
  extraAccountCount: { type: Number, default: null },
  priceUsd:          { type: Number, required: true },

  // Crypto details
  chain:          { type: String },
  token:          { type: String },
  tokenSymbol:    { type: String },
  depositAddress: { type: String },
  walletIndex:    { type: Number },
  expectedAmount: { type: String },
  tokenPrice:     { type: Number },

  // Status
  status:           { type: String, default: 'pending', enum: ['pending', 'partial', 'confirmed', 'credited', 'expired'] },
  txHash:           { type: String, default: null },
  receivedAmount:   { type: String, default: null },
  receivedAmountUsd: { type: Number, default: null },

  // Promo
  promoCode:       { type: String, default: null },
  discountPercent: { type: Number, default: 0 },

  // Timing
  expiresAt:   { type: Date },
  confirmedAt: { type: Date, default: null },
  creditedAt:  { type: Date, default: null },
}, {
  timestamps: true,
  collection: 'tg_payments',
});

tgPaymentSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.model('TgPayment', tgPaymentSchema);
