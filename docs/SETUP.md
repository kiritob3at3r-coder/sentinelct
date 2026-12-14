# Set up SentinelCT locally

The main components are the read-only Node API and MCP integration, the Next.js front end, a separate Python data collector, and optional Telegram tooling.

## Prerequisites
- Node.js and npm.
- A fresh local MongoDB and an isolated local Redis instance for components that use it.
- Python only if you intend to run the separate collector with a permitted data source.

## API and web UI
From the repository root:
```sh
cd twitterApi
cp .env.example .env
cd api
npm ci
```
The API loads the parent `twitterApi/.env`. Set `MONGODB_URI`, `REDIS_URL`, `JWT_SECRET`, and `API_PORT` to local development settings. Use a new local database and a disposable secret, never a production wallet seed, session cookie, or bot credential. Bring up the single-process API only after reviewing the remaining optional settings:
```sh
npm run start:single
```

From a second terminal at the repository root:
```sh
cd twitterApi/frontend
npm ci
npm run dev
```
The development frontend uses port 3100. Before connecting it, confirm API URLs point to your own local backend. See the [API documentation](../twitterApi/api/API_DOCUMENTATION.txt) for interfaces; review the [MCP source](../twitterApi/api/src/mcp/) for tools and resources. Use your own sample data; the old database and account files are not included.

## Optional components and deployment
The Telegram package is in `twitterTgBot` and the Python collector has its own `twitterApi/scraper/requirements.txt`. Do not start these for the first API check. The production restore Compose file and the API-key dashboard page are not in this candidate. This is not a one-click production deployment: use your own service config and secrets if you later deploy, and verify middleware and authentication in isolation first.

Optional Telegram maintenance scripts require operator-supplied INTERNAL_ADMIN_KEY or INTERNAL_API_KEY; no fallback key is embedded.
