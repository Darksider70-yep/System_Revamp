import hashlib
import hmac
import json
import logging
import time
from typing import Dict, Any, Tuple, Optional
import requests
from sqlalchemy.orm import Session
from server.app.models.models import WebhookSubscription

logger = logging.getLogger("system_revamp.webhooks")


def _is_url_safe_for_outbound(url: str) -> bool:
    import ipaddress
    import socket
    import urllib.parse
    from server.app.core.config import settings

    parsed = urllib.parse.urlparse(url)
    allowed_schemes = ("https",) if settings.ENV == "production" else ("https", "http")
    if parsed.scheme not in allowed_schemes or not parsed.hostname:
        return False
    if settings.ENV != "production" and parsed.hostname in ("localhost", "127.0.0.1", "::1"):
        return True
    try:
        for _, _, _, _, sockaddr in socket.getaddrinfo(parsed.hostname, parsed.port or (443 if parsed.scheme == "https" else 80)):
            ip = ipaddress.ip_address(sockaddr[0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_multicast or ip.is_reserved:
                return False
    except socket.gaierror:
        return settings.ENV != "production"
    return True


def compute_webhook_signature(payload_str: str, secret_key: str, timestamp: int) -> str:
    """Computes an enterprise HMAC-SHA256 signature over (timestamp.payload).
    Protects downstream SOC receivers against replay attacks and tampering."""
    signed_payload = f"{timestamp}.{payload_str}".encode("utf-8")
    sig = hmac.new(secret_key.encode("utf-8"), signed_payload, hashlib.sha256).hexdigest()
    return f"t={timestamp},v1={sig}"


def dispatch_event_to_webhooks(
    event_name: str,
    payload_data: Dict[str, Any],
    db: Session,
    timeout_seconds: int = 5,
) -> int:
    """Dispatches a signed webhook payload to all active subscriptions matching event_name."""
    subs = db.query(WebhookSubscription).filter(WebhookSubscription.is_active == True).all()
    dispatched_count = 0

    envelope = {
        "event": event_name,
        "dispatched_at": time.time(),
        "data": payload_data,
    }
    payload_str = json.dumps(envelope, separators=(",", ":"))
    ts = int(time.time())

    for sub in subs:
        # Check event subscription match
        try:
            subscribed_events = json.loads(sub.events_json)
        except Exception:
            subscribed_events = ["*"]

        if "*" not in subscribed_events and event_name not in subscribed_events:
            continue

        if not _is_url_safe_for_outbound(sub.target_url):
            logger.warning("Blocked SSRF-risk webhook dispatch for %s -> %s", sub.name, sub.target_url)
            continue

        signature_header = compute_webhook_signature(payload_str, sub.secret_key, ts)
        headers = {
            "Content-Type": "application/json",
            "User-Agent": "SystemRevamp-SecOps-Webhook/2.0",
            "X-SystemRevamp-Signature": signature_header,
            "X-SystemRevamp-Event": event_name,
        }

        delivered = False
        for attempt in range(3):
            try:
                resp = requests.post(
                    sub.target_url,
                    data=payload_str,
                    headers=headers,
                    timeout=timeout_seconds,
                )
                if resp.status_code < 500:
                    dispatched_count += 1
                    delivered = True
                    logger.info("Webhook %s dispatched to %s (Status: %d)", sub.name, sub.target_url, resp.status_code)
                    break
                logger.warning("Webhook %s attempt %d/3 got HTTP %d", sub.name, attempt + 1, resp.status_code)
            except Exception as e:
                logger.warning("Failed to dispatch webhook %s to %s (attempt %d/3): %s", sub.name, sub.target_url, attempt + 1, e)
            if attempt < 2:
                time.sleep(min(0.5 * (2 ** attempt), 2.0))
        if not delivered:
            logger.error("Webhook %s permanently failed delivery to %s after 3 attempts.", sub.name, sub.target_url)

    return dispatched_count


def send_test_ping(sub: WebhookSubscription, timeout_seconds: int = 5) -> Tuple[bool, str]:
    """Dispatches a test ping event to verify webhook receiver connectivity and HMAC validation."""
    ts = int(time.time())
    payload = {
        "event": "system.ping",
        "message": "System Revamp Enterprise Webhook Connectivity Test",
        "webhook_id": sub.id,
        "timestamp": ts,
    }
    payload_str = json.dumps(payload, separators=(",", ":"))
    signature = compute_webhook_signature(payload_str, sub.secret_key, ts)

    headers = {
        "Content-Type": "application/json",
        "User-Agent": "SystemRevamp-SecOps-Webhook/2.0",
        "X-SystemRevamp-Signature": signature,
        "X-SystemRevamp-Event": "system.ping",
    }

    if not _is_url_safe_for_outbound(sub.target_url):
        return False, "Blocked: webhook target_url failed outbound SSRF safety validation."

    try:
        resp = requests.post(sub.target_url, data=payload_str, headers=headers, timeout=timeout_seconds)
        if resp.status_code < 400:
            return True, f"Success: Receiver returned HTTP {resp.status_code}"
        return False, f"Receiver responded with HTTP {resp.status_code}: {resp.text[:100]}"
    except Exception as e:
        return False, f"Connection failed: {e}"
