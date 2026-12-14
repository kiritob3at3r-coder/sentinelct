const config = require('../config');

const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };
const MIN_LEVEL = config.NODE_ENV === 'production' ? LEVELS.info : LEVELS.debug;

function fmt(level, tag, msg, data) {
  const ts = new Date().toISOString();
  const base = `${ts} [${level.toUpperCase()}] [${tag}] ${msg}`;
  if (data && Object.keys(data).length) {
    return `${base} ${JSON.stringify(data)}`;
  }
  return base;
}

function makeLogger(tag) {
  return {
    debug: (msg, data) => LEVELS.debug >= MIN_LEVEL && console.log(fmt('debug', tag, msg, data)),
    info:  (msg, data) => LEVELS.info >= MIN_LEVEL && console.log(fmt('info', tag, msg, data)),
    warn:  (msg, data) => LEVELS.warn >= MIN_LEVEL && console.warn(fmt('warn', tag, msg, data)),
    error: (msg, data) => LEVELS.error >= MIN_LEVEL && console.error(fmt('error', tag, msg, data)),
  };
}

module.exports = makeLogger;
