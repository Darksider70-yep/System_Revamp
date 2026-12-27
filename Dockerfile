# ==============================================================================
# System Revamp v2.0 - High-Performance Production Container
# Multi-stage build for minimal surface area, hardened security, and fast boot
# ==============================================================================

# Stage 1: Build & Wheel Compiler
FROM python:3.13-slim AS builder

WORKDIR /build

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Create virtual environment
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

COPY requirements.txt .

# Install production dependencies (psycopg, orjson, fastapi, uvicorn, sqlalchemy, etc.)
RUN pip install --upgrade pip && \
    pip install -r requirements.txt

# Stage 2: Distroless/Slim Production Runner
FROM python:3.13-slim AS runner

WORKDIR /app

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    APP_ENV=production \
    SERVER_PORT=8000

# Install runtime PostgreSQL client library
RUN apt-get update && apt-get install -y --no-install-recommends \
    libpq5 \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Copy pre-built virtual environment from builder
COPY --from=builder /opt/venv /opt/venv

# Create unprivileged application user
RUN groupadd -g 10001 appgroup && \
    useradd -u 10001 -g appgroup -s /bin/false -M appuser

# Copy application sources and deployment installers
COPY server/ /app/server/
COPY installer/ /app/installer/
COPY requirements.txt /app/

# Create runtime state, log, and storage directories with correct permissions
RUN mkdir -p /app/server_data/logs /app/installer && \
    chown -R appuser:appgroup /app

USER appuser

EXPOSE 8000

# Healthcheck targeting the dedicated readiness probe
HEALTHCHECK --interval=10s --timeout=5s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:8000/readyz || exit 1

# Production high-concurrency ASGI entrypoint
CMD ["uvicorn", "server.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "4", "--proxy-headers", "--forwarded-allow-ips", "*"]

