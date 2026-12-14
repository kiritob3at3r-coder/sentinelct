/**
 * Human-readable meta block formatter.
 *
 * Every successful tool result includes a second content block built by this
 * function so the calling LLM can self-throttle and see budget shrinking.
 */

function formatNum(n) {
  if (typeof n !== 'number' || !isFinite(n)) return String(n ?? '?');
  return n.toLocaleString('en-US');
}

function formatMeta(apiMeta, trimInfo) {
  const lines = [];

  const used = apiMeta && apiMeta.credits_used;
  const remaining = apiMeta && apiMeta.credits_remaining;
  if (typeof used === 'number') {
    lines.push(`Credits: used ${formatNum(used)} · ${formatNum(remaining ?? 0)} remaining`);
  }

  const rl = apiMeta && apiMeta.rate_limit;
  if (rl && typeof rl.limit === 'number') {
    const usedReq = Math.max(0, rl.limit - (rl.remaining ?? rl.limit));
    let resetIn = '';
    if (typeof rl.reset === 'number') {
      const secs = Math.max(0, rl.reset - Math.floor(Date.now() / 1000));
      resetIn = ` · resets in ${secs}s`;
    }
    lines.push(`Rate: ${usedReq}/${rl.limit} req/min${resetIn}`);
  }

  if (trimInfo && trimInfo.originalCount > 0 && trimInfo.returnedCount < trimInfo.originalCount) {
    lines.push(`Trimmed from ${trimInfo.originalCount} → ${trimInfo.returnedCount} results`);
  }

  if (lines.length === 0) return 'OK';
  return lines.join('\n');
}

module.exports = { formatMeta };
