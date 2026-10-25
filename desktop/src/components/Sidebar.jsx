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
    { id: 'fleet-devices', label: 'Workstations', icon: Monitor, badge: null },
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
        width: '240px',
        background: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '16px 10px',
        flexShrink: 0,
      }}
    >
      {/* Top Nav Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <div
          style={{
            padding: '4px 10px 10px 10px',
            fontSize: '11px',
            textTransform: 'uppercase',
            letterSpacing: '0.06em',
            color: 'var(--text-dim)',
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>{activeMode === 'endpoint' ? 'Endpoint Defense' : 'Fleet Management'}</span>
          <span
            style={{
              fontSize: '10px',
              padding: '1px 6px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-muted)',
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
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                background: isActive ? 'var(--bg-card)' : 'transparent',
                border: isActive ? '1px solid var(--border-default)' : '1px solid transparent',
                color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                fontSize: '13px',
                fontWeight: isActive ? 600 : 500,
                cursor: 'pointer',
                textAlign: 'left',
                width: '100%',
                boxShadow: isActive ? 'var(--shadow-sm)' : 'none',
                transition: 'background 0.1s ease',
              }}
              onMouseEnter={(e) => {
                if (!isActive) {
                  e.currentTarget.style.background = 'var(--bg-card-hover)';
                  e.currentTarget.style.color = 'var(--text-primary)';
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
                  size={15}
                  color={isActive ? 'var(--color-primary)' : 'var(--text-dim)'}
                />
                <span>{item.label}</span>
              </div>

              {item.badge && (
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 600,
                    padding: '1px 5px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-dim)',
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
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {/* Real-time Guard Toggle Card */}
        <div
          className="minimal-card"
          style={{ padding: '12px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Power size={13} color={realtimeProtected ? 'var(--color-emerald)' : 'var(--text-dim)'} />
              <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>Real-Time Guard</span>
            </div>
            {/* Minimal Switch */}
            <div
              onClick={() => onToggleRealtime(!realtimeProtected)}
              style={{
                width: '32px',
                height: '18px',
                borderRadius: '10px',
                background: realtimeProtected ? 'var(--color-emerald)' : 'var(--border-default)',
                display: 'flex',
                alignItems: 'center',
                padding: '2px',
                cursor: 'pointer',
                transition: 'background 0.15s ease',
              }}
            >
              <div
                style={{
                  width: '14px',
                  height: '14px',
                  borderRadius: '50%',
                  background: '#ffffff',
                  transform: realtimeProtected ? 'translateX(14px)' : 'translateX(0)',
                  transition: 'transform 0.15s ease',
                }}
              />
            </div>
          </div>
          <p style={{ fontSize: '11px', color: 'var(--text-dim)', lineHeight: 1.3 }}>
            {realtimeProtected ? 'Background driver telemetry active.' : 'Warning: Protection paused.'}
          </p>
        </div>

        {/* Live RAM Bar */}
        {metrics && (
          <div
            className="minimal-card"
            style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '6px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-dim)' }}>
              <span>RAM Load</span>
              <span className="font-mono" style={{ color: 'var(--text-primary)' }}>{metrics.memoryPercent || 0}%</span>
            </div>
            <div style={{ width: '100%', height: '4px', background: 'var(--bg-subtle)', borderRadius: '2px', overflow: 'hidden' }}>
              <div
                style={{
                  width: `${metrics.memoryPercent || 0}%`,
                  height: '100%',
                  background: 'var(--color-primary)',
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
