import React, { useState, useMemo, useEffect } from 'react';
import {
  Cpu,
  AlertTriangle,
  CheckCircle2,
  Search,
  Wrench,
  Copy,
  Check,
  Activity,
  Layers,
  Radio,
  RefreshCw,
  SlidersHorizontal,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { hardwareDrivers } from '../../assets/illustrations';

/**
 * Segmented LED Level Meter
 * Matches the vertical segmented telemetry bars from the cyber HUD design mockup.
 */
function SegmentedLedMeter({ label, value, max = 100, totalSegments = 10, color = '#10b981', suffix = '%' }) {
  const normalizedValue = Math.min(Math.max(value, 0), max);
  const activeCount = Math.round((normalizedValue / max) * totalSegments);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        padding: '10px 8px',
        background: 'rgba(7, 14, 28, 0.65)',
        border: '1px solid rgba(56, 189, 248, 0.14)',
        borderRadius: 'var(--radius-sm)',
        minWidth: '58px',
      }}
    >
      <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.06em', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
        {label}
      </div>

      {/* Vertical Segmented LED Column */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column-reverse',
          gap: '3px',
          padding: '4px',
          background: 'rgba(4, 8, 18, 0.85)',
          borderRadius: '4px',
          border: '1px solid rgba(56, 189, 248, 0.08)',
        }}
      >
        {Array.from({ length: totalSegments }).map((_, idx) => {
          const isLit = idx < activeCount;
          return (
            <div
              key={idx}
              style={{
                width: '18px',
                height: '4px',
                borderRadius: '1px',
                backgroundColor: isLit ? color : 'rgba(56, 189, 248, 0.08)',
                boxShadow: isLit ? `0 0 6px ${color}` : 'none',
                transition: 'background-color 0.2s ease, box-shadow 0.2s ease',
              }}
            />
          );
        })}
      </div>

      {/* Dotted Status Sub-indicators */}
      <div style={{ display: 'flex', gap: '3px', marginTop: '2px' }}>
        <div style={{ width: '3px', height: '3px', borderRadius: '50%', background: activeCount > 0 ? color : 'var(--text-dim)' }} />
        <div style={{ width: '3px', height: '3px', borderRadius: '50%', background: activeCount > 5 ? color : 'var(--text-dim)' }} />
        <div style={{ width: '3px', height: '3px', borderRadius: '50%', background: activeCount >= 8 ? color : 'var(--text-dim)' }} />
      </div>

      <div style={{ fontSize: '10px', fontWeight: 600, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
        {value}{suffix}
      </div>
    </div>
  );
}

/**
 * Radar Sweep HUD Arc Widget
 * Matches the circular radar scanner in the design mockup.
 */
function RadarSweepHUD({ activePnPCount = 0, issueCount = 0 }) {
  return (
    <div
      style={{
        position: 'relative',
        width: '120px',
        height: '120px',
        borderRadius: '50%',
        background: 'radial-gradient(circle at center, rgba(14, 165, 233, 0.08) 0%, rgba(4, 8, 18, 0.95) 75%)',
        border: '1px solid rgba(56, 189, 248, 0.22)',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {/* Concentric distance rings */}
      <div
        style={{
          position: 'absolute',
          width: '85px',
          height: '85px',
          borderRadius: '50%',
          border: '1px dashed rgba(56, 189, 248, 0.18)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: '50px',
          height: '50px',
          borderRadius: '50%',
          border: '1px solid rgba(56, 189, 248, 0.15)',
        }}
      />
      {/* Crosshairs */}
      <div style={{ position: 'absolute', width: '100%', height: '1px', background: 'rgba(56, 189, 248, 0.1)' }} />
      <div style={{ position: 'absolute', height: '100%', width: '1px', background: 'rgba(56, 189, 248, 0.1)' }} />

      {/* Sweeping Radar Arc Beam */}
      <div
        className="animate-radar"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'conic-gradient(from 0deg, rgba(0, 229, 255, 0.28) 0deg, rgba(16, 185, 129, 0.12) 35deg, transparent 70deg)',
          borderRadius: '50%',
          pointerEvents: 'none',
        }}
      />

      {/* Blip nodes representing devices */}
      <div
        style={{
          position: 'absolute',
          top: '32px',
          right: '34px',
          width: '5px',
          height: '5px',
          borderRadius: '50%',
          background: issueCount > 0 ? '#f59e0b' : '#10b981',
          boxShadow: `0 0 6px ${issueCount > 0 ? '#f59e0b' : '#10b981'}`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: '28px',
          left: '36px',
          width: '4px',
          height: '4px',
          borderRadius: '50%',
          background: '#00e5ff',
          boxShadow: '0 0 5px #00e5ff',
        }}
      />

      {/* Center Reticle */}
      <div
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          background: '#00e5ff',
          boxShadow: '0 0 8px #00e5ff',
          zIndex: 2,
        }}
      />

      {/* Monospace telemetry tag */}
      <div
        style={{
          position: 'absolute',
          bottom: '4px',
          fontSize: '8px',
          fontFamily: 'var(--font-mono)',
          color: 'var(--color-primary)',
          letterSpacing: '0.05em',
          fontWeight: 700,
        }}
      >
        CIM PNP
      </div>
    </div>
  );
}

