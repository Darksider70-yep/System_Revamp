import React, { useState, useEffect } from 'react';
import {
  Shield,
  Minus,
  Square,
  Copy,
  X,
  Server,
  RefreshCw,
  Laptop,
} from 'lucide-react';

export function TitleBar({
  isScanning,
  realtimeProtected,
  activeMode,
  onSwitchMode,
  refreshRate,
  onChangeRefreshRate,
  serverOnline,
}) {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (window.electronAPI?.windowControls) {
      window.electronAPI.windowControls.isMaximized().then(setIsMaximized);
      const unsubscribe = window.electronAPI.windowControls.onMaximizeChange(setIsMaximized);
      return () => unsubscribe();
    }
  }, []);

  const handleMinimize = () => window.electronAPI?.windowControls?.minimize();
  const handleMaximize = () => window.electronAPI?.windowControls?.maximize().then(setIsMaximized);
  const handleClose = () => window.electronAPI?.windowControls?.close();

  return (
    <header
      className="drag-region"
      style={{
        height: '42px',
        background: 'var(--bg-header)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: '14px',
        paddingRight: '6px',
        zIndex: 9999,
      }}
    >
      {/* Brand & Mode Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div
            style={{
              width: '24px',
              height: '24px',
              borderRadius: '6px',
              background: '#0284c7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Shield size={14} color="#ffffff" strokeWidth={2.4} />
          </div>
          <span
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            System Revamp <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>v2.0</span>
          </span>
        </div>

        {/* Dual Mode Switcher Pill */}
        <div
          className="no-drag"
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'var(--bg-base)',
            padding: '2px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            onClick={() => onSwitchMode('endpoint')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: 'var(--radius-xs)',
              background: activeMode === 'endpoint' ? '#1e293b' : 'transparent',
              border: activeMode === 'endpoint' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: activeMode === 'endpoint' ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: activeMode === 'endpoint' ? 600 : 500,
              cursor: 'pointer',
            }}
          >
            <Laptop size={12} />
            <span>My Endpoint</span>
          </button>

          <button
            onClick={() => onSwitchMode('fleet')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              borderRadius: 'var(--radius-xs)',
              background: activeMode === 'fleet' ? '#1e293b' : 'transparent',
              border: activeMode === 'fleet' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: activeMode === 'fleet' ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: activeMode === 'fleet' ? 600 : 500,
              cursor: 'pointer',
            }}
          >
            <Server size={12} />
            <span>Fleet Operations</span>
          </button>
        </div>

        {/* Status indicator */}
        <div
          className={`badge-clean ${
            isScanning ? 'badge-neutral' : realtimeProtected ? 'badge-emerald' : 'badge-rose'
          }`}
        >
          <div
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: isScanning ? '#0ea5e9' : realtimeProtected ? '#10b981' : '#f43f5e',
            }}
          />
          <span>
            {isScanning ? 'Scanning' : realtimeProtected ? 'Protected' : 'Paused'}
          </span>
        </div>
      </div>

      {/* Middle & Right Section: Auto-Refresh & Window Controls */}
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        {/* Auto Refresh Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <RefreshCw size={11} color="var(--text-dim)" className={refreshRate !== 'off' ? 'animate-spin' : ''} />
          <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Refresh:</span>
          <select
            value={refreshRate}
            onChange={(e) => onChangeRefreshRate(e.target.value)}
            style={{
              background: 'var(--bg-base)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
              fontSize: '11px',
              borderRadius: 'var(--radius-xs)',
              padding: '2px 6px',
              outline: 'none',
              cursor: 'pointer',
            }}
          >
            <option value="off">Off</option>
            <option value="3s">3s</option>
            <option value="5s">5s</option>
            <option value="10s">10s</option>
            <option value="30s">30s</option>
          </select>
        </div>

        {/* Windows Window Controls */}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          <button
            onClick={handleMinimize}
            title="Minimize"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              width: '36px',
              height: '30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              borderRadius: '4px',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#1e293b';
              e.currentTarget.style.color = '#fff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--text-muted)';
            }}
          >
            <Minus size={13} />
          </button>

          <button
            onClick={handleMaximize}
            title={isMaximized ? 'Restore' : 'Maximize'}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              width: '36px',
              height: '30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              borderRadius: '4px',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#1e293b';
              e.currentTarget.style.color = '#fff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--text-muted)';
            }}
          >
            {isMaximized ? <Copy size={11} /> : <Square size={11} />}
          </button>

          <button
            onClick={handleClose}
            title="Minimize to System Tray"
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--text-muted)',
              width: '36px',
              height: '30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              borderRadius: '4px',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#e11d48';
              e.currentTarget.style.color = '#fff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
              e.currentTarget.style.color = 'var(--text-muted)';
            }}
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </header>
  );
}
