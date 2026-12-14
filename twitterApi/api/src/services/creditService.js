const ApiKey = require('../db/models/ApiKey');

/**
 * Get credit balance for an API key.
 */
async function getBalance(apiKeyId) {
  const key = await ApiKey.findById(apiKeyId);
  if (!key) return null;
  return {
    credits: key.credits,
    creditsMonthly: key.creditsMonthly,
    creditsUsedThisMonth: key.creditsUsedThisMonth,
    plan: key.plan,
  };
}

/**
 * Add credits to an API key (admin action).
 */
async function addCredits(apiKeyId, amount) {
  return ApiKey.updateOne(
    { _id: apiKeyId },
    { $inc: { credits: amount } }
  );
}

module.exports = { getBalance, addCredits };
