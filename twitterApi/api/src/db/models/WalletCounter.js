const mongoose = require('mongoose');

const walletCounterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // 'evm' or 'sol'
  index: { type: Number, default: 0 },
});

/**
 * Atomically get and increment the next HD wallet index.
 * @param {string} chainType - 'evm' or 'sol'
 * @returns {Promise<number>} The next index to use
 */
walletCounterSchema.statics.getNextIndex = async function (chainType) {
  const doc = await this.findOneAndUpdate(
    { _id: chainType },
    { $inc: { index: 1 } },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return doc.index;
};

module.exports = mongoose.model('WalletCounter', walletCounterSchema);
