import React from 'react';
import {
  ShieldCheck,
  Search,
  Cpu,
  Package,
  FileCheck2,
  Settings,
  Power,
  LayoutDashboard,
  Monitor,
  GitBranch,
  FileSpreadsheet,
  KeyRound,
  Laptop,
  Server,
  Zap,
} from 'lucide-react';

export function Sidebar({
  currentTab,
  onSelectTab,
  activeMode,
  realtimeProtected,
  onToggleRealtime,
  metrics,
}) {
  const endpointNav = [
    { id: 'protection', label: 'Protection Center', icon: ShieldCheck, badge: null },
    { id: 'scanner', label: 'Deep Scanner', icon: Search, badge: null },
    { id: 'drivers', label: 'Hardware Drivers', icon: Cpu, badge: 'CIM' },
    { id: 'software', label: 'Vulnerabilities', icon: Package, badge: 'Winget' },
    { id: 'threats', label: 'Authenticode Audit', icon: FileCheck2, badge: 'SHA-256' },
    { id: 'settings', label: 'Settings', icon: Settings, badge: null },
  ];

  const fleetNav = [
    { id: 'fleet-overview', label: 'Fleet Overview', icon: LayoutDashboard, badge: 'Live' },
    { id: 'fleet-devices', label: 'Workstations', icon: Monitor, badge: '48' },
    { id: 'fleet-software', label: 'Fleet Software & CVEs', icon: Package, badge: 'Risk' },
    { id: 'fleet-drivers', label: 'Fleet Drivers', icon: Cpu, badge: 'Errors' },
    { id: 'fleet-remediation', label: 'Staged Remediation', icon: GitBranch, badge: '5-Stage' },
    { id: 'fleet-reports', label: 'Compliance Reports', icon: FileSpreadsheet, badge: 'CSV' },
    { id: 'fleet-enrollment', label: 'Agent Tokens', icon: KeyRound, badge: 'Deploy' },
    { id: 'settings', label: 'Fleet Settings', icon: Settings, badge: null },
  ];

  const navItems = activeMode === 'endpoint' ? endpointNav : fleetNav;

  return (
    <aside
      style={{
        width: '250px',
        background: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '16px 12px',
        flexShrink: 0,
        backdropFilter: 'blur(20px)',
      }}
    >
      {/* Top Nav Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        <div
          style={{
            padding: '4px 10px 10px 10px',
            fontSize: '11px',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: 'var(--text-dim)',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>{activeMode === 'endpoint' ? 'Endpoint Defense' : 'Fleet Management'}</span>
          <span
            style={{
              fontSize: '10px',
              padding: '2px 6px',
              borderRadius: 'var(--radius-full)',
              background: activeMode === 'endpoint' ? 'rgba(6, 182, 212, 0.15)' : 'rgba(139, 92, 246, 0.15)',
              color: activeMode === 'endpoint' ? '#06b6d4' : '#a78bfa',
            }}
          >
            {activeMode === 'endpoint' ? 'CLIENT' : 'ADMIN'}
          </span>
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 12px',
                borderRadius: 'var(--radius-md)',
                background: isActive
                  ? activeMode === 'endpoint'
                    ? 'linear-gradient(90deg, rgba(6, 182, 212, 0.18), rgba(6, 182, 212, 0.04))'
                    : 'linear-gradient(90deg, rgba(139, 92, 246, 0.18), rgba(139, 92, 246, 0.04))'
                  : 'transparent',
                border: isActive
                  ? `1px solid ${activeMode === 'endpoint' ? 'rgba(6, 182, 212, 0.35)' : 'rgba(139, 92, 246, 0.35)'}`
                  : '1px solid transparent',
                color: isActive ? '#f8fafc' : 'var(--text-muted)',
                fontSize: '13px',
                fontWeight: isActive ? 600 : 500,
                cursor: 'pointer',
                textAlign: 'left',
                width: '100%',
                transition: 'all 0.15s ease',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.04)';
                  e.currentTarget.style.color = '#f8fafc';
                }
              }}
              onMouseLeave={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = 'transparent';
                  e.currentTarget.style.color = 'var(--text-muted)';
                }
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Icon
                  size={16}
                  strokeWidth={isActive ? 2.4 : 1.9}
                  color={isActive ? (activeMode === 'endpoint' ? '#06b6d4' : '#a78bfa') : 'currentColor'}
                />
                <span>{item.label}</span>
              </div>

              {item.badge && (
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 600,
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: isActive ? 'rgba(255, 255, 255, 0.12)' : 'rgba(255, 255, 255, 0.05)',
                    color: isActive ? '#fff' : 'var(--text-dim)',
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Telemetry & Real-Time Guard */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Real-time Guard Toggle Card */}
        <div
          style={{
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(13, 21, 39, 0.85)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Power size={14} color={realtimeProtected ? '#10b981' : '#64748b'} />
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#f8fafc' }}>Real-Time Guard</span>
            </div>
            {/* Interactive Switch */}
            <div
              onClick={() => onToggleRealtime(!realtimeProtected)}
              style={{
                width: '36px',
                height: '20px',
                borderRadius: '12px',
                background: realtimeProtected ? '#10b981' : 'rgba(255, 255, 255, 0.15)',
                display: 'flex',
                alignItems: 'center',
                padding: '2px',
                cursor: 'pointer',
                transition: 'background 0.2s ease',
              }}
            >
              <div
                style={{
                  width: '16px',
                  height: '16px',
                  borderRadius: '50%',
                  background: '#ffffff',
                  transform: realtimeProtected ? 'translateX(16px)' : 'translateX(0)',
                  transition: 'transform 0.2s ease',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.3)',
                }}
              />
            </div>
          </div>
          <p style={{ fontSize: '11px', color: 'var(--text-dim)', lineHeight: 1.3 }}>
            {realtimeProtected ? 'Background driver & memory telemetry active.' : 'Warning: Endpoint protection paused.'}
          </p>
        </div>

        {/* Live Hardware Mini-Gauges */}
        {metrics && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(6, 12, 24, 0.65)',
              border: '1px solid rgba(255, 255, 255, 0.05)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-dim)' }}>
              <span>RAM Load</span>
              <span className="font-mono" style={{ color: '#38bdf8' }}>{metrics.memoryPercent || 0}%</span>
            </div>
            <div style={{ width: '100%', height: '4px', background: 'rgba(255, 255, 255, 0.08)', borderRadius: '2px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${metrics.memoryPercent || 0}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #06b6d4, #0284c7)',
                  borderRadius: '2px',
                }}
              />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
