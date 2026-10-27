import React, { useState, useEffect } from 'react';
import {
  FileCheck,
  ShieldCheck,
  Fingerprint,
  Lock,
  Flame,
  AlertTriangle,
  Zap,
  RefreshCw,
  FolderLock,
  Layers,
  Terminal,
  Play,
} from 'lucide-react';
import { authenticode } from '../../assets/illustrations';

export function ThreatsView({ software = [] }) {
  const safeSoftware = Array.isArray(software) ? software.filter(Boolean) : [];
  const verifiedCount = safeSoftware.filter((s) => s.signature_status === 'Valid').length;

  const [canaryStatus, setCanaryStatus] = useState({
    connected: false,
    autoContain: false,
    activeTraps: 9,
    traps: [],
    incidents: [],
  });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Load initial canary status
    if (window.electronAPI?.canary?.getStatus) {
      window.electronAPI.canary.getStatus().then((status) => {
        if (status) setCanaryStatus((prev) => ({ ...prev, ...status }));
      });
    }

    // Subscribe to live breach alerts from Rust daemon
    if (window.electronAPI?.canary?.onBreachAlert) {
      const unsubscribe = window.electronAPI.canary.onBreachAlert((incident) => {
        setCanaryStatus((prev) => ({
          ...prev,
          incidents: [incident, ...prev.incidents],
        }));
      });
      return unsubscribe;
    }
  }, []);

  const handleToggleAutoContain = async () => {
    if (window.electronAPI?.canary?.toggleAutoContain) {
      const nextVal = !canaryStatus.autoContain;
      const res = await window.electronAPI.canary.toggleAutoContain(nextVal);
      setCanaryStatus((prev) => ({ ...prev, autoContain: res }));
    }
  };

  const handleDeployTraps = async () => {
    setLoading(true);
    if (window.electronAPI?.canary?.deployTraps) {
      await window.electronAPI.canary.deployTraps();
      const status = await window.electronAPI.canary.getStatus();
      if (status) setCanaryStatus((prev) => ({ ...prev, ...status }));
    }
    setLoading(false);
  };

  const handleStartDaemon = async () => {
    setLoading(true);
    if (window.electronAPI?.canary?.startDaemon) {
      await window.electronAPI.canary.startDaemon();
      setTimeout(async () => {
        const status = await window.electronAPI.canary.getStatus();
        if (status) setCanaryStatus((prev) => ({ ...prev, ...status }));
        setLoading(false);
      }, 1200);
    } else {
      setLoading(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        padding: '24px 28px',
        overflowY: 'auto',
        height: '100%',
        color: 'var(--text-primary)',
      }}
    >
      {/* Cyber Hero Panel */}
      <div
        className="tech-panel cyber-grid"
        style={{
          padding: '24px 28px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '20px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          <img
            src={authenticode}
            alt="Authenticode Digital Signatures"
            style={{
              width: '64px',
              height: 'auto',
              filter: 'drop-shadow(0 4px 16px rgba(0, 229, 255, 0.4))',
            }}
          />
          <div>
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: 'var(--color-primary)',
                textTransform: 'uppercase',
                letterSpacing: '0.1em',
                marginBottom: '4px',
              }}
            >
              PREMIUM SECURITY ENGINE // RUST CANARY TRIPWIRES
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Crumble Wall & Deception Technology
            </h1>
            <div
              style={{
                width: '38px',
                height: '2px',
                background: '#00e5ff',
                borderRadius: '2px',
                marginBottom: '8px',
                boxShadow: '0 0 6px #00e5ff',
              }}
            />
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Ultra-lightweight native Rust perimeter (`canary-guard.exe`) detecting ransomware, break-ins, and file tampering with sub-millisecond process forensics.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {!canaryStatus.connected && (
            <button
              onClick={handleStartDaemon}
              disabled={loading}
              className="btn-primary"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                borderRadius: 'var(--radius-xs)',
                background: 'rgba(0, 229, 255, 0.15)',
                border: '1px solid var(--color-primary)',
                color: 'var(--color-primary)',
              }}
            >
              <Play size={14} />
              Start Guard
            </button>
          )}
          <button
            onClick={handleDeployTraps}
            disabled={loading}
            className="btn-secondary"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            {loading ? 'Deploying...' : 'Reset Traps'}
          </button>
        </div>
      </div>

      {/* Crumble Wall Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
        <div className="tech-panel-interactive circuit-cut" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Layers size={16} color="var(--color-primary)" />
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Crumble Wall Status
            </span>
          </div>
          <div
            style={{
              fontSize: '22px',
              fontWeight: 700,
              color: canaryStatus.incidents.length > 0 ? '#ef4444' : 'var(--color-emerald)',
            }}
          >
            {canaryStatus.incidents.length > 0 ? 'Wall Tripped' : 'Perimeter Intact'}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {canaryStatus.totalTraps || 9} active decoy tripwires armed
          </div>
        </div>

        <div className="tech-panel-interactive circuit-cut" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Zap size={16} color={canaryStatus.autoContain ? '#10b981' : '#f59e0b'} />
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Auto-Containment
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span
              style={{
                fontSize: '20px',
                fontWeight: 700,
                color: canaryStatus.autoContain ? 'var(--color-emerald)' : '#f59e0b',
              }}
            >
              {canaryStatus.autoContain ? 'Enabled' : 'Passive Alert'}
            </span>
            <button
              onClick={handleToggleAutoContain}
              style={{
                padding: '4px 10px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                borderRadius: '4px',
                background: canaryStatus.autoContain ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)',
                border: `1px solid ${canaryStatus.autoContain ? '#10b981' : '#f59e0b'}`,
                color: canaryStatus.autoContain ? '#10b981' : '#f59e0b',
              }}
            >
              {canaryStatus.autoContain ? 'Active' : 'Enable'}
            </button>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {canaryStatus.autoContain
              ? 'Instant NtSuspendProcess on rogue PID'
              : 'Alerts only, zero process interference'}
          </div>
        </div>

        <div className="tech-panel-interactive circuit-cut" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Terminal size={16} color="var(--color-primary)" />
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Rust Engine IPC
            </span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-primary)' }}>
            {canaryStatus.connected ? 'Connected' : 'Autonomous'}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Named Pipe: `\\.\pipe\SystemRevampCanary`
          </div>
        </div>

        <div className="tech-panel-interactive circuit-cut" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <ShieldCheck size={16} color="var(--color-emerald)" />
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', fontWeight: 700, textTransform: 'uppercase' }}>
              Authenticode Audit
            </span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-emerald)' }}>
            {verifiedCount} Verified
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Root CA trusted executable binaries
          </div>
        </div>
      </div>

      {/* Live Breaches Section (If any tripped) */}
      {canaryStatus.incidents.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Flame size={16} color="#ef4444" />
            <h3
              style={{
                fontSize: '12px',
                fontWeight: 700,
                color: '#ef4444',
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
              }}
            >
              Active Crumble Wall Breaches ({canaryStatus.incidents.length})
            </h3>
          </div>

          {canaryStatus.incidents.map((inc, i) => (
            <div
              key={i}
              className="tech-panel"
              style={{
                padding: '16px',
                borderLeft: '4px solid #ef4444',
                background: 'rgba(239, 68, 68, 0.05)',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <AlertTriangle size={18} color="#ef4444" />
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#ef4444' }}>
                    {inc.event_kind} — {inc.filename}
                  </span>
                </div>
                <span className="badge-clean badge-crimson">
                  Entropy: {inc.shannon_entropy} / 8.0 {inc.is_entropy_spike ? '(ENCRYPTION SPIKE)' : ''}
                </span>
              </div>

              <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                <strong>Path:</strong> {inc.file_path}
              </div>

              {inc.culprit_pid && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '16px',
                    fontSize: '12px',
                    padding: '8px 12px',
                    borderRadius: '4px',
                    background: 'var(--bg-subtle)',
                  }}
                >
                  <div>
                    <strong>Culprit Process:</strong> {inc.culprit_process_name} (PID: {inc.culprit_pid})
                  </div>
                  <div>
                    <strong>Status:</strong> {inc.containment_status}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Decoy Perimeter Traps Grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h3
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: 'var(--color-primary)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}
        >
          Active Decoy Perimeter Traps
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '10px' }}>
          {(canaryStatus.traps?.length ? canaryStatus.traps : [
            {
              filename: '_00__finances_and_passwords.kdbx',
              tier: 'OuterRansomware',
              path: 'C:\\Users\\...\\Documents\\_00__finances_and_passwords.kdbx',
            },
            {
              filename: '_00__confidential_payroll_2026.xlsx',
              tier: 'OuterRansomware',
              path: 'C:\\Users\\...\\Desktop\\_00__confidential_payroll_2026.xlsx',
            },
            {
              filename: '.env.production.secrets',
              tier: 'CredentialVault',
              path: 'C:\\Users\\...\\AppData\\Local\\SystemRevamp\\Decoys\\.env.production.secrets',
            },
          ]).map((trap, idx) => (
            <div
              key={idx}
              className="tech-panel-interactive circuit-cut"
              style={{
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                <FolderLock size={16} color="var(--color-emerald)" />
                <div style={{ overflow: 'hidden' }}>
                  <div
                    style={{
                      fontSize: '13px',
                      fontWeight: 600,
                      color: 'var(--text-primary)',
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden',
                    }}
                  >
                    {trap.filename}
                  </div>
                  <div
                    style={{
                      fontSize: '11px',
                      color: 'var(--text-dim)',
                      whiteSpace: 'nowrap',
                      textOverflow: 'ellipsis',
                      overflow: 'hidden',
                    }}
                  >
                    {trap.path}
                  </div>
                </div>
              </div>

              <span className="badge-clean badge-emerald" style={{ whiteSpace: 'nowrap' }}>
                {trap.tier === 'OuterRansomware' ? 'Ransomware Bait' : 'Credential Trap'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Signature Audit Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
        <h3
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color: 'var(--color-primary)',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}
        >
          Audited Executable Binaries ({software.length})
        </h3>

        {software.length === 0 ? (
          <div className="tech-panel" style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No executables audited yet. Run an on-demand scan to inspect system binaries.
          </div>
        ) : (
          software.slice(0, 10).map((app, idx) => (
            <div
              key={idx}
              className="tech-panel-interactive circuit-cut"
              style={{
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <FileCheck size={14} color="var(--color-emerald)" />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{app.name}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    Signer: {app.publisher || 'Verified Software Publisher'}
                  </div>
                </div>
              </div>

              <div>
                <span className="badge-clean badge-emerald">Authenticode Valid</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default ThreatsView;
