/**
 * Input validation middleware — validates query params and rejects NoSQL injection.
 */

const NOSQL_OPERATORS = ['$gt', '$gte', '$lt', '$lte', '$ne', '$in', '$nin', '$regex', '$where', '$exists', '$or', '$and', '$not', '$nor', '$elemMatch', '$expr'];

/**
 * Recursively check for MongoDB operator injection in objects/strings.
 */
function hasNoSQLInjection(value) {
  if (typeof value === 'string') {
    // Check for operator patterns in string values
    for (const op of NOSQL_OPERATORS) {
      if (value.includes(op)) return true;
    }
    return false;
  }

  if (Array.isArray(value)) {
    return value.some(hasNoSQLInjection);
  }

  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) {
      if (key.startsWith('$')) return true;
      if (hasNoSQLInjection(value[key])) return true;
    }
  }

  return false;
}

// Parameter validation rules
const PARAM_RULES = {
  username:  { pattern: /^[A-Za-z0-9_]{1,15}$/ },
  userId:    { pattern: /^\d{1,20}$/ },
  tweetId:   { pattern: /^\d{1,20}$/ },
  tweetIds:  { pattern: /^[\d,]{1,2100}$/ },
  userIds:   { pattern: /^[\d,]{1,2100}$/ },
  listId:    { pattern: /^\d{1,25}$/ },
  limit:     { pattern: /^\d{1,4}$/, range: [1, 100] },
  cursor:    { maxLen: 500, custom: 'cursor' },
  query:     { maxLen: 500 },
  sort:      { enum: ['latest', 'top', 'media'] },
  category:  { enum: ['trending', 'news', 'sports', 'entertainment'] },
};

function validateParams(req, res, next) {
  // Check for NoSQL injection in query, body, and route params
  if (hasNoSQLInjection(req.query) || hasNoSQLInjection(req.body) || hasNoSQLInjection(req.params)) {
    return res.status(400).json({
      status: 'error',
      error: { code: 'INVALID_PARAMS', message: 'Invalid parameter detected' },
    });
  }

  // Validate known parameters
  const allParams = { ...req.query, ...req.params };

  for (const [key, value] of Object.entries(allParams)) {
    const rule = PARAM_RULES[key];
    if (!rule) continue;

    if (typeof value !== 'string') {
      return res.status(400).json({
        status: 'error',
        error: { code: 'INVALID_PARAMS', message: `Parameter '${key}' must be a string` },
      });
    }

    if (rule.maxLen && value.length > rule.maxLen) {
      return res.status(400).json({
        status: 'error',
        error: { code: 'INVALID_PARAMS', message: `Parameter '${key}' exceeds maximum length` },
      });
    }

    if (rule.pattern && !rule.pattern.test(value)) {
      const msg = key === 'username'
        ? 'Username must contain only letters, numbers, and underscores (1-15 characters).'
        : `Parameter '${key}' has invalid format`;
      return res.status(400).json({
        status: 'error',
        error: { code: 'INVALID_PARAMS', message: msg },
      });
    }

    if (rule.enum && !rule.enum.includes(value)) {
      return res.status(400).json({
        status: 'error',
        error: { code: 'INVALID_PARAMS', message: `Parameter '${key}' must be one of: ${rule.enum.join(', ')}` },
      });
    }

    if (rule.range) {
      const num = parseInt(value, 10);
      if (isNaN(num) || num < rule.range[0] || num > rule.range[1]) {
        return res.status(400).json({
          status: 'error',
          error: { code: 'INVALID_PARAMS', message: `Parameter '${key}' must be between ${rule.range[0]} and ${rule.range[1]}` },
        });
      }
    }

    // Cursor validation: must be printable ASCII, min length 20 (real cursors are 30+ chars), no control chars
    if (rule.custom === 'cursor' && value) {
      if (value.length < 20 || !/^[\x20-\x7E]+$/.test(value)) {
        return res.status(400).json({
          status: 'error',
          error: { code: 'INVALID_CURSOR', message: 'Invalid or expired cursor. Start a new request without cursor.' },
        });
      }
    }
  }

  next();
}

module.exports = { validateParams, hasNoSQLInjection };
