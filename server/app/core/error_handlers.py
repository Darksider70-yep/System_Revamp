import datetime
from typing import Any, Dict, List
from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException
from sqlalchemy.exc import IntegrityError, SQLAlchemyError

from server.app.core.config import settings
from server.app.core.exceptions import SystemRevampException
from server.app.core.logging_config import request_id_ctx, logger


def _get_request_id(request: Request) -> str:
    ctx_id = request_id_ctx.get()
    if ctx_id:
        return ctx_id
    header_id = request.headers.get("X-Request-ID")
    return header_id or "unknown"


def _format_error_response(
    status_code: int,
    error_code: str,
    message: str,
    request: Request,
    details: Dict[str, Any] = None,
    headers: Dict[str, str] = None,
) -> JSONResponse:
    req_id = _get_request_id(request)
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    content = {
        "detail": message,  # Backward compatibility for clients expecting res.detail
        "error": {
            "code": error_code,
            "message": message,
            "details": details or {},
            "request_id": req_id,
            "timestamp": now_iso,
        },
    }
    resp_headers = {"X-Request-ID": req_id}
    if headers:
        resp_headers.update(headers)
    return JSONResponse(status_code=status_code, content=content, headers=resp_headers)


async def system_revamp_exception_handler(request: Request, exc: SystemRevampException) -> JSONResponse:
    logger.warning(
        f"Domain exception [{exc.error_code}]: {exc.message} (status: {exc.status_code}) on {request.method} {request.url.path}"
    )
    return _format_error_response(
        status_code=exc.status_code,
        error_code=exc.error_code,
        message=exc.message,
        request=request,
        details=exc.details,
    )


STATUS_CODE_MAP = {
    400: "BAD_REQUEST",
    401: "UNAUTHORIZED",
    403: "FORBIDDEN",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    409: "CONFLICT",
    422: "UNPROCESSABLE_ENTITY",
    429: "TOO_MANY_REQUESTS",
    500: "INTERNAL_SERVER_ERROR",
    502: "BAD_GATEWAY",
    503: "SERVICE_UNAVAILABLE",
    504: "GATEWAY_TIMEOUT",
}


async def http_exception_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    msg = exc.detail if isinstance(exc.detail, str) else str(exc.detail)
    default_code = STATUS_CODE_MAP.get(exc.status_code, f"HTTP_{exc.status_code}")
    
    # If detail is already an error dict, preserve it
    details = {}
    if isinstance(exc.detail, dict):
        details = exc.detail
        msg = details.get("message") or details.get("detail") or str(details)

    return _format_error_response(
        status_code=exc.status_code,
        error_code=default_code,
        message=msg,
        request=request,
        details=details,
        headers=getattr(exc, "headers", None),
    )


async def validation_exception_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    formatted_fields: List[Dict[str, Any]] = []
    for err in exc.errors():
        loc = ".".join(str(part) for part in err.get("loc", []))
        formatted_fields.append({
            "field": loc,
            "message": err.get("msg", "Invalid value"),
            "type": err.get("type", "value_error"),
        })

    summary = f"Validation failed on {len(formatted_fields)} field(s): " + ", ".join(
        f"{f['field']} ({f['message']})" for f in formatted_fields[:3]
    )
    if len(formatted_fields) > 3:
        summary += f" and {len(formatted_fields) - 3} more"

    return _format_error_response(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        error_code="VALIDATION_ERROR",
        message=summary,
        request=request,
        details={"fields": formatted_fields},
    )


async def sqlalchemy_integrity_handler(request: Request, exc: IntegrityError) -> JSONResponse:
    logger.warning(f"Database integrity violation on {request.method} {request.url.path}: {exc.orig}")
    return _format_error_response(
        status_code=status.HTTP_409_CONFLICT,
        error_code="DATABASE_INTEGRITY_CONFLICT",
        message="A database integrity constraint was violated (e.g. duplicate resource or foreign key constraint).",
        request=request,
        details={"hint": "Ensure unique keys and related entities exist."},
    )


async def sqlalchemy_generic_handler(request: Request, exc: SQLAlchemyError) -> JSONResponse:
    logger.exception(f"Database error during {request.method} {request.url.path}")
    return _format_error_response(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        error_code="DATABASE_ERROR",
        message="An unexpected database error occurred. The transaction has been rolled back.",
        request=request,
    )


async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception(f"Unhandled exception during {request.method} {request.url.path}: {exc}")
    # Protect against leaking internals in production
    msg = "An internal server error occurred."
    details = {}
    if settings.ENV != "production":
        details = {"error_type": type(exc).__name__, "raw_error": str(exc)}

    return _format_error_response(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        error_code="INTERNAL_SERVER_ERROR",
        message=msg,
        request=request,
        details=details,
    )


def register_error_handlers(app: FastAPI) -> None:
    """Registers enterprise global exception handlers with the FastAPI application."""
    app.add_exception_handler(SystemRevampException, system_revamp_exception_handler)
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)
    app.add_exception_handler(RequestValidationError, validation_exception_handler)
    app.add_exception_handler(IntegrityError, sqlalchemy_integrity_handler)
    app.add_exception_handler(SQLAlchemyError, sqlalchemy_generic_handler)
    app.add_exception_handler(Exception, unhandled_exception_handler)
