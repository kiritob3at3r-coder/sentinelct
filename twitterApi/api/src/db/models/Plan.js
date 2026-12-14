const mongoose = require('mongoose');

const planSchema = new mongoose.Schema({
  name: { type: String, unique: true },
  displayName: String,
  price: Number,
  creditsMonthly: Number,
  rateLimit15m: Number,
  monitorLimit: Number,
  features: [String],
}, {
  timestamps: true,
});

module.exports = mongoose.model('Plan', planSchema, 'plans');
