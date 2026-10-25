import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Zap,
  Cpu,
  Package,
  FileCheck2,
  RotateCw,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Server,
} from 'lucide-react';

export function ProtectionCenter({
  scanReport,
  isScanning,
  realtimeProtected,
  onStartScan,
  onNavigate,
}) {
  const summary = scanReport?.summary || {
    totalDrivers: 0,
    driverIssues: 0,
    totalApps: 0,
    outdatedApps: 0,
    signaturesVerified: 0,
    unsignedBinaries: 0,
  };

  const hasIssues = summary.driverIssues > 0 || summary.outdatedApps > 0;
  const isHealthy = !hasIssues && realtimeProtected;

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
      {/* Minimal Hero Protection Card (Solid, Zero Glassmorphism) */}
      <div
        className="minimal-card"
        style={{
          padding: '32px 28px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          borderLeft: `4px solid ${
            isHealthy ? 'var(--color-emerald)' : hasIssues ? 'var(--color-amber)' : 'var(--color-primary)'
          }`,
        }}
      >
        {/* Minimal Clean Shield Icon */}
        <div
          style={{
            width: '64px',
            height: '64px',
            borderRadius: '16px',
            background: isHealthy
              ? 'var(--color-emerald-bg)'
              : hasIssues
              ? 'var(--color-amber-bg)'
              : 'rgba(14, 165, 233, 0.12)',
            border: `1px solid ${
              isHealthy
                ? 'rgba(16, 185, 129, 0.3)'
                : hasIssues
                ? 'rgba(245, 158, 11, 0.3)'
                : 'rgba(14, 165, 233, 0.3)'
            }`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: '16px',
          }}
        >
          {isHealthy ? (
            <ShieldCheck size={36} color="var(--color-emerald)" strokeWidth={2} />
          ) : hasIssues ? (
            <ShieldAlert size={36} color="var(--color-amber)" strokeWidth={2} />
          ) : (
            <ShieldCheck size={36} color="var(--color-primary)" strokeWidth={2} />
          )}
        </div>

        {/* Status Badge */}
        <div
          className={`badge-clean ${
            isHealthy ? 'badge-emerald' : hasIssues ? 'badge-amber' : 'badge-neutral'
          }`}
          style={{ marginBottom: '10px' }}
        >
          <div
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: isHealthy ? '#10b981' : hasIssues ? '#f59e0b' : '#0ea5e9',
            }}
          />
          <span>
            {isScanning
              ? 'Telemetry Scan Active'
              : isHealthy
              ? 'Endpoint Protected'
              : 'Action Required'}
          </span>
        </div>

        {/* Clean Headline */}
        <h1
          style={{
            fontSize: '22px',
            fontWeight: 700,
            color: 'var(--text-primary)',
            marginBottom: '6px',
          }}
        >
          {isScanning
            ? 'Scanning System Telemetry...'
            : isHealthy
            ? 'Your PC is Protected'
            : hasIssues
            ? `${summary.driverIssues + summary.outdatedApps} Issues Detected`
            : 'Protection Standby'}
        </h1>

        <p
          style={{
            fontSize: '13px',
            color: 'var(--text-muted)',
            maxWidth: '520px',
            lineHeight: 1.5,
            marginBottom: '24px',
          }}
        >
          {isScanning
            ? 'Querying Windows CIM PnP devices, registry software, and Authenticode signatures.'
            : isHealthy
            ? 'All hardware drivers are operational, no high-risk software vulnerabilities detected, and digital signatures are verified.'
            : `Detected ${summary.driverIssues} driver error(s) and ${summary.outdatedApps} outdated package(s) on this system.`}
        </p>

        {/* Minimal Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <button
            disabled={isScanning}
            onClick={() => onStartScan('quick')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 20px',
              borderRadius: 'var(--radius-sm)',
              background: '#0284c7',
              border: 'none',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: isScanning ? 'not-allowed' : 'pointer',
              transition: 'background 0.15s ease',
            }}
            onMouseEnter={(e) => {
              if (!isScanning) e.currentTarget.style.background = '#0369a1';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#0284c7';
            }}
          >
            {isScanning ? (
              <>
                <RotateCw size={14} className="animate-spin" />
                <span>Scanning...</span>
              </>
            ) : (
              <>
                <Zap size={14} />
                <span>Quick Scan</span>
              </>
            )}
          </button>

          <button
            disabled={isScanning}
            onClick={() => onStartScan('full')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 18px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-sidebar)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              fontWeight: 500,
              cursor: isScanning ? 'not-allowed' : 'pointer',
            }}
          >
            <span>Full System Scan</span>
          </button>

          {hasIssues && (
            <button
              onClick={() => onNavigate(summary.driverIssues > 0 ? 'drivers' : 'software')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 18px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--color-amber-bg)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                color: 'var(--color-amber-text)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span>Resolve Issues</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* 4 Clean Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        {/* Card 1: Hardware Drivers */}
        <div
          className="minimal-card-interactive"
          onClick={() => onNavigate('drivers')}
          style={{ padding: '16px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase' }}>
              Hardware Drivers
            </span>
            <Cpu size={16} color="var(--color-primary)" />
          </div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '2px' }}>
            {summary.driverIssues === 0 ? 'All Healthy' : `${summary.driverIssues} Issue(s)`}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {summary.totalDrivers > 0 ? `${summary.totalDrivers} PnP devices monitored` : 'Audited via Windows CIM'}
          </div>
        </div>

        {/* Card 2: Software Vulnerabilities */}
        <div
          className="minimal-card-interactive"
          onClick={() => onNavigate('software')}
          style={{ padding: '16px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase' }}>
              Software Updates
            </span>
            <Package size={16} color="var(--color-emerald)" />
          </div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '2px' }}>
            {summary.outdatedApps === 0 ? 'Up to Date' : `${summary.outdatedApps} Pending`}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {summary.totalApps > 0 ? `${summary.totalApps} applications audited` : 'Winget repository tracking'}
          </div>
        </div>

        {/* Card 3: Authenticode Signatures */}
        <div
          className="minimal-card-interactive"
          onClick={() => onNavigate('threats')}
          style={{ padding: '16px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase' }}>
              Authenticode
            </span>
            <FileCheck2 size={16} color="#38bdf8" />
          </div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '2px' }}>
            {summary.signaturesVerified > 0 ? `${summary.signaturesVerified} Verified` : 'Valid'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Digital signatures & SHA-256
          </div>
        </div>

        {/* Card 4: Fleet Operations */}
        <div
          className="minimal-card-interactive"
          onClick={() => onNavigate('fleet-overview')}
          style={{ padding: '16px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase' }}>
              Fleet Operations
            </span>
            <Server size={16} color="#a78bfa" />
          </div>
          <div style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '2px' }}>
            Fleet Mode
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Multi-workstation console &rarr;
          </div>
        </div>
      </div>

      {/* System Specifications Strip */}
      {scanReport?.system && (
        <div
          className="minimal-card"
          style={{
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>Host:</strong> {scanReport.system.hostname} ({scanReport.system.platform} {scanReport.system.release})
          </div>
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>Processor:</strong> {scanReport.system.cpuModel} ({scanReport.system.cpuCount} Cores)
          </div>
          <div>
            <strong style={{ color: 'var(--text-primary)' }}>Memory:</strong> {scanReport.system.freeMemoryGB} GB Free / {scanReport.system.totalMemoryGB} GB Total
          </div>
        </div>
      )}
    </div>
  );
}
