const mongoose = require('mongoose');
const { NOTIFICATION_DEFAULTS } = require('../config');

const d = NOTIFICATION_DEFAULTS;

const tgUserSchema = new mongoose.Schema({
  telegramId:   { type: Number, required: true, unique: true, index: true },
  username:     { type: String, default: null },
  firstName:    { type: String, default: '' },
  lastName:     { type: String, default: '' },
  languageCode: { type: String, default: 'en' },

  // Subscription
  plan:               { type: String, default: 'none', enum: ['none', 'trial', 'starter', 'hunter', 'alpha', 'whale', 'expired'] },
  baseAccountLimit:   { type: Number, default: 0 },
  extraAccounts:      { type: Number, default: 0 },
  totalAccountLimit:  { type: Number, default: 0 },
  trackedCount:       { type: Number, default: 0 },

  // Subscription timing
  trialUsed:              { type: Boolean, default: false },
  trialExpiresAt:         { type: Date, default: null },
  subscriptionExpiresAt:  { type: Date, default: null },
  subscriptionPlan:       { type: String, default: null },
  lastPaymentAt:          { type: Date, default: null },

  // Alert destination
  alertDestination:   { type: String, default: 'dm', enum: ['dm', 'custom_bot', 'group'] },
  customBotToken:     { type: String, default: null },
  customBotUsername:   { type: String, default: null },
  targetChatId:       { type: Number, default: null },

  // Global settings
  alertsEnabled: { type: Boolean, default: true },
  ocrEnabled:    { type: Boolean, default: true },

  // Global notification type toggles
  notify_tweets:          { type: Boolean, default: d.tweets },
  notify_retweets:        { type: Boolean, default: d.retweets },
  notify_quotes:          { type: Boolean, default: d.quotes },
  notify_replies:         { type: Boolean, default: d.replies },
  notify_deleted:         { type: Boolean, default: d.deleted },
  notify_photos:          { type: Boolean, default: d.photos },
  notify_videos:          { type: Boolean, default: d.videos },
  notify_contracts:       { type: Boolean, default: d.contracts },
  notify_profileChanges:  { type: Boolean, default: d.profileChanges },
  notify_suspensions:     { type: Boolean, default: d.suspensions },
  notify_pinChanges:      { type: Boolean, default: d.pinChanges },
  notify_narrativePumps:  { type: Boolean, default: d.narrativePumps },

  // Preset defaults (template for new tracked accounts)
  preset_tweets:          { type: Boolean, default: d.tweets },
  preset_retweets:        { type: Boolean, default: d.retweets },
  preset_quotes:          { type: Boolean, default: d.quotes },
  preset_replies:         { type: Boolean, default: d.replies },
  preset_deleted:         { type: Boolean, default: d.deleted },
  preset_photos:          { type: Boolean, default: d.photos },
  preset_videos:          { type: Boolean, default: d.videos },
  preset_contracts:       { type: Boolean, default: d.contracts },
  preset_profileChanges:  { type: Boolean, default: d.profileChanges },
  preset_suspensions:     { type: Boolean, default: d.suspensions },
  preset_pinChanges:      { type: Boolean, default: d.pinChanges },
  preset_narrativePumps:  { type: Boolean, default: d.narrativePumps },

  // Expiry tracking
  expiryWarnedAt:         { type: Date, default: null },

  // Stats
  totalAlertsReceived:    { type: Number, default: 0 },
  totalContractsDetected: { type: Number, default: 0 },

  // Bot state (tracks which scene/input the user is in)
  state: { type: String, default: null },
}, {
  timestamps: true,
  collection: 'tg_users',
});

// Expiry checker queries: plan != expired AND subscriptionExpiresAt < now
tgUserSchema.index({ plan: 1, subscriptionExpiresAt: 1 });
// Expiry warning queries
tgUserSchema.index({ plan: 1, expiryWarnedAt: 1, subscriptionExpiresAt: 1 });

module.exports = mongoose.model('TgUser', tgUserSchema);
