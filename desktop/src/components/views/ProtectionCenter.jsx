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
import { heroShield, threatDetected } from '../../assets/illustrations';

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
      {/* Cyber Hero Protection Panel (Matching Mockup: Title, Underline, Orbit Watermark) */}
      <div
        className="tech-panel cyber-grid"
        style={{
          padding: '28px 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '24px',
          borderLeft: `4px solid ${
            isHealthy ? 'var(--color-emerald)' : hasIssues ? 'var(--color-amber)' : 'var(--color-primary)'
          }`,
          minHeight: '190px',
        }}
      >
        {/* Left: Branding & Status Action */}
        <div style={{ flex: 1, position: 'relative', zIndex: 2, maxWidth: '620px' }}>
          <div
            style={{
              fontSize: '11px',
              fontWeight: 700,
              color: 'var(--color-primary)',
              textTransform: 'uppercase',
              letterSpacing: '0.12em',
              marginBottom: '4px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>SYSTEM REVAMP</span>
            <span style={{ color: 'var(--text-dim)' }}>//</span>
            <span>ENDPOINT DEFENSE</span>
          </div>

          <h1
            style={{
              fontSize: '24px',
              fontWeight: 700,
              color: 'var(--text-primary)',
              letterSpacing: '0.02em',
              marginBottom: '8px',
            }}
          >
            {isScanning
              ? 'SCANNING SYSTEM TELEMETRY...'
              : isHealthy
              ? 'ENDPOINT IS DEFENDED'
              : hasIssues
              ? `${summary.driverIssues + summary.outdatedApps} SECURITY ACTIONS REQUIRED`
              : 'DEFENSE ENGINE ACTIVE'}
          </h1>

          {/* Electric Cyan Underline Accent Line from Mockup */}
          <div
            style={{
              width: '42px',
              height: '2px',
              backgroundColor: '#00e5ff',
              borderRadius: '2px',
              marginBottom: '12px',
              boxShadow: '0 0 8px rgba(0, 229, 255, 0.6)',
            }}
          />

          <p
            style={{
              fontSize: '13px',
              color: 'var(--text-muted)',
              lineHeight: 1.5,
              marginBottom: '20px',
            }}
          >
            {isScanning
              ? 'Querying Windows CIM PnP bus controllers, registry package states, and Authenticode SHA-256 signatures.'
              : isHealthy
              ? 'All hardware PnP drivers are operational, no high-risk software vulnerabilities detected, and digital signatures are verified.'
              : `Identified ${summary.driverIssues} driver issue(s) and ${summary.outdatedApps} outdated application(s) requiring attention.`}
          </p>

          {/* Action Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <button
              disabled={isScanning}
              onClick={() => onStartScan('quick')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 20px',
                borderRadius: 'var(--radius-xs)',
                background: '#00e5ff',
                border: 'none',
                color: '#040812',
                fontSize: '13px',
                fontWeight: 700,
                cursor: isScanning ? 'not-allowed' : 'pointer',
                boxShadow: '0 0 12px rgba(0, 229, 255, 0.35)',
                transition: 'all 0.15s ease',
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
                borderRadius: 'var(--radius-xs)',
                background: 'rgba(7, 14, 28, 0.7)',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                color: 'var(--text-primary)',
                fontSize: '13px',
                fontWeight: 600,
                cursor: isScanning ? 'not-allowed' : 'pointer',
              }}
            >
              <span>Full System Audit</span>
            </button>

            {hasIssues && (
              <button
                onClick={() => onNavigate(summary.driverIssues > 0 ? 'drivers' : 'software')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '9px 18px',
                  borderRadius: 'var(--radius-xs)',
                  background: 'var(--color-amber-bg)',
                  border: '1px solid rgba(245, 158, 11, 0.35)',
                  color: 'var(--color-amber-text)',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <span>Resolve Issues</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Right: Watermark Shield & Orbit Nodes from Mockup */}
        <div
          style={{
            position: 'relative',
            width: '200px',
            height: '170px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {/* Concentric Orbit Rings */}
          <div
            style={{
              position: 'absolute',
              width: '160px',
              height: '160px',
              borderRadius: '50%',
              border: '1px solid rgba(56, 189, 248, 0.16)',
            }}
          />
          <div
            style={{
              position: 'absolute',
              width: '110px',
              height: '110px',
              borderRadius: '50%',
              border: '1px dashed rgba(56, 189, 248, 0.22)',
            }}
          />

          {/* Glowing Orbit Nodes (Cyan, Emerald, Blue) */}
          <div
            style={{
              position: 'absolute',
              top: '16px',
              right: '42px',
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: '#00e5ff',
              boxShadow: '0 0 8px #00e5ff',
            }}
          />
          <div
            style={{
              position: 'absolute',
              bottom: '24px',
              right: '68px',
              width: '5px',
              height: '5px',
              borderRadius: '50%',
              background: '#10b981',
              boxShadow: '0 0 8px #10b981',
            }}
          />
          <div
            style={{
              position: 'absolute',
              top: '72px',
              left: '32px',
              width: '5px',
              height: '5px',
              borderRadius: '50%',
              background: '#0284c7',
              boxShadow: '0 0 6px #0284c7',
            }}
          />

          {/* Central Hero Asset */}
          <img
            src={isHealthy ? heroShield : threatDetected}
            alt={isHealthy ? 'System Protected' : 'Threat Detected'}
            style={{
              width: '110px',
              height: 'auto',
              position: 'relative',
              zIndex: 3,
              filter: isHealthy
                ? 'drop-shadow(0 4px 18px rgba(0, 229, 255, 0.45))'
                : 'drop-shadow(0 4px 18px rgba(244, 63, 94, 0.45))',
            }}
          />
        </div>
      </div>

      {/* 4 Clean Metric Cards (Tech Panel Styling with Circuit Cut) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '14px' }}>
        {/* Card 1: Hardware Drivers */}
        <div
          className="tech-panel-interactive circuit-cut"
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
          className="tech-panel-interactive circuit-cut"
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
          className="tech-panel-interactive circuit-cut"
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
          className="tech-panel-interactive circuit-cut"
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
          className="tech-panel"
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
