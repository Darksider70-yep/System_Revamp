import React, { useState } from 'react';
import {
  Server,
  Save,
  RotateCw,
  Sliders,
  Shield,
  CheckCircle2,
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
    setServerStatus(null);
    try {
      desktopApi.setServerUrl(serverUrl.trim());
      const isOnline = await desktopApi.checkServerHealth();
      setServerStatus(isOnline ? 'online' : 'offline');
    } catch (err) {
      console.error('[SettingsView] Connection test error:', err);
      setServerStatus('offline');
    } finally {
      setTestingServer(false);
    }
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
          flexDirection: 'column',
          gap: '4px',
        }}
      >
        <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          SYSTEM REVAMP // SYSTEM PREFERENCES
        </div>
        <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
          System Revamp Configuration & Settings
        </h1>
        <div style={{ width: '38px', height: '2px', background: '#00e5ff', borderRadius: '2px', marginBottom: '6px', boxShadow: '0 0 6px #00e5ff' }} />
        <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          Manage endpoint daemon settings, telemetry polling intervals, and central fleet API connectivity.
        </p>
      </div>

      {/* Group 1: Appearance & Theme */}
      <div className="tech-panel circuit-cut" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
              Interface Theme
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
              Permanent Cyber Dark Theme with near-black navy surfaces, ambient dot-matrix HUD, and electric cyan accents.
            </div>
          </div>

          <div
            className="badge-clean badge-cyan"
            style={{ padding: '6px 12px', fontSize: '11px', fontWeight: 700 }}
          >
            <Shield size={12} color="#00e5ff" />
            <span>Cyber Dark Active</span>
          </div>
        </div>
      </div>

      {/* Group 2: Fleet Server Connection */}
      <div className="minimal-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Server size={16} color="var(--color-primary)" />
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
            Central Fleet Management Server
          </h3>
        </div>

        <div style={{ display: 'flex', gap: '10px', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase', marginBottom: '6px' }}>
              FastAPI Endpoint URL
            </label>
            <input
              type="text"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="e.g. http://127.0.0.1:8000"
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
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
              padding: '9px 16px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: testingServer ? 'not-allowed' : 'pointer',
            }}
          >
            {testingServer ? <RotateCw size={12} className="animate-spin" /> : null}
            <span>{testingServer ? 'Testing...' : 'Test Connection'}</span>
          </button>
        </div>

        {serverStatus && (
          <div
            className={`badge-clean ${serverStatus === 'online' ? 'badge-emerald' : 'badge-amber'}`}
            style={{ alignSelf: 'flex-start', padding: '6px 12px' }}
          >
            {serverStatus === 'online'
              ? '✓ Central FastAPI server connected and responding normally.'
              : '⚡ Server unreachable. Local endpoint protection is operating autonomously.'}
          </div>
        )}
      </div>

      {/* Group 3: Desktop & Windows Integration */}
      <div className="minimal-card" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Sliders size={16} color="var(--color-emerald)" />
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
            Desktop & Daemon Residency
          </h3>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
              Launch at Windows Startup
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
              Automatically boot the System Revamp daemon with Windows to maintain continuous protection.
            </div>
          </div>
          <input
            type="checkbox"
            checked={autostart}
            onChange={(e) => setAutostart(e.target.checked)}
            style={{ width: '16px', height: '16px', cursor: 'pointer' }}
          />
        </div>

        <div style={{ height: '1px', background: 'var(--border-subtle)' }} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
              Minimize to System Tray on Close
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
              Closing the desktop dashboard keeps the application resident in the taskbar tray.
            </div>
          </div>
          <input
            type="checkbox"
            checked={closeToTray}
            onChange={(e) => setCloseToTray(e.target.checked)}
            style={{ width: '16px', height: '16px', cursor: 'pointer' }}
          />
        </div>

        <div style={{ height: '1px', background: 'var(--border-subtle)' }} />

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '2px' }}>
              Windows Toast Alerts
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
              Trigger desktop popups when a PnP device encounters a hardware error (Code 28/10/22) or winget vulnerability.
            </div>
          </div>
          <input
            type="checkbox"
            checked={notifications}
            onChange={(e) => setNotifications(e.target.checked)}
            style={{ width: '16px', height: '16px', cursor: 'pointer' }}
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
          gap: '6px',
          padding: '8px 20px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--color-primary)',
          border: 'none',
          color: '#ffffff',
          fontSize: '12px',
          fontWeight: 600,
          cursor: 'pointer',
        }}
      >
        <Save size={13} />
        <span>{saved ? 'Preferences Saved!' : 'Save Preferences'}</span>
      </button>
    </div>
  );
}

export default SettingsView;
