import React, { useState, useEffect } from 'react';
import {
  Server,
  Monitor,
  Cpu,
  Package,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Activity,
  Layers,
  ArrowUpRight,
  RefreshCw,
  HardDrive,
} from 'lucide-react';
import fleetGridImg from '../../assets/cyber_fleet_grid.jpg';
import { desktopApi } from '../../api/client';

export function OverviewView({ onNavigate }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchOverview = async () => {
    setLoading(true);
    const res = await desktopApi.getFleetOverview();
    setData(res);
    setLoading(false);
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  if (loading || !data) {
    return (
      <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
        <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 12px' }} />
        <div>Connecting to Fleet Operations Database...</div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        padding: '28px 32px',
        overflowY: 'auto',
        height: '100%',
      }}
    >
      {/* Sci-Fi Fleet Command Center Banner */}
      <div
        className="cyber-card"
        style={{
          height: '180px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'flex-end',
          padding: '24px 28px',
          position: 'relative',
        }}
      >
        <img
          src={fleetGridImg}
          alt="Cyber Fleet Command Center"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            opacity: 0.38,
            filter: 'brightness(0.9) contrast(1.1)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(to top, rgba(9, 14, 28, 0.95) 15%, rgba(9, 14, 28, 0.4) 100%)',
          }}
        />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: '#38bdf8',
                padding: '3px 8px',
                borderRadius: 'var(--radius-full)',
                background: 'rgba(6, 182, 212, 0.2)',
                border: '1px solid rgba(6, 182, 212, 0.4)',
              }}
            >
              Enterprise Operations Center
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>• Academic Workstation Fleet</span>
          </div>

          <h1
            className="font-display"
            style={{ fontSize: '26px', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.02em' }}
          >
            Fleet Intelligence & Telemetry Overview
          </h1>
        </div>
      </div>

      {/* Top 4 Fleet Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '16px' }}>
        {/* Metric 1: Health Score */}
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>Fleet Health Index</span>
            <Activity size={18} color="#10b981" />
          </div>
          <div className="font-display" style={{ fontSize: '32px', fontWeight: 800, color: '#10b981', marginBottom: '4px' }}>
            {data.fleet_health_score}%
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Authoritative risk & driver posture
          </div>
        </div>

        {/* Metric 2: Monitored Workstations */}
        <div
          className="glass-panel-interactive"
          onClick={() => onNavigate('fleet-devices')}
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>Active Workstations</span>
            <Monitor size={18} color="#06b6d4" />
          </div>
          <div className="font-display" style={{ fontSize: '32px', fontWeight: 800, color: '#f8fafc', marginBottom: '4px' }}>
            {data.online_devices} <span style={{ fontSize: '16px', color: 'var(--text-dim)', fontWeight: 400 }}>/ {data.total_devices}</span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {data.offline_devices} endpoints offline &gt; 15m
          </div>
        </div>

        {/* Metric 3: Critical Vulnerabilities */}
        <div
          className="glass-panel-interactive"
          onClick={() => onNavigate('fleet-software')}
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>CVE Vulnerabilities</span>
            <Package size={18} color="#f59e0b" />
          </div>
          <div className="font-display" style={{ fontSize: '32px', fontWeight: 800, color: '#fbbf24', marginBottom: '4px' }}>
            {data.critical_vulnerabilities + data.high_vulnerabilities}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            {data.critical_vulnerabilities} Critical (CVSS &ge; 7.0)
          </div>
        </div>

        {/* Metric 4: Broken Hardware Drivers */}
        <div
          className="glass-panel-interactive"
          onClick={() => onNavigate('fleet-drivers')}
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>PnP Driver Errors</span>
            <Cpu size={18} color="#f43f5e" />
          </div>
          <div className="font-display" style={{ fontSize: '32px', fontWeight: 800, color: '#f43f5e', marginBottom: '4px' }}>
            {data.driver_errors_count}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Code 28 missing / Code 10 failed start
          </div>
        </div>
      </div>

      {/* Middle Row: Labs Breakdown & OS Distribution */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: '20px' }}>
        {/* Monitored Labs / Departments */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 className="font-display" style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc' }}>
              Academic Computer Labs & Workstation Groups
            </h3>
            <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>{data.labs.length} Configured Sites</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {data.labs.map((lab) => (
              <div
                key={lab.id}
                style={{
                  padding: '14px 16px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
                    {lab.name}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    {lab.devices_count} Workstations Enrolled
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {lab.issues_count === 0 ? (
                    <span style={{ fontSize: '11px', color: '#10b981', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <CheckCircle2 size={13} /> Healthy
                    </span>
                  ) : (
                    <span style={{ fontSize: '11px', color: '#f59e0b', display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <AlertTriangle size={13} /> {lab.issues_count} Issue(s)
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Operating System Distribution */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <h3 className="font-display" style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc', marginBottom: '16px' }}>
            Fleet OS Architecture
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {data.os_distribution.map((item, idx) => (
              <div key={idx} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                  <span style={{ color: '#f8fafc', fontWeight: 500 }}>{item.os}</span>
                  <span className="font-mono" style={{ color: 'var(--text-dim)' }}>{item.count} pcs ({item.percentage}%)</span>
                </div>
                <div style={{ width: '100%', height: '6px', background: 'rgba(255, 255, 255, 0.06)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${item.percentage}%`,
                      height: '100%',
                      background: idx === 0 ? 'linear-gradient(90deg, #06b6d4, #0284c7)' : idx === 1 ? '#8b5cf6' : '#10b981',
                      borderRadius: '3px',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Live Telemetry Activity Feed */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 className="font-display" style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc' }}>
            Recent Inbound Telemetry Heartbeats
          </h3>
          <span style={{ fontSize: '12px', color: 'var(--text-dim)' }}>Outbound TLS Stream</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {data.recent_scans.map((scan, idx) => (
            <div
              key={idx}
              style={{
                padding: '12px 16px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.04)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <HardDrive size={15} color="#06b6d4" />
                <span className="font-mono" style={{ color: '#f8fafc', fontWeight: 600 }}>{scan.hostname}</span>
                <span style={{ color: 'var(--text-dim)' }}>ID: {scan.device_id}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <span style={{ color: 'var(--text-dim)' }}>{scan.timestamp}</span>
                <span
                  style={{
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-full)',
                    background: scan.status === 'OK' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                    color: scan.status === 'OK' ? '#10b981' : '#f59e0b',
                    fontSize: '11px',
                    fontWeight: 600,
                  }}
                >
                  {scan.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
