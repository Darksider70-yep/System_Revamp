"""
System Revamp Enterprise Exception Hierarchy
Standardized, strongly-typed domain exceptions for fleet management.
"""

from typing import Any, Dict, Optional


class SystemRevampException(Exception):
    """Base class for all application-level enterprise exceptions."""

    status_code: int = 500
    error_code: str = "INTERNAL_SERVER_ERROR"

    def __init__(
        self,
        message: str = "An unexpected server error occurred",
        status_code: Optional[int] = None,
        error_code: Optional[str] = None,
        details: Optional[Dict[str, Any]] = None,
    ):
        super().__init__(message)
        self.message = message
        if status_code is not None:
            self.status_code = status_code
        if error_code is not None:
            self.error_code = error_code
        self.details = details or {}

    def to_dict(self) -> Dict[str, Any]:
        return {
            "code": self.error_code,
            "message": self.message,
            "details": self.details,
        }


# --- 404 Not Found Exceptions ---

class EntityNotFoundError(SystemRevampException):
    status_code = 404
    error_code = "ENTITY_NOT_FOUND"

    def __init__(self, entity_name: str, entity_id: str, details: Optional[Dict[str, Any]] = None):
        msg = f"{entity_name} with identifier '{entity_id}' was not found."
        super().__init__(message=msg, details={"entity": entity_name, "id": entity_id, **(details or {})})


class DeviceNotFoundError(EntityNotFoundError):
    error_code = "DEVICE_NOT_FOUND"

    def __init__(self, device_id: str):
        super().__init__("Device", device_id)


class LabNotFoundError(EntityNotFoundError):
    error_code = "LAB_NOT_FOUND"

    def __init__(self, lab_id: str):
        super().__init__("Lab", lab_id)


class SiteNotFoundError(EntityNotFoundError):
    error_code = "SITE_NOT_FOUND"

    def __init__(self, site_id: str):
        super().__init__("Site", site_id)


class OrgNotFoundError(EntityNotFoundError):
    error_code = "ORGANIZATION_NOT_FOUND"

    def __init__(self, org_id: str):
        super().__init__("Organization", org_id)


class UserNotFoundError(EntityNotFoundError):
    error_code = "USER_NOT_FOUND"

    def __init__(self, user_id: str):
        super().__init__("AdminUser", user_id)


class TokenNotFoundError(EntityNotFoundError):
    error_code = "TOKEN_NOT_FOUND"

    def __init__(self, token_id: str):
        super().__init__("EnrollmentToken", token_id)


class CommandNotFoundError(EntityNotFoundError):
    error_code = "COMMAND_NOT_FOUND"

    def __init__(self, command_id: str):
        super().__init__("Command", command_id)


# --- 401 Authentication Exceptions ---

class AuthenticationError(SystemRevampException):
    status_code = 401
    error_code = "AUTHENTICATION_FAILED"

    def __init__(self, message: str = "Authentication credentials were invalid or missing.", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details)


class InvalidCredentialsError(AuthenticationError):
    error_code = "INVALID_CREDENTIALS"

    def __init__(self, message: str = "Invalid email or password."):
        super().__init__(message=message)


class TokenExpiredError(AuthenticationError):
    error_code = "TOKEN_EXPIRED"

    def __init__(self, message: str = "The provided token has expired."):
        super().__init__(message=message)


class InvalidTokenError(AuthenticationError):
    error_code = "INVALID_TOKEN"

    def __init__(self, message: str = "The provided token is invalid, revoked, or malformed."):
        super().__init__(message=message)


class InvalidEnrollmentTokenError(AuthenticationError):
    error_code = "INVALID_ENROLLMENT_TOKEN"

    def __init__(self, message: str = "Invalid, expired, or exhausted enrollment token."):
        super().__init__(message=message)


class DeviceAuthenticationError(AuthenticationError):
    error_code = "DEVICE_AUTH_FAILED"

    def __init__(self, message: str = "Device authentication failed: invalid or revoked device token."):
        super().__init__(message=message)


class TwoFactorRequiredError(AuthenticationError):
    error_code = "TWO_FACTOR_REQUIRED"

    def __init__(self, message: str = "Two-factor authentication code required."):
        super().__init__(message=message, details={"requires_2fa": True})


