import time
import logging
from collections import defaultdict
from typing import Dict, List, Tuple, Optional
from server.app.core.config import settings

logger = logging.getLogger("system_revamp.rate_limiter")


class SlidingWindowRateLimiter:
    """
    Sliding window rate limiter supporting both in-memory tracking (default)
    and optional distributed Redis storage for multi-worker horizontal scaling.
    Tracks event timestamps per key (e.g. client IP or account identifier)
    to prevent brute-force attacks and credential stuffing.
    """

    def __init__(
        self,
        max_requests: int = 5,
        window_seconds: int = 60,
        lockout_seconds: int = 300,
        prefix: str = "sr_ratelimit",
        redis_url: Optional[str] = None,
    ):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.lockout_seconds = lockout_seconds
        self.prefix = prefix
        self._history: Dict[str, List[float]] = defaultdict(list)
        self._lockouts: Dict[str, float] = {}

        self.redis_client = None
        target_redis_url = redis_url if redis_url is not None else settings.REDIS_URL
        if target_redis_url:
            try:
                import redis
                self.redis_client = redis.Redis.from_url(target_redis_url, decode_responses=True)
                self.redis_client.ping()
                logger.info("Connected to distributed Redis rate limiter store at %s", target_redis_url.split("@")[-1])
            except Exception as e:
                logger.warning("Could not connect to Redis (%s), falling back to in-memory sliding window limiter", e)
                self.redis_client = None

    def is_rate_limited(self, key: str) -> Tuple[bool, int]:
        now = time.time()

        # Distributed Redis backend path
        if self.redis_client:
            try:
                lockout_key = f"{self.prefix}:lockout:{key}"
                ttl = self.redis_client.ttl(lockout_key)
                if ttl > 0:
                    return True, int(ttl)

                history_key = f"{self.prefix}:history:{key}"
                cutoff = now - self.window_seconds
                pipe = self.redis_client.pipeline()
                pipe.zremrangebyscore(history_key, 0, cutoff)
                pipe.zcard(history_key)
                _, count = pipe.execute()

                if count >= self.max_requests:
                    self.redis_client.set(lockout_key, "1", ex=self.lockout_seconds)
                    return True, self.lockout_seconds
                return False, 0
            except Exception as e:
                logger.error("Redis rate limiter error, falling back to local memory: %s", e)

        # In-memory fallback / default path
        if key in self._lockouts:
            unlock_time = self._lockouts[key]
            if now < unlock_time:
                return True, int(unlock_time - now) + 1
            else:
                del self._lockouts[key]

        cutoff = now - self.window_seconds
        self._history[key] = [t for t in self._history[key] if t > cutoff]

        if len(self._history[key]) >= self.max_requests:
            self._lockouts[key] = now + self.lockout_seconds
            return True, self.lockout_seconds

        return False, 0

    def record_attempt(self, key: str):
        now = time.time()
        if self.redis_client:
            try:
                history_key = f"{self.prefix}:history:{key}"
                pipe = self.redis_client.pipeline()
                pipe.zadd(history_key, {str(now): now})
                pipe.expire(history_key, self.window_seconds + self.lockout_seconds)
                pipe.execute()
                return
            except Exception as e:
                logger.error("Redis record_attempt error, recording in local memory: %s", e)

        self._history[key].append(now)

    def reset(self, key: str):
        if self.redis_client:
            try:
                lockout_key = f"{self.prefix}:lockout:{key}"
                history_key = f"{self.prefix}:history:{key}"
                self.redis_client.delete(lockout_key, history_key)
            except Exception as e:
                logger.error("Redis reset error: %s", e)

        self._history.pop(key, None)
        self._lockouts.pop(key, None)

    def clear(self):
        if self.redis_client:
            try:
                keys = self.redis_client.keys(f"{self.prefix}:*")
                if keys:
                    self.redis_client.delete(*keys)
            except Exception as e:
                logger.error("Redis clear error: %s", e)

        self._history.clear()
        self._lockouts.clear()


# Global authentication rate limiters
# Limits failed login attempts per client IP to 10 in 60s
login_ip_limiter = SlidingWindowRateLimiter(max_requests=10, window_seconds=60, lockout_seconds=300, prefix="sr_ratelimit_ip")
# Limits failed login attempts per account email to 5 in 60s
login_account_limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=60, lockout_seconds=300, prefix="sr_ratelimit_account")
