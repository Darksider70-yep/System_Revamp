import json
import logging
import sys
from contextvars import ContextVar
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Optional

# Context variable to hold the correlation ID per async task / request
request_id_ctx: ContextVar[Optional[str]] = ContextVar("request_id_ctx", default=None)


class StructuredLogFormatter(logging.Formatter):
    """
    Enterprise-grade formatter that includes the active correlation / request ID
    and formats timestamps in ISO-8601 format.
    """

    def format(self, record: logging.LogRecord) -> str:
        req_id = request_id_ctx.get() or "-"
        record.request_id = req_id
        return super().format(record)


class JsonLogFormatter(logging.Formatter):
    """Structured JSON formatter for Docker / ELK / Loki / SIEM log collectors."""

    def format(self, record: logging.LogRecord) -> str:
        payload = {
            "timestamp": self.formatTime(record, datefmt="%Y-%m-%dT%H:%M:%S%z"),
            "level": record.levelname,
            "logger": record.name,
            "request_id": request_id_ctx.get() or "-",
            "message": record.getMessage(),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def setup_logging(
    level_name: str = "INFO",
    log_format: str = "text",
    log_file: Optional[str] = None,
) -> logging.Logger:
    """Configures root and application loggers with optional JSON and rotating file output."""
    level = getattr(logging, str(level_name).upper(), logging.INFO)

    if str(log_format).lower() == "json":
        formatter: logging.Formatter = JsonLogFormatter()
    else:
        log_format_str = "%(asctime)s [%(levelname)s] [req:%(request_id)s] [%(name)s]: %(message)s"
        formatter = StructuredLogFormatter(fmt=log_format_str, datefmt="%Y-%m-%dT%H:%M:%S%z")

    stream_handler = logging.StreamHandler(sys.stdout)
    stream_handler.setFormatter(formatter)
    stream_handler.setLevel(level)

    root_logger = logging.getLogger()
    if not root_logger.handlers:
        root_logger.addHandler(stream_handler)
    else:
        root_logger.handlers[0] = stream_handler
    root_logger.setLevel(level)

    if log_file:
        has_file_handler = any(
            isinstance(h, RotatingFileHandler) for h in root_logger.handlers
        )
        if not has_file_handler:
            try:
                log_path = Path(log_file)
                log_path.parent.mkdir(parents=True, exist_ok=True)
                file_handler = RotatingFileHandler(
                    str(log_path),
                    maxBytes=10 * 1024 * 1024,
                    backupCount=5,
                    encoding="utf-8",
                )
                file_handler.setFormatter(formatter)
                file_handler.setLevel(level)
                root_logger.addHandler(file_handler)
            except OSError:
                pass

    logger = logging.getLogger("systemrevamp")
    logger.setLevel(level)
    return logger


logger = logging.getLogger("systemrevamp")
