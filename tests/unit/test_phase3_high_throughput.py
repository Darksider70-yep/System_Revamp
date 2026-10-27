import time
import pytest
from sqlalchemy.orm import Session

from server.app.core.database import SessionLocal, get_read_db, read_engine
from server.app.models.models import Device, Organization, Site, Lab
from server.app.services.presence_cache import (
    record_heartbeat,
    is_device_online,
    get_device_presence,
    flush_dirty_presence_to_db,
)
from server.app.services.telemetry_bus import (
    publish_telemetry_event,
    process_telemetry_event,
    drain_telemetry_queue,
)


@pytest.fixture
def test_device(db: Session = None):
    session = SessionLocal()
    org = session.query(Organization).first()
    if not org:
        org = Organization(name="Test Org High Throughput")
        session.add(org)
        session.flush()

    site = session.query(Site).filter(Site.org_id == org.id).first()
    if not site:
        site = Site(org_id=org.id, name="Test Site")
        session.add(site)
        session.flush()

    lab = session.query(Lab).filter(Lab.site_id == site.id).first()
    if not lab:
        lab = Lab(site_id=site.id, name="Test Lab")
        session.add(lab)
        session.flush()

    dev = Device(
        lab_id=lab.id,
        hostname="WORKSTATION-SCALE-001",
        os_name="Windows 11 Enterprise",
        os_version="23H2",
        ip_address="192.168.10.100",
        device_token_hash="mock_hash_for_scale_test",
        is_enrolled=True,
        is_online=False,
    )
    session.add(dev)
    session.commit()
    dev_id = dev.id
    session.close()

    yield dev_id

    # Cleanup
    clean_session = SessionLocal()
    clean_dev = clean_session.query(Device).filter(Device.id == dev_id).first()
    if clean_dev:
        clean_session.delete(clean_dev)
        clean_session.commit()
    clean_session.close()


def test_presence_cache_recording_and_fast_lookup(test_device):
    dev_id = test_device

    # 1. Initially online status should be false
    assert is_device_online(dev_id) is False

    # 2. Record sub-millisecond heartbeat
    record_heartbeat(
        device_id=dev_id,
        ip_address="10.0.50.25",
        uptime_seconds=3600,
        disk_free_gb=128.5,
    )

    # 3. Presence cache lookup must be True instantly in <1ms
    start = time.perf_counter()
    online = is_device_online(dev_id)
    duration = time.perf_counter() - start

    assert online is True
    assert duration < 0.05  # Faster than 50ms (typically <0.5ms)

    cached_data = get_device_presence(dev_id)
    assert cached_data is not None
    assert cached_data["ip_address"] == "10.0.50.25"
    assert cached_data["uptime_seconds"] == 3600
    assert cached_data["disk_free_gb"] == 128.5


def test_presence_cache_batch_flushing_to_db(test_device):
    dev_id = test_device
    session = SessionLocal()

    # Record presence
    record_heartbeat(
        device_id=dev_id,
        ip_address="172.16.0.99",
        uptime_seconds=7200,
        disk_free_gb=256.0,
    )

    # Batch flush dirty presence buffer to database
    flushed = flush_dirty_presence_to_db(session, max_batch=50)
    assert flushed >= 1

    # Verify device record in database was updated
    updated_dev = session.query(Device).filter(Device.id == dev_id).first()
    assert updated_dev is not None
    assert updated_dev.is_online is True
    assert updated_dev.ip_address == "172.16.0.99"
    assert updated_dev.uptime_seconds == 7200
    assert updated_dev.disk_free_gb == 256.0
    session.close()


def test_telemetry_bus_event_publishing(test_device):
    dev_id = test_device
    mock_payload = {
        "snapshot_type": "full",
        "system_metrics": {
            "ip_address": "10.10.10.10",
            "cpu_model": "AMD EPYC 7763 64-Core",
            "cpu_cores": 64,
            "ram_total_gb": 128.0,
            "disk_total_gb": 1000.0,
            "disk_free_gb": 650.0,
            "uptime_seconds": 15000,
        },
        "software": [
            {
                "name": "Node.js",
                "version": "20.10.0",
                "publisher": "OpenJS Foundation",
                "install_path": "C:\\Program Files\\nodejs",
                "binary_sha256": "abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890",
                "signature_status": "Valid",
                "signer_name": "Microsoft Root Authority",
            }
        ],
        "drivers": [
            {
                "device_name": "Realtek Gigabit Ethernet",
                "device_id_pnp": "PCI\\VEN_10EC&DEV_8168",
                "driver_version": "10.0.19041.1",
                "has_problem": False,
            }
        ],
    }

    # 1. Publish event to bus
    event_id = publish_telemetry_event(dev_id, mock_payload)
    assert event_id.startswith("sr_evt_")

    # 2. Drain bus worker
    session = SessionLocal()
    drained = drain_telemetry_queue(session, max_events=10)
    assert drained >= 1

    # 3. Verify processed device software
    dev = session.query(Device).filter(Device.id == dev_id).first()
    assert dev.cpu_cores == 64
    assert len(dev.software) >= 1
    assert dev.software[0].app_name == "Node.js"
    assert len(dev.drivers) >= 1
    assert len(dev.scan_snapshots) >= 1
    session.close()


def test_read_replica_engine_configuration():
    # Read engine should exist and be functional
    assert read_engine is not None
    read_db_gen = get_read_db()
    read_session = next(read_db_gen)
    assert read_session is not None
    # Verify read operation succeeds
    org_count = read_session.query(Organization).count()
    assert org_count >= 0
    read_session.close()
