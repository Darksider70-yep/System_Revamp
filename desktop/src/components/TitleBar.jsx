import React, { useState, useEffect } from 'react';
import { Shield, Minus, Square, Copy, X } from 'lucide-react';

export function TitleBar({ isScanning, realtimeProtected }) {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (window.electronAPI?.windowControls) {
      window.electronAPI.windowControls.isMaximized().then(setIsMaximized);
      const unsubscribe = window.electronAPI.windowControls.onMaximizeChange(setIsMaximized);
      return () => unsubscribe();
    }
  }, []);

  const handleMinimize = () => {
    window.electronAPI?.windowControls?.minimize();
  };

  const handleMaximize = () => {
    window.electronAPI?.windowControls?.maximize().then(setIsMaximized);
  };

  const handleClose = () => {
    window.electronAPI?.windowControls?.close();
  };

  return (
    <header
      className="drag-region"
      style={{
        height: '42px',
        background: 'rgba(12, 18, 34, 0.95)',
        borderBottom: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingLeft: '14px',
        paddingRight: '6px',
        zIndex: 9999,
      }}
    >
      {/* Brand & Status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
        <div
          style={{
            width: '24px',
            height: '24px',
            borderRadius: '6px',
            background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 12px rgba(6, 182, 212, 0.4)',
          }}
        >
          <Shield size={14} color="#ffffff" strokeWidth={2.5} />
        </div>
        <span
          className="font-display"
          style={{
            fontSize: '13px',
            fontWeight: 600,
            letterSpacing: '0.02em',
            color: '#f8fafc',
          }}
        >
          System Revamp <span style={{ color: 'var(--text-dim)', fontWeight: 400 }}>| Endpoint Security</span>
        </span>

        {/* Live Protection Status Pill */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '3px 8px',
            borderRadius: 'var(--radius-full)',
            background: isScanning
              ? 'rgba(6, 182, 212, 0.15)'
              : realtimeProtected
              ? 'rgba(16, 185, 129, 0.12)'
              : 'rgba(244, 63, 94, 0.12)',
            border: `1px solid ${
              isScanning
                ? 'rgba(6, 182, 212, 0.3)'
                : realtimeProtected
                ? 'rgba(16, 185, 129, 0.25)'
                : 'rgba(244, 63, 94, 0.25)'
            }`,
            marginLeft: '8px',
          }}
        >
          <div
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: isScanning ? '#06b6d4' : realtimeProtected ? '#10b981' : '#f43f5e',
              boxShadow: isScanning
                ? '0 0 8px #06b6d4'
                : realtimeProtected
                ? '0 0 8px #10b981'
                : '0 0 8px #f43f5e',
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
            {isScanning ? 'Scanning...' : realtimeProtected ? 'Protected' : 'Protection Paused'}
          </span>
        </div>
      </div>

      {/* Windows Window Controls */}
      <div className="no-drag" style={{ display: 'flex', alignItems: 'center' }}>
        <button
          onClick={handleMinimize}
          title="Minimize"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            width: '42px',
            height: '34px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background 0.15s, color 0.15s',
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
          <Minus size={14} />
        </button>

        <button
          onClick={handleMaximize}
          title={isMaximized ? 'Restore' : 'Maximize'}
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            width: '42px',
            height: '34px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background 0.15s, color 0.15s',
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
          {isMaximized ? <Copy size={12} /> : <Square size={12} />}
        </button>

        <button
          onClick={handleClose}
          title="Close to System Tray"
          style={{
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            width: '42px',
            height: '34px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            transition: 'background 0.15s, color 0.15s',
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
          <X size={15} />
        </button>
      </div>
    </header>
  );
}
