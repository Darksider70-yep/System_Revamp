import pytest
from fastapi import APIRouter, HTTPException, status
from fastapi.testclient import TestClient
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError

from server.main import app
from server.app.core.exceptions import (
    SystemRevampException,
    EntityNotFoundError,
    DeviceNotFoundError,
    InvalidCredentialsError,
    InsufficientPermissionsError,
    InvalidCommandError,
    ResourceAlreadyExistsError,
    RateLimitExceededError,
)

# Error simulation router
dummy_error_router = APIRouter(prefix="/api/test-errors", tags=["Error Testing"])


class SampleModel(BaseModel):
    name: str = Field(..., min_length=3)
    count: int = Field(..., ge=1)


@dummy_error_router.get("/domain-error")
def trigger_domain_error():
    raise DeviceNotFoundError("wks-test-404")


@dummy_error_router.get("/http-error")
def trigger_http_error():
    raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Malformed test request")


@dummy_error_router.post("/validation-error")
def trigger_validation_error(model: SampleModel):
    return {"status": "ok"}


@dummy_error_router.get("/unhandled-error")
def trigger_unhandled_error():
    raise ZeroDivisionError("Simulated unexpected crash")


@dummy_error_router.get("/database-integrity-error")
def trigger_db_integrity():
    raise IntegrityError("INSERT INTO ...", {}, Exception("UNIQUE constraint failed: devices.hostname"))


# Attach test router to app
app.include_router(dummy_error_router)
client = TestClient(app)


def test_custom_exception_hierarchy():
    """Verify that domain exceptions inherit properly and carry appropriate status and error codes."""
    exc = DeviceNotFoundError("dev-123")
    assert exc.status_code == 404
    assert exc.error_code == "DEVICE_NOT_FOUND"
    assert "dev-123" in exc.message
    assert exc.details["id"] == "dev-123"

    auth_exc = InvalidCredentialsError()
    assert auth_exc.status_code == 401
    assert auth_exc.error_code == "INVALID_CREDENTIALS"

    perm_exc = InsufficientPermissionsError(["SuperAdmin"], "LabAdmin")
    assert perm_exc.status_code == 403
    assert perm_exc.error_code == "INSUFFICIENT_PERMISSIONS"
    assert "SuperAdmin" in perm_exc.message

    cmd_exc = InvalidCommandError("rm-rf", ["rescan", "enable-device"])
    assert cmd_exc.status_code == 400
    assert cmd_exc.error_code == "INVALID_COMMAND_TYPE"

    rate_exc = RateLimitExceededError(30)
    assert rate_exc.status_code == 429
    assert rate_exc.error_code == "RATE_LIMIT_EXCEEDED"
    assert rate_exc.details["retry_after_seconds"] == 30


def test_domain_exception_handled_with_enterprise_schema():
    """Verify that domain exceptions return the standardized enterprise envelope with correlation ID."""
    res = client.get("/api/test-errors/domain-error")
    assert res.status_code == 404
    body = res.json()

    assert "detail" in body
    assert "error" in body
    err = body["error"]
    assert err["code"] == "DEVICE_NOT_FOUND"
    assert "wks-test-404" in err["message"]
    assert err["request_id"] != ""
    assert "timestamp" in err
    assert "X-Request-ID" in res.headers
    assert res.headers["X-Request-ID"] == err["request_id"]


def test_http_exception_normalized():
    """Verify that standard FastAPI/Starlette HTTPExceptions are mapped into the enterprise envelope."""
    res = client.get("/api/test-errors/http-error")
    assert res.status_code == 400
    body = res.json()

    assert body["detail"] == "Malformed test request"
    assert body["error"]["code"] == "BAD_REQUEST"
    assert body["error"]["message"] == "Malformed test request"
    assert "X-Request-ID" in res.headers


def test_pydantic_validation_error_structured():
    """Verify that RequestValidationError (422) returns structured field information."""
    # Sending empty body to trigger required field errors
    res = client.post("/api/test-errors/validation-error", json={})
    assert res.status_code == 422
    body = res.json()

    assert "detail" in body
    assert body["error"]["code"] == "VALIDATION_ERROR"
    fields = body["error"]["details"]["fields"]
    assert len(fields) >= 2
    field_names = [f["field"] for f in fields]
    assert any("name" in f for f in field_names)
    assert any("count" in f for f in field_names)


def test_unhandled_exception_sanitized_500():
    """Verify that unhandled exceptions do not crash the server and return sanitized 500 responses."""
    res = client.get("/api/test-errors/unhandled-error")
    assert res.status_code == 500
    body = res.json()

    assert body["error"]["code"] == "INTERNAL_SERVER_ERROR"
    assert "X-Request-ID" in res.headers


def test_database_integrity_handled_as_409_conflict():
    """Verify that SQLAlchemy IntegrityErrors return 409 Conflict without leaking raw SQL."""
    res = client.get("/api/test-errors/database-integrity-error")
    assert res.status_code == 409
    body = res.json()

    assert body["error"]["code"] == "DATABASE_INTEGRITY_CONFLICT"
    assert "integrity constraint" in body["error"]["message"].lower()
    assert "X-Request-ID" in res.headers


def test_correlation_id_propagation():
    """Verify that client-supplied X-Request-ID header is preserved and returned."""
    custom_id = "req_custom_trace_987654321"
    res = client.get("/api/test-errors/domain-error", headers={"X-Request-ID": custom_id})
    assert res.headers.get("X-Request-ID") == custom_id
    body = res.json()
    assert body["error"]["request_id"] == custom_id
    assert "X-Response-Time-Ms" in res.headers
