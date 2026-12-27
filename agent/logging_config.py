import logging
import os
from logging.handlers import RotatingFileHandler
from pathlib import Path
from agent.config import AGENT_DATA_DIR

AGENT_LOG_DIR = AGENT_DATA_DIR / "logs"
AGENT_LOG_FILE = AGENT_LOG_DIR / "agent.log"


def setup_agent_logging(level_name: str = None) -> logging.Logger:
    """Configures rotating file and console logging for the System Revamp endpoint agent."""
    level_str = (level_name or os.getenv("SR_AGENT_LOG_LEVEL", "INFO")).upper()
    level = getattr(logging, level_str, logging.INFO)

    logger = logging.getLogger("systemrevamp.agent")
    logger.setLevel(level)

    fmt = logging.Formatter(
        "%(asctime)s [%(levelname)s] [%(name)s]: %(message)s",
        datefmt="%Y-%m-%dT%H:%M:%S%z",
    )

    has_file_handler = any(
        isinstance(h, RotatingFileHandler) for h in logger.handlers
    )
    if not has_file_handler:
        try:
            AGENT_LOG_DIR.mkdir(parents=True, exist_ok=True)
            file_handler = RotatingFileHandler(
                str(AGENT_LOG_FILE),
                maxBytes=5 * 1024 * 1024,
                backupCount=3,
                encoding="utf-8",
            )
            file_handler.setFormatter(fmt)
            file_handler.setLevel(level)
            logger.addHandler(file_handler)
        except OSError:
            pass

    if not any(isinstance(h, logging.StreamHandler) and not isinstance(h, RotatingFileHandler) for h in logger.handlers):
        stream_handler = logging.StreamHandler()
        stream_handler.setFormatter(fmt)
        stream_handler.setLevel(level)
        logger.addHandler(stream_handler)

    return logger
