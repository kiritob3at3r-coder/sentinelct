const mongoose = require('mongoose');

const creditPackSchema = new mongoose.Schema(
  {
    packId: { type: String, required: true, unique: true, index: true },
    price: { type: Number, required: true },
    credits: { type: Number, required: true },
    label: { type: String, required: true },
    popular: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'credit_packs' },
);

module.exports = mongoose.model('CreditPack', creditPackSchema);
