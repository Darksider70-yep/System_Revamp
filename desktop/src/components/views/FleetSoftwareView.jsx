import React, { useState, useEffect } from 'react';
import {
  Package,
  Search,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  GitBranch,
} from 'lucide-react';
import { desktopApi } from '../../api/client';

export function FleetSoftwareView({ onStartRemediation }) {
  const [software, setSoftware] = useState([]);
  const [loading, setLoading] = useState(true);
  const [riskFilter, setRiskFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadSoftware = async () => {
    setLoading(true);
    try {
      const list = await desktopApi.getFleetSoftware(riskFilter);
      setSoftware(Array.isArray(list) ? list : []);
    } catch {
      setSoftware([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSoftware();
  }, [riskFilter]);

  const filtered = software.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.name?.toLowerCase().includes(q) ||
      item.publisher?.toLowerCase().includes(q) ||
      item.cve_id?.toLowerCase().includes(q) ||
      item.winget_id?.toLowerCase().includes(q)
    );
  });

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
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>
            Vulnerability Engine
          </div>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)' }}>
            Fleet Software Vulnerabilities & Upstream CVEs
          </h1>
        </div>

        <button
          onClick={loadSoftware}
          disabled={loading}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '7px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--bg-card)',
            border: '1px solid var(--border-default)',
            color: 'var(--text-primary)',
            fontSize: '12px',
            fontWeight: 500,
            cursor: loading ? 'not-allowed' : 'pointer',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
          <span>Sync Upstream</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
          <input
            type="text"
            placeholder="Search software by package name, publisher, or CVE ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '9px 12px 9px 34px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
              fontSize: '13px',
              outline: 'none',
            }}
          />
        </div>

        <div
          style={{
            display: 'flex',
            gap: '2px',
            background: 'var(--bg-subtle)',
            padding: '2px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {['all', 'critical', 'high', 'outdated'].map((r) => (
            <button
              key={r}
              onClick={() => setRiskFilter(r)}
              style={{
                padding: '5px 12px',
                borderRadius: 'var(--radius-xs)',
                background: riskFilter === r ? 'var(--bg-card)' : 'transparent',
                border: riskFilter === r ? '1px solid var(--border-default)' : '1px solid transparent',
                color: riskFilter === r ? 'var(--text-primary)' : 'var(--text-muted)',
                fontSize: '12px',
                fontWeight: riskFilter === r ? 600 : 500,
                textTransform: 'capitalize',
                cursor: 'pointer',
                boxShadow: riskFilter === r ? 'var(--shadow-sm)' : 'none',
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      {software.length === 0 ? (
        <div
          className="minimal-card"
          style={{
            padding: '48px 32px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            maxWidth: '560px',
            margin: '30px auto 0 auto',
            width: '100%',
          }}
        >
          <div
            style={{
              width: '48px',
              height: '48px',
              borderRadius: 'var(--radius-md)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '16px',
            }}
          >
            <Package size={22} color="var(--color-primary)" />
          </div>
          <h3 style={{ fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
            No Fleet Software Records
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '20px' }}>
            Workstations report their installed registry software and winget package drift to the server upon heartbeat. Enrolled nodes will populate this audit log automatically.
          </p>
          <button
            onClick={loadSoftware}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--color-primary)',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            <span>Check For Software Telemetry</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="minimal-card" style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
          No software packages match your current filter.
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {filtered.map((item, idx) => {
            const isCritical = item.risk_level === 'Critical';
            const isHigh = item.risk_level === 'High';

            return (
              <div
                key={idx}
                className="minimal-card"
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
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
                      flexShrink: 0,
                    }}
                  >
                    <Package
                      size={18}
                      color={isCritical ? 'var(--color-rose)' : isHigh ? 'var(--color-amber)' : 'var(--color-emerald)'}
                    />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                      <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {item.name}
                      </span>
                      <span
                        className={`badge-clean ${
                          isCritical ? 'badge-rose' : isHigh ? 'badge-amber' : 'badge-emerald'
                        }`}
                      >
                        {item.risk_level || 'Low'}
                      </span>
                      {item.cve_id && (
                        <span
                          className="font-mono"
                          style={{
                            fontSize: '11px',
                            color: 'var(--color-rose-text)',
                            background: 'var(--color-rose-bg)',
                            padding: '1px 6px',
                            borderRadius: 'var(--radius-xs)',
                            border: '1px solid rgba(225, 29, 72, 0.25)',
                          }}
                        >
                          {item.cve_id} (CVSS {item.cvss_score || '—'})
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-dim)' }}>
                      <span>Publisher: {item.publisher || 'Unknown'}</span>
                      <span>•</span>
                      <span>{item.affected_devices || 1} Endpoint(s) Impacted</span>
                      {item.drift_type && (
                        <>
                          <span>•</span>
                          <span className="font-mono">{item.drift_type}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Version & Staged Remediation Action */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div className="font-mono" style={{ fontSize: '12px', color: 'var(--text-primary)' }}>
                      Installed: {item.installed_version || '—'}
                    </div>
                    {item.available_version && (
                      <div className="font-mono" style={{ fontSize: '11px', color: 'var(--color-emerald-text)' }}>
                        Upstream: {item.available_version}
                      </div>
                    )}
                  </div>

                  {onStartRemediation && (
                    <button
                      onClick={() => onStartRemediation(item)}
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
                        cursor: 'pointer',
                      }}
                    >
                      <GitBranch size={12} />
                      <span>Staged Rollout</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default FleetSoftwareView;
