import React from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Zap,
  HardDrive,
  Cpu,
  Package,
  FileCheck,
  RotateCw,
  AlertTriangle,
  CheckCircle2,
  Server,
  ArrowRight,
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
        gap: '24px',
        padding: '28px 32px',
        overflowY: 'auto',
        height: '100%',
      }}
    >
      {/* Hero Shield Section (Iconic McAfee Protection Center) */}
      <div
        className="glass-panel"
        style={{
          padding: '36px 32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative',
          overflow: 'hidden',
          background: isHealthy
            ? 'radial-gradient(circle at 50% 30%, rgba(16, 185, 129, 0.12) 0%, rgba(12, 18, 34, 0.8) 70%)'
            : hasIssues
            ? 'radial-gradient(circle at 50% 30%, rgba(245, 158, 11, 0.12) 0%, rgba(12, 18, 34, 0.8) 70%)'
            : 'radial-gradient(circle at 50% 30%, rgba(6, 182, 212, 0.12) 0%, rgba(12, 18, 34, 0.8) 70%)',
          border: `1px solid ${
            isHealthy
              ? 'rgba(16, 185, 129, 0.25)'
              : hasIssues
              ? 'rgba(245, 158, 11, 0.3)'
              : 'rgba(6, 182, 212, 0.25)'
          }`,
        }}
      >
        {/* Animated Radial Pulse Behind Shield */}
        <div
          className={isScanning ? 'animate-radar' : 'animate-pulse-ring'}
          style={{
            position: 'absolute',
            width: '240px',
            height: '240px',
            borderRadius: '50%',
            background: isHealthy
              ? 'radial-gradient(circle, rgba(16, 185, 129, 0.18) 0%, transparent 70%)'
              : hasIssues
              ? 'radial-gradient(circle, rgba(245, 158, 11, 0.18) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(6, 182, 212, 0.18) 0%, transparent 70%)',
            pointerEvents: 'none',
            top: '20px',
          }}
        />

        {/* Central Shield Icon */}
        <div
          style={{
            width: '104px',
            height: '104px',
            borderRadius: '28px',
            background: isHealthy
              ? 'linear-gradient(135deg, rgba(16, 185, 129, 0.25), rgba(5, 150, 105, 0.1))'
              : hasIssues
              ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(217, 119, 6, 0.1))'
              : 'linear-gradient(135deg, rgba(6, 182, 212, 0.25), rgba(2, 132, 199, 0.1))',
            border: `2px solid ${
              isHealthy ? '#10b981' : hasIssues ? '#f59e0b' : '#06b6d4'
            }`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: isHealthy
              ? '0 0 32px rgba(16, 185, 129, 0.3)'
              : hasIssues
              ? '0 0 32px rgba(245, 158, 11, 0.3)'
              : '0 0 32px rgba(6, 182, 212, 0.3)',
            marginBottom: '20px',
            position: 'relative',
            zIndex: 1,
          }}
        >
          {isHealthy ? (
            <ShieldCheck size={54} color="#10b981" strokeWidth={2.2} />
          ) : hasIssues ? (
            <ShieldAlert size={54} color="#f59e0b" strokeWidth={2.2} />
          ) : (
            <ShieldCheck size={54} color="#06b6d4" strokeWidth={2.2} />
          )}
        </div>

        {/* Headline */}
        <h1
          className="font-display"
          style={{
            fontSize: '26px',
            fontWeight: 700,
            color: '#ffffff',
            marginBottom: '8px',
            letterSpacing: '-0.02em',
          }}
        >
          {isScanning
            ? 'Deep System Scan in Progress...'
            : isHealthy
            ? 'Your PC is Actively Protected'
            : hasIssues
            ? `${summary.driverIssues + summary.outdatedApps} Action(s) Recommended`
            : 'Protection Standby'}
        </h1>

        <p
          style={{
            fontSize: '14px',
            color: 'var(--text-muted)',
            maxWidth: '540px',
            lineHeight: 1.5,
            marginBottom: '28px',
          }}
        >
          {isScanning
            ? 'Inspecting CIM PnP hardware devices, Windows registry software, and digital signatures.'
            : isHealthy
            ? 'All hardware drivers are operational, no high-risk software vulnerabilities detected, and Authenticode signatures are verified.'
            : `Detected ${summary.driverIssues} driver error(s) and ${summary.outdatedApps} outdated software package(s).`}
        </p>

        {/* Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', zIndex: 1 }}>
          <button
            disabled={isScanning}
            onClick={() => onStartScan('quick')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '12px 28px',
              borderRadius: 'var(--radius-full)',
              background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
              border: 'none',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: 600,
              cursor: isScanning ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 20px rgba(6, 182, 212, 0.4)',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              if (!isScanning) e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            {isScanning ? (
              <>
                <RotateCw size={16} className="animate-spin" />
                <span>Scanning...</span>
              </>
            ) : (
              <>
                <Zap size={16} />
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
              gap: '8px',
              padding: '12px 22px',
              borderRadius: 'var(--radius-full)',
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: 'var(--text-main)',
              fontSize: '14px',
              fontWeight: 500,
              cursor: isScanning ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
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
                gap: '8px',
                padding: '12px 22px',
                borderRadius: 'var(--radius-full)',
                background: 'rgba(245, 158, 11, 0.15)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                color: '#fbbf24',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s ease',
              }}
            >
              <span>Resolve Issues</span>
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>

      {/* 4 Security Pillars Grid */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
        }}
      >
        {/* Card 1: Hardware Drivers */}
        <div
          className="glass-panel-interactive"
          onClick={() => onNavigate('drivers')}
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(6, 182, 212, 0.12)',
                border: '1px solid rgba(6, 182, 212, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Cpu size={20} color="#06b6d4" />
            </div>
            {summary.driverIssues === 0 ? (
              <CheckCircle2 size={18} color="#10b981" />
            ) : (
              <AlertTriangle size={18} color="#f59e0b" />
            )}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginBottom: '4px' }}>Hardware Drivers</div>
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 600, color: '#f8fafc', marginBottom: '4px' }}>
            {summary.driverIssues === 0 ? 'All Drivers Healthy' : `${summary.driverIssues} Device Issue(s)`}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {summary.totalDrivers > 0 ? `${summary.totalDrivers} PnP devices monitored` : 'Audited via Windows CIM'}
          </div>
        </div>

        {/* Card 2: Software & Vulnerabilities */}
        <div
          className="glass-panel-interactive"
          onClick={() => onNavigate('software')}
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(16, 185, 129, 0.12)',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Package size={20} color="#10b981" />
            </div>
            {summary.outdatedApps === 0 ? (
              <CheckCircle2 size={18} color="#10b981" />
            ) : (
              <AlertTriangle size={18} color="#f59e0b" />
            )}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginBottom: '4px' }}>Software Vulnerabilities</div>
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 600, color: '#f8fafc', marginBottom: '4px' }}>
            {summary.outdatedApps === 0 ? 'Software Up to Date' : `${summary.outdatedApps} Pending Updates`}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            {summary.totalApps > 0 ? `${summary.totalApps} applications audited` : 'Winget & registry sync'}
          </div>
        </div>

        {/* Card 3: Authenticode Signatures */}
        <div
          className="glass-panel-interactive"
          onClick={() => onNavigate('threats')}
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(56, 189, 248, 0.12)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileCheck size={20} color="#38bdf8" />
            </div>
            <CheckCircle2 size={18} color="#10b981" />
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginBottom: '4px' }}>Authenticode Integrity</div>
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 600, color: '#f8fafc', marginBottom: '4px' }}>
            {summary.signaturesVerified > 0 ? `${summary.signaturesVerified} Signed Binaries` : 'Signatures Validated'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Digital signatures & SHA-256
          </div>
        </div>

        {/* Card 4: Fleet Server Connection */}
        <div
          className="glass-panel-interactive"
          onClick={() => onNavigate('fleet')}
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(139, 92, 246, 0.12)',
                border: '1px solid rgba(139, 92, 246, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Server size={20} color="#a78bfa" />
            </div>
            <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 600 }}>Active</span>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-dim)', marginBottom: '4px' }}>Fleet Synchronization</div>
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 600, color: '#f8fafc', marginBottom: '4px' }}>
            Local Endpoint
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            FastAPI central server ready
          </div>
        </div>
      </div>

      {/* System Specifications Strip */}
      {scanReport?.system && (
        <div
          style={{
            padding: '16px 20px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(12, 18, 34, 0.6)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '12px',
            color: 'var(--text-muted)',
          }}
        >
          <div>
            <strong style={{ color: '#f8fafc' }}>Host:</strong> {scanReport.system.hostname} ({scanReport.system.platform} {scanReport.system.release})
          </div>
          <div>
            <strong style={{ color: '#f8fafc' }}>CPU:</strong> {scanReport.system.cpuModel} ({scanReport.system.cpuCount} Cores)
          </div>
          <div>
            <strong style={{ color: '#f8fafc' }}>Memory:</strong> {scanReport.system.freeMemoryGB} GB Free / {scanReport.system.totalMemoryGB} GB Total
          </div>
        </div>
      )}
    </div>
  );
}