export function DriversView({ drivers = [], onRemediateDriver, onStartScan, isScanning }) {
  const [filter, setFilter] = useState('all'); // 'all', 'issues', 'pci', 'usb', 'acpi', 'display'
  const [searchQuery, setSearchQuery] = useState('');
  const [fixingDeviceId, setFixingDeviceId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25); // 25, 50, 100, or 'all'

  // Reset to page 1 on filter or search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter, searchQuery]);

  const errorDescriptions = {
    1: 'Device is not configured correctly.',
    3: 'Driver for this device might be corrupted.',
    10: 'This device cannot start (Code 10) - Hardware resource conflict or initialization error.',
    14: 'This device requires a system restart.',
    18: 'Reinstall the drivers for this device.',
    22: 'This device is disabled in Device Manager (Code 22).',
    28: 'The drivers for this device are not installed (Code 28) - Missing INF driver.',
    31: 'Windows cannot load the drivers required for this device.',
    39: 'Windows cannot load the device driver (Driver missing or damaged).',
    43: 'Windows stopped this device because it reported problems (Code 43).',
  };

  // Defensive Array & Bus categorizer helper
  const safeDrivers = useMemo(() => (Array.isArray(drivers) ? drivers.filter(Boolean) : []), [drivers]);

  const getDeviceBus = (deviceId = '') => {
    if (!deviceId || typeof deviceId !== 'string') return 'SYSTEM';
    const upper = deviceId.toUpperCase();
    if (upper.startsWith('PCI\\')) return 'PCI';
    if (upper.startsWith('USB\\') || upper.startsWith('USBSTOR\\')) return 'USB';
    if (upper.startsWith('ACPI\\') || upper.startsWith('ROOT\\')) return 'ACPI';
    if (upper.startsWith('HDAUDIO\\') || upper.includes('DISPLAY')) return 'MEDIA';
    if (upper.startsWith('HID\\')) return 'HID';
    return 'SYSTEM';
  };

  // Calculate Metrics & Telemetry
  const stats = useMemo(() => {
    let issueCount = 0;
    let pciCount = 0;
    let usbCount = 0;
    let acpiCount = 0;
    let otherCount = 0;

    safeDrivers.forEach((d) => {
      const hasIssue = d.status !== 'OK' || (d.errorCode && d.errorCode !== 0);
      if (hasIssue) issueCount++;

      const bus = getDeviceBus(d.device_id);
      if (bus === 'PCI') pciCount++;
      else if (bus === 'USB') usbCount++;
      else if (bus === 'ACPI') acpiCount++;
      else otherCount++;
    });

    const total = safeDrivers.length;
    const healthPercent = total > 0 ? Math.round(((total - issueCount) / total) * 100) : 100;
    const integrityScore = total > 0 ? Math.max(90, 100 - issueCount * 5) : 100;

    return {
      total,
      issueCount,
      pciCount,
      usbCount,
      acpiCount,
      otherCount,
      healthPercent,
      integrityScore,
    };
  }, [safeDrivers]);

  // Filtered devices list
  const filteredDrivers = useMemo(() => {
    return safeDrivers.filter((d) => {
      const hasError = d.status !== 'OK' || (d.errorCode && d.errorCode !== 0);
      const bus = getDeviceBus(d.device_id);

      if (filter === 'issues' && !hasError) return false;
      if (filter === 'pci' && bus !== 'PCI') return false;
      if (filter === 'usb' && bus !== 'USB') return false;
      if (filter === 'acpi' && bus !== 'ACPI') return false;
      if (filter === 'display' && bus !== 'MEDIA') return false;

      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchName = d.name?.toLowerCase().includes(q);
        const matchId = d.device_id?.toLowerCase().includes(q);
        const matchMfr = d.manufacturer?.toLowerCase().includes(q);
        if (!matchName && !matchId && !matchMfr) return false;
      }
      return true;
    });
  }, [safeDrivers, filter, searchQuery]);

  // Paginated Drivers subset to ensure buttery-smooth 60fps scrolling and ultra-low DOM memory footprint
  const effectivePageSize = pageSize === 'all' ? (filteredDrivers.length || 1) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filteredDrivers.length / effectivePageSize));

  const paginatedDrivers = useMemo(() => {
    if (pageSize === 'all') return filteredDrivers;
    const start = (currentPage - 1) * pageSize;
    return filteredDrivers.slice(start, start + pageSize);
  }, [filteredDrivers, currentPage, pageSize]);

  const handleFix = async (deviceId) => {
    setFixingDeviceId(deviceId);
    try {
      if (onRemediateDriver) {
        await onRemediateDriver(deviceId);
      }
    } catch (err) {
      console.error('[DriversView] Remediation error:', err);
    } finally {
      setFixingDeviceId(null);
    }
  };

  const handleCopyId = (deviceId) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(deviceId).catch(() => {});
      setCopiedId(deviceId);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        padding: '24px 28px',
        overflowY: 'auto',
        height: '100%',
        color: 'var(--text-primary)',
      }}
    >
      {/* =========================================================================
          Top Hero Tech Panel (Matching Mockup: Title, Underline, Orbit Watermark)
          ========================================================================= */}
      <div
        className="tech-panel cyber-grid"
        style={{
          padding: '24px 28px',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          overflow: 'hidden',
          minHeight: '140px',
        }}
      >
        {/* Left: Branding & Overview */}
        <div style={{ position: 'relative', zIndex: 2, maxWidth: '600px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: 'var(--color-primary)',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              marginBottom: '4px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>SYSTEM REVAMP</span>
            <span style={{ color: 'var(--text-dim)' }}>//</span>
            <span>CIM PNP DIAGNOSTICS</span>
          </div>

          <h1
            style={{
              fontSize: '22px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '0.02em',
              marginBottom: '8px',
            }}
          >
            HARDWARE & DRIVER TELEMETRY
          </h1>

          {/* Electric Cyan Underline Accent Line from Mockup */}
          <div
            style={{
              width: '42px',
              height: '2px',
              backgroundColor: '#00e5ff',
              borderRadius: '2px',
              marginBottom: '10px',
              boxShadow: '0 0 8px rgba(0, 229, 255, 0.6)',
            }}
          />

          <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.5' }}>
            Live Windows CIM Plug-and-Play bus inspection monitoring PCI, USB, ACPI root controllers, and display adapters
            for Code 28 (missing drivers), Code 10 (device start failure), and Code 22 (disabled).
          </p>
        </div>

        {/* Right: Cyber Orbital Watermark with Nodes (From Mockup) */}
        <div
          style={{
            position: 'relative',
            width: '180px',
            height: '130px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {/* Concentric Orbit Rings */}
          <div
            style={{
              position: 'absolute',
              width: '128px',
              height: '128px',
              borderRadius: '50%',
              border: '1px solid rgba(56, 189, 248, 0.18)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              width: '88px',
              height: '88px',
              borderRadius: '50%',
              border: '1px dashed rgba(56, 189, 248, 0.22)',
            }}
          />

          {/* Orbit Nodes: Cyan, Emerald, Blue (Matching Design Mockup) */}
          <div
            style={{
              position: 'absolute',
              top: '12px',
              right: '34px',
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: '#00e5ff',
              boxShadow: '0 0 8px #00e5ff',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '18px',
              right: '54px',
              width: '5px',
              height: '5px',
              borderRadius: '50%',
              background: '#10b981',
              boxShadow: '0 0 8px #10b981',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '56px',
              left: '26px',
              width: '5px',
              height: '5px',
              borderRadius: '50%',
              background: '#0284c7',
              boxShadow: '0 0 6px #0284c7',
            }}
          />

          {/* Central Hardware Illustration */}
          <img
            src={hardwareDrivers}
            alt="Hardware Drivers Telemetry"
            style={{
              width: '74px',
              height: 'auto',
              position: 'relative',
              zIndex: 3,
              filter: 'drop-shadow(0 4px 16px rgba(0, 229, 255, 0.45))',
            }}
          />
        </div>
      </div>

      {/* =========================================================================
          HUD Diagnostics & Segmented Telemetry Panel (Matching Mockup Bottom-Right)
          ========================================================================= */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'auto 1fr auto',
          gap: '16px',
          alignItems: 'stretch',
        }}
      >
        {/* Radar Scanner Arc Widget */}
        <div
          className="tech-panel"
          style={{
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
          }}
        >
          <RadarSweepHUD activePnPCount={stats.total} issueCount={stats.issueCount} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              PnP Bus Monitor
            </span>
            <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)' }}>
              {stats.total} Devices
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: stats.issueCount === 0 ? 'var(--color-emerald-text)' : 'var(--color-amber-text)',
              }}
            >
              {stats.issueCount === 0 ? '0 Error Codes (Healthy)' : `${stats.issueCount} Action Needed`}
            </span>
          </div>
        </div>

        {/* Bus Distribution Status Chips */}
        <div
          className="tech-panel"
          style={{
            padding: '14px 18px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.06em', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
              Hardware Bus Channels
            </span>
            {drivers.length === 0 && onStartScan && (
              <button
                onClick={onStartScan}
                disabled={isScanning}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'var(--color-primary-bg)',
                  border: '1px solid rgba(0, 229, 255, 0.35)',
                  color: 'var(--color-primary)',
                  borderRadius: 'var(--radius-xs)',
                  padding: '3px 8px',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={11} className={isScanning ? 'animate-spin' : ''} />
                <span>{isScanning ? 'Scanning...' : 'Trigger Scan'}</span>
              </button>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
            <div
              onClick={() => setFilter(filter === 'pci' ? 'all' : 'pci')}
              style={{
                background: filter === 'pci' ? 'var(--color-primary-bg)' : 'rgba(7, 14, 28, 0.6)',
                border: filter === 'pci' ? '1px solid var(--border-focus)' : '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-xs)',
                padding: '8px 10px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ fontSize: '10px', color: 'var(--text-dim)' }}>PCI Controller</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                {stats.pciCount}
              </div>
            </div>

            <div
              onClick={() => setFilter(filter === 'usb' ? 'all' : 'usb')}
              style={{
                background: filter === 'usb' ? 'var(--color-primary-bg)' : 'rgba(7, 14, 28, 0.6)',
                border: filter === 'usb' ? '1px solid var(--border-focus)' : '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-xs)',
                padding: '8px 10px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ fontSize: '10px', color: 'var(--text-dim)' }}>USB Hub / Host</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                {stats.usbCount}
              </div>
            </div>

            <div
              onClick={() => setFilter(filter === 'acpi' ? 'all' : 'acpi')}
              style={{
                background: filter === 'acpi' ? 'var(--color-primary-bg)' : 'rgba(7, 14, 28, 0.6)',
                border: filter === 'acpi' ? '1px solid var(--border-focus)' : '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-xs)',
                padding: '8px 10px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ fontSize: '10px', color: 'var(--text-dim)' }}>ACPI & System</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                {stats.acpiCount}
              </div>
            </div>

            <div
              onClick={() => setFilter(filter === 'display' ? 'all' : 'display')}
              style={{
                background: filter === 'display' ? 'var(--color-primary-bg)' : 'rgba(7, 14, 28, 0.6)',
                border: filter === 'display' ? '1px solid var(--border-focus)' : '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-xs)',
                padding: '8px 10px',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <div style={{ fontSize: '10px', color: 'var(--text-dim)' }}>Audio & Media</div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
                {stats.otherCount}
              </div>
            </div>
          </div>
        </div>

        {/* Vertical Segmented LED Level Meters (From Mockup Bottom-Right) */}
        <div
          className="tech-panel"
          style={{
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <SegmentedLedMeter
            label="HEALTH"
            value={stats.healthPercent}
            color="#10b981"
          />
          <SegmentedLedMeter
            label="INTEGRITY"
            value={stats.integrityScore}
            color="#00e5ff"
          />
          <SegmentedLedMeter
            label="FAULTS"
            value={stats.issueCount}
            max={Math.max(10, stats.issueCount)}
            color={stats.issueCount > 0 ? '#f59e0b' : '#10b981'}
            suffix=""
          />
        </div>
      </div>

      {/* =========================================================================
          Search & Filtering Bar
          ========================================================================= */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
          <input
            type="text"
            placeholder="Search devices by name, manufacturer, or DeviceID (PCI\VEN_...)..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 12px 9px 34px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              fontFamily: 'var(--font-mono)',
              outline: 'none',
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            gap: '2px',
            background: 'var(--bg-subtle)',
            padding: '2px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            onClick={() => setFilter('all')}
            style={{
              padding: '5px 12px',
              borderRadius: 'var(--radius-xs)',
              background: filter === 'all' ? 'var(--bg-card)' : 'transparent',
              border: filter === 'all' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: filter === 'all' ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: filter === 'all' ? 600 : 500,
              cursor: 'pointer',
            }}
          >
            All ({drivers.length})
          </button>
          <button
            onClick={() => setFilter('issues')}
            style={{
              padding: '5px 12px',
              borderRadius: 'var(--radius-xs)',
              background: filter === 'issues' ? 'var(--bg-card)' : 'transparent',
              border: filter === 'issues' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: filter === 'issues' ? 'var(--color-amber-text)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: filter === 'issues' ? 600 : 500,
              cursor: 'pointer',
            }}
          >
            Problems ({stats.issueCount})
          </button>
        </div>
      </div>

      {/* =========================================================================
          Driver Entity List (Tech Panel Cards with Circuit Cut Corner)
          ========================================================================= */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {filteredDrivers.length === 0 ? (
          <div
            className="tech-panel"
            style={{
              padding: '44px 28px',
              textAlign: 'center',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '12px',
            }}
          >
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '50%',
                background: 'rgba(56, 189, 248, 0.08)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Cpu size={22} color="var(--color-primary)" />
            </div>

            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
              {drivers.length === 0
                ? 'No hardware devices currently cached.'
                : 'No hardware devices matched your current filter criteria.'}
            </div>

            <div style={{ fontSize: '12px', color: 'var(--text-muted)', maxWidth: '440px' }}>
              {drivers.length === 0
                ? 'Run an on-demand Deep Scan or Trigger CIM Scan to inspect local Windows Plug-and-Play entities.'
                : 'Try adjusting your search query or switching the category filter back to "All".'}
            </div>

            {drivers.length === 0 && onStartScan && (
              <button
                onClick={onStartScan}
                disabled={isScanning}
                style={{
                  marginTop: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'var(--color-primary)',
                  color: '#040812',
                  border: 'none',
                  borderRadius: 'var(--radius-xs)',
                  padding: '8px 16px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <RefreshCw size={13} className={isScanning ? 'animate-spin' : ''} />
                <span>{isScanning ? 'Scanning Telemetry...' : 'Start Hardware CIM Scan'}</span>
              </button>
            )}
          </div>
        ) : (
          paginatedDrivers.map((device, idx) => {
            const hasError = device.status !== 'OK' || (device.errorCode && device.errorCode !== 0);
            const errText = errorDescriptions[device.errorCode] || (hasError ? `Error Code ${device.errorCode}` : 'Operating normally via CIM driver');
            const bus = getDeviceBus(device.device_id);
            const isCopied = copiedId === device.device_id;

            return (
              <div
                key={device.device_id || idx}
                className="tech-panel-interactive circuit-cut"
                style={{
                  padding: '14px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  borderLeft: `3px solid ${hasError ? 'var(--color-amber)' : 'var(--color-emerald)'}`,
                }}
              >
                {/* Device Info */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: 'var(--radius-sm)',
                      background: hasError ? 'var(--color-amber-bg)' : 'rgba(16, 185, 129, 0.1)',
                      border: `1px solid ${hasError ? 'rgba(245, 158, 11, 0.3)' : 'rgba(16, 185, 129, 0.25)'}`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Cpu size={18} color={hasError ? 'var(--color-amber)' : 'var(--color-emerald)'} />
                  </div>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '3px' }}>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {device.name || 'Unknown Hardware Device'}
                      </span>
                      <span
                        style={{
                          fontSize: '9px',
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: 'var(--radius-xs)',
                          background: 'rgba(56, 189, 248, 0.1)',
                          border: '1px solid rgba(56, 189, 248, 0.2)',
                          color: 'var(--color-primary)',
                        }}
                      >
                        {bus}
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-dim)' }}>
                      <span>Mfr: {device.manufacturer || 'Standard System'}</span>
                      <span>•</span>
                      <span
                        className="font-mono"
                        style={{
                          maxWidth: '380px',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          color: 'var(--text-muted)',
                        }}
                        title={device.device_id}
                      >
                        {device.device_id}
                      </span>

                      {/* Copy Hardware ID */}
                      <button
                        onClick={() => handleCopyId(device.device_id)}
                        title="Copy Device ID"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: isCopied ? 'var(--color-emerald)' : 'var(--text-dim)',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px',
                          fontSize: '10px',
                          padding: '0 4px',
                        }}
                      >
                        {isCopied ? <Check size={11} /> : <Copy size={11} />}
                        <span>{isCopied ? 'Copied' : 'Copy ID'}</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Status & Remediation Actions */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: hasError ? 'var(--color-amber-text)' : 'var(--color-emerald-text)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: '5px',
                      }}
                    >
                      {hasError ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                      <span>{hasError ? `Code ${device.errorCode}` : 'Healthy (OK)'}</span>
                    </div>
                    <div
                      style={{
                        fontSize: '11px',
                        color: 'var(--text-muted)',
                        maxWidth: '220px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                      title={errText}
                    >
                      {errText}
                    </div>
                  </div>

                  {hasError && onRemediateDriver && (
                    <button
                      disabled={fixingDeviceId === device.device_id}
                      onClick={() => handleFix(device.device_id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 14px',
                        borderRadius: 'var(--radius-xs)',
                        background: 'var(--color-amber)',
                        border: 'none',
                        color: '#ffffff',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(245, 158, 11, 0.3)',
                      }}
                    >
                      <Wrench size={12} className={fixingDeviceId === device.device_id ? 'animate-spin' : ''} />
                      <span>{fixingDeviceId === device.device_id ? 'Repairing...' : 'Fix Device'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Cyber Pagination HUD (High Performance DOM Chunking) */}
      {filteredDrivers.length > 0 && (
        <div
          className="tech-panel"
          style={{
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginTop: '10px',
            flexWrap: 'wrap',
          }}
        >
          {/* Left: Device range counter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span>Showing</span>
            <span className="font-mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              {pageSize === 'all'
                ? `1 - ${filteredDrivers.length}`
                : `${(currentPage - 1) * pageSize + 1} - ${Math.min(currentPage * pageSize, filteredDrivers.length)}`}
            </span>
            <span>of</span>
            <span className="font-mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              {filteredDrivers.length}
            </span>
            <span>hardware devices</span>
          </div>

          {/* Center: Page size selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Per Page:</span>
            {[25, 50, 100, 'all'].map((size) => (
              <button
                key={size}
                onClick={() => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
                style={{
                  padding: '3px 8px',
                  borderRadius: 'var(--radius-xs)',
                  background: pageSize === size ? 'var(--color-primary-bg)' : 'transparent',
                  border: pageSize === size ? '1px solid var(--border-focus)' : '1px solid var(--border-subtle)',
                  color: pageSize === size ? 'var(--color-primary)' : 'var(--text-muted)',
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  cursor: 'pointer',
                  fontWeight: pageSize === size ? 700 : 500,
                  transition: 'all 0.15s ease',
                }}
              >
                {size === 'all' ? 'All' : size}
              </button>
            ))}
          </div>

          {/* Right: Navigation Controls */}
          {pageSize !== 'all' && totalPages > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xs)',
                  background: currentPage <= 1 ? 'rgba(7, 14, 28, 0.4)' : 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  color: currentPage <= 1 ? 'var(--text-dim)' : 'var(--text-primary)',
                  fontSize: '11px',
                  cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <ChevronLeft size={13} />
                <span>Prev</span>
              </button>

              <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                PAGE <span style={{ color: 'var(--color-primary)', fontWeight: 700 }}>{currentPage}</span> / {totalPages}
              </span>

              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xs)',
                  background: currentPage >= totalPages ? 'rgba(7, 14, 28, 0.4)' : 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  color: currentPage >= totalPages ? 'var(--text-dim)' : 'var(--text-primary)',
                  fontSize: '11px',
                  cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>Next</span>
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default DriversView;
