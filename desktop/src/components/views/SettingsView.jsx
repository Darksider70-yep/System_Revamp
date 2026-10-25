import React, { useState } from 'react';
import {
  Settings,
  Bell,
  Shield,
  Laptop,
  Server,
  Save,
  CheckCircle2,
  RotateCw,
  Sliders,
  Power,
} from 'lucide-react';
import { desktopApi } from '../../api/client';

export function SettingsView({ refreshRate, onChangeRefreshRate }) {
  const [autostart, setAutostart] = useState(true);
  const [closeToTray, setCloseToTray] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [serverUrl, setServerUrl] = useState(desktopApi.serverUrl);
  const [testingServer, setTestingServer] = useState(false);
  const [serverStatus, setServerStatus] = useState(null);
  const [saved, setSaved] = useState(false);

  const handleTestConnection = async () => {
    setTestingServer(true);
    desktopApi.setServerUrl(serverUrl);
    const isOnline = await desktopApi.checkServerHealth();
    setTestingServer(false);
    setServerStatus(isOnline ? 'online' : 'offline');
  };

  const handleSave = () => {
    desktopApi.setServerUrl(serverUrl);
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
          System Revamp Configuration & Engine Settings
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Manage local client background residency, fleet server API connectivity, and telemetry polling frequencies.
        </p>
      </div>

      {/* Group 1: Fleet Server Connection */}
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Server size={18} color="#06b6d4" />
          <h3 className="font-display" style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc' }}>
            Central Fleet Management Server
          </h3>
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
              FastAPI Endpoint URL
            </label>
            <input
              type="text"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="e.g. http://127.0.0.1:8000"
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(12, 18, 34, 0.8)',
                border: '1px solid var(--border-subtle)',
                color: '#f8fafc',
                fontSize: '13px',
                outline: 'none',
              }}
            />
          </div>

          <button
            onClick={handleTestConnection}
            disabled={testingServer}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 18px',
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid var(--border-subtle)',
              color: '#f8fafc',
              fontSize: '12px',
              fontWeight: 600,
              cursor: testingServer ? 'not-allowed' : 'pointer',
            }}
          >
            {testingServer ? <RotateCw size={13} className="animate-spin" /> : null}
            <span>{testingServer ? 'Testing...' : 'Test Connection'}</span>
          </button>
        </div>

        {serverStatus && (
          <div
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              background: serverStatus === 'online' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
              border: `1px solid ${serverStatus === 'online' ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
              color: serverStatus === 'online' ? '#10b981' : '#f59e0b',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            {serverStatus === 'online'
              ? '✓ Central FastAPI server connected and responding normally.'
              : '⚡ Server unreachable. Local endpoint protection is operating autonomously.'}
          </div>
        )}
      </div>

      {/* Group 2: Desktop & Windows Integration */}
      <div className="glass-panel" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Sliders size={18} color="#10b981" />
          <h3 className="font-display" style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc' }}>
            Desktop & System Integration
          </h3>
        </div>

        {/* Setting 1 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
              Launch at Windows Startup
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
              Automatically boot the System Revamp daemon with Windows to maintain continuous protection.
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

        {/* Setting 2 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
              Minimize to System Tray on Close
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
              Closing the desktop dashboard keeps the application resident in the taskbar tray.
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

        {/* Setting 3 */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
              Windows Toast Alerts
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
              Trigger desktop popups when a PnP device encounters a hardware error (Code 28/10/22) or winget vulnerability.
            </div>
          </div>
          <input
            type="checkbox"
            checked={notifications}
            onChange={(e) => setNotifications(e.target.checked)}
            style={{ width: '18px', height: '18px', accentColor: '#06b6d4', cursor: 'pointer' }}
          />
        </div>
      </div>

      {/* Save Button */}
      <button
        onClick={handleSave}
        style={{
          alignSelf: 'flex-start',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '12px 28px',
          borderRadius: 'var(--radius-full)',
          background: saved ? 'linear-gradient(135deg, #10b981, #059669)' : 'linear-gradient(135deg, #06b6d4, #0284c7)',
          border: 'none',
          color: '#ffffff',
          fontSize: '13px',
          fontWeight: 700,
          cursor: 'pointer',
          boxShadow: '0 4px 20px rgba(6, 182, 212, 0.4)',
        }}
      >
        <Save size={15} />
        <span>{saved ? 'Preferences Saved!' : 'Save Settings'}</span>
      </button>
    </div>
  );
}
