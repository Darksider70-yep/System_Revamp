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
  LogOut,
  UserCheck,
  Lock,
} from 'lucide-react';
import { realtimeGuard } from '../assets/illustrations';

export function Sidebar({
  currentTab,
  onSelectTab,
  activeMode,
  realtimeProtected,
  onToggleRealtime,
  metrics,
  currentUser,
  onLogout,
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
      className="circuit-cut"
      style={{
        width: '240px',
        background: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '16px 12px',
        flexShrink: 0,
        position: 'relative',
      }}
    >
      {/* Top Nav Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
        {/* Brand Lockup from Mockup */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '4px 8px 14px 8px',
            borderBottom: '1px solid rgba(56, 189, 248, 0.1)',
            marginBottom: '8px',
          }}
        >
          <div
            style={{
              width: '30px',
              height: '30px',
              borderRadius: 'var(--radius-xs)',
              background: 'linear-gradient(135deg, rgba(0, 229, 255, 0.22), rgba(2, 132, 199, 0.22))',
              border: '1px solid rgba(0, 229, 255, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 10px rgba(0, 229, 255, 0.25)',
              flexShrink: 0,
            }}
          >
            <ShieldCheck size={17} color="#00e5ff" />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '0.02em' }}>
              System Revamp
            </span>
            <span style={{ fontSize: '10px', color: 'var(--color-primary)', fontFamily: 'var(--font-mono)' }}>
              v2.0 // {activeMode === 'endpoint' ? 'Endpoint Defense' : 'Fleet Admin'}
            </span>
          </div>
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={isActive ? 'active-cyber-pill' : ''}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: isActive ? undefined : 'transparent',
                border: isActive ? undefined : '1px solid transparent',
                color: isActive ? '#ffffff' : 'var(--text-muted)',
                fontSize: '13px',
                fontWeight: isActive ? 600 : 500,
                cursor: 'pointer',
                textAlign: 'left',
                width: '100%',
                transition: 'all 0.12s ease',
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
                  color={isActive ? '#00e5ff' : 'var(--text-dim)'}
                  style={{
                    filter: isActive ? 'drop-shadow(0 0 6px rgba(0, 229, 255, 0.6))' : 'none',
                  }}
                />
                <span>{item.label}</span>
              </div>

              {item.badge && (
                <span
                  style={{
                    fontSize: '9px',
                    fontWeight: 700,
                    padding: '1px 5px',
                    borderRadius: 'var(--radius-xs)',
                    background: isActive ? 'rgba(0, 229, 255, 0.15)' : 'var(--bg-subtle)',
                    border: `1px solid ${isActive ? 'rgba(0, 229, 255, 0.4)' : 'var(--border-subtle)'}`,
                    color: isActive ? '#00e5ff' : 'var(--text-dim)',
                  }}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Section: Fleet Identity or Endpoint Telemetry */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {activeMode === 'fleet' ? (
          <>
            {currentUser ? (
              <div
                className="minimal-card"
                style={{
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <div
                      style={{
                        width: '28px',
                        height: '28px',
                        borderRadius: 'var(--radius-xs)',
                        background: 'var(--color-primary)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '11px',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      {currentUser.name
                        ? currentUser.name.slice(0, 2).toUpperCase()
                        : currentUser.email
                        ? currentUser.email.slice(0, 2).toUpperCase()
                        : 'AD'}
                    </div>
                    <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column' }}>
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: 600,
                          color: 'var(--text-primary)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={currentUser.name || currentUser.email}
                      >
                        {currentUser.name || 'Administrator'}
                      </span>
                      <span
                        style={{
                          fontSize: '10px',
                          color: 'var(--text-dim)',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                        title={currentUser.email}
                      >
                        {currentUser.email}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={onLogout}
                    title="Sign Out of Fleet Management"
                    style={{
                      background: 'transparent',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-xs)',
                      color: 'var(--text-muted)',
                      width: '26px',
                      height: '26px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      flexShrink: 0,
                      transition: 'all 0.15s ease',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'var(--bg-subtle)';
                      e.currentTarget.style.color = 'var(--color-rose)';
                      e.currentTarget.style.borderColor = 'var(--color-rose)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'transparent';
                      e.currentTarget.style.color = 'var(--text-muted)';
                      e.currentTarget.style.borderColor = 'var(--border-subtle)';
                    }}
                  >
                    <LogOut size={12} />
                  </button>
                </div>

                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: '6px',
                    borderTop: '1px solid var(--border-subtle)',
                    fontSize: '10px',
                  }}
                >
                  <span style={{ color: 'var(--text-dim)' }}>Role:</span>
                  <span
                    style={{
                      padding: '1px 6px',
                      borderRadius: 'var(--radius-xs)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--color-primary)',
                      fontWeight: 600,
                    }}
                  >
                    {currentUser.role || 'SuperAdmin'}
                  </span>
                </div>
              </div>
            ) : (
              <div
                className="minimal-card"
                style={{
                  padding: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Lock size={14} color="var(--color-amber)" />
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Fleet Auth Required
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--text-dim)' }}>
                    Sign in to access controls
                  </span>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {/* Real-time Guard Toggle Card */}
            <div
              className="minimal-card"
              style={{ padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: '8px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <img
                    src={realtimeGuard}
                    alt="Real-Time Guard Daemon"
                    style={{
                      width: '28px',
                      height: 'auto',
                      filter: realtimeProtected
                        ? 'drop-shadow(0 2px 8px rgba(6, 182, 212, 0.4))'
                        : 'grayscale(1) opacity(0.5)',
                    }}
                  />
                  <div style={{ display: 'flex', flexDirection: 'column' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      Real-Time Guard
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        color: realtimeProtected ? 'var(--color-emerald)' : 'var(--color-rose)',
                      }}
                    >
                      {realtimeProtected ? 'ACTIVE' : 'PAUSED'}
                    </span>
                  </div>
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
              <p style={{ fontSize: '10px', color: 'var(--text-dim)', lineHeight: 1.3, margin: 0 }}>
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
          </>
        )}
      </div>
    </aside>
  );
}
