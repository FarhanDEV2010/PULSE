from collections import defaultdict, deque
from secrets import compare_digest
import threading
import time

from starlette.responses import JSONResponse

from app.core.config import settings


class SecurityMiddleware:
    """Single-workspace token gate and bounded per-process rate limiting.

    It does not implement users or distributed quotas. No request bodies are read or logged.
    """
    def __init__(self, app):
        self.app = app
        self.requests = defaultdict(deque)
        self.lock = threading.Lock()

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        path, method = scope["path"], scope["method"]
        headers = dict(scope.get("headers", []))
        if path.startswith("/api/v1") and path != "/api/v1/health" and method != "OPTIONS":
            if settings.admin_token:
                token = headers.get(b"x-pulse-admin-token", b"").decode("latin-1")
                if not compare_digest(token, settings.admin_token):
                    return await JSONResponse({"detail": "Workspace authentication required"}, status_code=401)(scope, receive, send)
            client = (scope.get("client") or ("unknown", 0))[0]
            now = time.monotonic()
            with self.lock:
                if len(self.requests)>10000:
                    self.requests.clear()
                bucket = self.requests[client]
                while bucket and bucket[0] <= now-60:
                    bucket.popleft()
                limited = len(bucket) >= settings.rate_limit_per_minute
                if not limited:
                    bucket.append(now)
            if limited:
                return await JSONResponse({"detail": "Rate limit exceeded; try again later"}, status_code=429,
                                          headers={"Retry-After": "60"})(scope, receive, send)
        async def secure_send(message):
            if message["type"] == "http.response.start":
                message.setdefault("headers", []).extend([(b"x-content-type-options", b"nosniff"),
                                                           (b"referrer-policy", b"no-referrer"),
                                                           (b"cache-control", b"no-store")])
            await send(message)
        await self.app(scope, receive, secure_send)
