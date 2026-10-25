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
  Layers,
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
        height: '46px',
        background: 'rgba(9, 14, 28, 0.95)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: '14px',
        paddingRight: '6px',
        zIndex: 9999,
        backdropFilter: 'blur(20px)',
      }}
    >
      {/* Brand & Mode Switcher */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '7px',
              background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 14px rgba(6, 182, 212, 0.5)',
            }}
          >
            <Shield size={15} color="#ffffff" strokeWidth={2.5} />
          </div>
          <span
            className="font-display"
            style={{
              fontSize: '13px',
              fontWeight: 700,
              letterSpacing: '0.02em',
              color: '#f8fafc',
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
            background: 'rgba(255, 255, 255, 0.05)',
            padding: '2px',
            borderRadius: 'var(--radius-full)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            onClick={() => onSwitchMode('endpoint')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              background: activeMode === 'endpoint' ? 'linear-gradient(135deg, #06b6d4, #0284c7)' : 'transparent',
              border: 'none',
              color: activeMode === 'endpoint' ? '#ffffff' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: activeMode === 'endpoint' ? 600 : 500,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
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
              padding: '4px 12px',
              borderRadius: 'var(--radius-full)',
              background: activeMode === 'fleet' ? 'linear-gradient(135deg, #8b5cf6, #6d28d9)' : 'transparent',
              border: 'none',
              color: activeMode === 'fleet' ? '#ffffff' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: activeMode === 'fleet' ? 600 : 500,
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <Server size={12} />
            <span>Fleet Operations</span>
          </button>
        </div>

        {/* Live Status Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '3px 9px',
            borderRadius: 'var(--radius-full)',
            background: isScanning
              ? 'rgba(6, 182, 212, 0.15)'
              : realtimeProtected
              ? 'rgba(16, 185, 129, 0.12)'
              : 'rgba(244, 63, 94, 0.12)',
            border: `1px solid ${
              isScanning
                ? 'rgba(6, 182, 212, 0.35)'
                : realtimeProtected
                ? 'rgba(16, 185, 129, 0.3)'
                : 'rgba(244, 63, 94, 0.3)'
            }`,
          }}
        >
          <div
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: isScanning ? '#06b6d4' : realtimeProtected ? '#10b981' : '#f43f5e',
              boxShadow: isScanning
                ? '0 0 10px #06b6d4'
                : realtimeProtected
                ? '0 0 10px #10b981'
                : '0 0 10px #f43f5e',
            }}
          />
          <span
            style={{
              fontSize: '10px',
              fontWeight: 600,
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: isScanning ? '#06b6d4' : realtimeProtected ? '#10b981' : '#f43f5e',
            }}
          >
            {isScanning ? 'Deep Scanning' : realtimeProtected ? 'Protected' : 'Paused'}
          </span>
        </div>
      </div>

      {/* Middle & Right Section: Auto-Refresh & Window Controls */}
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {/* Auto Refresh Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <RefreshCw size={12} color="var(--text-dim)" className={refreshRate !== 'off' ? 'animate-spin' : ''} />
          <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Refresh:</span>
          <select
            value={refreshRate}
            onChange={(e) => onChangeRefreshRate(e.target.value)}
            style={{
              background: 'rgba(255, 255, 255, 0.05)',
              border: '1px solid var(--border-subtle)',
              color: '#f8fafc',
              fontSize: '11px',
              borderRadius: '6px',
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
              width: '38px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              borderRadius: '4px',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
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
              width: '38px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              borderRadius: '4px',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)';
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
              width: '38px',
              height: '32px',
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