# --- 403 Authorization Exceptions ---

class AuthorizationError(SystemRevampException):
    status_code = 403
    error_code = "PERMISSION_DENIED"

    def __init__(self, message: str = "You do not have permission to perform this action.", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details)


class InsufficientPermissionsError(AuthorizationError):
    error_code = "INSUFFICIENT_PERMISSIONS"

    def __init__(self, required_roles: list, current_role: Optional[str] = None):
        msg = f"Operation requires one of the following roles: {required_roles}. Your role: {current_role or 'Anonymous'}."
        super().__init__(message=msg, details={"required_roles": required_roles, "current_role": current_role})


class TenantAccessViolationError(AuthorizationError):
    error_code = "TENANT_ACCESS_VIOLATION"

    def __init__(self, message: str = "Access denied: the requested resource belongs to a different organization."):
        super().__init__(message=message)


# --- 400 Validation Exceptions ---

class ValidationError(SystemRevampException):
    status_code = 400
    error_code = "VALIDATION_ERROR"

    def __init__(self, message: str = "The request payload failed validation.", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details)


class InvalidCommandError(ValidationError):
    error_code = "INVALID_COMMAND_TYPE"

    def __init__(self, command_type: str, allowed_commands: list):
        msg = f"Command '{command_type}' is not recognized. Allowed commands: {allowed_commands}."
        super().__init__(message=msg, details={"command_type": command_type, "allowed": allowed_commands})


class CommandParameterError(ValidationError):
    error_code = "ILLEGAL_PARAMETER"

    def __init__(self, param_name: str, reason: str):
        msg = f"Parameter '{param_name}' is invalid: {reason}."
        super().__init__(message=msg, details={"parameter": param_name, "reason": reason})


class MalformedBundleError(ValidationError):
    error_code = "MALFORMED_INTELLIGENCE_BUNDLE"

    def __init__(self, reason: str):
        msg = f"Intelligence bundle is malformed: {reason}."
        super().__init__(message=msg, details={"reason": reason})


class InvalidPayloadError(ValidationError):
    error_code = "INVALID_REQUEST_BODY"

    def __init__(self, message: str = "Invalid request payload format.", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details)


# --- 409 Conflict Exceptions ---

class ConflictError(SystemRevampException):
    status_code = 409
    error_code = "CONFLICT"

    def __init__(self, message: str = "Resource conflict detected.", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details)


class ResourceAlreadyExistsError(ConflictError):
    error_code = "RESOURCE_ALREADY_EXISTS"

    def __init__(self, resource_type: str, identifier: str):
        msg = f"{resource_type} with identifier '{identifier}' already exists."
        super().__init__(message=msg, details={"resource_type": resource_type, "identifier": identifier})


# --- 429 Rate Limit Exceptions ---

class RateLimitExceededError(SystemRevampException):
    status_code = 429
    error_code = "RATE_LIMIT_EXCEEDED"

    def __init__(self, retry_after_seconds: int = 60, message: Optional[str] = None):
        msg = message or f"Rate limit exceeded. Please retry in {retry_after_seconds} seconds."
        super().__init__(message=msg, details={"retry_after_seconds": retry_after_seconds})


# --- 500 / 502 / 504 Infrastructure Exceptions ---

class DatabaseOperationError(SystemRevampException):
    status_code = 500
    error_code = "DATABASE_OPERATION_FAILED"

    def __init__(self, message: str = "A database operation failed unexpectedly.", details: Optional[Dict[str, Any]] = None):
        super().__init__(message=message, details=details)


class ExternalServiceError(SystemRevampException):
    status_code = 502
    error_code = "EXTERNAL_SERVICE_ERROR"

    def __init__(self, service_name: str, message: Optional[str] = None):
        msg = message or f"Communication with upstream service '{service_name}' failed."
        super().__init__(message=msg, details={"service": service_name})


class UpstreamConnectorTimeoutError(ExternalServiceError):
    status_code = 504
    error_code = "UPSTREAM_TIMEOUT"

    def __init__(self, service_name: str, timeout_seconds: float):
        msg = f"Timed out waiting for upstream connector '{service_name}' after {timeout_seconds}s."
        super().__init__(service_name=service_name, message=msg)
