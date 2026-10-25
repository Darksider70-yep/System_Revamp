import React, { useState } from 'react';
import {
  GitBranch,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCw,
  ShieldCheck,
  Terminal,
  ArrowRight,
  Lock,
} from 'lucide-react';

export function RemediationView({ targetSoftware }) {
  const [currentStage, setCurrentStage] = useState(2);
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState([
    '[INIT] Staged rollout initialized for target package.',
    '[HMAC] Command cryptographically authorized via HMAC-SHA256 signature.',
    '[DRY_RUN] Evaluated candidate package across target pilot nodes: SUCCESS (Exit Code 0).',
  ]);

  const stages = [
    { num: 1, title: 'Candidate Discovery', desc: 'Identified outdated winget packages with CVE drift' },
    { num: 2, title: 'Dry-Run Simulation', desc: 'Non-mutating test verification of installation scripts' },
    { num: 3, title: 'Pilot Rollout (20%)', desc: 'Dispatched to 5 pilot workstations in Lab 1' },
    { num: 4, title: 'Health Assessment', desc: 'Analyzing post-remediation crash and telemetry metrics' },
    { num: 5, title: 'Fleet Rollout (80%)', desc: 'Production push to remaining 19 lab endpoints' },
  ];

  const handleNextStage = () => {
    setIsRunning(true);
    setTimeout(() => {
      setIsRunning(false);
      if (currentStage === 2) {
        setCurrentStage(3);
        setLogs((prev) => [
          ...prev,
          '[PILOT-01] [EXECUTED] winget upgrade --silent: Exit Code 0.',
          '[PILOT-02] [EXECUTED] winget upgrade --silent: Exit Code 0.',
          '[PILOT] 5 of 5 pilot nodes updated. Telemetry verified healthy.',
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
          '[FLEET] Authorized 80% rollout via HMAC-SHA256 signature.',
          '[FLEET] Dispatched upgrade commands to remaining endpoints.',
          '[COMPLETE] Full fleet remediation completed with 100% success rate.',
        ]);
      }
    }, 1200);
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
      }}
    >
      {/* Header */}
      <div>
        <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
          5-Stage Staged Remediation Pipeline
        </h2>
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
          borderLeft: '4px solid #0ea5e9',
        }}
      >
        <div>
          <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--text-dim)', fontWeight: 600 }}>
            Target Package
          </span>
          <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginTop: '2px' }}>
            {targetSoftware?.name || 'Python 3.10.8'} &rarr; <span style={{ color: 'var(--color-emerald-text)' }}>{targetSoftware?.available_version || '3.12.4'}</span>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Winget ID: <span className="font-mono">{targetSoftware?.winget_id || 'Python.Python.3.12'}</span> • Resolves: <span style={{ color: 'var(--color-rose-text)' }}>CVE-2023-27043 (CVSS 8.4)</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Lock size={14} color="var(--color-emerald)" />
          <span className="font-mono" style={{ fontSize: '11px', color: 'var(--color-emerald)' }}>HMAC-SHA256 AUTHORIZED</span>
        </div>
      </div>

      {/* 5-Stage Visual Progress Bar */}
      <div className="minimal-card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '16px' }}>
          Rollout Stages
        </h3>

        <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
          {/* Connector Line */}
          <div
            style={{
              position: 'absolute',
              top: '16px',
              left: '24px',
              right: '24px',
              height: '2px',
              background: 'var(--border-subtle)',
              zIndex: 0,
            }}
          />

          {stages.map((stage) => {
            const isCompleted = currentStage > stage.num;
            const isCurrent = currentStage === stage.num;

            return (
              <div
                key={stage.num}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  textAlign: 'center',
                  width: '18%',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '50%',
                    background: isCompleted
                      ? 'var(--color-emerald)'
                      : isCurrent
                      ? '#0284c7'
                      : 'var(--bg-base)',
                    border: `2px solid ${
                      isCompleted ? 'var(--color-emerald)' : isCurrent ? '#0ea5e9' : 'var(--border-default)'
                    }`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontWeight: 600,
                    fontSize: '12px',
                    marginBottom: '8px',
                  }}
                >
                  {isCompleted ? <CheckCircle2 size={16} /> : stage.num}
                </div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: isCurrent ? 'var(--color-primary)' : 'var(--text-primary)', marginBottom: '2px' }}>
                  {stage.title}
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', lineHeight: 1.2 }}>
                  {stage.desc}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Trigger */}
        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={handleNextStage}
            disabled={isRunning || currentStage === 5}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 18px',
              borderRadius: 'var(--radius-sm)',
              background: currentStage === 5 ? 'var(--color-emerald-bg)' : '#0284c7',
              border: currentStage === 5 ? '1px solid rgba(16, 185, 129, 0.3)' : 'none',
              color: currentStage === 5 ? 'var(--color-emerald-text)' : '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: isRunning || currentStage === 5 ? 'not-allowed' : 'pointer',
            }}
          >
            {isRunning ? (
              <>
                <RotateCw size={13} className="animate-spin" />
                <span>Executing Stage...</span>
              </>
            ) : currentStage === 5 ? (
              <>
                <CheckCircle2 size={13} color="var(--color-emerald)" />
                <span>Rollout Completed</span>
              </>
            ) : (
              <>
                <Play size={13} />
                <span>Advance to Stage {currentStage + 1} &rarr;</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Subprocess Console Stream */}
      <div className="minimal-card" style={{ padding: '16px', background: 'var(--bg-input)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
          <Terminal size={14} color="var(--color-primary)" />
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-primary)' }}>
            Endpoint Subprocess Logs
          </span>
        </div>

        <div
          className="font-mono"
          style={{
            fontSize: '11px',
            color: 'var(--text-muted)',
            lineHeight: 1.5,
            maxHeight: '160px',
            overflowY: 'auto',
          }}
        >
          {logs.map((line, idx) => (
            <div key={idx} style={{ color: line.includes('SUCCESS') || line.includes('COMPLETE') ? 'var(--color-emerald-text)' : 'var(--text-muted)' }}>
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
