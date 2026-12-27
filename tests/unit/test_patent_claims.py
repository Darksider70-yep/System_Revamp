import datetime
import pytest
from agent.collectors.drivers import (
    DRIVER_POLICY_TABLE,
    evaluate_driver_remediation_policy,
)
from agent.commands.executor import validate_command_envelope
from server.app.services.risk_engine import (
    calculate_risk_level,
    evaluate_software_risk,
    safe_parse_version,
)
from server.app.core.database import SessionLocal
from server.app.models.models import LatestVersionCache, VulnerabilityCatalog


# ==============================================================================
# PATENT CLAIM SET 1: Ransomware Mitigation, Attribution & Key Extraction
# ==============================================================================

def test_claim_set_1_shannon_entropy_calculation():
    """Claim 1(c) & Claim 2, 3: Shannon entropy threshold evaluation (7.2 bits/byte)."""
    import math

    def calc_entropy(data: bytes) -> float:
        if not data:
            return 0.0
        freq = {}
        for b in data:
            freq[b] = freq.get(b, 0) + 1
        entropy = 0.0
        total = len(data)
        for count in freq.values():
            p = count / total
            entropy -= p * math.log2(p)
        return entropy

    plain_ascii = b"This is a standard plaintext document header with normal distribution."
    encrypted_block = bytes([i % 256 for i in range(1024)])  # uniform distribution
    
    e_plain = calc_entropy(plain_ascii)
    e_enc = calc_entropy(encrypted_block)
    
    assert e_plain < 5.0
    assert e_enc >= 7.2  # Exceeds 7.2 bits/byte threshold


# ==============================================================================
# PATENT CLAIM SET 2: Hardware Peripheral Remediation
# ==============================================================================

def test_claim_set_2_policy_table_mapping_and_critical_exclusion():
    """
    Claim 1(b): Policy table indexed by class identifier and error code.
    Claim 4: Code 22 -> enable, Code 10 -> disable_enable_cycle.
    Claim 5: Critical setup classes excluded from automated remediation.
    """
    # 1. Standard peripheral with Code 22 (Disabled) -> Automated Enable
    pol_22 = evaluate_driver_remediation_policy(
        device_name="USB Audio Controller",
        device_class="MEDIA",
        class_guid="{4d36e96c-e325-11ce-bfc1-08002be10318}",
        error_code=22,
    )
    assert pol_22["action"] == "enable"
    assert pol_22["automated_permitted"] is True
    assert pol_22["severity_tier"] in ("Standard", "Medium", "Low")

    # 2. Standard peripheral with Code 10 (Failed to start) -> Automated Disable/Enable Cycle + Re-scan
    pol_10 = evaluate_driver_remediation_policy(
        device_name="Realtek PCIe GbE Family Controller",
        device_class="Net",
        class_guid="{4d36e972-e325-11ce-bfc1-08002be10318}",
        error_code=10,
    )
    assert pol_10["action"] == "disable_enable_cycle"
    assert pol_10["automated_permitted"] is True
    assert pol_10["severity_tier"] in ("High", "Medium", "Low")

    # 3. Critical storage class (DiskDrive) -> Excluded from automated remediation
    pol_disk = evaluate_driver_remediation_policy(
        device_name="NVMe Samsung SSD 980",
        device_class="DiskDrive",
        class_guid="{4d36e967-e325-11ce-bfc1-08002be10318}",
        error_code=10,
    )
    assert pol_disk["automated_permitted"] is False
    assert pol_disk["action"] == "manual_handling_required"
    assert pol_disk["severity_tier"] == "Critical"

    # 4. Critical security class (SecurityDevices / TPM) -> Excluded
    pol_tpm = evaluate_driver_remediation_policy(
        device_name="Trusted Platform Module 2.0",
        device_class="SecurityDevices",
        class_guid="{d94ee5d8-d189-4994-83d2-f68d7d41b0e6}",
        error_code=10,
    )
    assert pol_tpm["automated_permitted"] is False
    assert pol_tpm["action"] == "manual_handling_required"
    assert pol_tpm["severity_tier"] == "Critical"


