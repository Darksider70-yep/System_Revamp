import React from 'react';
import {
  ShieldCheck,
  Search,
  Cpu,
  Package,
  FileCheck2,
  Radio,
  Settings,
  Power,
  Activity,
} from 'lucide-react';

export function Sidebar({ currentTab, onSelectTab, realtimeProtected, onToggleRealtime, metrics }) {
  const navItems = [
    { id: 'protection', label: 'Protection Center', icon: ShieldCheck },
    { id: 'scanner', label: 'Deep Scanner', icon: Search },
    { id: 'drivers', label: 'Hardware Drivers', icon: Cpu },
    { id: 'software', label: 'Vulnerabilities', icon: Package },
    { id: 'threats', label: 'Authenticode', icon: FileCheck2 },
    { id: 'fleet', label: 'Fleet Sync', icon: Radio },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <aside
      style={{
        width: '240px',
        background: 'var(--bg-secondary)',
        borderRight: '1px solid var(--border-subtle)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '16px 12px',
        flexShrink: 0,
      }}
    >
      {/* Top Nav Items */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <div
          style={{
            padding: '4px 8px 12px 8px',
            fontSize: '11px',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
            color: 'var(--text-dim)',
            fontWeight: 600,
          }}
        >
          Security Modules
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
                gap: '12px',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: isActive ? 'linear-gradient(90deg, rgba(6, 182, 212, 0.15), rgba(6, 182, 212, 0.05))' : 'transparent',
                border: isActive ? '1px solid rgba(6, 182, 212, 0.3)' : '1px solid transparent',
                color: isActive ? '#38bdf8' : 'var(--text-muted)',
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
              <Icon size={17} strokeWidth={isActive ? 2.5 : 2} color={isActive ? '#06b6d4' : 'currentColor'} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bottom Protection Toggle & Hardware Telemetry */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {/* Realtime Protection Toggle Card */}
        <div
          style={{
            padding: '12px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(16, 24, 44, 0.8)',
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
            {realtimeProtected ? 'Kernel & driver telemetry actively monitored.' : 'Warning: Endpoint protection is paused.'}
          </p>
        </div>

        {/* Live Hardware Mini-Gauges */}
        {metrics && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(6, 12, 24, 0.6)',
              border: '1px solid rgba(255, 255, 255, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-dim)' }}>
              <span>Memory Usage</span>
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
