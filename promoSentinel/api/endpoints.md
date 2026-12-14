# API Endpoints

> Marketing-side catalog of the public REST + WebSocket surface. The full reference lives at https://sentinel-ct.fun/docs and the OpenAPI spec at https://sentinel-ct.fun/docs/openapi.json — re-verify before quoting paths.

---

## Auth

Every request requires an API key, sent as the `x-api-key` header.

```
x-api-key: YOUR_KEY
```

Get a key at https://sentinel-ct.fun/login. Email signup, instant API key.

---

## REST endpoints by group

### 👤 User endpoints

| Method | Path | What it does |
|---|---|---|
| `GET` | `/v1/user/info` | Profile by username |
| `GET` | `/v1/user/about` | Extended profile / bio details |
| `POST` | `/v1/user/batch` | Bulk profile lookup |
| `GET` | `/v1/user/tweets` | Recent tweets from a user |
| `GET` | `/v1/user/last_tweets` | Most recent tweets (paginated) |
| `GET` | `/v1/user/media` | Media-only tweets |
| `GET` | `/v1/user/pinned` | Pinned tweet |
| `GET` | `/v1/user/followers` | Follower list (paginated) |
| `GET` | `/v1/user/verified_followers` | Verified followers only |
| `GET` | `/v1/user/following` | Following list |
| `GET` | `/v1/user/mentions` | Mentions of the user |
| `GET` | `/v1/user/search` | Search users by query |

### 🐦 Tweet endpoints

| Method | Path | What it does |
|---|---|---|
| `GET` | `/v1/tweet/detail` | Single tweet by ID |
| `POST` | `/v1/tweet/batch` | Bulk tweet lookup |
| `GET` | `/v1/tweet/replies` | Replies to a tweet |
| `GET` | `/v1/tweet/quotes` | Quote tweets |
| `GET` | `/v1/tweet/thread` | Full thread expansion |

### 🔍 Search endpoints

| Method | Path | What it does |
|---|---|---|
| `GET` | `/v1/search/tweets` | Tweet search with X-style operators |
| `GET` | `/v1/search/users` | User search by query |

### 📈 Trends

| Method | Path | What it does |
|---|---|---|
| `GET` | `/v1/trends` | Live trending topics, by region or global |

### 📋 Lists

| Method | Path | What it does |
|---|---|---|
| `GET` | `/v1/list/details` | List metadata |
| `GET` | `/v1/list/members` | List member accounts |
| `GET` | `/v1/list/tweets` | Tweets from list members |

### 📡 Streaming

| Protocol | Path | What it does |
|---|---|---|
| `WebSocket` | `/v1/stream` | Real-time push of new tweets from any subscribed accounts, already enriched with crypto data |

---

## Search operators (cheat sheet)

`/v1/search/tweets` accepts the same operators you'd use in the X search bar:

| Operator | Example | Meaning |
|---|---|---|
| `from:` | `from:elonmusk` | Tweets from a user |
| `to:` | `to:vitalikbuterin` | Tweets to a user |
| `lang:` | `lang:en` | Filter by language |
| `since:` | `since:2026-01-01` | After date |
| `until:` | `until:2026-04-01` | Before date |
| `min_faves:` | `min_faves:100` | At least N likes |
| `min_retweets:` | `min_retweets:50` | At least N retweets |
| `"phrase"` | `"contract address"` | Exact phrase |
| `#hashtag` | `#solana` | Hashtag |
| `$cashtag` | `$SOL` | Cashtag |
| `filter:media` | `filter:media` | Tweets with media |
| `-keyword` | `solana -nft` | Exclude term |

Combine freely: `from:elonmusk doge since:2026-01-01 min_faves:1000 -filter:replies`

---

## Streaming, in plain English

`/v1/stream` is a WebSocket. You connect, you subscribe to a list of usernames, you receive every new tweet from those accounts as it lands. Each event arrives with:

- The full tweet payload (text, author, URLs, media, etc.)
- Auto-detected contract addresses
- DexScreener enrichment (name, symbol, price, market cap, liquidity, chain) for each contract
- OCR-extracted text from any tweet images, when applicable

Reconnect logic, heartbeat, and event format are documented at https://sentinel-ct.fun/docs.

---

## Endpoint counts (for marketing copy)

- **24+ endpoints** total (per the live landing page)
- **12 user endpoints**, **5 tweet endpoints**, **2 search endpoints**, **1 trends**, **3 list endpoints**, **1 WebSocket stream**

> If the endpoint count drifts on the live site, the live site wins. Re-verify with `curl -s https://sentinel-ct.fun/docs/openapi.json | jq '.paths | keys | length'`.
