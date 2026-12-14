const CreditPack = require('../db/models/CreditPack');
const config = require('../config');
const log = require('../utils/logger');

const CACHE_TTL_MS = 60 * 1000; // 1 minute

let _cache = null;
let _cacheTime = 0;

/**
 * Seed the credit_packs collection from config.PAYMENT.PACKS if empty.
 */
async function seedIfEmpty() {
  const count = await CreditPack.countDocuments();
  if (count > 0) return;

  const packs = config.PAYMENT.PACKS.map((p, i) => ({
    packId: p.id,
    price: p.price,
    credits: p.credits,
    label: p.label,
    popular: false,
    isActive: true,
    sortOrder: i + 1,
  }));

  await CreditPack.insertMany(packs);
  log.info(`[PackService] Seeded ${packs.length} credit packs from config`);
}

/**
 * Invalidate the in-memory cache (called after admin edits).
 */
function invalidateCache() {
  _cache = null;
  _cacheTime = 0;
}

/**
 * Load all packs into cache if stale.
 */
async function _loadCache() {
  if (_cache && Date.now() - _cacheTime < CACHE_TTL_MS) return _cache;

  const packs = await CreditPack.find().sort({ sortOrder: 1 }).lean();
  _cache = packs;
  _cacheTime = Date.now();
  return packs;
}

/**
 * Get active packs sorted by sortOrder (cached, 1-min TTL).
 */
async function getActivePacks() {
  const all = await _loadCache();
  return all.filter(p => p.isActive);
}

/**
 * Get all packs including inactive (for admin).
 */
async function getAllPacks() {
  const all = await _loadCache();
  return all;
}

/**
 * Find a single pack by packId from cache.
 */
async function findByPackId(id) {
  const all = await _loadCache();
  return all.find(p => p.packId === id) || null;
}

module.exports = { seedIfEmpty, getActivePacks, getAllPacks, findByPackId, invalidateCache };
