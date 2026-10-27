import React, { useState, useEffect } from 'react';
import {
  Monitor,
  Cpu,
  Package,
  Activity,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  HardDrive,
} from 'lucide-react';
import { desktopApi } from '../../api/client';
import { fleetOperations } from '../../assets/illustrations';

export function OverviewView({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await desktopApi.getFleetOverview();
      setData(res || { isConnected: false });
    } catch (err) {
      console.error('[OverviewView] Failed to fetch fleet overview:', err);
      setError(err.message || 'Unable to query fleet telemetry');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
        <RefreshCw size={20} className="animate-spin" style={{ margin: '0 auto 10px' }} />
        <div>Connecting to fleet database...</div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
        <AlertTriangle size={24} color="var(--color-amber)" style={{ margin: '0 auto 10px' }} />
        <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '6px' }}>
          Fleet Telemetry Unavailable
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginBottom: '16px' }}>
          {error || 'Central fleet controller is currently unreachable.'}
        </div>
        <button
          onClick={fetchOverview}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 16px',
            borderRadius: '4px',
            background: 'var(--color-primary)',
            color: '#040812',
            border: 'none',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer',
          }}
        >
          <RefreshCw size={13} />
          <span>Retry Connection</span>
        </button>
      </div>
    );
  }

  const healthScore = data.fleet_health_score !== null ? data.fleet_health_score : 100;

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
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <img
            src={fleetOperations}
            alt="Fleet Operations Controller"
            style={{
              width: '68px',
              height: 'auto',
              filter: 'drop-shadow(0 4px 16px rgba(0, 229, 255, 0.45))',
            }}
          />
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '4px' }}>
              SYSTEM REVAMP // FLEET COMMAND
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Workstations & Enterprise Health
            </h1>
            <div style={{ width: '38px', height: '2px', background: '#00e5ff', borderRadius: '2px', marginBottom: '8px', boxShadow: '0 0 6px #00e5ff' }} />
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Real-time multi-workstation telemetry monitoring CIM PnP driver health, Winget security advisories, and staged remediation.
            </p>
          </div>
        </div>

        <button
          onClick={fetchOverview}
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
          <span>Refresh</span>
        </button>
      </div>

      {/* 4 Tech Panel Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        <div className="tech-panel circuit-cut" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Fleet Health
            </span>
            <Activity size={16} color="var(--color-emerald)" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 700, color: 'var(--color-emerald)', marginBottom: '2px', fontFamily: 'var(--font-mono)' }}>
            {healthScore}%
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Driver & vulnerability posture
          </div>
        </div>

        <div
          className="tech-panel-interactive circuit-cut"
          onClick={() => onNavigate('fleet-devices')}
          style={{ padding: '16px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Workstations
            </span>
            <Monitor size={16} color="var(--color-primary)" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '2px', fontFamily: 'var(--font-mono)' }}>
            {data.online_devices} <span style={{ fontSize: '14px', color: 'var(--text-dim)', fontWeight: 400 }}>/ {data.total_devices}</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {data.offline_devices} offline &gt; 15m
          </div>
        </div>

        <div
          className="tech-panel-interactive circuit-cut"
          onClick={() => onNavigate('fleet-software')}
          style={{ padding: '16px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              CVE Vulnerabilities
            </span>
            <Package size={16} color="var(--color-amber)" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 700, color: 'var(--color-amber)', marginBottom: '2px', fontFamily: 'var(--font-mono)' }}>
            {data.critical_vulnerabilities + data.high_vulnerabilities}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {data.critical_vulnerabilities} Critical (CVSS &ge; 7.0)
          </div>
        </div>

        <div
          className="tech-panel-interactive circuit-cut"
          onClick={() => onNavigate('fleet-drivers')}
          style={{ padding: '16px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Driver Errors
            </span>
            <Cpu size={16} color="var(--color-rose)" />
          </div>
          <div style={{ fontSize: '26px', fontWeight: 700, color: 'var(--color-rose)', marginBottom: '2px', fontFamily: 'var(--font-mono)' }}>
            {data.driver_issues}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Code 28 & 10 device failures
          </div>
        </div>
      </div>

      {/* Middle Row: Labs & OS Distribution */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '14px' }}>
        {/* Monitored Labs */}
        <div className="tech-panel circuit-cut" style={{ padding: '18px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Workstation Groups / Labs
            </h3>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>{data.labs.length} Sites</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {data.labs.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
                No lab sites registered yet.
              </div>
            ) : (
              data.labs.map((lab) => (
                <div
                  key={lab.id}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {lab.name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                      {lab.devices_count} Workstations
                    </div>
                  </div>

                  <div>
                    {lab.issues_count === 0 ? (
                      <span className="badge-clean badge-emerald">
                        <CheckCircle2 size={12} /> Healthy
                      </span>
                    ) : (
                      <span className="badge-clean badge-amber">
                        <AlertTriangle size={12} /> {lab.issues_count} Issue(s)
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Operating Systems */}
        <div className="tech-panel circuit-cut" style={{ padding: '18px' }}>
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '14px' }}>
            Operating Systems
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {data.os_distribution.length === 0 ? (
              <div style={{ padding: '20px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
                Awaiting incoming OS telemetry.
              </div>
            ) : (
              data.os_distribution.map((item, idx) => (
                <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                    <span style={{ color: 'var(--text-primary)' }}>{item.os}</span>
                    <span className="font-mono" style={{ color: 'var(--text-dim)' }}>{item.count} ({item.percentage}%)</span>
                  </div>
                  <div style={{ width: '100%', height: '4px', background: 'var(--bg-subtle)', borderRadius: '2px', overflow: 'hidden' }}>
                    <div
                      style={{
                        width: `${item.percentage}%`,
                        height: '100%',
                        background: idx === 0 ? 'var(--color-primary)' : idx === 1 ? '#8b5cf6' : 'var(--color-emerald)',
                        borderRadius: '2px',
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Live Telemetry Feed */}
      <div className="minimal-card" style={{ padding: '18px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '12px' }}>
          Recent Telemetry Heartbeats
        </h3>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {data.recent_scans.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', fontSize: '12px', color: 'var(--text-muted)' }}>
              No incoming heartbeats recorded yet. Workstations report telemetry every 60 seconds once enrolled.
            </div>
          ) : (
            data.recent_scans.map((scan, idx) => (
              <div
                key={idx}
                style={{
                  padding: '9px 12px',
                  borderRadius: 'var(--radius-xs)',
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '12px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <HardDrive size={14} color="var(--color-primary)" />
                  <span className="font-mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{scan.hostname}</span>
                  <span style={{ color: 'var(--text-dim)' }}>ID: {scan.device_id}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ color: 'var(--text-dim)' }}>{scan.timestamp}</span>
                  <span className={`badge-clean ${scan.status === 'OK' ? 'badge-emerald' : 'badge-amber'}`}>
                    {scan.status}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default OverviewView;
