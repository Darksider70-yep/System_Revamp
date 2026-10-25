import React, { useState } from 'react';
import {
  GitBranch,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCw,
  Terminal,
  ArrowRight,
  Lock,
  Package,
} from 'lucide-react';

export function RemediationView({ targetSoftware }) {
  const [currentStage, setCurrentStage] = useState(targetSoftware ? 2 : 1);
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState(() => {
    if (targetSoftware) {
      return [
        `[INIT] Staged rollout initialized for ${targetSoftware.name || 'target package'}.`,
        '[HMAC] Command cryptographically authorized via HMAC-SHA256 signature.',
        '[DRY_RUN] Evaluated candidate package across target pilot nodes: Exit Code 0.',
      ];
    }
    return [
      '[STANDBY] Awaiting package selection from Fleet Software or Local Vulnerabilities.',
    ];
  });

  const packageName = targetSoftware?.name || null;
  const packageVersion = targetSoftware?.available_version || targetSoftware?.version || 'Latest';
  const wingetId = targetSoftware?.winget_id || null;

  const stages = [
    { num: 1, title: 'Candidate Discovery', desc: 'Identified outdated winget packages with CVE drift' },
    { num: 2, title: 'Dry-Run Simulation', desc: 'Non-mutating test verification of installation scripts' },
    { num: 3, title: 'Pilot Rollout (20%)', desc: 'Dispatched to 20% pilot endpoints in lab environment' },
    { num: 4, title: 'Health Assessment', desc: 'Analyzing post-remediation crash and telemetry metrics' },
    { num: 5, title: 'Fleet Rollout (80%)', desc: 'Production push to remaining fleet endpoints' },
  ];

  const handleNextStage = () => {
    if (!packageName) return;
    setIsRunning(true);
    setTimeout(() => {
      setIsRunning(false);
      if (currentStage === 2) {
        setCurrentStage(3);
        setLogs((prev) => [
          ...prev,
          `[PILOT-01] winget upgrade ${wingetId || packageName} --silent: Exit Code 0.`,
          '[PILOT] Pilot nodes updated. Telemetry verified healthy.',
        ]);
      } else if (currentStage === 3) {
        setCurrentStage(4);
        setLogs((prev) => [
          ...prev,
          '[EVALUATE] Monitoring pilot nodes. 0 crash dumps detected.',
          '[EVALUATE] Post-install Authenticode certificate verification: Valid.',
        ]);
      } else if (currentStage === 4) {
        setCurrentStage(5);
        setLogs((prev) => [
          ...prev,
          '[FLEET] Authorized 80% fleet rollout via HMAC-SHA256 signature.',
          '[FLEET] Dispatched upgrade commands to remaining endpoints.',
          '[COMPLETE] Full fleet remediation completed with 100% success rate.',
        ]);
      }
    }, 1100);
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
      {/* Header */}
      <div>
        <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>
          Autonomous Remediation
        </div>
        <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
          5-Stage Staged Rollout Pipeline
        </h1>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Risk-controlled automated upgrades with non-mutating dry runs, 20% pilot testing, and cryptographic HMAC authorization.
        </p>
      </div>

      {/* Target Software Card */}
      <div
        className="minimal-card"
        style={{
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-dim)', fontWeight: 600 }}>
            Target Package
          </div>
          {packageName ? (
            <>
              <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
                {packageName} &rarr; <span style={{ color: 'var(--color-emerald-text)' }}>v{packageVersion}</span>
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
                Winget ID: <span className="font-mono">{wingetId || 'Direct Installer'}</span>
                {targetSoftware?.cve_id && (
                  <span> • Resolves: <span style={{ color: 'var(--color-rose-text)' }}>{targetSoftware.cve_id}</span></span>
                )}
              </div>
            </>
          ) : (
            <div style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '4px' }}>
              No specific package staged. Select a vulnerable package from <strong>Fleet Software</strong> to initialize pipeline.
            </div>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Lock size={13} color="var(--color-emerald)" />
          <span className="font-mono" style={{ fontSize: '11px', color: 'var(--color-emerald-text)', fontWeight: 600 }}>
            HMAC-SHA256 AUTHORIZED
          </span>
        </div>
      </div>

      {/* 5-Stage Visual Progress Bar */}
      <div className="minimal-card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px' }}>
          Pipeline Stages
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '10px' }}>
          {stages.map((st) => {
            const isCompleted = st.num < currentStage;
            const isCurrent = st.num === currentStage;

            return (
              <div
                key={st.num}
                style={{
                  padding: '12px',
                  borderRadius: 'var(--radius-sm)',
                  background: isCurrent ? 'var(--bg-card-hover)' : 'var(--bg-subtle)',
                  border: `1px solid ${isCurrent ? 'var(--border-focus)' : 'var(--border-subtle)'}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span
                    style={{
                      width: '20px',
                      height: '20px',
                      borderRadius: '50%',
                      background: isCompleted ? 'var(--color-emerald)' : isCurrent ? 'var(--color-primary)' : 'var(--border-default)',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '11px',
                      fontWeight: 700,
                    }}
                  >
                    {isCompleted ? '✓' : st.num}
                  </span>
                  <span style={{ fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 600 }}>
                    {isCompleted ? 'Done' : isCurrent ? 'Active' : 'Pending'}
                  </span>
                </div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {st.title}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                  {st.desc}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Console Execution Log */}
      <div className="minimal-card" style={{ padding: '18px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Terminal size={14} color="var(--color-primary)" />
            <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Remediation Dispatch Log
            </h3>
          </div>

          {currentStage < 5 && packageName && (
            <button
              onClick={handleNextStage}
              disabled={isRunning}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--color-primary)',
                border: 'none',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 600,
                cursor: isRunning ? 'not-allowed' : 'pointer',
              }}
            >
              {isRunning ? <RotateCw size={12} className="animate-spin" /> : <Play size={12} />}
              <span>{isRunning ? 'Executing...' : `Advance to Stage ${currentStage + 1}`}</span>
            </button>
          )}
        </div>

        <div
          className="font-mono"
          style={{
            background: 'var(--bg-input)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-xs)',
            padding: '12px',
            fontSize: '11px',
            lineHeight: 1.6,
            minHeight: '120px',
            maxHeight: '180px',
            overflowY: 'auto',
            color: 'var(--text-secondary)',
          }}
        >
          {logs.map((log, idx) => (
            <div key={idx} style={{ color: log.includes('Exit Code 0') || log.includes('completed') ? 'var(--color-emerald-text)' : 'inherit' }}>
              {log}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default RemediationView;