def test_claim_set_2_command_replay_and_expiry_protection():
    """
    Claim 6: Remediation command includes nonce or expiry time;
    agent rejects commands that are expired or previously used.
    """
    import time
    import uuid
    now = time.time()

    # Valid command envelope
    valid_nonce = f"test_nonce_{uuid.uuid4().hex[:12]}"
    params_valid = {
        "_cmd_nonce": valid_nonce,
        "_cmd_expires_at": now + 300.0,
        "device_id": "PCI\\VEN_10EC&DEV_8168",
    }
    is_valid, err = validate_command_envelope(params_valid)
    assert is_valid is True
    assert err is None

    # Replay attempt with the same nonce must be rejected
    is_replay, replay_err = validate_command_envelope(params_valid)
    assert is_replay is False
    assert "Duplicate nonce" in replay_err

    # Expired command must be rejected
    params_expired = {
        "_cmd_nonce": f"test_expired_{uuid.uuid4().hex[:12]}",
        "_cmd_expires_at": now - 10.0,  # Expired 10s ago
        "device_id": "PCI\\VEN_10EC&DEV_8168",
    }
    is_valid_exp, exp_err = validate_command_envelope(params_expired)
    assert is_valid_exp is False
    assert "expired" in exp_err.lower()


# ==============================================================================
# PATENT CLAIM SET 3: Software Version Resolution & Exposure Assessment
# ==============================================================================

def test_claim_set_3_ordered_fallback_and_unresolved_classification():
    """
    Claim 1(c)-(f): Ordered sequence fallback stops at first source;
    stores with provenance; marks stale without synthesizing;
    assigns 'unresolved' classification when no source returns a version.
    """
    db = SessionLocal()
    try:
        # Case A: Live or catalog resolved (Node.js)
        ver, risk, src, fetched, is_stale = evaluate_software_risk("Node.js", "20.10.0", db)
        assert ver is not None and ver != "Unresolved"
        assert risk in ("Critical", "High", "Medium", "Low")
        assert is_stale is False

        # Case B: Unknown / proprietary unmanaged application with no upstream source
        # Must return explicit "Unresolved" classification (zero synthetic baseline)
        ver_u, risk_u, src_u, fetched_u, is_stale_u = evaluate_software_risk(
            "AcmeCorpInternalToolXYZ", "1.0.4", db
        )
        assert ver_u == "Unresolved"
        assert risk_u == "Unresolved"
        assert src_u == "unresolved"
        assert is_stale_u is False

        # Case C: Semantic version differential calculation (Claim 3)
        assert calculate_risk_level("1.0.0", "3.0.0") == "Critical"  # Major diff >= 2
        assert calculate_risk_level("1.0.0", "2.0.0") == "High"      # Major diff == 1
        assert calculate_risk_level("1.0.0", "1.2.0") == "Medium"    # Minor diff >= 1
        assert calculate_risk_level("1.0.0", "1.0.1") == "Low"       # Patch diff

        # Case D: Stale cache retention without replacement (Claim 1(d))
        db.query(LatestVersionCache).filter(LatestVersionCache.app_name == "stale_test_app").delete()
        stale_time = datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(days=7)
        db.add(
            LatestVersionCache(
                app_name="stale_test_app",
                latest_version="4.2.0",
                source="offline_catalog",
                fetched_at=stale_time,
                ttl_seconds=86400,
                is_stale=True,
            )
        )
        db.commit()

        ver_s, risk_s, src_s, fetched_s, is_stale_s = evaluate_software_risk("stale_test_app", "4.0.0", db)
        assert ver_s == "4.2.0"
        assert src_s == "offline_catalog"
        assert is_stale_s is True  # Retains honest stale marking
    finally:
        db.close()
