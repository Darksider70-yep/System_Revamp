import json
import logging
import sqlite3
import time
from pathlib import Path
from typing import Dict, Any, List, Optional
import requests

from agent.config import QUEUE_DB_PATH, agent_config

logger = logging.getLogger("systemrevamp.agent.queue")
MAX_QUEUE_ATTEMPTS = 25


def _get_connection() -> sqlite3.Connection:
    QUEUE_DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(QUEUE_DB_PATH), timeout=10.0)
    conn.execute("PRAGMA journal_mode = WAL")
    return conn


def init_queue_db():
    """Initializes queue and dead-letter tables with indices."""
    try:
        with _get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS pending_reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    report_type TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    attempts INTEGER DEFAULT 0,
                    last_attempt REAL DEFAULT 0,
                    created_at REAL NOT NULL
                )
            """)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS dead_letter_reports (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    report_type TEXT NOT NULL,
                    payload_json TEXT NOT NULL,
                    attempts INTEGER,
                    failed_at REAL NOT NULL,
                    reason TEXT
                )
            """)
            cursor.execute("CREATE INDEX IF NOT EXISTS idx_pending_created ON pending_reports(created_at)")
            conn.commit()
    except Exception as e:
        logger.error(f"Failed to initialize agent offline queue database: {e}")


init_queue_db()


def enqueue_report(report_type: str, payload: Dict[str, Any]) -> bool:
    """Safely enqueues a telemetry or event report for offline transmission."""
    try:
        serialized = json.dumps(payload)
    except (TypeError, ValueError) as e:
        logger.error(f"Cannot enqueue report: Payload serialization failed: {e}")
        return False

    try:
        with _get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO pending_reports (report_type, payload_json, created_at) VALUES (?, ?, ?)",
                (report_type, serialized, time.time()),
            )
            conn.commit()
            return True
    except sqlite3.Error as e:
        logger.error(f"Database error enqueuing report of type '{report_type}': {e}")
        return False


def flush_queue() -> int:
    """
    Attempts to flush buffered offline reports to the central server with exponential backoff.
    Items exceeding MAX_QUEUE_ATTEMPTS are migrated to the dead-letter queue.
    """
    if not agent_config.is_enrolled():
        return 0

    try:
        with _get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, report_type, payload_json, attempts, last_attempt FROM pending_reports ORDER BY id ASC"
            )
            rows = cursor.fetchall()
    except sqlite3.Error as e:
        logger.error(f"Failed to query offline report queue: {e}")
        return 0

    if not rows:
        return 0

    flushed_count = 0
    now = time.time()
    headers = {
        "X-Device-Token": agent_config.device_token,
        "Content-Type": "application/json",
    }

    for row_id, report_type, payload_json, attempts, last_attempt in rows:
        # Check for poison pill / dead letter threshold
        if attempts >= MAX_QUEUE_ATTEMPTS:
            try:
                with _get_connection() as conn:
                    cursor = conn.cursor()
                    cursor.execute(
                        "INSERT INTO dead_letter_reports (report_type, payload_json, attempts, failed_at, reason) VALUES (?, ?, ?, ?, ?)",
                        (report_type, payload_json, attempts, now, f"Exceeded max attempts ({MAX_QUEUE_ATTEMPTS})"),
                    )
                    cursor.execute("DELETE FROM pending_reports WHERE id = ?", (row_id,))
                    conn.commit()
                    logger.warning(f"Report ID {row_id} moved to dead-letter queue after {attempts} attempts.")
            except Exception as e:
                logger.error(f"Error archiving dead letter report {row_id}: {e}")
            continue

        # Calculate backoff delay: 5s, 10s, 20s, 40s... max 300s
        backoff = min(5 * (2 ** attempts), 300)
        if now - last_attempt < backoff:
            continue

        endpoint = f"{agent_config.server_url}/api/v2/agent/{report_type}"
        try:
            resp = requests.post(endpoint, data=payload_json, headers=headers, timeout=10)
            with _get_connection() as conn:
                cursor = conn.cursor()
                if resp.status_code == 200:
                    cursor.execute("DELETE FROM pending_reports WHERE id = ?", (row_id,))
                    conn.commit()
                    flushed_count += 1
                else:
                    cursor.execute(
                        "UPDATE pending_reports SET attempts = attempts + 1, last_attempt = ? WHERE id = ?",
                        (now, row_id),
                    )
                    conn.commit()
                    logger.debug(f"Queue item {row_id} delivery failed with HTTP {resp.status_code}. Backing off.")
        except requests.RequestException as e:
            try:
                with _get_connection() as conn:
                    cursor = conn.cursor()
                    cursor.execute(
                        "UPDATE pending_reports SET attempts = attempts + 1, last_attempt = ? WHERE id = ?",
                        (now, row_id),
                    )
                    conn.commit()
            except sqlite3.Error as db_err:
                logger.debug("Database error updating retry attempts for row %s: %s", row_id, db_err)
            logger.debug(f"Queue item {row_id} connection exception: {e}")

    return flushed_count


def get_pending_count() -> int:
    """Returns number of reports pending transmission."""
    try:
        with _get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM pending_reports")
            return cursor.fetchone()[0]
    except Exception:
        return 0


def replay_dead_letter_queue(limit: int = 50) -> int:
    """Moves exhausted dead-letter reports back into pending_reports for retry after recovery."""
    replayed = 0
    try:
        with _get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute(
                "SELECT id, report_type, payload_json FROM dead_letter_reports ORDER BY id ASC LIMIT ?",
                (limit,),
            )
            rows = cursor.fetchall()
            now = time.time()
            for row_id, report_type, payload_json in rows:
                cursor.execute(
                    "INSERT INTO pending_reports (report_type, payload_json, attempts, last_attempt, created_at) VALUES (?, ?, 0, 0, ?)",
                    (report_type, payload_json, now),
                )
                cursor.execute("DELETE FROM dead_letter_reports WHERE id = ?", (row_id,))
                replayed += 1
            conn.commit()
    except sqlite3.Error as e:
        logger.error(f"Error replaying dead-letter queue: {e}")
    return replayed


def get_dead_letter_count() -> int:
    """Returns number of exhausted dead-letter reports."""
    try:
        with _get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM dead_letter_reports")
            return cursor.fetchone()[0]
    except Exception:
        return 0
