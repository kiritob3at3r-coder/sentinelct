const mongoose = require('mongoose');

const counterSchema = new mongoose.Schema({
  _id: String,
  seq: { type: Number, default: 0 },
});
const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema, 'counters');

const ticketSchema = new mongoose.Schema({
  ticketId: { type: String, unique: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  userEmail: { type: String, required: true },
  subject: { type: String, required: true },
  category: { type: String, enum: ['payment', 'technical', 'account', 'other'], default: 'other' },

  messages: [{
    from: { type: String, enum: ['user', 'admin'], required: true },
    message: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  }],

  status: {
    type: String,
    enum: ['open', 'in_progress', 'resolved', 'closed'],
    default: 'open',
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium',
  },

  unreadByAdmin: { type: Boolean, default: true },
  unreadByUser:  { type: Boolean, default: false },

  resolvedAt: { type: Date },
}, {
  timestamps: true,
});

// Auto-generate ticketId like TKT-0001
ticketSchema.pre('save', async function (next) {
  if (this.isNew && !this.ticketId) {
    const counter = await Counter.findByIdAndUpdate(
      'ticketId',
      { $inc: { seq: 1 } },
      { new: true, upsert: true },
    );
    this.ticketId = `TKT-${String(counter.seq).padStart(4, '0')}`;
  }
  next();
});

module.exports = mongoose.model('Ticket', ticketSchema, 'tickets');
