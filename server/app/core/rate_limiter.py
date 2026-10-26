import time
from collections import defaultdict
from typing import Dict, List, Tuple


class SlidingWindowRateLimiter:
    """
    In-memory rate limiter using a sliding window algorithm.
    Tracks timestamps of events per key (e.g. client IP or account identifier)
    to prevent brute-force attacks and credential stuffing.
    """

    def __init__(self, max_requests: int = 5, window_seconds: int = 60, lockout_seconds: int = 300):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.lockout_seconds = lockout_seconds
        self._history: Dict[str, List[float]] = defaultdict(list)
        self._lockouts: Dict[str, float] = {}

    def is_rate_limited(self, key: str) -> Tuple[bool, int]:
        now = time.time()

        # Check if currently under lockout
        if key in self._lockouts:
            unlock_time = self._lockouts[key]
            if now < unlock_time:
                return True, int(unlock_time - now) + 1
            else:
                del self._lockouts[key]

        # Prune old timestamps outside the window
        cutoff = now - self.window_seconds
        self._history[key] = [t for t in self._history[key] if t > cutoff]

        if len(self._history[key]) >= self.max_requests:
            # Place key in temporary lockout
            self._lockouts[key] = now + self.lockout_seconds
            return True, self.lockout_seconds

        return False, 0

    def record_attempt(self, key: str):
        now = time.time()
        self._history[key].append(now)

    def reset(self, key: str):
        self._history.pop(key, None)
        self._lockouts.pop(key, None)

    def clear(self):
        self._history.clear()
        self._lockouts.clear()


# Global authentication rate limiters
# Limits failed login attempts per client IP to 10 in 60s
login_ip_limiter = SlidingWindowRateLimiter(max_requests=10, window_seconds=60, lockout_seconds=300)
# Limits failed login attempts per account email to 5 in 60s
login_account_limiter = SlidingWindowRateLimiter(max_requests=5, window_seconds=60, lockout_seconds=300)
