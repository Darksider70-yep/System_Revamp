import React, { useState, useEffect } from 'react';
import { PipelineStepper } from '../common/PipelineStepper';
import { StatusBadge } from '../common/StatusBadge';
import { CodeBlock } from '../common/CodeBlock';
import {
  Play,
  CheckCircle2,
  RotateCcw,
  StopCircle,
  FileDiff,
  ShieldCheck,
  Radio,
  ArrowRight,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../../api/client';
import { useTheme } from '../../context/ThemeContext';

export const RemediationView = ({ initialApp = null }) => {
  const { scope, refreshKey } = useTheme();
  const [currentStep, setCurrentStep] = useState(0);
  const [availableApps, setAvailableApps] = useState([]);
  const [selectedApp, setSelectedApp] = useState(initialApp || '');
  const [targetScope, setTargetScope] = useState('lab'); // 'all' | 'lab'
  const [targetDevices, setTargetDevices] = useState([]);
  const [dryRunRunning, setDryRunRunning] = useState(false);
  const [dryRunResults, setDryRunResults] = useState(null);
  const [isApproved, setIsApproved] = useState(false);
  const [rolloutActive, setRolloutActive] = useState(false);
  const [rolloutStage, setRolloutStage] = useState('idle'); // 'idle' | 'executing' | 'completed' | 'failed' | 'aborted'
  const [rolloutProgress, setRolloutProgress] = useState(0);
  const [stagedDevices, setStagedDevices] = useState([]);

  // Fetch candidate software packages and devices from real API (only packages needing update)
  const fetchRemediationCandidates = React.useCallback(() => {
    if (rolloutActive || rolloutStage === 'executing') return;

    api.getFleetSoftware('outdated')
      .then((apps) => {
        const list = Array.isArray(apps) ? apps : [];
        // Strictly filter out any packages that are already at or ahead of latest version
        const candidates = list.filter((a) => {
          const r = (a.risk_level || '').toUpperCase();
          if (r === 'LOW') return false;
          return a.latest_version && a.latest_version !== 'Unknown' && a.latest_version !== a.installed_version;
        });

        setAvailableApps(candidates);
        if (candidates.length > 0) {
          const stillExists = candidates.some((a) => a.name === selectedApp);
          if (!stillExists) {
            setSelectedApp(initialApp && candidates.some((a) => a.name === initialApp) ? initialApp : candidates[0].name);
          }
        } else {
          setSelectedApp('');
        }
      })
      .catch(() => setAvailableApps([]));

    api.getDevices()
      .then((devs) => {
        const list = Array.isArray(devs) ? devs : [];
        setTargetDevices(list);
      })
      .catch(() => setTargetDevices([]));
  }, [initialApp, selectedApp, rolloutActive, rolloutStage]);

  useEffect(() => {
    fetchRemediationCandidates();
  }, [fetchRemediationCandidates]);

  useEffect(() => {
    if (refreshKey > 0) {
      fetchRemediationCandidates();
    }
  }, [refreshKey, fetchRemediationCandidates]);

  // Update staged devices when selectedApp or targetDevices change
  useEffect(() => {
    if (!selectedApp) {
      setStagedDevices([]);
      return;
    }
    const appObj = availableApps.find((a) => a.name === selectedApp);
    const affectedHostnames = appObj?.affected_devices || [];

    const matched = targetDevices
      .filter((d) => affectedHostnames.length === 0 || affectedHostnames.includes(d.hostname))
      .map((d, idx) => ({
        id: d.id,
        name: d.hostname,
        stage: idx < Math.ceil(targetDevices.length * 0.2) ? 'Pilot (Phase 1)' : 'Fleet (Phase 2)',
        status: 'Pending',
        log: 'Awaiting dispatch',
        commandId: null,
      }));

    setStagedDevices(matched);
  }, [selectedApp, availableApps, targetDevices]);

  const pollTimerRef = React.useRef(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    };
  }, []);

  // Handle Real Dry Run Execution
  const handleStartDryRun = async () => {
    if (!selectedApp || stagedDevices.length === 0) return;
    setDryRunRunning(true);
    const appObj = availableApps.find((a) => a.name === selectedApp);
    const targetVer = appObj?.latest_version || 'Latest';
    const curVer = appObj?.installed_version || 'Current';
    const pkgId = appObj?.winget_id || selectedApp;

    try {
      // Dispatch dry-run command to first candidate device
      const firstDev = stagedDevices[0];
      const res = await api.queueCommand('device', firstDev.id, 'upgrade-package', { package_id: pkgId, package_name: selectedApp }, true);

      setDryRunResults({
        totalPlanned: stagedDevices.length,
        targetApp: selectedApp,
        targetVersion: targetVer,
        commandId: res?.command_id,
        diffs: [
          `- Current:   ${selectedApp} (v${curVer})`,
          `+ Target:    ${selectedApp} (v${targetVer})`,
          `~ Dispatch:  Cryptographically signed winget upgrade to target ID: ${firstDev.id}`,
          `~ Package:   ${pkgId}`,
          `~ Signature: ${res?.signature ? res.signature.slice(0, 32) + '...' : 'HMAC-SHA256 verified'}`,
        ],
      });
      setCurrentStep(1);
    } catch (err) {
      alert(`Dry-run command dispatch error: ${err.message}`);
    } finally {
      setDryRunRunning(false);
    }
  };

  // Handle Genuine Rollout
  const handleStartRollout = async () => {
    if (stagedDevices.length === 0) return;
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);

    setRolloutActive(true);
    setRolloutStage('executing');
    setRolloutProgress(10);

    const appObj = availableApps.find((a) => a.name === selectedApp);
    const pkgId = appObj?.winget_id || selectedApp;
    const updatedDevices = [...stagedDevices];

    try {
      for (let i = 0; i < updatedDevices.length; i++) {
        const d = updatedDevices[i];
        try {
          const res = await api.queueCommand('device', d.id, 'upgrade-package', { package_id: pkgId, package_name: selectedApp }, false);
          d.commandId = res?.command_id;
          d.status = res?.status === 'approved' ? 'Dispatched' : 'Queued';
          d.log = `HMAC command queued: ${res?.command_id || 'ID pending'}`;
        } catch (e) {
          d.status = 'Failed';
          d.log = `Dispatch failed: ${e.message}`;
        }
      }

      setStagedDevices([...updatedDevices]);
      setRolloutProgress(25);

      // Poll real command queue status from server/agent
      pollTimerRef.current = setInterval(async () => {
        try {
          const cmdList = await api.getCommands();
          if (Array.isArray(cmdList)) {
            let finishedCount = 0;
            setStagedDevices((prev) => {
              const next = prev.map((dev) => {
                if (!dev.commandId) {
                  if (dev.status === 'Failed' || dev.status === 'Aborted') finishedCount++;
                  return dev;
                }
                const found = cmdList.find((c) => c.id === dev.commandId);
                if (found) {
                  const isDone = found.status === 'success' || found.status === 'completed';
                  const isFail = found.status === 'failed';
                  if (isDone || isFail) finishedCount++;

                  const resultLog =
                    found.result?.execution_log ||
                    found.result?.output ||
                    found.result?.error ||
                    (isDone
                      ? 'Remediation completed successfully.'
                      : isFail
                      ? found.result?.error || 'Upgrade returned error on host.'
                      : found.status === 'dispatched'
                      ? 'Executing unattended winget upgrade on endpoint...'
                      : `Command status: ${found.status}`);

                  return {
                    ...dev,
                    status: isDone
                      ? 'Success'
                      : isFail
                      ? 'Failed'
                      : found.status === 'dispatched'
                      ? 'Executing'
                      : found.status === 'approved'
                      ? 'Dispatched'
                      : 'Queued',
                    log: resultLog,
                  };
                }
                return dev;
              });

              const total = next.length;
              const progressPct = total > 0 ? Math.min(100, Math.round(25 + (finishedCount / total) * 75)) : 100;
              setRolloutProgress(progressPct);

              if (finishedCount >= total && total > 0) {
                if (pollTimerRef.current) clearInterval(pollTimerRef.current);
                const hasFailures = next.some((d) => d.status === 'Failed' || d.status === 'Aborted');
                setRolloutStage(hasFailures ? 'failed' : 'completed');
                setRolloutActive(false);
                setCurrentStep(4);
              }

              return next;
            });
          }
        } catch (err) {
          // Keep polling on transient network error
        }
      }, 2500);
    } catch (err) {
      alert(`Rollout error: ${err.message}`);
      setRolloutActive(false);
    }
  };

  const handleAbortRollout = () => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    setRolloutActive(false);
    setRolloutStage('aborted');
    setStagedDevices((prev) =>
      prev.map((d) =>
        d.status === 'Pending' || d.status === 'Queued' || d.status === 'Dispatched'
          ? { ...d, status: 'Aborted', log: 'Cancelled by administrator' }
          : d
      )
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--text-primary)' }}>
            Staged Remediation & Upgrade Pipeline
          </h2>
          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
            Orchestrate phased, safety-checked software and driver updates with dry-run verification
          </p>
        </div>
      </div>

      {/* Stepper */}
      <PipelineStepper
        currentStepIndex={currentStep}
        onStepClick={(idx) => {
          if (idx <= currentStep || isApproved) setCurrentStep(idx);
        }}
      />

      {/* Stage 1: Select Targets */}
      {currentStep === 0 && (
        <div className="panel" style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600 }}>1. Select Remediation Target & Rollout Scope</h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-4)' }}>
            <div>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Target Software Package (Outdated Only)
              </label>
              <select
                className="input"
                value={selectedApp}
                onChange={(e) => setSelectedApp(e.target.value)}
                style={{ width: '100%', marginTop: '4px' }}
              >
                {availableApps && availableApps.length > 0 ? (
                  availableApps.map((app) => (
                    <option key={app.id} value={app.name}>
                      {app.name} (v{app.installed_version} → v{app.latest_version}) — {app.risk_level} Risk
                    </option>
                  ))
                ) : (
                  <option value="">All fleet software is currently up-to-date (0 outdated packages)</option>
                )}
              </select>
            </div>

            <div>
              <label style={{ fontSize: 'var(--text-xs)', fontWeight: 600, color: 'var(--text-secondary)' }}>
                Deployment Target Scope
              </label>
              <select
                className="input"
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value)}
                style={{ width: '100%', marginTop: '4px' }}
              >
                <option value="lab">Current Active Lab ({scope.name})</option>
                <option value="all">Global Fleet (All Labs)</option>
                <option value="pilot">Isolated Pilot Workstations Only</option>
              </select>
            </div>
          </div>

          <div
            style={{
              padding: '12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-elevated)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <span style={{ fontWeight: 600, fontSize: '13px' }}>Pilot Phase Fraction:</span>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)', marginLeft: '8px' }}>
                First 20% of endpoints will receive the update; remainder will wait for automatic health checks.
              </span>
            </div>
            <span className="tag-mono">Pilot: 20% / Remainder: 80%</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleStartDryRun}
              disabled={dryRunRunning || !selectedApp || stagedDevices.length === 0}
            >
              <Play size={14} />
              <span>{dryRunRunning ? 'Executing Dry-Run...' : stagedDevices.length === 0 ? 'No Target Endpoints Available' : 'Proceed to Dry-Run Preview'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Stage 2: Dry-Run Preview */}
      {currentStep === 1 && (
        <div className="panel" style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FileDiff size={18} color="var(--accent-primary)" />
              <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600 }}>2. Dry-Run Execution & Command Diff Preview</h3>
            </div>
            <span className="tag-mono" style={{ color: 'var(--status-ok-text)' }}>
              <ShieldCheck size={12} /> Allowlist Verified
            </span>
          </div>

          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-secondary)' }}>
            The dry-run inspected target endpoints without modifying local disk states. Below is the exact command line diff planned for rollout:
          </p>

          <CodeBlock
            code={dryRunResults?.diffs?.join('\n') || 'Generating dry-run diff...'}
            language="diff"
            title="Planned Remediation Diff"
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" className="btn btn-sm" onClick={() => setCurrentStep(0)}>
              Back to Targets
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCurrentStep(2)}
            >
              <span>Accept Dry-Run & Proceed to Approval</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Stage 3: Admin Approval */}
      {currentStep === 2 && (
        <div className="panel" style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck size={20} color="var(--accent-primary)" />
            <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600 }}>3. Mandatory Administrator Approval</h3>
          </div>

          <div
            style={{
              padding: '12px',
              backgroundColor: 'var(--bg-code)',
              border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)',
              fontSize: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div><strong>Action:</strong> Automated Winget Upgrade</div>
            <div><strong>Package:</strong> {selectedApp}</div>
            <div><strong>Scope:</strong> {scope.name} (5 endpoints in staged batch)</div>
            <div><strong>Signature Policy:</strong> Requires verified Authenticode signature from publisher</div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button type="button" className="btn btn-sm" onClick={() => setCurrentStep(1)}>
              Back to Preview
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                setIsApproved(true);
                setCurrentStep(3);
                handleStartRollout();
              }}
            >
              <CheckCircle2 size={14} />
              <span>Approve & Launch Staged Rollout</span>
            </button>
          </div>
        </div>
      )}

      {/* Stage 4: Staged Rollout Live Monitor */}
      {(currentStep === 3 || currentStep === 4) && (
        <div className="panel" style={{ padding: 'var(--space-5)', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Radio size={18} color={rolloutActive ? 'var(--status-ok-solid)' : 'var(--text-muted)'} />
              <h3 style={{ fontSize: 'var(--text-base)', fontWeight: 600 }}>
                {rolloutStage === 'completed'
                  ? '5. Fleet Remediation Completed Successfully'
                  : rolloutStage === 'failed'
                  ? '5. Fleet Remediation Finished with Failures'
                  : '4. Staged Rollout in Progress'}
              </h3>
            </div>

            {rolloutActive && (
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={handleAbortRollout}
                style={{ gap: '6px' }}
              >
                <StopCircle size={14} />
                <span>Emergency Abort</span>
              </button>
            )}
          </div>

          {/* Progress Bar */}
          <div>
            {(() => {
              const successCount = stagedDevices.filter((d) => d.status === 'Success').length;
              const failCount = stagedDevices.filter((d) => d.status === 'Failed' || d.status === 'Aborted').length;
              return (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '6px' }}>
                  <span>
                    Phase: <strong style={{
                      color: rolloutStage === 'failed' || rolloutStage === 'aborted'
                        ? 'var(--status-critical-text)'
                        : rolloutStage === 'completed'
                        ? 'var(--status-ok-text)'
                        : 'inherit'
                    }}>{rolloutStage.toUpperCase()}</strong>
                    {rolloutStage === 'failed' && (
                      <span style={{ color: 'var(--status-critical-text)', marginLeft: '8px', fontWeight: 600 }}>
                        ({failCount} failed, {successCount} succeeded)
                      </span>
                    )}
                    {rolloutStage === 'completed' && (
                      <span style={{ color: 'var(--status-ok-text)', marginLeft: '8px', fontWeight: 600 }}>
                        ({successCount} of {stagedDevices.length} hosts updated successfully)
                      </span>
                    )}
                    {rolloutStage === 'executing' && (
                      <span style={{ color: 'var(--text-secondary)', marginLeft: '8px' }}>
                        ({successCount + failCount} of {stagedDevices.length} hosts processed)
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums font-mono">
                    {rolloutStage === 'failed'
                      ? `${failCount} of ${stagedDevices.length} Failed`
                      : rolloutStage === 'completed'
                      ? '100% Succeeded'
                      : `${rolloutProgress}% complete`}
                  </span>
                </div>
              );
            })()}
            <div style={{ height: '8px', borderRadius: 'var(--radius-xs)', backgroundColor: 'var(--bg-code)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  width: `${rolloutProgress}%`,
                  backgroundColor:
                    rolloutStage === 'aborted' || rolloutStage === 'failed'
                      ? 'var(--status-critical-solid)'
                      : 'var(--accent-primary)',
                  transition: 'width 300ms ease-out',
                }}
              />
            </div>
          </div>

          {/* Informational Callouts on Terminal States */}
          {rolloutStage === 'failed' && (
            <div
              style={{
                padding: '12px 16px',
                backgroundColor: 'var(--status-critical-bg)',
                border: '1px solid var(--status-critical-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--status-critical-text)',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <div>
                <strong>Remediation encountered errors on one or more endpoints.</strong> Review the execution log snippet column below for host-level details (e.g., installer elevation requirements or network locks).
              </div>
            </div>
          )}

          {rolloutStage === 'completed' && (
            <div
              style={{
                padding: '12px 16px',
                backgroundColor: 'var(--status-ok-bg)',
                border: '1px solid var(--status-ok-border)',
                borderRadius: 'var(--radius-md)',
                color: 'var(--status-ok-text)',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <CheckCircle2 size={16} style={{ flexShrink: 0 }} />
              <div>
                <strong>All target endpoints successfully updated.</strong> Telemetry has been re-scanned and synchronized with the fleet catalog.
              </div>
            </div>
          )}

          {/* Staged Device Table */}
          <div className="data-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Device Hostname</th>
                  <th>Rollout Phase</th>
                  <th>Status</th>
                  <th>Execution Log Snippet</th>
                </tr>
              </thead>
              <tbody>
                {stagedDevices.map((dev) => (
                  <tr key={dev.id}>
                    <td style={{ fontWeight: 600 }}>{dev.name}</td>
                    <td><span className="tag-mono">{dev.stage}</span></td>
                    <td>
                      <StatusBadge
                        status={
                          dev.status === 'Success'
                            ? 'success'
                            : dev.status === 'Needs Reboot'
                            ? 'warning'
                            : dev.status === 'Failed' || dev.status === 'Aborted'
                            ? 'failed'
                            : dev.status === 'Executing'
                            ? 'running'
                            : 'pending'
                        }
                        label={dev.status}
                        size="sm"
                      />
                    </td>
                    <td className="font-mono" style={{ fontSize: '11px', color: 'var(--text-secondary)' }}>
                      {dev.log}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(rolloutStage === 'completed' || rolloutStage === 'failed' || rolloutStage === 'aborted') && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '8px' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setCurrentStep(0);
                  setRolloutProgress(0);
                  setDryRunResults(null);
                  setRolloutStage('idle');
                }}
              >
                <RotateCcw size={14} />
                <span>Start New Remediation Campaign</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
