const mongoose = require('mongoose');

const scrapeRequestSchema = new mongoose.Schema({
  requestId: { type: String, unique: true, index: true },
  type: String,
  params: mongoose.Schema.Types.Mixed,
  status: { type: String, enum: ['pending', 'processing', 'completed', 'failed'], default: 'pending', index: true },
  result: mongoose.Schema.Types.Mixed,
  error: String,
  accountUsed: String,
  responseTimeMs: Number,
  completedAt: Date,
  expiresAt: { type: Date, index: true },
}, {
  timestamps: true,
});

scrapeRequestSchema.index({ createdAt: 1 }, { expireAfterSeconds: 300 });

module.exports = mongoose.model('ScrapeRequest', scrapeRequestSchema, 'scrape_requests');
