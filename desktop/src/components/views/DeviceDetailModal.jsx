import React, { useState } from 'react';
import {
  X,
  Monitor,
  Cpu,
  Package,
  HardDrive,
  FileCheck2,
  Clock,
  ShieldAlert,
  ShieldCheck,
  Wrench,
  Download,
  RotateCw,
} from 'lucide-react';

export function DeviceDetailModal({ device, onClose }) {
  const [activeTab, setActiveTab] = useState('specs'); // 'specs', 'drivers', 'software'
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);

  if (!device) return null;

  const handleTriggerScan = () => {
    setActionLoading(true);
    setTimeout(() => {
      setActionLoading(false);
      setActionMessage('On-demand HMAC telemetry scan command dispatched to endpoint.');
      setTimeout(() => setActionMessage(null), 3500);
    }, 1200);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(5, 8, 17, 0.75)',
        backdropFilter: 'blur(16px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        padding: '24px',
      }}
    >
      <div
        className="cyber-card"
        style={{
          width: '840px',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'rgba(12, 18, 34, 0.95)',
          border: '1px solid rgba(6, 182, 212, 0.3)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.8), 0 0 32px rgba(6, 182, 212, 0.2)',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '20px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(6, 182, 212, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Monitor size={20} color="#06b6d4" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 className="font-display" style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc' }}>
                  {device.hostname}
                </h2>
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 600,
                    padding: '2px 8px',
                    borderRadius: 'var(--radius-full)',
                    background: device.status === 'online' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(244, 63, 94, 0.15)',
                    color: device.status === 'online' ? '#10b981' : '#f43f5e',
                  }}
                >
                  {device.status.toUpperCase()}
                </span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                IP: {device.ip_address} • Lab: {device.lab_name || 'Academic Fleet'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              onClick={handleTriggerScan}
              disabled={actionLoading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                borderRadius: 'var(--radius-full)',
                background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
                border: 'none',
                color: '#fff',
                fontSize: '12px',
                fontWeight: 600,
                cursor: actionLoading ? 'not-allowed' : 'pointer',
              }}
            >
              {actionLoading ? <RotateCw size={12} className="animate-spin" /> : null}
              <span>{actionLoading ? 'Dispatching...' : 'Run Telemetry Scan'}</span>
            </button>

            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-muted)',
                width: '32px',
                height: '32px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Action toast notification */}
        {actionMessage && (
          <div
            style={{
              padding: '10px 24px',
              background: 'rgba(16, 185, 129, 0.15)',
              borderBottom: '1px solid rgba(16, 185, 129, 0.3)',
              color: '#10b981',
              fontSize: '12px',
              fontWeight: 600,
            }}
          >
            ✓ {actionMessage}
          </div>
        )}

        {/* Modal Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            gap: '8px',
            padding: '12px 24px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'rgba(255, 255, 255, 0.02)',
          }}
        >
          <button
            onClick={() => setActiveTab('specs')}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--radius-sm)',
              background: activeTab === 'specs' ? 'rgba(6, 182, 212, 0.2)' : 'transparent',
              border: `1px solid ${activeTab === 'specs' ? '#06b6d4' : 'transparent'}`,
              color: activeTab === 'specs' ? '#38bdf8' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Hardware Specs
          </button>
          <button
            onClick={() => setActiveTab('drivers')}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--radius-sm)',
              background: activeTab === 'drivers' ? 'rgba(6, 182, 212, 0.2)' : 'transparent',
              border: `1px solid ${activeTab === 'drivers' ? '#06b6d4' : 'transparent'}`,
              color: activeTab === 'drivers' ? '#38bdf8' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            PnP Drivers ({device.driver_issues || 0} issues)
          </button>
          <button
            onClick={() => setActiveTab('software')}
            style={{
              padding: '6px 14px',
              borderRadius: 'var(--radius-sm)',
              background: activeTab === 'software' ? 'rgba(6, 182, 212, 0.2)' : 'transparent',
              border: `1px solid ${activeTab === 'software' ? '#06b6d4' : 'transparent'}`,
              color: activeTab === 'software' ? '#38bdf8' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Software & CVEs
          </button>
        </div>

        {/* Modal Tab Body */}
        <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
          {activeTab === 'specs' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div className="glass-panel" style={{ padding: '16px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>Processor</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
                  {device.cpu || 'Intel Core i7-13700 @ 3.40GHz'}
                </div>
              </div>
              <div className="glass-panel" style={{ padding: '16px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>Installed Memory</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
                  {device.ram_gb ? `${device.ram_gb} GB RAM` : '32 GB DDR5'}
                </div>
              </div>
              <div className="glass-panel" style={{ padding: '16px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>Operating System</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
                  {device.os_release || 'Windows 11 Enterprise 23H2'}
                </div>
              </div>
              <div className="glass-panel" style={{ padding: '16px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>Uptime & Agent</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
                  142.5 hrs • Agent v2.0.0
                </div>
              </div>
            </div>
          )}

          {activeTab === 'drivers' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(245, 158, 11, 0.1)',
                  border: '1px solid rgba(245, 158, 11, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#fbbf24' }}>
                    Intel I225-V 2.5GbE Controller (Code 10)
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Device cannot start • Hardware Class: Network Adapter
                  </div>
                </div>
                <button
                  style={{
                    padding: '6px 12px',
                    borderRadius: 'var(--radius-sm)',
                    background: '#f59e0b',
                    border: 'none',
                    color: '#fff',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Remote Enable
                </button>
              </div>

              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
                    NVIDIA GeForce RTX 3070 Ti (OK)
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Operating normally • Hardware Class: Display
                  </div>
                </div>
                <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 600 }}>Healthy</span>
              </div>
            </div>
          )}

          {activeTab === 'software' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(244, 63, 94, 0.1)',
                  border: '1px solid rgba(244, 63, 94, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
                    Python 3.10.8 &rarr; <span style={{ color: '#fb7185' }}>Update to 3.12.4</span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    CVE-2023-27043 (CVSS 8.4) • Winget ID: Python.Python.3.12
                  </div>
                </div>
                <span
                  style={{
                    padding: '3px 8px',
                    borderRadius: 'var(--radius-full)',
                    background: 'rgba(244, 63, 94, 0.2)',
                    color: '#fb7185',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  CRITICAL
                </span>
              </div>

              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: 'var(--radius-md)',
                  background: 'rgba(255, 255, 255, 0.02)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
                    Google Chrome 128.0.6613.120
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    Available: 129.0.6668.71 (CVE-2024-7965 CVSS 6.8)
                  </div>
                </div>
                <span
                  style={{
                    padding: '3px 8px',
                    borderRadius: 'var(--radius-full)',
                    background: 'rgba(245, 158, 11, 0.2)',
                    color: '#fbbf24',
                    fontSize: '11px',
                    fontWeight: 700,
                  }}
                >
                  HIGH
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
