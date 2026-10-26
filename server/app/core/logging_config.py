import logging
import sys
from contextvars import ContextVar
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


def setup_logging(level_name: str = "INFO") -> logging.Logger:
    """Configures root and application loggers with structured output."""
    level = getattr(logging, level_name.upper(), logging.INFO)

    log_format = "%(asctime)s [%(levelname)s] [req:%(request_id)s] [%(name)s]: %(message)s"
    formatter = StructuredLogFormatter(fmt=log_format, datefmt="%Y-%m-%dT%H:%M:%S%z")

    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(formatter)
    handler.setLevel(level)

    root_logger = logging.getLogger()
    # Avoid duplicate handlers if setup_logging is called multiple times
    if not root_logger.handlers:
        root_logger.addHandler(handler)
    else:
        root_logger.handlers[0] = handler
    root_logger.setLevel(level)

    logger = logging.getLogger("systemrevamp")
    logger.setLevel(level)
    return logger


logger = logging.getLogger("systemrevamp")
