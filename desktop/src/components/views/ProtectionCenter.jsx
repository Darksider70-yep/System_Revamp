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
  Sparkles,
} from 'lucide-react';
import shieldCoreImg from '../../assets/cyber_shield_core.jpg';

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
      {/* Hero Protection Section with AI Holographic Shield Core */}
      <div
        className="cyber-card"
        style={{
          padding: '36px 32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          position: 'relative',
        }}
      >
        {/* Holographic Glowing Emblem */}
        <div style={{ position: 'relative', width: '130px', height: '130px', marginBottom: '20px' }}>
          {/* Animated Radial Pulse */}
          <div
            className={isScanning ? 'animate-radar' : 'animate-pulse-ring'}
            style={{
              position: 'absolute',
              inset: '-24px',
              borderRadius: '50%',
              background: isHealthy
                ? 'radial-gradient(circle, rgba(16, 185, 129, 0.3) 0%, transparent 70%)'
                : hasIssues
                ? 'radial-gradient(circle, rgba(245, 158, 11, 0.3) 0%, transparent 70%)'
                : 'radial-gradient(circle, rgba(6, 182, 212, 0.3) 0%, transparent 70%)',
              filter: 'blur(8px)',
              pointerEvents: 'none',
            }}
          />

          {/* AI Holographic Cyber Shield Image */}
          <div
            style={{
              width: '130px',
              height: '130px',
              borderRadius: '26px',
              overflow: 'hidden',
              border: `2px solid ${
                isHealthy ? '#10b981' : hasIssues ? '#f59e0b' : '#06b6d4'
              }`,
              boxShadow: isHealthy
                ? '0 0 32px rgba(16, 185, 129, 0.45)'
                : hasIssues
                ? '0 0 32px rgba(245, 158, 11, 0.45)'
                : '0 0 32px rgba(6, 182, 212, 0.45)',
              position: 'relative',
              zIndex: 1,
            }}
          >
            <img
              src={shieldCoreImg}
              alt="Holographic Shield"
              style={{
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                transform: 'scale(1.08)',
              }}
            />
          </div>
        </div>

        {/* Status Badge */}
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '4px 12px',
            borderRadius: 'var(--radius-full)',
            background: isHealthy
              ? 'rgba(16, 185, 129, 0.15)'
              : hasIssues
              ? 'rgba(245, 158, 11, 0.15)'
              : 'rgba(6, 182, 212, 0.15)',
            border: `1px solid ${
              isHealthy
                ? 'rgba(16, 185, 129, 0.35)'
                : hasIssues
                ? 'rgba(245, 158, 11, 0.35)'
                : 'rgba(6, 182, 212, 0.35)'
            }`,
            marginBottom: '12px',
          }}
        >
          <Sparkles size={12} color={isHealthy ? '#10b981' : hasIssues ? '#f59e0b' : '#06b6d4'} />
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              textTransform: 'uppercase',
              color: isHealthy ? '#10b981' : hasIssues ? '#f59e0b' : '#06b6d4',
            }}
          >
            {isScanning
              ? 'Telemetry Inspection Active'
              : isHealthy
              ? 'Quantum Shield Protected'
              : 'Remediation Recommended'}
          </span>
        </div>

        {/* Headline */}
        <h1
          className="font-display"
          style={{
            fontSize: '28px',
            fontWeight: 800,
            color: '#ffffff',
            marginBottom: '8px',
            letterSpacing: '-0.02em',
          }}
        >
          {isScanning
            ? 'Scanning Windows Telemetry & Drivers...'
            : isHealthy
            ? 'Your PC is Actively Protected'
            : hasIssues
            ? `${summary.driverIssues + summary.outdatedApps} Security Action(s) Required`
            : 'Protection Standby'}
        </h1>

        <p
          style={{
            fontSize: '14px',
            color: 'var(--text-muted)',
            maxWidth: '560px',
            lineHeight: 1.5,
            marginBottom: '28px',
          }}
        >
          {isScanning
            ? 'Querying Windows CIM PnP hardware devices, registry software trees, and Authenticode digital certificates.'
            : isHealthy
            ? 'Real-time telemetry reports zero PnP hardware failures, zero high-risk software CVE drifts, and verified binary Authenticode certificates.'
            : `Detected ${summary.driverIssues} driver error(s) and ${summary.outdatedApps} outdated software package(s) on this machine.`}
        </p>

        {/* Primary Action Buttons */}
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
              fontWeight: 700,
              cursor: isScanning ? 'not-allowed' : 'pointer',
              boxShadow: '0 4px 22px rgba(6, 182, 212, 0.45)',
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
              padding: '12px 24px',
              borderRadius: 'var(--radius-full)',
              background: 'rgba(255, 255, 255, 0.06)',
              border: '1px solid rgba(255, 255, 255, 0.12)',
              color: 'var(--text-main)',
              fontSize: '14px',
              fontWeight: 600,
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
                padding: '12px 24px',
                borderRadius: 'var(--radius-full)',
                background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(217, 119, 6, 0.35))',
                border: '1px solid rgba(245, 158, 11, 0.45)',
                color: '#fbbf24',
                fontSize: '14px',
                fontWeight: 700,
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
                background: 'rgba(6, 182, 212, 0.15)',
                border: '1px solid rgba(6, 182, 212, 0.3)',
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
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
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
                background: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(16, 185, 129, 0.3)',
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
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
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
                background: 'rgba(56, 189, 248, 0.15)',
                border: '1px solid rgba(56, 189, 248, 0.3)',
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
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
            {summary.signaturesVerified > 0 ? `${summary.signaturesVerified} Signed Binaries` : 'Signatures Validated'}
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Digital signatures & SHA-256
          </div>
        </div>

        {/* Card 4: Fleet Operations */}
        <div
          className="glass-panel-interactive"
          onClick={() => onNavigate('fleet-overview')}
          style={{ padding: '20px', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'rgba(139, 92, 246, 0.15)',
                border: '1px solid rgba(139, 92, 246, 0.3)',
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
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
            Fleet Mode
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
            Switch to Multi-Workstation View &rarr;
          </div>
        </div>
      </div>

      {/* System Specifications Strip */}
      {scanReport?.system && (
        <div
          style={{
            padding: '16px 20px',
            borderRadius: 'var(--radius-md)',
            background: 'rgba(12, 18, 34, 0.65)',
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
            <strong style={{ color: '#f8fafc' }}>Processor:</strong> {scanReport.system.cpuModel} ({scanReport.system.cpuCount} Cores)
          </div>
          <div>
            <strong style={{ color: '#f8fafc' }}>Memory:</strong> {scanReport.system.freeMemoryGB} GB Free / {scanReport.system.totalMemoryGB} GB Total
          </div>
        </div>
      )}
    </div>
  );
}
