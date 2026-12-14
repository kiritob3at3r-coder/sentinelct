const mongoose = require('mongoose');
const config = require('../config');
const log = require('../utils/logger');

let isConnected = false;

async function connectDB() {
  if (isConnected) return;

  try {
    await mongoose.connect(config.MONGODB_URI, {
      // Connection pool tuning
      minPoolSize: 5,
      maxPoolSize: 50,
      // Timeouts
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      // Keep-alive
      heartbeatFrequencyMS: 10000,
    });
    isConnected = true;
    log.info('[DB] Connected to MongoDB', { poolMin: 5, poolMax: 50 });
  } catch (err) {
    log.error('[DB] MongoDB connection error', { message: err.message });
    process.exit(1);
  }

  mongoose.connection.on('error', (err) => {
    log.error('[DB] MongoDB error', { message: err.message });
  });

  mongoose.connection.on('disconnected', () => {
    log.warn('[DB] MongoDB disconnected');
    isConnected = false;
  });
}

module.exports = { connectDB };
