import os
import hashlib
import datetime
from pathlib import Path
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from server.app.core.config import settings, BASE_DIR
from server.app.core.database import init_db, SessionLocal
from server.app.models.models import Organization, Site, Lab, AdminUser, EnrollmentToken
from server.app.auth.password import hash_password
from server.app.api.auth_api import router as auth_router
from server.app.api.agent_api import router as agent_router
from server.app.api.admin_api import router as admin_router
from server.app.api.commands_api import router as commands_router
from server.app.api.threats_api import router as threats_router
from server.app.api.exposure_api import router as exposure_router
from server.app.api.offline_api import router as offline_router
from server.app.api.metrics_api import router as metrics_router
from server.app.api.scim_api import router as scim_router
from server.app.api.siem_api import router as siem_router
from server.app.api.logs_api import router as logs_router
from server.app.core.logging_config import setup_logging
from server.app.core.middleware import CorrelationIdMiddleware
from server.app.core.security_headers import SecurityHeadersMiddleware
from server.app.core.error_handlers import register_error_handlers

from contextlib import asynccontextmanager
import threading
import time as _time

def _telemetry_drain_loop(stop_event: threading.Event):
    from server.app.services.telemetry_bus import drain_telemetry_queue
    while not stop_event.is_set():
        db = SessionLocal()
        try:
            drain_telemetry_queue(db, max_events=25)
        except Exception as exc:
            print(f"[SERVER] Telemetry drain notice: {exc}")
        finally:
            db.close()
        stop_event.wait(2.0)

@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    seed_initial_admin()
    stop_event = threading.Event()
    worker = None
    from server.app.services.telemetry_bus import _redis_bus
    if settings.TELEMETRY_ASYNC_INGESTION and _redis_bus is not None:
        worker = threading.Thread(target=_telemetry_drain_loop, args=(stop_event,), daemon=True)
        worker.start()
    yield
    if worker is not None:
        stop_event.set()

# Initialize structured logging (supports JSON format and rotating file output)
setup_logging(
    level_name=settings.LOG_LEVEL,
    log_format=settings.LOG_FORMAT,
    log_file=settings.LOG_FILE,
)

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Enterprise Fleet Management Server for System Revamp",
    lifespan=lifespan,
)

# Global Enterprise Middleware (LIFO order: SecurityHeaders wraps outer-most)
app.add_middleware(CorrelationIdMiddleware)
app.add_middleware(SecurityHeadersMiddleware)

# Hardened CORS setup
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS if settings.ENV == "production" else ["*"],
    allow_credentials=True if settings.ENV == "production" else False,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allow_headers=["*"],
    expose_headers=["X-Request-ID", "X-Response-Time-Ms"],
)

# Register Enterprise Exception Handlers
register_error_handlers(app)

# Include Routers
app.include_router(auth_router)
app.include_router(agent_router)
app.include_router(admin_router)
app.include_router(commands_router)
app.include_router(threats_router)
app.include_router(exposure_router)
app.include_router(offline_router)
app.include_router(metrics_router)
app.include_router(scim_router)
app.include_router(siem_router)
app.include_router(logs_router)


def seed_initial_admin(admin_email=None, admin_password=None):
    db = SessionLocal()
    try:
        super_admin = db.query(AdminUser).filter(AdminUser.role == "SuperAdmin").first()
        if not super_admin:
            env_email = admin_email or os.getenv("ADMIN_EMAIL") or os.getenv("INITIAL_ADMIN_EMAIL")
            env_pass = admin_password or os.getenv("ADMIN_PASSWORD") or os.getenv("INITIAL_ADMIN_PASSWORD")

            if settings.ENV == "production" and not (env_email and env_pass):
                print("[SERVER] Production mode: No SuperAdmin exists. Complete initial setup via /api/v2/auth/setup")
                return

            email = env_email or "admin@systemrevamp.local"
            password = env_pass or "Admin@123456"

            # Create default Organization
            default_org = db.query(Organization).filter(Organization.name == "System Revamp University Lab").first()
            if not default_org:
                default_org = Organization(name="System Revamp University Lab")
                db.add(default_org)
                db.flush()

                # Default Site & Lab
                default_site = Site(org_id=default_org.id, name="Main Campus", location="Block A")
                db.add(default_site)
                db.flush()

                default_lab = Lab(site_id=default_site.id, name="Computer Lab 1", network_subnet="192.168.1.0/24")
                db.add(default_lab)
                db.flush()

            # Create initial SuperAdmin
            default_user = AdminUser(
                org_id=default_org.id,
                email=email,
                name="Fleet Administrator",
                password_hash=hash_password(password),
                role="SuperAdmin",
                is_active=True,
            )
            db.add(default_user)
            db.commit()
            if settings.ENV == "development":
                print(f"[SERVER] Development mode: Initial SuperAdmin ready ({email})")
            else:
                print(f"[SERVER] Initial SuperAdmin initialized for {email}")

        # Seed initial enrollment token ONLY in non-production environments
        if settings.ENV != "production":
            default_token_str = "srt_lab_deployment"
            token_hash = hashlib.sha256(default_token_str.encode("utf-8")).hexdigest()
            existing_token = db.query(EnrollmentToken).filter(EnrollmentToken.token_hash == token_hash).first()
            if not existing_token:
                default_org = db.query(Organization).first()
                default_lab = db.query(Lab).first()
                if default_org:
                    init_token = EnrollmentToken(
                        org_id=default_org.id,
                        lab_id=default_lab.id if default_lab else None,
                        token_hash=token_hash,
                        name="Default Lab Deployment Token (Dev Only)",
                        created_by="system",
                        expires_at=datetime.datetime.now(datetime.timezone.utc) + datetime.timedelta(days=365),
                        max_uses=1000,
                        used_count=0,
                        is_revoked=False,
                    )
                    db.add(init_token)
                    db.commit()
                    print("[SERVER] Development mode: Default deployment token initialized: srt_lab_deployment")
    except Exception as e:
        db.rollback()
        print(f"[SERVER] Error during seeding: {e}")
    finally:
        db.close()




@app.get("/")
def root():
    return {
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "status": "online",
        "docs_url": "/docs",
    }


@app.get("/install-agent.ps1")
@app.get("/installer/windows/install-agent.ps1")
def get_windows_installer():
    script_path = BASE_DIR / "installer" / "windows" / "install-agent.ps1"
    if script_path.exists():
        return FileResponse(script_path, media_type="text/plain")
    raise HTTPException(status_code=404, detail="Installer script not found")


if __name__ == "__main__":
    uvicorn.run(
        "server.main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=True if settings.ENV == "development" else False,
    )
