import React from 'react';
import {
  Search,
  CheckCircle2,
  Cpu,
  Package,
  FileCheck2,
  HardDrive,
  RotateCw,
  XCircle,
  ArrowRight,
} from 'lucide-react';

export function ScanView({
  isScanning,
  scanProgress,
  scanReport,
  onStartScan,
  onCancelScan,
  onNavigate,
}) {
  const currentPercent = scanProgress?.percent || (isScanning ? 25 : 100);
  const currentStep = scanProgress?.step || (isScanning ? 1 : 4);
  const currentLabel = scanProgress?.label || (isScanning ? 'Scanning system telemetry...' : 'Idle');
  const currentItem = scanProgress?.item || (isScanning ? 'Processing baseline...' : 'Ready for next scan');

  const steps = [
    { id: 1, label: 'System Baseline & CPU Metrics', icon: HardDrive },
    { id: 2, label: 'Windows PnP Hardware Devices', icon: Cpu },
    { id: 3, label: 'Installed Software & Winget Versions', icon: Package },
    { id: 4, label: 'Authenticode Digital Signatures', icon: FileCheck2 },
  ];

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
      {/* Active Scan Progress Header */}
      <div
        className="glass-panel"
        style={{
          padding: '32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative',
        }}
      >
        {/* Circular Progress Gauge */}
        <div style={{ position: 'relative', width: '160px', height: '160px', marginBottom: '20px' }}>
          <svg style={{ width: '160px', height: '160px', transform: 'rotate(-90deg)' }}>
            <circle
              cx="80"
              cy="80"
              r="70"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="8"
              fill="transparent"
            />
            <circle
              cx="80"
              cy="80"
              r="70"
              stroke="url(#scanGradient)"
              strokeWidth="8"
              strokeDasharray={440}
              strokeDashoffset={440 - (440 * currentPercent) / 100}
              strokeLinecap="round"
              fill="transparent"
              style={{ transition: 'stroke-dashoffset 0.4s ease' }}
            />
            <defs>
              <linearGradient id="scanGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#06b6d4" />
                <stop offset="100%" stopColor="#10b981" />
              </linearGradient>
            </defs>
          </svg>

          {/* Centered Percentage */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span className="font-display" style={{ fontSize: '36px', fontWeight: 700, color: '#f8fafc' }}>
              {currentPercent}%
            </span>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
              {isScanning ? 'Auditing' : 'Complete'}
            </span>
          </div>
        </div>

        {/* Status Text */}
        <h2 className="font-display" style={{ fontSize: '20px', fontWeight: 600, color: '#f8fafc', marginBottom: '6px' }}>
          {currentLabel}
        </h2>
        <p
          className="font-mono"
          style={{
            fontSize: '12px',
            color: 'var(--text-muted)',
            maxWidth: '520px',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            marginBottom: '20px',
          }}
        >
          {currentItem}
        </p>

        {/* Buttons */}
        <div style={{ display: 'flex', gap: '12px' }}>
          {isScanning ? (
            <button
              onClick={onCancelScan}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 20px',
                borderRadius: 'var(--radius-full)',
                background: 'rgba(244, 63, 94, 0.15)',
                border: '1px solid rgba(244, 63, 94, 0.3)',
                color: '#f43f5e',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <XCircle size={15} />
              <span>Cancel Scan</span>
            </button>
          ) : (
            <>
              <button
                onClick={() => onStartScan('full')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '10px 24px',
                  borderRadius: 'var(--radius-full)',
                  background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Search size={15} />
                <span>Start Deep Scan</span>
              </button>
              {scanReport && (
                <button
                  onClick={() => onNavigate('protection')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 20px',
                    borderRadius: 'var(--radius-full)',
                    background: 'rgba(255, 255, 255, 0.06)',
                    border: '1px solid rgba(255, 255, 255, 0.12)',
                    color: '#f8fafc',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                  }}
                >
                  <span>Review Protection Center</span>
                  <ArrowRight size={14} />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Step Breakdown Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-muted)' }}>Scan Pipeline Stages</h3>
        {steps.map((s) => {
          const Icon = s.icon;
          const isDone = currentPercent > (s.id * 25);
          const isCurrent = isScanning && currentStep === s.id;

          return (
            <div
              key={s.id}
              className="glass-panel"
              style={{
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderLeft: `3px solid ${
                  isDone ? '#10b981' : isCurrent ? '#06b6d4' : 'rgba(255, 255, 255, 0.1)'
                }`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '32px',
                    height: '32px',
                    borderRadius: '8px',
                    background: isDone
                      ? 'rgba(16, 185, 129, 0.15)'
                      : isCurrent
                      ? 'rgba(6, 182, 212, 0.15)'
                      : 'rgba(255, 255, 255, 0.05)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={16} color={isDone ? '#10b981' : isCurrent ? '#06b6d4' : '#64748b'} />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>{s.label}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    {isDone ? 'Completed with zero corruptions' : isCurrent ? 'Actively querying system...' : 'Queued'}
                  </div>
                </div>
              </div>

              <div>
                {isDone ? (
                  <CheckCircle2 size={18} color="#10b981" />
                ) : isCurrent ? (
                  <RotateCw size={16} color="#06b6d4" className="animate-spin" />
                ) : (
                  <span style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Pending</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
