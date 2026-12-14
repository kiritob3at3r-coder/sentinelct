const mongoose = require('mongoose');

const tgPromoCodeSchema = new mongoose.Schema({
  code:            { type: String, required: true, unique: true, uppercase: true },
  discountPercent: { type: Number, required: true, min: 1, max: 100 },
  applicablePlans: { type: [String], default: [] }, // empty = all plans
  maxUses:         { type: Number, default: null },
  currentUses:     { type: Number, default: 0 },
  usedBy: [{
    telegramUserId: Number,
    plan:           String,
    originalPrice:  Number,
    discountedPrice: Number,
    usedAt:         { type: Date, default: Date.now },
  }],
  isActive:  { type: Boolean, default: true },
  expiresAt: { type: Date, default: null },
}, {
  timestamps: true,
  collection: 'tg_promo_codes',
});

module.exports = mongoose.model('TgPromoCode', tgPromoCodeSchema);
