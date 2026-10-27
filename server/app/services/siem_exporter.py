import datetime
from typing import Dict, Any, Optional
from server.app.models.models import SecurityIncident


def format_cef_event(
    incident: SecurityIncident,
    device_hostname: str = "unknown-endpoint",
    ip_address: str = "127.0.0.1",
) -> str:
    """Formats a SecurityIncident into ArcSight Common Event Format (CEF:0).
    Standardized for Splunk, Micro Focus ArcSight, IBM QRadar, and Microsoft Sentinel."""
    # CEF Severity: 0-10 integer
    severity_map = {
        "CRITICAL": 10,
        "HIGH": 8,
        "MEDIUM": 5,
        "LOW": 2,
    }
    cef_severity = severity_map.get(str(incident.severity).upper(), 7)

    device_vendor = "System Revamp"
    device_product = "Enterprise Endpoint Defense"
    device_version = "2.0.0"
    device_event_class_id = str(incident.incident_type).upper()
    name = incident.title.replace("|", "\\|")

    # Extension key-value pairs
    extensions = [
        f"src={ip_address}",
        f"dhost={device_hostname}",
        f"cs1={incident.culprit_process_name or 'unknown'}",
        "cs1Label=CulpritProcess",
        f"cn1={incident.culprit_pid or 0}",
        "cn1Label=CulpritPID",
        f"cf1={incident.entropy:.2f}",
        "cf1Label=ShannonEntropy",
        f"filePath={incident.decoy_file or 'unknown'}",
        f"act={'contained' if incident.is_contained else 'alert_only'}",
        f"msg={incident.description.replace('=', '\\=').replace('|', '\\|')}",
        f"externalId={incident.id}",
    ]

    extension_str = " ".join(extensions)
    cef_line = f"CEF:0|{device_vendor}|{device_product}|{device_version}|{device_event_class_id}|{name}|{cef_severity}|{extension_str}"
    return cef_line


def format_rfc5424_syslog(
    incident: SecurityIncident,
    device_hostname: str = "unknown-endpoint",
    app_name: str = "SystemRevamp",
) -> str:
    """Formats a SecurityIncident into RFC-5424 Structured Syslog format.
    Priority 134 corresponds to Facility 16 (local0) + Severity 6 (Informational) or Facility 4 (auth) + Severity 2 (Critical)."""
    pri = 130 if incident.severity == "CRITICAL" else 134
    version = 1
    ts = (
        incident.created_at.replace(tzinfo=datetime.timezone.utc).isoformat()
        if incident.created_at
        else datetime.datetime.now(datetime.timezone.utc).isoformat()
    )
    procid = incident.culprit_pid or 0
    msgid = incident.id[:8]

    # Structured Data element (SD-ELEMENT)
    sd_id = "threatIntel@41123"
    sd_params = (
        f'incidentId="{incident.id}" '
        f'type="{incident.incident_type}" '
        f'severity="{incident.severity}" '
        f'entropy="{incident.entropy:.2f}" '
        f'process="{incident.culprit_process_name or ""}" '
        f'contained="{str(incident.is_contained).lower()}"'
    )
    sd_element = f"[{sd_id} {sd_params}]"

    msg = f"{incident.title} - {incident.description}"
    syslog_msg = f"<{pri}>{version} {ts} {device_hostname} {app_name} {procid} {msgid} {sd_element} {msg}"
    return syslog_msg


def format_splunk_hec_event(
    incident: SecurityIncident,
    device_hostname: str = "unknown-endpoint",
) -> Dict[str, Any]:
    """Formats a SecurityIncident for ingestion via the Splunk HTTP Event Collector (HEC) REST API."""
    ts = (
        incident.created_at.timestamp()
        if incident.created_at
        else datetime.datetime.now(datetime.timezone.utc).timestamp()
    )

    return {
        "time": ts,
        "host": device_hostname,
        "source": "systemrevamp:endpoint:canary",
        "sourcetype": "systemrevamp:threat:incident",
        "event": {
            "incident_id": incident.id,
            "device_id": incident.device_id,
            "incident_type": incident.incident_type,
            "severity": incident.severity,
            "title": incident.title,
            "description": incident.description,
            "culprit_process_name": incident.culprit_process_name,
            "culprit_pid": incident.culprit_pid,
            "shannon_entropy": incident.entropy,
            "decoy_file": incident.decoy_file,
            "is_contained": incident.is_contained,
            "detection_engine": "Rust Canary Guard / Crumble Wall",
        },
    }
