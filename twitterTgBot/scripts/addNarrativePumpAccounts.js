#!/usr/bin/env node
/**
 * Add all narrative pump monitored accounts to the SentinelCT API monitoring pipeline.
 * Uses POST /v1/monitor/add (admin key auth).
 * Run: node scripts/addNarrativePumpAccounts.js
 */

const { ALL_TIERS } = require('../src/narrativePump/monitoredAccounts');

const API_URL = 'https://sentinel-ct.fun/v1';
const ADMIN_KEY = process.env.INTERNAL_ADMIN_KEY;
if (!ADMIN_KEY) throw new Error("Set INTERNAL_ADMIN_KEY before running this maintenance script.");
const DELAY_MS = 2000; // 2s between requests to avoid hammering

async function addAccount(username) {
  const res = await fetch(`${API_URL}/monitor/add`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-API-Key': ADMIN_KEY,
    },
    body: JSON.stringify({ username, listType: 'standard' }),
  });

  const json = await res.json();
  return { status: res.status, ...json };
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function main() {
  console.log(`Adding ${ALL_TIERS.length} accounts to monitoring...\n`);

  let added = 0;
  let skipped = 0;
  let failed = 0;

  for (let i = 0; i < ALL_TIERS.length; i++) {
    const account = ALL_TIERS[i];
    const { username, name } = account;

    try {
      const result = await addAccount(username);

      if (result.status === 'success') {
        added++;
        console.log(`[${i + 1}/${ALL_TIERS.length}] ✓ ${username} (${name})`);
      } else if (result.error?.code === 'ALREADY_MONITORED') {
        skipped++;
        console.log(`[${i + 1}/${ALL_TIERS.length}] ~ ${username} (already monitored)`);
      } else {
        failed++;
        console.log(`[${i + 1}/${ALL_TIERS.length}] ✗ ${username}: ${result.error?.message || JSON.stringify(result)}`);
      }
    } catch (err) {
      failed++;
      console.log(`[${i + 1}/${ALL_TIERS.length}] ✗ ${username}: ${err.message}`);
    }

    if (i < ALL_TIERS.length - 1) {
      await sleep(DELAY_MS);
    }
  }

  console.log(`\nDone! Added: ${added}, Already monitored: ${skipped}, Failed: ${failed}`);
}

main().catch(err => {
  console.error('Fatal error:', err);
  process.exit(1);
});
