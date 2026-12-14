/**
 * Response trimmer.
 *
 * /v1 responses can be 50KB+ of nested JSON. LLMs burn context on
 * `entities.urls.indices` and similar noise. This module:
 *   1. Caps any array (tweets, users, followers, replies, trends) at maxItems
 *   2. Strips known noise fields recursively
 *   3. If the JSON still exceeds byteBudget, halves arrays repeatedly
 *   4. Always preserves crypto.* enrichment — that's the whole point
 */

const DEFAULT_STRIP_KEYS = new Set([
  'entities',          // sizes, indices, etc.
  'extended_entities',
  'card',
  'professional',
  'verified_phone_status_url',
  'profile_banner_extensions',
  'profile_image_extensions',
  'sizes',
  'ext_media_color',
  'ext_alt_text',
  'ext_views',
  'additional_media_info',
  'mediaStats',
  'birdwatch_pivot',
  'unmention_data',
  'edit_control',
  'edit_perspectives',
  'previous_counts',
  'note_tweet',
]);

const ARRAY_FIELDS = ['tweets', 'users', 'followers', 'following', 'replies', 'quotes', 'retweeters', 'mentions', 'trends', 'members', 'results'];

function stripNoise(value, stripKeys) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.map((v) => stripNoise(v, stripKeys));
  }
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (stripKeys.has(k)) continue;
      out[k] = stripNoise(v, stripKeys);
    }
    return out;
  }
  return value;
}

function capArrays(data, maxItems) {
  if (!data || typeof data !== 'object') return { data, originalCount: 0, returnedCount: 0 };

  let originalCount = 0;
  let returnedCount = 0;

  if (Array.isArray(data)) {
    originalCount = data.length;
    const capped = data.slice(0, maxItems);
    returnedCount = capped.length;
    return { data: capped, originalCount, returnedCount };
  }

  // Walk known array fields
  for (const field of ARRAY_FIELDS) {
    if (Array.isArray(data[field])) {
      originalCount += data[field].length;
      data[field] = data[field].slice(0, maxItems);
      returnedCount += data[field].length;
    }
  }

  return { data, originalCount, returnedCount };
}

function trimResponse(data, options = {}) {
  const maxItems = options.maxItems || 20;
  const byteBudget = options.byteBudget || 8192;
  const stripKeys = options.stripFields ? new Set(options.stripFields) : DEFAULT_STRIP_KEYS;

  if (data === null || data === undefined) {
    return { trimmed: data, originalCount: 0, returnedCount: 0 };
  }

  // Deep clone via JSON to avoid mutating the upstream payload
  let clone;
  try {
    clone = JSON.parse(JSON.stringify(data));
  } catch {
    return { trimmed: data, originalCount: 0, returnedCount: 0 };
  }

  // 1. Strip noise fields recursively
  clone = stripNoise(clone, stripKeys);

  // 2. Cap known array fields at maxItems
  const capped = capArrays(clone, maxItems);
  let working = capped.data;
  const originalCount = capped.originalCount;
  let returnedCount = capped.returnedCount;

  // 3. If still over byte budget, halve arrays repeatedly
  let safety = 6;
  while (safety-- > 0) {
    const json = JSON.stringify(working);
    if (json.length <= byteBudget) break;

    let didShrink = false;
    if (Array.isArray(working)) {
      const newLen = Math.max(1, Math.floor(working.length / 2));
      if (newLen < working.length) {
        working = working.slice(0, newLen);
        returnedCount = newLen;
        didShrink = true;
      }
    } else if (working && typeof working === 'object') {
      for (const field of ARRAY_FIELDS) {
        if (Array.isArray(working[field]) && working[field].length > 1) {
          const newLen = Math.max(1, Math.floor(working[field].length / 2));
          working[field] = working[field].slice(0, newLen);
          didShrink = true;
        }
      }
      // Recompute returnedCount across all known array fields
      returnedCount = 0;
      for (const field of ARRAY_FIELDS) {
        if (Array.isArray(working[field])) returnedCount += working[field].length;
      }
    }
    if (!didShrink) break;
  }

  return {
    trimmed: working,
    originalCount,
    returnedCount,
  };
}

module.exports = { trimResponse, DEFAULT_STRIP_KEYS };
