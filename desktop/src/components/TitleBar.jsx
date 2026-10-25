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
  Sun,
  Moon,
  User,
} from 'lucide-react';

export function TitleBar({
  isScanning,
  realtimeProtected,
  activeMode,
  onSwitchMode,
  refreshRate,
  onChangeRefreshRate,
  serverOnline,
  currentUser,
  theme = 'dark',
  onToggleTheme,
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
        background: 'linear-gradient(90deg, #050a16 0%, #070e1c 50%, #050a16 100%)',
        borderBottom: '1px solid rgba(56, 189, 248, 0.16)',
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
              background: 'linear-gradient(135deg, rgba(0, 229, 255, 0.22), rgba(2, 132, 199, 0.22))',
              border: '1px solid rgba(0, 229, 255, 0.45)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 0 8px rgba(0, 229, 255, 0.25)',
            }}
          >
            <Shield size={13} color="#00e5ff" strokeWidth={2.4} />
          </div>
          <span
            style={{
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-primary)',
            }}
          >
            System Revamp <span style={{ color: 'var(--color-primary)', fontWeight: 600, fontSize: '11px' }}>v2.0</span>
          </span>
        </div>

        {/* Dual Mode Switcher Pill */}
        <div
          className="no-drag"
          style={{
            display: 'flex',
            alignItems: 'center',
            background: 'var(--bg-subtle)',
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
              background: activeMode === 'endpoint' ? 'var(--bg-card)' : 'transparent',
              border: activeMode === 'endpoint' ? '1px solid rgba(0, 229, 255, 0.4)' : '1px solid transparent',
              color: activeMode === 'endpoint' ? '#00e5ff' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: activeMode === 'endpoint' ? 600 : 500,
              cursor: 'pointer',
              boxShadow: activeMode === 'endpoint' ? '0 0 8px rgba(0, 229, 255, 0.15)' : 'none',
              transition: 'all 0.12s ease',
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
              background: activeMode === 'fleet' ? 'var(--bg-card)' : 'transparent',
              border: activeMode === 'fleet' ? '1px solid rgba(0, 229, 255, 0.4)' : '1px solid transparent',
              color: activeMode === 'fleet' ? '#00e5ff' : 'var(--text-muted)',
              fontSize: '11px',
              fontWeight: activeMode === 'fleet' ? 600 : 500,
              cursor: 'pointer',
              boxShadow: activeMode === 'fleet' ? '0 0 8px rgba(0, 229, 255, 0.15)' : 'none',
              transition: 'all 0.12s ease',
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
              background: isScanning ? 'var(--color-primary)' : realtimeProtected ? 'var(--color-emerald)' : 'var(--color-rose)',
            }}
          />
          <span>
            {isScanning ? 'Scanning' : realtimeProtected ? 'Protected' : 'Paused'}
          </span>
        </div>
      </div>

      {/* Middle & Right Section: Server Health, User Chip, Theme Toggle, Auto-Refresh & Window Controls */}
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
        {/* Server Sync Status */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
            padding: '2px 8px',
            borderRadius: 'var(--radius-xs)',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            fontSize: '11px',
            color: 'var(--text-muted)',
          }}
          title={serverOnline ? 'Connected to Fleet Management Server (http://127.0.0.1:8000)' : 'Standalone Endpoint Defense (Server offline)'}
        >
          <div
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: serverOnline ? 'var(--color-emerald)' : 'var(--color-rose)',
            }}
          />
          <span style={{ fontSize: '11px', fontWeight: 500 }}>{serverOnline ? 'Fleet Sync' : 'Offline'}</span>
        </div>

        {/* Current User Chip (Fleet Mode) */}
        {currentUser && activeMode === 'fleet' && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '2px 8px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              fontSize: '11px',
              color: 'var(--text-primary)',
              maxWidth: '160px',
            }}
          >
            <User size={11} color="var(--color-primary)" />
            <span
              style={{
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                fontWeight: 600,
              }}
              title={currentUser.name || currentUser.email}
            >
              {currentUser.name || currentUser.email}
            </span>
          </div>
        )}

        {/* Theme Toggle Button */}
        <button
          onClick={onToggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} mode`}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '28px',
            height: '24px',
            borderRadius: 'var(--radius-xs)',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-primary)',
            cursor: 'pointer',
            transition: 'background 0.15s ease',
          }}
        >
          {theme === 'dark' ? <Sun size={13} color="#f59e0b" /> : <Moon size={13} color="#0284c7" />}
        </button>

        {/* Auto Refresh Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
          <RefreshCw size={11} color="var(--text-dim)" className={refreshRate !== 'off' ? 'animate-spin' : ''} />
          <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Refresh:</span>
          <select
            value={refreshRate}
            onChange={(e) => onChangeRefreshRate(e.target.value)}
            style={{
              background: 'var(--bg-card)',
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
        <div style={{ display: 'flex', alignItems: 'center', marginLeft: '4px' }}>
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
              borderRadius: 'var(--radius-xs)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--bg-card-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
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
              borderRadius: 'var(--radius-xs)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--bg-card-hover)';
              e.currentTarget.style.color = 'var(--text-primary)';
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
              borderRadius: 'var(--radius-xs)',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--color-rose)';
              e.currentTarget.style.color = '#ffffff';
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
