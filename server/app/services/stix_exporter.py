import datetime
import uuid
from typing import Dict, Any, List, Optional
from server.app.models.models import SecurityIncident, ThreatReputation


def _generate_stix_id(type_name: str) -> str:
    return f"{type_name}--{uuid.uuid4()}"


def _format_stix_timestamp(dt: Optional[datetime.datetime]) -> str:
    if not dt:
        dt = datetime.datetime.now(datetime.timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=datetime.timezone.utc)
    return dt.strftime("%Y-%m-%dT%H:%M:%S.%fZ")


def export_incidents_to_stix_bundle(
    incidents: List[SecurityIncident],
    reputations: Optional[List[ThreatReputation]] = None,
) -> Dict[str, Any]:
    """Generates an OASIS STIX 2.1 compliant Threat Intelligence Bundle.
    Exportable for US-CERT/CISA, MISP, OpenCTI, and ISAC cyber threat feeds."""
    bundle_id = _generate_stix_id("bundle")
    objects = []

    # 1. Identity SDO (Producer)
    identity_id = _generate_stix_id("identity")
    identity_obj = {
        "type": "identity",
        "spec_version": "2.1",
        "id": identity_id,
        "name": "System Revamp Endpoint Defense",
        "identity_class": "system",
        "sectors": ["cybersecurity", "education", "commercial"],
        "created": _format_stix_timestamp(None),
        "modified": _format_stix_timestamp(None),
    }
    objects.append(identity_obj)

    # 2. Convert Security Incidents (Canary Breaches & Ransomware Entropy Bursts)
    for inc in incidents:
        now_str = _format_stix_timestamp(inc.created_at)

        # Build STIX indicator pattern
        patterns = []
        if inc.culprit_process_name:
            clean_proc = inc.culprit_process_name.replace("'", "\\'")
            patterns.append(f"process:name = '{clean_proc}'")
        if inc.decoy_file:
            clean_file = inc.decoy_file.replace("'", "\\'")
            patterns.append(f"file:name = '{clean_file}'")

        if not patterns:
            patterns.append("file:name = 'canary_trap'")

        stix_pattern = f"[{' AND '.join(patterns)}]"

        indicator_id = _generate_stix_id("indicator")
        indicator_obj = {
            "type": "indicator",
            "spec_version": "2.1",
            "id": indicator_id,
            "created_by_ref": identity_id,
            "created": now_str,
            "modified": now_str,
            "name": f"Honeypot Tripwire: {inc.title}",
            "description": f"Incident {inc.id}: {inc.description} (Shannon Entropy: {inc.entropy:.2f})",
            "indicator_types": ["malicious-activity", "anomalous-activity"],
            "pattern": stix_pattern,
            "pattern_type": "stix",
            "valid_from": now_str,
            "confidence": 95 if inc.entropy > 7.20 else 85,
        }
        objects.append(indicator_obj)

        # Malware SDO
        malware_id = _generate_stix_id("malware")
        malware_obj = {
            "type": "malware",
            "spec_version": "2.1",
            "id": malware_id,
            "created_by_ref": identity_id,
            "created": now_str,
            "modified": now_str,
            "name": inc.culprit_process_name or "Ransomware Suspect",
            "is_family": False,
            "malware_types": ["ransomware"],
            "description": f"Compromised honeypot canary trap with Shannon entropy {inc.entropy:.2f}.",
            "capabilities": ["encrypts-files", "deletes-files"],
        }
        objects.append(malware_obj)

        # Relationship SDO (Indicator -> Indicates -> Malware)
        relationship_id = _generate_stix_id("relationship")
        rel_obj = {
            "type": "relationship",
            "spec_version": "2.1",
            "id": relationship_id,
            "created_by_ref": identity_id,
            "created": now_str,
            "modified": now_str,
            "relationship_type": "indicates",
            "source_ref": indicator_id,
            "target_ref": malware_id,
        }
        objects.append(rel_obj)

    # 3. Convert Flagged SHA-256 Threat Reputations
    if reputations:
        for rep in reputations:
            if rep.vt_status in ["Malicious", "Suspicious"]:
                now_str = _format_stix_timestamp(rep.last_checked_at)
                rep_indicator_id = _generate_stix_id("indicator")
                rep_obj = {
                    "type": "indicator",
                    "spec_version": "2.1",
                    "id": rep_indicator_id,
                    "created_by_ref": identity_id,
                    "created": now_str,
                    "modified": now_str,
                    "name": f"Malicious Binary Hash ({rep.vt_status})",
                    "description": f"VirusTotal score {rep.positives_count}/{rep.total_engines} engines positive.",
                    "indicator_types": ["malicious-activity"],
                    "pattern": f"[file:hashes.'SHA-256' = '{rep.sha256.lower()}']",
                    "pattern_type": "stix",
                    "valid_from": now_str,
                    "confidence": int(min(100, max(60, (rep.positives_count / max(1, rep.total_engines)) * 100))),
                }
                objects.append(rep_obj)

    return {
        "type": "bundle",
        "id": bundle_id,
        "objects": objects,
    }
