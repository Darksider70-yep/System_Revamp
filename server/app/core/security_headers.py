from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import Response

from server.app.core.config import settings


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """
    Enterprise Security Headers Middleware.
    Applies defense-in-depth HTTP security headers to all responses to protect against
    MIME-sniffing, clickjacking, XSS, insecure transport, and unauthorized framing.
    """

    async def dispatch(self, request: Request, call_next) -> Response:
        response: Response = await call_next(request)

        # 1. Prevent MIME-type sniffing
        response.headers["X-Content-Type-Options"] = "nosniff"

        # 2. Prevent UI Redressing / Clickjacking
        response.headers["X-Frame-Options"] = "DENY"

        # 3. Disable browser XSS auditor (favoring modern Content-Security-Policy)
        response.headers["X-XSS-Protection"] = "0"

        # 4. Strict Transport Security (HSTS) - enforce TLS
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload"

        # 5. Strict Referrer Policy
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"

        # 6. Restrictive Content Security Policy
        csp_directives = [
            "default-src 'self'",
            "img-src 'self' data: https:",
            "script-src 'self' 'unsafe-inline'",
            "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
            "font-src 'self' https://fonts.gstatic.com data:",
            "connect-src 'self' *",
            "frame-ancestors 'none'",
            "object-src 'none'",
            "base-uri 'self'",
        ]
        response.headers["Content-Security-Policy"] = "; ".join(csp_directives)

        # 7. Hardware & Sensor Permissions Policy
        response.headers["Permissions-Policy"] = (
            "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()"
        )

        # 8. Server Banner Masking (mask underlying uvicorn/python runtime)
        response.headers["Server"] = "SystemRevamp-SecurityShield/2.0"

        return response
