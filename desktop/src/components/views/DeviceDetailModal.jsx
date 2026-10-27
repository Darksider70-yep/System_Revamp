import React, { useState, useEffect } from 'react';
import {
  X,
  Monitor,
  Cpu,
  Package,
  RotateCw,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
} from 'lucide-react';
import { desktopApi } from '../../api/client';

export function DeviceDetailModal({ device, onClose }) {
  const [activeTab, setActiveTab] = useState('specs'); // 'specs', 'drivers', 'software'
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);
  const [assessment, setAssessment] = useState(null);
  const [loadingAssessment, setLoadingAssessment] = useState(false);

  if (!device) return null;

  useEffect(() => {
    if (activeTab === 'software' && device.device_id && !assessment) {
      setLoadingAssessment(true);
      desktopApi
        .getDeviceVulnerabilityAssessment(device.device_id)
        .then((data) => {
          if (data) setAssessment(data);
        })
        .catch(() => {})
        .finally(() => setLoadingAssessment(false));
    }
  }, [activeTab, device.device_id, assessment]);

  const handleTriggerScan = async () => {
    setActionLoading(true);
    try {
      const res = await desktopApi.queueCommand('device', device.device_id, 'scan');
      if (res && res.command_id) {
        setActionMessage(`On-demand HMAC telemetry scan queued (Command: ${res.command_id.slice(0, 8)}).`);
      } else {
        setActionMessage(res?.detail || 'On-demand scan dispatched to endpoint queue.');
      }
    } catch {
      setActionMessage('Endpoint dispatch failed: fleet server unreachable.');
    } finally {
      setActionLoading(false);
      setTimeout(() => setActionMessage(null), 4000);
    }
  };

  const isOnline = device.status === 'online';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.65)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10000,
        padding: '24px',
      }}
    >
      <div
        className="minimal-card"
        style={{
          width: '780px',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--bg-card)',
          border: '1px solid var(--border-default)',
          boxShadow: 'var(--shadow-lg)',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Monitor size={18} color="var(--color-primary)" />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h2 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  {device.hostname || 'Endpoint'}
                </h2>
                <span className={`badge-clean ${isOnline ? 'badge-emerald' : 'badge-neutral'}`}>
                  {isOnline ? 'Online' : 'Offline'}
                </span>
                <span className={`badge-clean ${device.risk_level === 'Critical' ? 'badge-rose' : 'badge-neutral'}`}>
                  {device.risk_level || 'Low'} Risk
                </span>
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px' }}>
                IP: {device.ip_address || '—'} • Lab: {device.lab_name || 'Academic Fleet'} • ID: {device.device_id?.slice(0, 20)}...
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              onClick={handleTriggerScan}
              disabled={actionLoading}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--color-primary)',
                border: 'none',
                color: '#ffffff',
                fontSize: '11px',
                fontWeight: 600,
                cursor: actionLoading ? 'not-allowed' : 'pointer',
              }}
            >
              {actionLoading ? <RotateCw size={11} className="animate-spin" /> : null}
              <span>{actionLoading ? 'Dispatching...' : 'Dispatch Scan'}</span>
            </button>

            <button
              onClick={onClose}
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-muted)',
                width: '30px',
                height: '30px',
                borderRadius: 'var(--radius-xs)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Action toast */}
        {actionMessage && (
          <div
            style={{
              padding: '8px 22px',
              background: 'var(--color-emerald-bg)',
              borderBottom: '1px solid rgba(16, 185, 129, 0.25)',
              color: 'var(--color-emerald-text)',
              fontSize: '11px',
              fontWeight: 600,
            }}
          >
            ✓ {actionMessage}
          </div>
        )}

        {/* Modal Navigation Tabs */}
        <div
          style={{
            display: 'flex',
            gap: '4px',
            padding: '8px 22px',
            borderBottom: '1px solid var(--border-subtle)',
            background: 'var(--bg-subtle)',
          }}
        >
          {['specs', 'drivers', 'software'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '5px 12px',
                borderRadius: 'var(--radius-xs)',
                background: activeTab === tab ? 'var(--bg-card)' : 'transparent',
                border: activeTab === tab ? '1px solid var(--border-default)' : '1px solid transparent',
                color: activeTab === tab ? 'var(--text-primary)' : 'var(--text-muted)',
                fontSize: '11px',
                fontWeight: activeTab === tab ? 600 : 500,
                textTransform: 'capitalize',
                cursor: 'pointer',
                boxShadow: activeTab === tab ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {tab === 'specs' ? 'Endpoint Specs' : tab === 'drivers' ? `PnP Drivers (${device.driver_issues || 0})` : 'Software Packages'}
            </button>
          ))}
        </div>

        {/* Modal Tab Body */}
        <div style={{ padding: '20px 22px', overflowY: 'auto', flex: 1 }}>
          {activeTab === 'specs' && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div className="minimal-card" style={{ padding: '14px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>Operating System</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {device.os_release || 'Windows'}
                </div>
              </div>

              <div className="minimal-card" style={{ padding: '14px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>IPv4 Address</div>
                <div className="font-mono" style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {device.ip_address || '127.0.0.1'}
                </div>
              </div>

              <div className="minimal-card" style={{ padding: '14px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>Lab Assignment</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {device.lab_name || 'Unassigned'}
                </div>
              </div>

              <div className="minimal-card" style={{ padding: '14px' }}>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>Last Heartbeat</div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                  {device.last_seen || 'Active'}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'drivers' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {device.driver_issues > 0 ? (
                <div
                  className="minimal-card"
                  style={{
                    padding: '14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <AlertTriangle size={16} color="var(--color-amber)" />
                    <div>
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {device.driver_issues} Hardware PnP Error(s) Flagged
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Device manager reported Code 28/10 missing or failed hardware driver.
                      </div>
                    </div>
                  </div>
                  <span className="badge-clean badge-amber">Action Required</span>
                </div>
              ) : (
                <div className="minimal-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <CheckCircle2 size={24} color="var(--color-emerald)" style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    All Hardware Drivers Healthy
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px' }}>
                    Zero Code 10/28/43 errors reported by local CIM PnP telemetry.
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'software' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {loadingAssessment ? (
                <div className="minimal-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <RotateCw size={18} className="animate-spin" style={{ margin: '0 auto 8px', color: 'var(--color-primary)' }} />
                  <div style={{ fontSize: '12px' }}>Querying exposure assessment engine...</div>
                </div>
              ) : assessment ? (
                <>
                  <div
                    className="minimal-card"
                    style={{
                      padding: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>Endpoint Risk Score</div>
                      <div style={{ fontSize: '18px', fontWeight: 700, color: (assessment.risk_score || 0) > 70 ? 'var(--color-rose)' : 'var(--color-emerald)' }}>
                        {assessment.risk_score ?? 0} <span style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-dim)' }}>/ 100</span>
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <span className="badge-clean badge-rose">
                        {assessment.critical_cves_count || 0} Critical
                      </span>
                      <span className="badge-clean badge-amber">
                        {assessment.high_cves_count || 0} High
                      </span>
                      <span className="badge-clean badge-neutral">
                        {assessment.outdated_packages_count || 0} Outdated
                      </span>
                    </div>
                  </div>

                  {Array.isArray(assessment.vulnerabilities) && assessment.vulnerabilities.length > 0 ? (
                    assessment.vulnerabilities.map((vuln, idx) => (
                      <div
                        key={vuln.cve_id || idx}
                        className="minimal-card"
                        style={{
                          padding: '12px 14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>
                              {vuln.app_name}
                            </span>
                            <span className="badge-clean badge-rose">{vuln.cve_id}</span>
                          </div>
                          <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px' }}>
                            Installed: {vuln.installed_version} • Fixed: {vuln.fixed_in_version || 'Latest'}
                          </div>
                        </div>
                        <span className="badge-clean badge-rose">CVSS {vuln.cvss_score || 9.8}</span>
                      </div>
                    ))
                  ) : (
                    <div className="minimal-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                      <CheckCircle2 size={24} color="var(--color-emerald)" style={{ margin: '0 auto 8px' }} />
                      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        Zero Active CVEs on Endpoint
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px' }}>
                        All tracked software packages comply with authoritative security baselines.
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="minimal-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  <Package size={24} color="var(--color-primary)" style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                    Inventory Linked
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '2px' }}>
                    Workstation software packages and drift analysis are synchronized in the Fleet Software tab.
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default DeviceDetailModal;
