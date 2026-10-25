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
import { deepScanner, scanComplete } from '../../assets/illustrations';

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
        gap: '20px',
        padding: '24px 28px',
        overflowY: 'auto',
        height: '100%',
      }}
    >
      {/* Active Scan Progress Card */}
      <div
        className="tech-panel cyber-grid"
        style={{
          padding: '28px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative',
        }}
      >
        {/* Cyber Scanning / Verification Illustration */}
        <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <img
            src={isScanning ? deepScanner : scanComplete}
            alt={isScanning ? 'Deep Scanner Active' : 'Scan Verification Complete'}
            style={{
              width: isScanning ? '125px' : '95px',
              height: 'auto',
              filter: isScanning
                ? 'drop-shadow(0 6px 20px rgba(0, 229, 255, 0.45))'
                : 'drop-shadow(0 6px 20px rgba(16, 185, 129, 0.45))',
            }}
          />
        </div>

        {/* Circular Progress Gauge */}
        <div style={{ position: 'relative', width: '130px', height: '130px', marginBottom: '16px' }}>
          <svg style={{ width: '130px', height: '130px', transform: 'rotate(-90deg)' }}>
            <circle
              cx="65"
              cy="65"
              r="56"
              stroke="var(--border-subtle)"
              strokeWidth="6"
              fill="transparent"
            />
            <circle
              cx="65"
              cy="65"
              r="56"
              stroke="#00e5ff"
              strokeWidth="6"
              strokeDasharray={351}
              strokeDashoffset={351 - (351 * currentPercent) / 100}
              strokeLinecap="round"
              fill="transparent"
              style={{
                transition: 'stroke-dashoffset 0.3s ease',
                filter: 'drop-shadow(0 0 6px rgba(0, 229, 255, 0.5))',
              }}
            />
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
            <span style={{ fontSize: '28px', fontWeight: 700, color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}>
              {currentPercent}%
            </span>
            <span style={{ fontSize: '10px', color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600 }}>
              {isScanning ? 'Auditing' : 'Complete'}
            </span>
          </div>
        </div>

        {/* Status Text */}
        <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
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
            marginBottom: '18px',
          }}
        >
          {currentItem}
        </p>

        {/* Action Buttons */}
        <div style={{ display: 'flex', gap: '10px' }}>
          {isScanning ? (
            <button
              onClick={onCancelScan}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 16px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--color-rose-bg)',
                border: '1px solid rgba(244, 63, 94, 0.3)',
                color: 'var(--color-rose-text)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <XCircle size={14} />
              <span>Cancel Scan</span>
            </button>
          ) : (
            <>
              <button
                onClick={() => onStartScan('full')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 18px',
                  borderRadius: 'var(--radius-xs)',
                  background: '#00e5ff',
                  border: 'none',
                  color: '#040812',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 0 10px rgba(0, 229, 255, 0.3)',
                }}
              >
                <Search size={14} />
                <span>Start Full Scan</span>
              </button>
              {scanReport && (
                <button
                  onClick={() => onNavigate('protection')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '9px 16px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'rgba(7, 14, 28, 0.7)',
                    border: '1px solid var(--border-default)',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <span>Return to Protection</span>
                  <ArrowRight size={13} />
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Step Breakdown Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h3 style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Inspection Pipeline
        </h3>
        {steps.map((s) => {
          const Icon = s.icon;
          const isDone = currentPercent > (s.id * 25);
          const isCurrent = isScanning && currentStep === s.id;

          return (
            <div
              key={s.id}
              className="tech-panel-interactive circuit-cut"
              style={{
                padding: '12px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderLeft: `3px solid ${
                  isDone ? 'var(--color-emerald)' : isCurrent ? 'var(--color-primary)' : 'var(--border-subtle)'
                }`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: '6px',
                    background: isDone
                      ? 'var(--color-emerald-bg)'
                      : isCurrent
                      ? 'rgba(14, 165, 233, 0.12)'
                      : 'var(--bg-base)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon
                    size={15}
                    color={isDone ? 'var(--color-emerald)' : isCurrent ? 'var(--color-primary)' : 'var(--text-dim)'}
                  />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{s.label}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    {isDone ? 'Verified' : isCurrent ? 'Actively querying system...' : 'Queued'}
                  </div>
                </div>
              </div>

              <div>
                {isDone ? (
                  <CheckCircle2 size={16} color="var(--color-emerald)" />
                ) : isCurrent ? (
                  <RotateCw size={14} color="var(--color-primary)" className="animate-spin" />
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

export default ScanView;
