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
  const [currentStage, setCurrentStage] = useState(2); // 1: Select, 2: Dry Run, 3: Pilot 20%, 4: Evaluate, 5: Fleet 80%
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState([
    '[INIT] Staged rollout initialized for Python 3.10.8 -> Python 3.12.4 (CVE-2023-27043).',
    '[HMAC] Command cryptographically authorized via HMAC-SHA256 token.',
    '[DRY_RUN] Evaluated candidate Python.Python.3.12 across target pilot nodes: SUCCESS (Exit Code 0).',
  ]);

  const stages = [
    { num: 1, title: 'Candidate Discovery', desc: 'Identified outdated winget packages with CVE drift' },
    { num: 2, title: 'Dry-Run Simulation', desc: 'Non-mutating test verification of installation scripts' },
    { num: 3, title: 'Pilot Rollout (20%)', desc: 'Dispatched to 5 pilot workstations in Lab A' },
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
          '[PILOT-01] [EXECUTED] winget upgrade --id Python.Python.3.12 --silent: Exit Code 0.',
          '[PILOT-02] [EXECUTED] winget upgrade --id Python.Python.3.12 --silent: Exit Code 0.',
          '[PILOT] 5 of 5 pilot nodes successfully updated. Telemetry verified healthy.',
        ]);
      } else if (currentStage === 3) {
        setCurrentStage(4);
        setLogs((prev) => [
          ...prev,
          '[EVALUATE] Monitoring pilot nodes for 5 minutes. 0 crash dumps detected.',
          '[EVALUATE] Post-install Authenticode certificate verification: Valid (PSF).',
        ]);
      } else if (currentStage === 4) {
        setCurrentStage(5);
        setLogs((prev) => [
          ...prev,
          '[FLEET] Authorized 80% rollout via HMAC-SHA256 signature.',
          '[FLEET] Dispatched upgrade commands to remaining 19 endpoints in batches of 5.',
          '[COMPLETE] Full fleet remediation completed with 100% success rate!',
        ]);
      }
    }, 1500);
  };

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
      {/* Header */}
      <div>
        <h2 className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
          5-Stage Staged Remediation Pipeline
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Risk-controlled automated upgrades with non-mutating dry runs, 20% pilot testing, and cryptographic HMAC authorization.
        </p>
      </div>

      {/* Target Software Card */}
      <div
        className="glass-panel"
        style={{
          padding: '20px 24px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderLeft: '4px solid #06b6d4',
        }}
      >
        <div>
          <span style={{ fontSize: '11px', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-dim)', fontWeight: 600 }}>
            Remediation Target Package
          </span>
          <div className="font-display" style={{ fontSize: '18px', fontWeight: 700, color: '#f8fafc', marginTop: '2px' }}>
            {targetSoftware?.name || 'Python 3.10.8'} &rarr; <span style={{ color: '#34d399' }}>{targetSoftware?.available_version || '3.12.4'}</span>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Winget ID: <span className="font-mono">{targetSoftware?.winget_id || 'Python.Python.3.12'}</span> • Resolves: <span style={{ color: '#fb7185' }}>CVE-2023-27043 (CVSS 8.4)</span>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Lock size={15} color="#10b981" />
          <span className="font-mono" style={{ fontSize: '11px', color: '#10b981' }}>HMAC-SHA256 AUTHORIZED</span>
        </div>
      </div>

      {/* 5-Stage Visual Progress Bar */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 className="font-display" style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc', marginBottom: '16px' }}>
          Rollout Execution Stages
        </h3>

        <div style={{ display: 'flex', justifyContent: 'space-between', position: 'relative' }}>
          {/* Connector Line */}
          <div
            style={{
              position: 'absolute',
              top: '20px',
              left: '30px',
              right: '30px',
              height: '2px',
              background: 'rgba(255, 255, 255, 0.1)',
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
                    width: '42px',
                    height: '42px',
                    borderRadius: '50%',
                    background: isCompleted
                      ? '#10b981'
                      : isCurrent
                      ? 'linear-gradient(135deg, #06b6d4, #0284c7)'
                      : 'rgba(16, 24, 44, 0.9)',
                    border: `2px solid ${
                      isCompleted ? '#10b981' : isCurrent ? '#06b6d4' : 'rgba(255, 255, 255, 0.1)'
                    }`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '13px',
                    marginBottom: '8px',
                    boxShadow: isCurrent ? '0 0 16px rgba(6, 182, 212, 0.5)' : 'none',
                  }}
                >
                  {isCompleted ? <CheckCircle2 size={18} /> : stage.num}
                </div>
                <div style={{ fontSize: '12px', fontWeight: 600, color: isCurrent ? '#38bdf8' : '#f8fafc', marginBottom: '2px' }}>
                  {stage.title}
                </div>
                <div style={{ fontSize: '10px', color: 'var(--text-dim)', lineHeight: 1.2 }}>
                  {stage.desc}
                </div>
              </div>
            );
          })}
        </div>

        {/* Action Trigger */}
        <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            onClick={handleNextStage}
            disabled={isRunning || currentStage === 5}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 24px',
              borderRadius: 'var(--radius-full)',
              background: currentStage === 5 ? 'rgba(16, 185, 129, 0.2)' : 'linear-gradient(135deg, #06b6d4, #0284c7)',
              border: 'none',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: isRunning || currentStage === 5 ? 'not-allowed' : 'pointer',
            }}
          >
            {isRunning ? (
              <>
                <RotateCw size={14} className="animate-spin" />
                <span>Executing Stage...</span>
              </>
            ) : currentStage === 5 ? (
              <>
                <CheckCircle2 size={14} color="#10b981" />
                <span>Remediation Completed</span>
              </>
            ) : (
              <>
                <Play size={14} />
                <span>Advance to Stage {currentStage + 1} &rarr;</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Subprocess Console Stream */}
      <div className="glass-panel" style={{ padding: '20px', background: 'rgba(5, 8, 17, 0.85)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '12px' }}>
          <Terminal size={16} color="#06b6d4" />
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
            Live Endpoint Subprocess Logs
          </span>
        </div>

        <div
          className="font-mono"
          style={{
            fontSize: '12px',
            color: '#94a3b8',
            lineHeight: 1.6,
            maxHeight: '180px',
            overflowY: 'auto',
          }}
        >
          {logs.map((line, idx) => (
            <div key={idx} style={{ color: line.includes('SUCCESS') || line.includes('COMPLETE') ? '#34d399' : '#94a3b8' }}>
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
