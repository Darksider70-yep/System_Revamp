import hashlib
import re
from typing import Tuple
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

_ph = PasswordHasher()


def hash_password(plain_password: str) -> str:
    return _ph.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return _ph.verify(hashed_password, plain_password)
    except VerifyMismatchError:
        return False
    except Exception:
        # Fallback for SHA256 hashed test users if needed
        sha = hashlib.sha256(plain_password.encode()).hexdigest()
        return sha == hashed_password


def hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def validate_password_complexity(password: str) -> Tuple[bool, str]:
    """
    Enterprise password policy validation:
    - Minimum 8 characters
    - At least one uppercase letter
    - At least one lowercase letter
    - At least one digit or special character
    - Rejects common trivial passwords
    """
    if len(password) < 8:
        return False, "Password must be at least 8 characters long."
    if not re.search(r"[A-Z]", password):
        return False, "Password must contain at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return False, "Password must contain at least one lowercase letter."
    if not re.search(r"[\d\W_]", password):
        return False, "Password must contain at least one digit or special character."

    trivial_passwords = {"password", "12345678", "admin123", "administrator", "systemrevamp"}
    if password.lower() in trivial_passwords:
        return False, "Password is too common or easily guessable."

    return True, "Password meets complexity requirements."
