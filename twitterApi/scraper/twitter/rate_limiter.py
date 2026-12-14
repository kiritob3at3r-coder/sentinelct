"""Per-account rate tracking for Twitter API requests."""
import asyncio
import time
from collections import defaultdict


class AccountRateLimiter:
    """Track rate limits per account per endpoint group."""

    # Twitter's rate limit windows (15 min = 900s)
    WINDOW_SIZE = 900

    # Conservative limits per endpoint group per 15min window
    LIMITS = {
        "user": 500,
        "tweet": 500,
        "search": 180,
        "list": 500,
        "followers": 500,
        "default": 500,
    }

    # Global per-account ceiling per 15min window (across ALL endpoints)
    POOL_RATE_LIMITS = {
        "polling": 120,      # ~8 req/min, 1 list poll every 8s = safe
        "ondemand": 200,     # 40% of Twitter's ~500 limit
        "utility": 100,      # background tasks, no rush
        "reserve": 50,       # barely used unless activated
    }

    ENDPOINT_GROUPS = {
        "UserByScreenName": "user",
        "UserByRestId": "user",
        "UserTweets": "user",
        "UserTweetsAndReplies": "user",
        "UserMedia": "user",
        "Followers": "followers",
        "Following": "followers",
        "BlueVerifiedFollowers": "followers",
        "TweetResultByRestId": "tweet",
        "TweetDetail": "tweet",
        "Retweeters": "tweet",
        "Favoriters": "tweet",
        "SearchTimeline": "search",
        "ListLatestTweetsTimeline": "list",
        "ListMembers": "list",
    }

    def __init__(self):
        # {username: {group: [(timestamp, ...)]}}
        self._requests = defaultdict(lambda: defaultdict(list))
        # Global per-account counter: {username: [timestamp, ...]}
        self._global_requests = defaultdict(list)
        self._lock = asyncio.Lock()

    def _get_group(self, operation: str) -> str:
        return self.ENDPOINT_GROUPS.get(operation, "default")

    async def can_request(self, username: str, operation: str) -> bool:
        """Check if account can make this request without hitting rate limit."""
        group = self._get_group(operation)
        limit = self.LIMITS.get(group, self.LIMITS["default"])
        now = time.time()
        cutoff = now - self.WINDOW_SIZE

        async with self._lock:
            requests = self._requests[username][group]
            # Prune old entries
            self._requests[username][group] = [t for t in requests if t > cutoff]
            return len(self._requests[username][group]) < limit

    async def can_request_global(self, username: str, pool: str) -> bool:
        """Check if account is under the global per-pool rate ceiling."""
        limit = self.POOL_RATE_LIMITS.get(pool, self.POOL_RATE_LIMITS["ondemand"])
        now = time.time()
        cutoff = now - self.WINDOW_SIZE

        async with self._lock:
            reqs = self._global_requests[username]
            self._global_requests[username] = [t for t in reqs if t > cutoff]
            return len(self._global_requests[username]) < limit

    async def record_request(self, username: str, operation: str):
        """Record a request for rate tracking."""
        group = self._get_group(operation)
        now = time.time()
        async with self._lock:
            self._requests[username][group].append(now)
            self._global_requests[username].append(now)

    async def get_remaining(self, username: str, operation: str) -> int:
        """Get remaining requests in current window."""
        group = self._get_group(operation)
        limit = self.LIMITS.get(group, self.LIMITS["default"])
        now = time.time()
        cutoff = now - self.WINDOW_SIZE

        async with self._lock:
            requests = [t for t in self._requests[username][group] if t > cutoff]
            return max(0, limit - len(requests))

    async def get_reset_time(self, username: str, operation: str) -> float:
        """Get seconds until rate limit window resets for this account/group."""
        group = self._get_group(operation)
        async with self._lock:
            requests = self._requests[username][group]
            if not requests:
                return 0
            oldest = min(requests)
            reset = oldest + self.WINDOW_SIZE
            return max(0, reset - time.time())
