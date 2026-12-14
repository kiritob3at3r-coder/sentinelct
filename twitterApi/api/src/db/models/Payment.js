const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  packId: { type: String, required: true },
  priceUsd: { type: Number, required: true },
  credits: { type: Number, required: true },

  // Chain & token info
  chain: { type: String, required: true, enum: ['eth', 'base', 'bsc', 'avax', 'sol'] },
  token: { type: String, required: true, enum: ['native', 'usdc'] },
  tokenSymbol: { type: String, required: true },

  // Amount info
  expectedAmount: { type: String, required: true }, // string to preserve precision
  receivedAmount: { type: String, default: '0' },
  tokenPriceUsd: { type: Number }, // price at time of creation (null for USDC)

  // Deposit address
  depositAddress: { type: String, required: true, index: true },
  hdIndex: { type: Number, required: true },

  // Status tracking
  status: {
    type: String,
    enum: ['pending', 'partial', 'confirmed', 'expired', 'swept'],
    default: 'pending',
  },
  expiresAt: { type: Date, required: true },
  confirmedAt: { type: Date },
  sweptAt: { type: Date },
  sweepTxHash: { type: String },
  creditsGranted: { type: Number, default: 0 },
  txHash: { type: String },

  // Promo code fields
  promoCode: { type: String },
  discountPercent: { type: Number },
  originalPriceUsd: { type: Number },
  finalPriceUsd: { type: Number },
}, {
  timestamps: true,
});

// Compound indexes for efficient queries
paymentSchema.index({ status: 1, chain: 1 });
paymentSchema.index({ status: 1, expiresAt: 1 });

module.exports = mongoose.model('Payment', paymentSchema);
