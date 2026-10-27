import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Search,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  GitBranch,
  ShieldCheck,
} from 'lucide-react';
import { desktopApi } from '../../api/client';

export function FleetSoftwareView({ onStartRemediation }) {
  const [software, setSoftware] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [riskFilter, setRiskFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadSoftware = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await desktopApi.getFleetSoftware(riskFilter);
      if (Array.isArray(list) && list.length > 0) {
        setSoftware(list);
      } else {
        // Fall back to local software telemetry if fleet API has no records
        const localList = window.electronAPI?.software ? await window.electronAPI.software.getList() : [];
        setSoftware(Array.isArray(localList) ? localList : []);
      }
    } catch (err) {
      setError('Unable to reach fleet management backend. Displaying local telemetry fallback.');
      const localList = window.electronAPI?.software ? await window.electronAPI.software.getList() : [];
      setSoftware(Array.isArray(localList) ? localList : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSoftware();
  }, [riskFilter]);

  // Helper: check if a package is up-to-date (must NOT be shown in Fleet Software & CVEs)
  const isUpToDate = (item) => {
    if (!item) return true;
    if (item.status === 'Up to date' || item.status === 'Protected') return true;
    if (item.available_version === 'Up to date' || item.availableVersion === 'Up to date') return true;

    const curVer = String(item.installed_version || item.installedVersion || item.version || '').trim();
    const availVer = String(item.available_version || item.availableVersion || item.latest_version || '').trim();

    // Has newer upstream version
    const hasNewerVersion = Boolean(
      availVer &&
      availVer !== 'Unknown' &&
      availVer !== 'null' &&
      availVer !== 'undefined' &&
      availVer !== curVer &&
      availVer !== 'Up to date'
    );

    const hasCve = Boolean(item.cve_id && String(item.cve_id).trim() !== '');
    const isHighOrCritical = item.risk_level === 'Critical' || item.risk_level === 'High';

    // Up to date if no newer version available, no CVE, and not high/critical risk
    return !hasNewerVersion && !hasCve && !isHighOrCritical;
  };

  // Strictly filter out all software packages that are up-to-date
  const vulnerableOrOutdated = useMemo(() => {
    return software.filter((item) => !isUpToDate(item));
  }, [software]);

  const filtered = useMemo(() => {
    return vulnerableOrOutdated.filter((item) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.name?.toLowerCase().includes(q) ||
        item.publisher?.toLowerCase().includes(q) ||
        item.cve_id?.toLowerCase().includes(q) ||
        item.winget_id?.toLowerCase().includes(q)
      );
    });
  }, [vulnerableOrOutdated, searchQuery]);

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
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Displaying only outdated packages and unpatched CVEs requiring remediation ({filtered.length} active issues).
          </p>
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

      {error && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#fca5a5',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <span>{error}</span>
          <button
            onClick={loadSoftware}
            style={{
              background: 'transparent',
              border: 'none',
              color: 'var(--color-primary)',
              cursor: 'pointer',
              fontWeight: 600,
              fontSize: '12px',
            }}
          >
            Retry
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
          <input
            type="text"
            placeholder="Search vulnerable software by package name, publisher, or CVE ID..."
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
      {vulnerableOrOutdated.length === 0 ? (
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
              width: '52px',
              height: '52px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(16, 185, 129, 0.1)',
              border: '1px solid rgba(16, 185, 129, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '16px',
            }}
          >
            <CheckCircle2 size={26} color="var(--color-emerald)" />
          </div>
          <h3 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
            All Fleet Software Up to Date
          </h3>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.5, marginBottom: '20px' }}>
            Zero outdated software packages or unpatched CVE vulnerabilities detected across your fleet workstations. All endpoint applications meet security compliance standards.
          </p>
          <button
            onClick={loadSoftware}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 16px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
            <span>Rescan Fleet Inventory</span>
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="minimal-card" style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
          No vulnerable packages match your current search query.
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
                        {item.risk_level || 'Drift'}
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
                          {item.cve_id} {item.cvss_score ? `(CVSS ${item.cvss_score})` : ''}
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
                      Installed: {item.installed_version || item.version || '—'}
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
