"""Telegram admin alert module — sends alerts to the admin chat."""
import asyncio
import logging
import time
from datetime import datetime

import httpx

from config import TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID

logger = logging.getLogger("scraper.alerts.telegram")

MIN_INTERVAL = 1.0


class TelegramAlerter:
    """Send alerts to Telegram bot for admin notifications."""

    def __init__(self, bot_token: str = None, chat_id: str = None):
        self.bot_token = bot_token or TELEGRAM_BOT_TOKEN
        self.chat_id = chat_id or TELEGRAM_ADMIN_CHAT_ID
        self._last_sent = 0.0
        self._client: httpx.AsyncClient | None = None
        self._enabled = bool(self.bot_token and self.chat_id)
        if not self._enabled:
            logger.warning("Telegram alerts disabled (no bot token or chat ID)")

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=15)
        return self._client

    async def close(self):
        if self._client:
            await self._client.aclose()
            self._client = None

    async def send(self, text: str) -> bool:
        """Send a message to Telegram with rate limiting."""
        if not self._enabled:
            return False

        now = time.monotonic()
        wait = MIN_INTERVAL - (now - self._last_sent)
        if wait > 0:
            await asyncio.sleep(wait)

        try:
            client = await self._get_client()
            url = f"https://api.telegram.org/bot{self.bot_token}/sendMessage"
            r = await client.post(
                url,
                json={
                    "chat_id": self.chat_id,
                    "text": text,
                    "parse_mode": "HTML",
                    "disable_web_page_preview": True,
                },
            )
            self._last_sent = time.monotonic()
            if r.status_code != 200:
                logger.error(f"Telegram error {r.status_code}: {r.text[:200]}")
                return False
            return True
        except Exception as e:
            logger.error(f"Telegram send failed: {e}")
            return False

    # ── Alert helpers ─────────────────────────────────────────────────────

    async def send_startup(self, stats: dict):
        active = stats.get("active_accounts", 0)
        total = stats.get("total_accounts", 0)
        suspended = stats.get("suspended_accounts", 0)
        lists = stats.get("active_lists", 0)
        total_lists = stats.get("total_lists", 0)
        proxies = stats.get("proxy_count", 0)
        monitors = stats.get("monitor_count", 0)
        tweets = stats.get("tweet_count", 0)

        msg = (
            f"🛰 <b>SentinelCT Scraper Started</b>\n"
            f"📊 Accounts: {active}/{total} ({suspended} suspended)\n"
            f"📋 Lists: {lists}/{total_lists}\n"
            f"🌐 Proxies: {proxies} loaded\n"
            f"🐦 Monitored: {monitors} accounts\n"
            f"💾 Tweets in DB: {tweets}"
        )
        await self.send(msg)

    async def send_hourly_report(self, stats: dict):
        msg = (
            f"📊 <b>Hourly Report</b>\n"
            f"🐦 Tweets collected: {stats.get('tweets_last_hour', 0)}\n"
            f"⚡ Avg latency: {stats.get('avg_latency_ms', 0)}ms\n"
            f"📋 Lists active: {stats.get('active_lists', 0)}\n"
            f"❌ Errors: {stats.get('error_count', 0)}\n"
            f"💾 DB size: {stats.get('db_size_mb', 0)}MB\n"
            f"🏥 Health: {stats.get('health_score', 100)}/100"
        )
        await self.send(msg)

    async def alert_account_suspended(self, username, list_name, new_account, member_count):
        eta_minutes = (member_count / 50) * 15
        msg = (
            f"🚨 <b>Account @{_esc(username)} SUSPENDED</b>\n"
            f"📋 List {_esc(list_name)} migrating to @{_esc(new_account)}\n"
            f"👥 {member_count} accounts being transferred\n"
            f"⏱ Estimated: {int(eta_minutes)} minutes"
        )
        await self.send(msg)

    async def alert_no_reserve_accounts(self, active, suspended):
        msg = (
            f"🔴 <b>CRITICAL: No reserve accounts left!</b>\n"
            f"📊 Active: {active}, Suspended: {suspended}, Reserve: 0\n"
            f"⚠️ System cannot recover from further suspensions.\n"
            f"ACTION: Buy more accounts immediately."
        )
        await self.send(msg)

    async def alert_ban_wave(self, count, minutes):
        msg = (
            f"🚨 <b>BAN WAVE DETECTED</b> — {count} accounts down in {minutes}min\n"
            f"⚠️ Pausing non-essential operations.\n"
            f"Switching to conservative polling."
        )
        await self.send(msg)

    async def alert_proxy_down(self, ip, account_count):
        msg = f"⚠️ <b>Proxy {_esc(ip)} down</b>\n{account_count} accounts redistributed."
        await self.send(msg)

    async def alert_all_proxies_down(self):
        msg = (
            "🔴 <b>CRITICAL: All proxies dead!</b>\n"
            "Falling back to direct connection.\n"
            "Check proxy provider immediately."
        )
        await self.send(msg)

    async def alert_mongodb_down(self):
        msg = (
            "⚠️ <b>MongoDB unreachable</b>\n"
            "Buffering tweets in Redis.\n"
            "Will drain buffer when MongoDB returns."
        )
        await self.send(msg)

    async def alert_mongodb_recovered(self, buffered_count):
        msg = f"🟢 <b>MongoDB recovered</b>\nDraining {buffered_count} buffered tweets."
        await self.send(msg)

    async def alert_redis_down(self):
        msg = (
            "⚠️ <b>Redis unreachable</b>\n"
            "Rate limiting degraded (in-memory fallback).\n"
            "Pub/sub disabled."
        )
        await self.send(msg)

    async def alert_query_ids_updated(self, changes):
        change_lines = "\n".join(
            f"  {op}: {v['old'][:8]}… → {v['new'][:8]}…"
            for op, v in changes.items()
        )
        msg = (
            f"🔄 <b>QueryIDs updated</b> — {len(changes)} changed:\n"
            f"<code>{change_lines}</code>"
        )
        await self.send(msg)

    async def alert_health_score(self, score, reason):
        emoji = "🔴" if score < 25 else ("🟡" if score < 50 else "🟢")
        msg = f"{emoji} <b>Health Score: {score}/100</b>\n{_esc(reason)}"
        await self.send(msg)

    async def send_contract_alert(self, tweet, contracts):
        """Send alert for tweet with detected crypto contracts."""
        author = tweet.get("authorUsername", "unknown")
        tweet_type = tweet.get("type", "tweet")
        latency = tweet.get("latencyMs", 0) or 0
        content = tweet.get("content", "")
        if len(content) > 280:
            content = content[:277] + "..."
        content = _esc(content)

        eng = tweet.get("engagement", {})
        likes = eng.get("likes", 0) or 0
        rts = eng.get("retweets", 0) or 0
        replies = eng.get("replies", 0) or 0
        views = eng.get("views", 0) or 0
        tweet_id = tweet.get("tweetId", "")

        parts = [f"🟢 @{_esc(author)} · {tweet_type} · {latency}ms\n\n{content}\n"]

        for c in contracts:
            addr = c.get("address", "")
            chain = c.get("chain", "unknown")
            source = c.get("source", "text")
            source_label = "📸 OCR" if source == "ocr" else source

            dex = c.get("dexscreener") or {}
            token_name = dex.get("tokenName", "")
            token_symbol = dex.get("tokenSymbol", "")
            price = dex.get("priceUsd", "")
            liq = dex.get("liquidityUsd", 0) or 0
            mcap = dex.get("marketCap", 0) or 0
            vol = dex.get("volumeH24", 0) or 0
            verified = "✅ DexScreener" if c.get("verified") else "❌ Not found"

            age_str = ""
            created = dex.get("pairCreatedAt")
            if created:
                try:
                    if isinstance(created, str):
                        created_dt = datetime.fromisoformat(created.replace("Z", "+00:00"))
                    else:
                        created_dt = created
                    delta = datetime.utcnow() - created_dt.replace(tzinfo=None)
                    mins = int(delta.total_seconds() / 60)
                    if mins < 60:
                        age_str = f"{mins} minutes"
                    elif mins < 1440:
                        age_str = f"{mins // 60} hours"
                    else:
                        age_str = f"{mins // 1440} days"
                except Exception:
                    pass

            parts.append(f"\n📋 <b>CONTRACT DETECTED</b>{' (from image)' if source == 'ocr' else ''}")
            if token_name:
                parts.append(f"├ Token: {_esc(token_name)} (${_esc(token_symbol)})")
            parts.append(f"├ Chain: {chain.upper()}")
            if source == "ocr":
                parts.append(f"├ Source: {source_label}")
            if price:
                parts.append(f"├ Price: ${price}")
            if liq:
                parts.append(f"├ Liq: ${liq:,.0f}")
            if mcap:
                parts.append(f"├ MCap: ${mcap:,.0f}")
            if vol:
                parts.append(f"├ Volume 24h: ${vol:,.0f}")
            if age_str:
                parts.append(f"├ Age: {age_str}")
            parts.append(f"└ Verified: {verified}")

            links = c.get("links", {})
            if links:
                parts.append("\n🔗 <b>Links:</b>")
                if links.get("dexscreener"):
                    parts.append(f"├ DexScreener: {links['dexscreener']}")
                if links.get("explorer"):
                    parts.append(f"├ Explorer: {links['explorer']}")
                if links.get("gmgn"):
                    parts.append(f"├ GMGN: {links['gmgn']}")
                if links.get("birdeye"):
                    parts.append(f"├ Birdeye: {links['birdeye']}")

        parts.append(f"└ Tweet: https://x.com/{author}/status/{tweet_id}")
        parts.append(f"\n👥 {likes}❤️ {rts}🔄 {replies}💬 {views}👁")

        await self.send("\n".join(parts))


def _esc(text: str) -> str:
    """Escape HTML special chars for Telegram."""
    if not text:
        return ""
    return str(text).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
