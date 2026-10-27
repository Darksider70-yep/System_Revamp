import React, { useState, useEffect } from 'react';
import {
  Monitor,
  Search,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Cpu,
  Terminal,
  Copy,
  Check,
  ChevronRight,
  ShieldCheck,
  KeyRound,
  ExternalLink,
} from 'lucide-react';
import { desktopApi } from '../../api/client';
import { DeviceDetailModal } from './DeviceDetailModal';
import { offlineMode } from '../../assets/illustrations';

export function DevicesView() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('all'); // 'all', 'online', 'issues'
  const [selectedDevice, setSelectedDevice] = useState(null);
  const [copiedScript, setCopiedScript] = useState(false);

  const loadDevices = async () => {
    setLoading(true);
    try {
      const list = await desktopApi.getDevices();
      setDevices(Array.isArray(list) ? list : []);
    } catch {
      setDevices([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDevices();
  }, []);

  const handleCopyInstallCommand = () => {
    const cmd = "irm http://127.0.0.1:8000/install-agent.ps1 | iex";
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(cmd).catch(() => {});
    }
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2200);
  };

  const safeDevices = Array.isArray(devices) ? devices.filter(Boolean) : [];

  const filtered = safeDevices.filter((d) => {
    if (filter === 'online' && d.status !== 'online') return false;
    if (filter === 'issues' && (d.risk_level === 'Low' && (!d.driver_issues || d.driver_issues === 0))) return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchHost = d.hostname?.toLowerCase().includes(q);
      const matchIp = d.ip_address?.toLowerCase().includes(q);
      const matchLab = d.lab_name?.toLowerCase().includes(q);
      const matchOs = d.os_release?.toLowerCase().includes(q);
      if (!matchHost && !matchIp && !matchLab && !matchOs) return false;
    }
    return true;
  });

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
      {/* Cyber Hero Panel */}
      <div
        className="tech-panel cyber-grid"
        style={{
          padding: '24px 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '20px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '4px' }}>
            SYSTEM REVAMP // WORKSTATION DIRECTORY
          </div>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
            Workstations & Lab Endpoints
          </h1>
          <div style={{ width: '38px', height: '2px', background: '#00e5ff', borderRadius: '2px', marginBottom: '8px', boxShadow: '0 0 6px #00e5ff' }} />
          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Real-time fleet node registry streaming continuous hardware CIM PnP status, OS patch levels, and risk postures.
          </p>
        </div>

        <button
          onClick={loadDevices}
          disabled={loading}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 16px',
            borderRadius: 'var(--radius-xs)',
            background: 'rgba(7, 14, 28, 0.7)',
            border: '1px solid rgba(56, 189, 248, 0.3)',
            color: 'var(--text-primary)',
            fontSize: '12px',
            fontWeight: 600,
            cursor: loading ? 'not-allowed' : 'pointer',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Fleet</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
          <input
            type="text"
            placeholder="Search by hostname, IP address, lab, or OS..."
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
              outline: 'none',
              transition: 'border-color 0.15s ease',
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
              boxShadow: filter === 'all' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            All ({devices.length})
          </button>

          <button
            onClick={() => setFilter('online')}
            style={{
              padding: '5px 12px',
              borderRadius: 'var(--radius-xs)',
              background: filter === 'online' ? 'var(--bg-card)' : 'transparent',
              border: filter === 'online' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: filter === 'online' ? 'var(--color-emerald-text)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: filter === 'online' ? 600 : 500,
              cursor: 'pointer',
              boxShadow: filter === 'online' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            Online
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
              boxShadow: filter === 'issues' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            Needs Attention
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {devices.length === 0 ? (
        /* Launch-Ready Empty Onboarding State */
        <div
          className="tech-panel circuit-cut"
          style={{
            padding: '48px 32px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            maxWidth: '680px',
            margin: '20px auto 0 auto',
            width: '100%',
          }}
        >
          <div style={{ marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <img
              src={offlineMode}
              alt="No Workstations Enrolled"
              style={{
                width: '120px',
                height: 'auto',
                filter: 'drop-shadow(0 6px 18px rgba(225, 29, 72, 0.3))',
              }}
            />
          </div>

          <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
            No Workstations Enrolled
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', maxWidth: '460px', lineHeight: 1.5, marginBottom: '24px' }}>
            There are currently no machines enrolled in this fleet server. Deploy the System Revamp lightweight daemon to local or lab computers to start streaming live hardware and vulnerability telemetry.
          </p>

          {/* Quick Deploy Script Box */}
          <div
            style={{
              width: '100%',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-sm)',
              padding: '12px 14px',
              textAlign: 'left',
              marginBottom: '20px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', color: 'var(--text-dim)', fontWeight: 600 }}>
                <Terminal size={12} />
                <span>POWERSHELL SILENT AGENT INSTALLER</span>
              </div>
              <button
                onClick={handleCopyInstallCommand}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-default)',
                  borderRadius: 'var(--radius-xs)',
                  padding: '3px 8px',
                  color: 'var(--text-primary)',
                  fontSize: '11px',
                  cursor: 'pointer',
                }}
              >
                {copiedScript ? <Check size={11} color="var(--color-emerald)" /> : <Copy size={11} />}
                <span>{copiedScript ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <div
              className="font-mono"
              style={{
                fontSize: '11px',
                color: 'var(--color-primary)',
                wordBreak: 'break-all',
                userSelect: 'all',
              }}
            >
              irm http://127.0.0.1:8000/install-agent.ps1 | iex
            </div>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={loadDevices}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--color-primary)',
                border: 'none',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              <span>Check For Incoming Heartbeats</span>
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="tech-panel" style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
          No enrolled workstations matched your query.
        </div>
      ) : (
        /* Workstation Table / Matrix */
        <div className="tech-panel" style={{ overflow: 'hidden' }}>
          {/* Table Header Row */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1.6fr 1.2fr 1.2fr 1fr 1fr 1fr 36px',
              padding: '10px 18px',
              background: 'var(--bg-subtle)',
              borderBottom: '1px solid var(--border-subtle)',
              fontSize: '11px',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'var(--text-dim)',
            }}
          >
            <div>Workstation</div>
            <div>IP Address / Lab</div>
            <div>Operating System</div>
            <div>Risk Posture</div>
            <div>Driver Health</div>
            <div>Last Heartbeat</div>
            <div></div>
          </div>

          {/* Table Rows */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {filtered.map((device) => {
              const isCritical = device.risk_level === 'Critical';
              const isMedium = device.risk_level === 'Medium';
              const isOnline = device.status === 'online';

              return (
                <div
                  key={device.device_id}
                  onClick={() => setSelectedDevice(device)}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1.6fr 1.2fr 1.2fr 1fr 1fr 1fr 36px',
                    alignItems: 'center',
                    padding: '12px 18px',
                    borderBottom: '1px solid var(--border-subtle)',
                    cursor: 'pointer',
                    transition: 'background 0.1s ease',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'var(--bg-card-hover)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                  }}
                >
                  {/* Hostname & Node ID */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: isOnline ? 'var(--color-emerald)' : 'var(--text-dim)',
                        flexShrink: 0,
                      }}
                    />
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {device.hostname}
                      </div>
                      <div className="font-mono" style={{ fontSize: '10px', color: 'var(--text-dim)' }}>
                        {device.device_id?.slice(0, 16)}...
                      </div>
                    </div>
                  </div>

                  {/* IP & Lab */}
                  <div style={{ fontSize: '12px' }}>
                    <div className="font-mono" style={{ color: 'var(--text-primary)' }}>
                      {device.ip_address || '—'}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                      {device.lab_name || 'Unassigned'}
                    </div>
                  </div>

                  {/* OS */}
                  <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                    {device.os_release || 'Windows'}
                  </div>

                  {/* Risk Badge */}
                  <div>
                    <span
                      className={`badge-clean ${
                        isCritical ? 'badge-rose' : isMedium ? 'badge-amber' : 'badge-emerald'
                      }`}
                    >
                      {device.risk_level || 'Low'}
                    </span>
                  </div>

                  {/* Driver Health */}
                  <div style={{ fontSize: '12px' }}>
                    {device.driver_issues > 0 ? (
                      <span style={{ color: 'var(--color-amber-text)', fontWeight: 600 }}>
                        {device.driver_issues} Error(s)
                      </span>
                    ) : (
                      <span style={{ color: 'var(--color-emerald-text)' }}>
                        Healthy
                      </span>
                    )}
                  </div>

                  {/* Heartbeat */}
                  <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                    {device.last_seen || 'Just now'}
                  </div>

                  {/* Chevron Action */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <ChevronRight size={14} color="var(--text-dim)" />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Deep Inspection Modal */}
      {selectedDevice && (
        <DeviceDetailModal
          device={selectedDevice}
          onClose={() => setSelectedDevice(null)}
        />
      )}
    </div>
  );
}

export default DevicesView;
