const mongoose = require('mongoose');

const promoCodeSchema = new mongoose.Schema({
  code: { type: String, required: true, unique: true, uppercase: true, index: true },
  discountPercent: { type: Number, required: true, min: 1, max: 100 },
  applicablePacks: [{ type: String }], // e.g. ["$4.99", "$24.99"] — empty = all packs
  maxUses: { type: Number, required: true, min: 1 },
  currentUses: { type: Number, default: 0 },
  usedBy: [{
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    usedAt: { type: Date, default: Date.now },
    packId: String,
    originalPrice: Number,
    finalPrice: Number,
  }],
  isActive: { type: Boolean, default: true },
  expiresAt: { type: Date, default: null },
}, {
  timestamps: true,
});

module.exports = mongoose.model('PromoCode', promoCodeSchema, 'promo_codes');
