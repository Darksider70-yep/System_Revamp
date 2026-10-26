import time
import uuid
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from server.app.core.logging_config import request_id_ctx, logger


class CorrelationIdMiddleware(BaseHTTPMiddleware):
    """
    Enterprise correlation ID middleware.
    Extracts or generates an X-Request-ID, binds it to the async context,
    and returns it in the response headers alongside execution timing.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        # Honor client-provided X-Request-ID or generate a new unique UUID
        raw_id = request.headers.get("X-Request-ID")
        request_id = raw_id.strip() if raw_id and raw_id.strip() else f"req_{uuid.uuid4().hex[:16]}"

        token = request_id_ctx.set(request_id)
        start_time = time.perf_counter()

        # Optionally log incoming request for audit trails (skip healthchecks to avoid noise)
        path = request.url.path
        is_noisy = path in ("/metrics", "/api/v2/metrics", "/")
        if not is_noisy:
            logger.debug(f"HTTP IN: {request.method} {path} [from {request.client.host if request.client else 'unknown'}]")

        try:
            response = await call_next(request)
            duration_ms = (time.perf_counter() - start_time) * 1000.0

            # Attach headers
            response.headers["X-Request-ID"] = request_id
            response.headers["X-Response-Time-Ms"] = f"{duration_ms:.2f}"

            if not is_noisy:
                logger.debug(f"HTTP OUT: {request.method} {path} -> {response.status_code} ({duration_ms:.2f}ms)")

            return response
        except Exception as exc:
            duration_ms = (time.perf_counter() - start_time) * 1000.0
            logger.exception(f"Unhandled exception during {request.method} {path} after {duration_ms:.2f}ms")
            from server.app.core.error_handlers import unhandled_exception_handler
            return await unhandled_exception_handler(request, exc)
        finally:
            request_id_ctx.reset(token)
