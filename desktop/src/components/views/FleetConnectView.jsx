import React, { useState } from 'react';
import { Radio, Server, CheckCircle2, Shield, Key, ArrowRight, RotateCw } from 'lucide-react';

export function FleetConnectView() {
  const [serverUrl, setServerUrl] = useState('http://localhost:8000');
  const [token, setToken] = useState('');
  const [status, setStatus] = useState({ enrolled: false, message: 'Standby / Local Protection Mode' });
  const [isConnecting, setIsConnecting] = useState(false);

  const handleEnroll = async (e) => {
    e.preventDefault();
    setIsConnecting(true);
    try {
      if (window.electronAPI?.fleet) {
        const res = await window.electronAPI.fleet.enroll(serverUrl, token);
        setStatus({ enrolled: true, message: `Connected to Central Fleet Server: ${serverUrl}` });
      }
    } finally {
      setIsConnecting(false);
    }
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
          Fleet Synchronization & Server Enrollment
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Link this desktop client to a central university lab or corporate fleet server for remote compliance and staged remediations.
        </p>
      </div>

      {/* Connection Status Card */}
      <div
        className="glass-panel"
        style={{
          padding: '24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderLeft: `4px solid ${status.enrolled ? '#10b981' : '#06b6d4'}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'rgba(6, 182, 212, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Server size={22} color="#06b6d4" />
          </div>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 600, color: '#f8fafc', marginBottom: '3px' }}>
              {status.enrolled ? 'Enrolled with Central Fleet' : 'Autonomous Local Mode'}
            </div>
            <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>{status.message}</div>
          </div>
        </div>

        <span
          style={{
            padding: '4px 10px',
            borderRadius: 'var(--radius-full)',
            background: status.enrolled ? 'rgba(16, 185, 129, 0.15)' : 'rgba(6, 182, 212, 0.15)',
            color: status.enrolled ? '#10b981' : '#06b6d4',
            fontSize: '11px',
            fontWeight: 600,
          }}
        >
          {status.enrolled ? 'SYNCING ACTIVE' : 'LOCAL ENGINE READY'}
        </span>
      </div>

      {/* Enrollment Form */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 style={{ fontSize: '15px', fontWeight: 600, color: '#f8fafc', marginBottom: '16px' }}>
          Enroll with Organization Server
        </h3>

        <form onSubmit={handleEnroll} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
              Central Fleet Server URL
            </label>
            <input
              type="text"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="e.g. https://fleet.internal.univ.edu:8000"
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(12, 18, 34, 0.8)',
                border: '1px solid var(--border-subtle)',
                color: '#f8fafc',
                fontSize: '13px',
                outline: 'none',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
              One-Time Enrollment Token
            </label>
            <input
              type="text"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste token provided by your system administrator..."
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 'var(--radius-md)',
                background: 'rgba(12, 18, 34, 0.8)',
                border: '1px solid var(--border-subtle)',
                color: '#f8fafc',
                fontSize: '13px',
                outline: 'none',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isConnecting}
            style={{
              alignSelf: 'flex-start',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 22px',
              borderRadius: 'var(--radius-full)',
              background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
              border: 'none',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: isConnecting ? 'not-allowed' : 'pointer',
              marginTop: '8px',
            }}
          >
            {isConnecting ? (
              <>
                <RotateCw size={14} className="animate-spin" />
                <span>Connecting to Server...</span>
              </>
            ) : (
              <>
                <span>Enroll Endpoint</span>
                <ArrowRight size={14} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
