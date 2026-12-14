"""Process on-demand scrape requests from the API service."""
import asyncio
import logging
import random
import time
from datetime import datetime

from twitter.client import TwitterGraphQLClient
from twitter import endpoints, parser
from cache import notify_scrape_complete
from config import REQUEST_POLL_INTERVAL

logger = logging.getLogger("scraper.request_worker")

# Maps request types to handler functions
REQUEST_HANDLERS = {
    "user_info": "_handle_user_info",
    "user_tweets": "_handle_user_tweets",
    "user_tweets_and_replies": "_handle_user_tweets_and_replies",
    "tweet_detail": "_handle_tweet_detail",
    "tweet_batch": "_handle_tweet_batch",
    "search": "_handle_search",
    "search_users": "_handle_search_users",
    "followers": "_handle_followers",
    "following": "_handle_following",
    "verified_followers": "_handle_verified_followers",
    # "retweeters", "likers", "user_likes" — disabled, Twitter killed these endpoints (Apr 2024+)
    "user_media": "_handle_user_media",
    "user_pinned": "_handle_user_pinned",
    "list_tweets": "_handle_list_tweets",
    "list_details": "_handle_list_details",
    "list_members": "_handle_list_members",
    "user_mentions": "_handle_user_mentions",
    "user_batch": "_handle_user_batch",
    "user_batch_by_name": "_handle_user_batch_by_name",
    "trends": "_handle_trends",
    "monitor_add": "_handle_monitor_add",
    "monitor_remove": "_handle_monitor_remove",
}


