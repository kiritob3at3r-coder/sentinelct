# Performance Fixes Progress

## FIX 1: Parallel List Polling ✅
- [x] Read list_poller.py fully
- [x] Convert sequential loop to per-list async tasks
- [x] Add _refresh_lists_loop() for dynamic list changes
- [x] Update stop() to cancel all tasks
- [x] Verified syntax + class loads correctly

## FIX 2: Parallel Request Workers ✅
- [x] Update request_worker.py start() with worker_id
- [x] Update main.py to spawn 40 request workers
- [x] Verified syntax

## FIX 3: Express Cluster Mode ✅
- [x] Read index.js fully
- [x] Add cluster logic at top of file (primary forks 8 workers, auto-restart on death)
- [x] Guard singleton services (payment monitor, sweep) to worker 1 only
- [x] Verified: 9 processes running (1 primary + 8 workers)
- [x] Health check responds OK

## FIX 4: Stream Filtering Per Client ✅
- [x] Read streamService.js and streamServer.js fully
- [x] Add subscription data structure to clients Map (Set per client)
- [x] Add _matchesSubscription() method (empty set = receive ALL, backward compatible)
- [x] Add subscribe/unsubscribe message handling in streamServer.js
- [x] Add credit checking/deduction per push (_deductStreamCredit)
- [x] Verified syntax

## FIX 5: Crypto Processor Scale Up ✅
- [x] Change concurrency from 3 to 6 in main.py
- [x] Verified syntax

## FIX 6: 407 Proxy Detection ✅
- [x] Read client.py _make_request() fully
- [x] Add 407 status code handler in _make_request() (logs proxy URL)
- [x] Add 407 handling in request() (skips retries — proxy issue, not account issue)
- [x] Add 407 handling in request_with_account() (raises immediately)
- [x] Verified syntax

## Files Modified
- `scraper/monitor/list_poller.py` — Fix 1: parallel per-list polling
- `scraper/workers/request_worker.py` — Fix 2: worker_id support
- `scraper/main.py` — Fix 2: 40 request workers + Fix 5: 6 crypto workers
- `api/src/index.js` — Fix 3: cluster mode (8 workers)
- `api/src/services/streamService.js` — Fix 4: subscription filtering + credit deduction
- `api/src/ws/streamServer.js` — Fix 4: subscribe/unsubscribe message handling
- `scraper/twitter/client.py` — Fix 6: 407 proxy auth error handling

## Files Created
- PERF_FIXES_PROGRESS.md (this file)
