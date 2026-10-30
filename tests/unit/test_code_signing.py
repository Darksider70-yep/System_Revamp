import os
import platform
from pathlib import Path
import pytest

from agent.security.hardening import verify_authenticode_signature


def test_code_signing_script_exists():
    script_path = Path(__file__).resolve().parents[2] / "scripts" / "sign_binaries.ps1"
    assert script_path.exists(), "Code signing script scripts/sign_binaries.ps1 must exist"
    content = script_path.read_text(encoding="utf-8")
    assert "Set-AuthenticodeSignature" in content
    assert "SHA256" in content


def test_authenticode_signature_verification_on_signed_binary():
    if platform.system() != "Windows":
        pytest.skip("Authenticode verification is Windows specific")

    bin_path = Path(__file__).resolve().parents[2] / "agent" / "bin" / "canary-guard.exe"
    if not bin_path.exists():
        pytest.skip("canary-guard.exe binary not found")

    sig = verify_authenticode_signature(str(bin_path))
    assert isinstance(sig, dict)
    assert "status" in sig
    assert "signer" in sig
    # Binary signed with enterprise code signing certificate
    assert sig["signer"] is not None
    assert len(sig["signer"]) > 0


def test_unsigned_file_authenticode_verification():
    if platform.system() != "Windows":
        pytest.skip("Authenticode verification is Windows specific")

    # Python source files are not PE binaries, so Authenticode returns NotSigned
    py_path = Path(__file__).resolve()
    sig = verify_authenticode_signature(str(py_path))
    assert isinstance(sig, dict)
    assert sig["signer"] is None or sig["status"] in ("NotSigned", "Unknown")

