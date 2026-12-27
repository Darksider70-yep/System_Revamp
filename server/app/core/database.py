import datetime
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from server.app.core.config import settings

Base = declarative_base()

def _build_engine(url: str, is_read_only: bool = False):
    connect_args = {}
    engine_kwargs = {}
    if url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        engine_kwargs["pool_pre_ping"] = False
    else:
        # Enterprise PostgreSQL / PgBouncer pool settings
        engine_kwargs["pool_size"] = settings.DATABASE_POOL_SIZE
        engine_kwargs["max_overflow"] = settings.DATABASE_MAX_OVERFLOW
        engine_kwargs["pool_recycle"] = settings.DATABASE_POOL_RECYCLE
        engine_kwargs["pool_pre_ping"] = True

    return create_engine(url, connect_args=connect_args, **engine_kwargs)


# Primary Write Engine
engine = _build_engine(settings.DATABASE_URL)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Read-Replica Engine (Defaults to primary engine if replica URL is not configured)
read_engine = (
    _build_engine(settings.DATABASE_READ_REPLICA_URL, is_read_only=True)
    if settings.DATABASE_READ_REPLICA_URL
    else engine
)
ReadSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=read_engine)


def set_database_url(url: str):
    """Reconfigure database engine and SessionLocal binding (e.g. for isolated test suites)."""
    global engine, read_engine, SessionLocal, ReadSessionLocal
    engine = _build_engine(url)
    read_engine = engine
    SessionLocal.configure(bind=engine)
    ReadSessionLocal.configure(bind=read_engine)


def get_db():
    """Primary database session for write transactions and critical reads."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def get_read_db():
    """High-throughput read-replica database session with automatic fallback to primary if replica fails."""
    db = ReadSessionLocal()
    try:
        if read_engine is not engine:
            db.execute(text("SELECT 1"))
    except Exception:
        db.close()
        db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


from sqlalchemy import inspect, text


def _sync_database_columns():
    """Ensure newly added columns are present in existing database tables across SQLite and PostgreSQL."""
    try:
        inspector = inspect(engine)
        is_postgres = not settings.DATABASE_URL.startswith("sqlite")
        target_columns = {
            "devices": [
                ("group_id", "VARCHAR(36)"),
                ("device_public_key", "TEXT"),
                ("tpm_attested", "BOOLEAN DEFAULT FALSE" if is_postgres else "BOOLEAN DEFAULT 0"),
            ],
            "admin_users": [
                ("sso_provider", "VARCHAR(64)"),
                ("sso_sub", "VARCHAR(255)"),
                ("scim_external_id", "VARCHAR(255)"),
            ],
            "device_software": [
                ("is_package_managed", "BOOLEAN DEFAULT FALSE" if is_postgres else "BOOLEAN DEFAULT 0"),
                ("version_source", "VARCHAR(64) DEFAULT 'unknown'"),
                ("version_fetched_at", "TIMESTAMP" if is_postgres else "DATETIME"),
                ("is_stale", "BOOLEAN DEFAULT FALSE" if is_postgres else "BOOLEAN DEFAULT 0"),
            ],
            "device_drivers": [
                ("device_class_guid", "VARCHAR(128) DEFAULT ''"),
                ("source", "VARCHAR(64) DEFAULT 'pnp_entity'"),
                ("is_stale", "BOOLEAN DEFAULT FALSE" if is_postgres else "BOOLEAN DEFAULT 0"),
            ],
            "threat_reputations": [
                ("source", "VARCHAR(64) DEFAULT 'virustotal'"),
                ("is_stale", "BOOLEAN DEFAULT FALSE" if is_postgres else "BOOLEAN DEFAULT 0"),
            ],
            "vulnerability_catalog": [
                ("cve_source", "VARCHAR(64) DEFAULT 'osv'"),
                ("cve_fetched_at", "TIMESTAMP" if is_postgres else "DATETIME"),
            ],
        }

        existing_tables = set(inspector.get_table_names())
        with engine.connect() as conn:
            for table, cols in target_columns.items():
                if table not in existing_tables:
                    continue
                existing_cols = {c["name"] for c in inspector.get_columns(table)}
                for col_name, col_def in cols:
                    if col_name not in existing_cols:
                        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col_name} {col_def}"))
            conn.commit()
    except Exception as e:
        print(f"[DB] Database column sync notice: {e}")


def init_db():
    Base.metadata.create_all(bind=engine)
    _sync_database_columns()
