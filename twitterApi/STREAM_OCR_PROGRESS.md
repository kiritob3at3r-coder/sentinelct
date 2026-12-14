# Stream OCR Toggle — Progress

## Status: COMPLETE

## Changes Made

### 1. `api/src/services/streamService.js`
- Added `ocrEnabled: true` default to client metadata in `addClient()`
- Added `updateSettings(ws, settings)` method — toggles `ocrEnabled`, sends `settings_updated` event
- Added `_stripOcrData(data)` — removes `crypto.ocrText` and `image_ocr` contracts
- Updated `_handleMessage()` broadcast loop — lazily computes two payload versions (full vs OCR-stripped), sends appropriate version per client

### 2. `api/src/ws/streamServer.js`
- Added `{"action":"settings"}` message handler → calls `streamService.updateSettings(ws, msg)`

### 3. `api/src/docs/swagger.js`
- Added OCR toggle documentation to WebSocket stream endpoint

## How It Works
- Enrichment always runs fully (including OCR) — cached once per tweet
- At broadcast time, clients with `ocrEnabled=false` receive a stripped payload:
  - `crypto.ocrText` set to `null`
  - `crypto.contracts` filtered to exclude `source: 'image_ocr'`
- Text/URL contract detection + DexScreener lookups still included for all clients
- Payloads are lazily serialized — no wasted `JSON.stringify` if no clients need a version

## API
- **Toggle OCR off:** `{"action": "settings", "ocr": false}`
- **Toggle OCR on:** `{"action": "settings", "ocr": true}`
- **Server confirms:** `{"event": "settings_updated", "data": {"ocrEnabled": false}}`
- **Default:** OCR enabled on connect

## Verified
- [x] `ws://localhost:3200` — toggle off/on works
- [x] `wss://sentinel-ct.fun` — toggle off/on works via nginx
- [x] API restarts without errors
- [x] Swagger docs updated