class RequestWorker:
    """Watches MongoDB for pending scrape requests and processes them."""

    def __init__(self, client: TwitterGraphQLClient, db, member_manager=None):
        self.client = client
        self.db = db
        self.member_manager = member_manager
        self._running = False

    async def start(self, worker_id=0):
        """Start processing scrape requests."""
        self._running = True
        logger.info(f"Request worker #{worker_id} started")

        while self._running:
            try:
                # Find and claim a pending request atomically
                request = await self.db["scrape_requests"].find_one_and_update(
                    {"status": "pending"},
                    {"$set": {"status": "processing", "workerId": worker_id}},
                    sort=[("createdAt", 1)],
                )

                if not request:
                    await asyncio.sleep(0.3)
                    continue

                await self._process_request(request)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Worker #{worker_id} error: {e}")
                await asyncio.sleep(1)

    async def stop(self):
        self._running = False

    async def _process_request(self, request: dict):
        """Process a single scrape request."""
        request_id = request["requestId"]
        req_type = request.get("type", "")
        params = request.get("params", {})
        start_time = time.time()

        handler_name = REQUEST_HANDLERS.get(req_type)
        if not handler_name:
            await self._fail_request(request_id, f"Unknown request type: {req_type}")
            return

        try:
            # Small jitter to break exact-interval patterns
            await asyncio.sleep(random.uniform(0.05, 0.2))
            handler = getattr(self, handler_name)
            result = await handler(params)

            elapsed = int((time.time() - start_time) * 1000)

            await self.db["scrape_requests"].update_one(
                {"requestId": request_id},
                {
                    "$set": {
                        "status": "completed",
                        "result": result,
                        "responseTimeMs": elapsed,
                        "completedAt": datetime.utcnow(),
                    }
                },
            )

            # Notify via Redis
            await notify_scrape_complete(request_id)
            logger.debug(f"Completed request {request_id} ({req_type}) in {elapsed}ms")

        except Exception as e:
            logger.error(f"Request {request_id} ({req_type}) failed: {e}")
            await self._fail_request(request_id, str(e))

    async def _fail_request(self, request_id: str, error: str):
        await self.db["scrape_requests"].update_one(
            {"requestId": request_id},
            {
                "$set": {
                    "status": "failed",
                    "error": error[:500],
                    "completedAt": datetime.utcnow(),
                }
            },
        )
        await notify_scrape_complete(request_id)

    # ---- Handler methods ----

    async def _handle_user_info(self, params: dict) -> dict:
        username = params.get("username")
        user_id = params.get("userId")

        if username:
            op, variables, features = endpoints.user_by_screen_name(username)
            result = await self.client.request(op, variables, features, pool_type="ondemand")
            parsed = parser.parse_user_by_screen_name(result)
        elif user_id:
            # Try batch endpoint first (UserByRestId has Cloudflare issues)
            try:
                op, variables, features = endpoints.users_by_rest_ids([user_id])
                result = await self.client.request(op, variables, features, pool_type="ondemand")
                users = parser.parse_users_by_rest_ids(result)
                parsed = users[0] if users else None
            except Exception:
                # Fallback to single endpoint
                op, variables, features = endpoints.user_by_rest_id(user_id)
                result = await self.client.request(op, variables, features, pool_type="ondemand")
                user_result = result.get("data", {}).get("user", {}).get("result", {})
                parsed = parser.parse_user(user_result)
        else:
            raise ValueError("username or userId required")

        if not parsed:
            raise ValueError("User not found")

        # Cache in user_cache (5 min TTL)
        from datetime import timedelta
        await self.db["user_cache"].update_one(
            {"username": parsed["username"].lower()},
            {
                "$set": {
                    **parsed,
                    "username": parsed["username"].lower(),
                    "cachedAt": datetime.utcnow(),
                    "expiresAt": datetime.utcnow() + timedelta(seconds=300),
                },
            },
            upsert=True,
        )

        return parsed

    async def _handle_user_tweets(self, params: dict) -> dict:
        username = params.get("username")
        user_id = params.get("userId")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        if not user_id and username:
            user_id = await self._resolve_user_id(username)

        if not user_id:
            raise ValueError("Could not resolve user ID")

        op, variables, features = endpoints.user_tweets(user_id, limit, cursor)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        tweets, next_cursor = parser.parse_user_timeline(result)
        return {"tweets": tweets, "cursor": next_cursor}

    async def _handle_user_tweets_and_replies(self, params: dict) -> dict:
        username = params.get("username")
        user_id = params.get("userId")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        if not user_id and username:
            user_id = await self._resolve_user_id(username)
        if not user_id:
            raise ValueError("Could not resolve user ID")

        op, variables, features = endpoints.user_tweets_and_replies(user_id, limit, cursor)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        tweets, next_cursor = parser.parse_user_timeline(result)
        return {"tweets": tweets, "cursor": next_cursor}

    async def _handle_tweet_detail(self, params: dict) -> dict:
        tweet_id = params.get("tweetId")
        if not tweet_id:
            raise ValueError("tweetId required")

        op, variables, features = endpoints.tweet_result_by_rest_id(tweet_id)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        parsed = parser.parse_tweet_detail(result)
        if not parsed:
            raise ValueError("Tweet not found")
        return parsed

    async def _handle_tweet_batch(self, params: dict) -> dict:
        tweet_ids = params.get("tweetIds", [])
        if not tweet_ids:
            raise ValueError("tweetIds required")

        tweets = []
        for tid in tweet_ids[:100]:
            try:
                op, variables, features = endpoints.tweet_result_by_rest_id(tid)
                result = await self.client.request(op, variables, features, pool_type="ondemand")
                parsed = parser.parse_tweet_detail(result)
                if parsed:
                    tweets.append(parsed)
            except Exception as e:
                logger.warning(f"Failed to fetch tweet {tid}: {e}")
        return {"tweets": tweets}

    async def _handle_search(self, params: dict) -> dict:
        query = params.get("query")
        if not query:
            raise ValueError("query required")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")
        sort = params.get("sort", "Latest")

        op, variables, features, field_toggles = endpoints.search_timeline(query, limit, cursor, sort)
        result = await self.client.request(op, variables, features, pool_type="ondemand", field_toggles=field_toggles)
        tweets, next_cursor = parser.parse_search_timeline(result)
        return {"tweets": tweets, "cursor": next_cursor}

    async def _handle_followers(self, params: dict) -> dict:
        user_id = params.get("userId")
        username = params.get("username")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        if not user_id and username:
            user_id = await self._resolve_user_id(username)
        if not user_id:
            raise ValueError("Could not resolve user ID")

        op, variables, features = endpoints.followers(user_id, limit, cursor)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        users, next_cursor = parser.parse_followers(result)
        return {"users": users, "cursor": next_cursor}

    async def _handle_following(self, params: dict) -> dict:
        user_id = params.get("userId")
        username = params.get("username")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        if not user_id and username:
            user_id = await self._resolve_user_id(username)
        if not user_id:
            raise ValueError("Could not resolve user ID")

        op, variables, features = endpoints.following(user_id, limit, cursor)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        users, next_cursor = parser.parse_followers(result)
        return {"users": users, "cursor": next_cursor}

    async def _handle_verified_followers(self, params: dict) -> dict:
        user_id = params.get("userId")
        username = params.get("username")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        if not user_id and username:
            user_id = await self._resolve_user_id(username)
        if not user_id:
            raise ValueError("Could not resolve user ID")

        op, variables, features = endpoints.blue_verified_followers(user_id, limit, cursor)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        users, next_cursor = parser.parse_followers(result)
        return {"users": users, "cursor": next_cursor}

    # ── DISABLED: Twitter killed these endpoints (Apr 2024+) ─────────────
    # Retweeters: queryId returns 404 — removed from Twitter's GraphQL API.
    # Likers/Favoriters: returns TimelineTerminateTimeline (likes private by default Jun 2024).
    # User Likes: returns empty timeline for all users.
    # Kept for re-enablement if Twitter restores access.
    #
    # async def _handle_retweeters(self, params: dict) -> dict:
    #     tweet_id = params.get("tweetId")
    #     if not tweet_id: raise ValueError("tweetId required")
    #     limit = params.get("limit", 20)
    #     cursor = params.get("cursor")
    #     try:
    #         op, variables, features = endpoints.retweeters(tweet_id, limit, cursor)
    #         result = await self.client.request(op, variables, features, pool_type="ondemand")
    #         users, next_cursor = parser.parse_tweet_engagers(result, "retweeters_timeline")
    #         if users: return {"users": users, "cursor": next_cursor}
    #     except Exception as e:
    #         logger.warning(f"Retweeters endpoint failed (deprecated): {e}")
    #     raise ValueError("Retweeters endpoint is currently unavailable")
    #
    # async def _handle_likers(self, params: dict) -> dict:
    #     tweet_id = params.get("tweetId")
    #     if not tweet_id: raise ValueError("tweetId required")
    #     limit = params.get("limit", 20)
    #     cursor = params.get("cursor")
    #     op, variables, features = endpoints.favoriters(tweet_id, limit, cursor)
    #     result = await self.client.request(op, variables, features, pool_type="ondemand")
    #     users, next_cursor = parser.parse_tweet_engagers(result, "favoriters_timeline")
    #     return {"users": users, "cursor": next_cursor}
    #
    # async def _handle_user_likes(self, params: dict) -> dict:
    #     username = params.get("username")
    #     user_id = params.get("userId")
    #     limit = params.get("limit", 20)
    #     cursor = params.get("cursor")
    #     if not user_id and username: user_id = await self._resolve_user_id(username)
    #     if not user_id: raise ValueError("Could not resolve user ID")
    #     op, variables, features = endpoints.user_likes(user_id, limit, cursor)
    #     result = await self.client.request(op, variables, features, pool_type="ondemand")
    #     tweets, next_cursor = parser.parse_user_timeline(result)
    #     return {"tweets": tweets, "cursor": next_cursor}
    # ── END DISABLED ───────────────────────────────────────────────────────

    async def _handle_user_media(self, params: dict) -> dict:
        username = params.get("username")
        user_id = params.get("userId")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        if not user_id and username:
            user_id = await self._resolve_user_id(username)
        if not user_id:
            raise ValueError("Could not resolve user ID")

        op, variables, features = endpoints.user_media(user_id, limit, cursor)
        result = await self.client.request(op, variables, features, pool_type="ondemand")

        tweets, next_cursor = parser.parse_user_timeline(result)
        return {"tweets": tweets, "cursor": next_cursor}

    async def _handle_user_pinned(self, params: dict) -> dict:
        username = params.get("username")
        if not username:
            raise ValueError("username required")

        # Get user profile which includes pinned tweet IDs
        op, variables, features = endpoints.user_by_screen_name(username)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        user_result = result.get("data", {}).get("user", {}).get("result", {})
        legacy = user_result.get("legacy", {})
        pinned_ids = legacy.get("pinned_tweet_ids_str", [])

        if not pinned_ids:
            return None

        # Fetch the pinned tweet
        op, variables, features = endpoints.tweet_result_by_rest_id(pinned_ids[0])
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        parsed = parser.parse_tweet_detail(result)
        return parsed

    async def _handle_list_tweets(self, params: dict) -> dict:
        list_id = params.get("listId")
        if not list_id:
            raise ValueError("listId required")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        op, variables, features = endpoints.list_latest_tweets(list_id, limit, cursor)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        tweets, next_cursor = parser.parse_list_timeline(result)
        return {"tweets": tweets, "cursor": next_cursor}

    async def _handle_list_details(self, params: dict) -> dict:
        list_id = params.get("listId")
        if not list_id:
            raise ValueError("listId required")

        op, variables, features = endpoints.list_details(list_id)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        details = parser.parse_list_details(result)
        if not details:
            raise ValueError("List not found or not accessible")
        return details

    async def _handle_list_members(self, params: dict) -> dict:
        list_id = params.get("listId")
        if not list_id:
            raise ValueError("listId required")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        op, variables, features = endpoints.list_members(list_id, limit, cursor)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        users, next_cursor = parser.parse_list_members(result)
        return {"users": users, "cursor": next_cursor}

    async def _handle_user_mentions(self, params: dict) -> dict:
        username = params.get("username")
        if not username:
            raise ValueError("username required")
        limit = params.get("limit", 20)

        query = f"@{username}"
        op, variables, features, field_toggles = endpoints.search_timeline(query, limit, product="Latest")
        result = await self.client.request(op, variables, features, pool_type="ondemand", field_toggles=field_toggles)
        tweets, next_cursor = parser.parse_search_timeline(result)
        return {"tweets": tweets, "cursor": next_cursor}

    async def _handle_search_users(self, params: dict) -> dict:
        query = params.get("query")
        if not query:
            raise ValueError("query required")
        limit = params.get("limit", 20)
        cursor = params.get("cursor")

        op, variables, features, field_toggles = endpoints.search_timeline(query, limit, cursor, "People")
        result = await self.client.request(op, variables, features, pool_type="ondemand", field_toggles=field_toggles)
        users, next_cursor = parser.parse_search_users(result)
        return {"users": users, "cursor": next_cursor}

    async def _handle_user_batch(self, params: dict) -> dict:
        user_ids = params.get("userIds", [])
        if not user_ids:
            raise ValueError("userIds required")

        # Use batch endpoint (UsersByRestIds) for efficiency
        try:
            op, variables, features = endpoints.users_by_rest_ids(user_ids[:100])
            result = await self.client.request(op, variables, features, pool_type="ondemand")
            users = parser.parse_users_by_rest_ids(result)
            return {"users": users}
        except Exception as e:
            logger.warning(f"Batch user fetch failed, falling back to individual: {e}")

        # Fallback: fetch individually via UserByScreenName (UserByRestId has Cloudflare issues)
        users = []
        for uid in user_ids[:100]:
            try:
                op, variables, features = endpoints.user_by_rest_id(uid)
                result = await self.client.request(op, variables, features, pool_type="ondemand")
                user_result = result.get("data", {}).get("user", {}).get("result", {})
                parsed = parser.parse_user(user_result)
                if parsed:
                    users.append(parsed)
            except Exception as e:
                logger.warning(f"Failed to fetch user {uid}: {e}")
        return {"users": users}

    async def _handle_user_batch_by_name(self, params: dict) -> dict:
        usernames = params.get("usernames", [])
        if not usernames:
            raise ValueError("usernames required")

        users = []
        for name in usernames[:100]:
            try:
                op, variables, features = endpoints.user_by_screen_name(name)
                result = await self.client.request(op, variables, features, pool_type="ondemand")
                parsed = parser.parse_user_by_screen_name(result)
                if parsed:
                    users.append(parsed)
            except Exception as e:
                logger.warning(f"Failed to fetch user @{name}: {e}")
        return {"users": users}

    async def _handle_trends(self, params: dict) -> dict:
        woeid = params.get("woeid", "1")
        op, variables, features = endpoints.trends(woeid)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        # Parse trends from ExplorePage response
        # Path: data.explore_page.body.initialTimeline.timeline.timeline.instructions
        explore = result.get("data", {}).get("explore_page", {})
        body = explore.get("body", {})
        initial = body.get("initialTimeline", {})
        timeline = initial.get("timeline", {}).get("timeline", {})
        instructions = timeline.get("instructions", [])
        trends_list = []
        for instr in instructions:
            for entry in instr.get("entries", []):
                content = entry.get("content", {})
                # Module entries (items list)
                items = content.get("items", [])
                for item in items:
                    ic = item.get("item", {}).get("itemContent", {})
                    if ic.get("__typename") == "TimelineTrend":
                        social = ic.get("social_context", {})
                        trends_list.append({
                            "name": ic.get("name", ""),
                            "description": social.get("text", ""),
                        })
                # Single item entries (no items list)
                if not items:
                    ic = content.get("itemContent", {})
                    if ic.get("__typename") == "TimelineTrend":
                        social = ic.get("social_context", {})
                        trends_list.append({
                            "name": ic.get("name", ""),
                            "description": social.get("text", ""),
                        })
        return {"trends": trends_list}

    async def _resolve_user_id(self, username: str) -> str | None:
        """Resolve username to user ID, checking cache first."""
        cached = await self.db["user_cache"].find_one({"username": username.lower()})
        if cached and cached.get("userId"):
            return cached["userId"]

        op, variables, features = endpoints.user_by_screen_name(username)
        result = await self.client.request(op, variables, features, pool_type="ondemand")
        parsed = parser.parse_user_by_screen_name(result)
        if parsed:
            return parsed.get("userId")
        return None

    async def _handle_monitor_add(self, params: dict) -> dict:
        username = params.get("username")
        if not username:
            raise ValueError("username required")
        if not self.member_manager:
            raise ValueError("Member manager not initialized")

        source = params.get("source", "admin")
        success = await self.member_manager.add_monitored_account(username, source=source)
        if not success:
            raise ValueError(f"Failed to add @{username} to monitoring")
        return {"added": True, "username": username}

    async def _handle_monitor_remove(self, params: dict) -> dict:
        username = params.get("username")
        if not username:
            raise ValueError("username required")
        if not self.member_manager:
            raise ValueError("Member manager not initialized")

        success = await self.member_manager.remove_monitored_account(username)
        if not success:
            raise ValueError(f"Failed to remove @{username} from monitoring")
        return {"removed": True, "username": username}
