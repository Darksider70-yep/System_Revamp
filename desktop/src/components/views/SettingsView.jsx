import React, { useState } from 'react';
import { Settings, Bell, Shield, Laptop, MonitorCheck, Save } from 'lucide-react';

export function SettingsView() {
  const [autostart, setAutostart] = useState(true);
  const [closeToTray, setCloseToTray] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [scanInterval, setScanInterval] = useState('hourly');
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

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
      <div>
        <h2 className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
          Endpoint Security Preferences
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Configure startup behavior, tray residency, background scanner intervals, and toast alerts.
        </p>
      </div>

      <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Preference 1 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
              Launch at Windows Startup
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
              Automatically initialize System Revamp background protection when logging into Windows.
            </div>
          </div>
          <input
            type="checkbox"
            checked={autostart}
            onChange={(e) => setAutostart(e.target.checked)}
            style={{ width: '18px', height: '18px', accentColor: '#06b6d4', cursor: 'pointer' }}
          />
        </div>

        <div style={{ height: '1px', background: 'var(--border-subtle)' }} />

        {/* Preference 2 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
              Minimize to System Tray on Close
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
              Clicking the window close button hides the interface in the taskbar tray to maintain protection.
            </div>
          </div>
          <input
            type="checkbox"
            checked={closeToTray}
            onChange={(e) => setCloseToTray(e.target.checked)}
            style={{ width: '18px', height: '18px', accentColor: '#06b6d4', cursor: 'pointer' }}
          />
        </div>

        <div style={{ height: '1px', background: 'var(--border-subtle)' }} />

        {/* Preference 3 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
              Desktop Threat Notifications
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
              Display native Windows notifications whenever a PnP driver fails or software vulnerability is detected.
            </div>
          </div>
          <input
            type="checkbox"
            checked={notifications}
            onChange={(e) => setNotifications(e.target.checked)}
            style={{ width: '18px', height: '18px', accentColor: '#06b6d4', cursor: 'pointer' }}
          />
        </div>

        <div style={{ height: '1px', background: 'var(--border-subtle)' }} />

        {/* Preference 4 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
              Background Telemetry Interval
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
              Frequency of automated background telemetry collection and health checks.
            </div>
          </div>
          <select
            value={scanInterval}
            onChange={(e) => setScanInterval(e.target.value)}
            style={{
              padding: '6px 12px',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(12, 18, 34, 0.9)',
              border: '1px solid var(--border-subtle)',
              color: '#f8fafc',
              fontSize: '12px',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="15m">Every 15 Minutes</option>
            <option value="hourly">Hourly (Recommended)</option>
            <option value="daily">Daily</option>
          </select>
        </div>
      </div>

      <button
        onClick={handleSave}
        style={{
          alignSelf: 'flex-start',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '10px 24px',
          borderRadius: 'var(--radius-full)',
          background: saved ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #06b6d4, #0284c7)',
          border: 'none',
          color: '#ffffff',
          fontSize: '13px',
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'all 0.2s ease',
        }}
      >
        <Save size={15} />
        <span>{saved ? 'Preferences Saved!' : 'Save Preferences'}</span>
      </button>
    </div>
  );
}
