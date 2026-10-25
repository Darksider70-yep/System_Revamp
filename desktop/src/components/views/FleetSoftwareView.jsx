import React, { useState, useEffect } from 'react';
import {
  Package,
  Search,
  AlertTriangle,
  CheckCircle2,
  Filter,
  RefreshCw,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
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
    const list = await desktopApi.getFleetSoftware(riskFilter);
    setSoftware(list || []);
    setLoading(false);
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
        padding: '28px 32px',
        overflowY: 'auto',
        height: '100%',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
            Fleet Software Vulnerabilities & Upstream CVEs
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Authoritative SemVer drift analysis evaluating installed packages against OSV.dev and NVD 2.0 databases.
          </p>
        </div>

        <button
          onClick={loadSoftware}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 16px',
            borderRadius: 'var(--radius-full)',
            background: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-main)',
            fontSize: '12px',
            cursor: 'pointer',
          }}
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          <span>Sync Upstream</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
          <input
            type="text"
            placeholder="Search software by package, publisher, or CVE ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '10px 14px 10px 36px',
              borderRadius: 'var(--radius-md)',
              background: 'rgba(16, 24, 44, 0.8)',
              border: '1px solid var(--border-subtle)',
              color: '#f8fafc',
              fontSize: '13px',
              outline: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: '6px' }}>
          {['all', 'critical', 'high', 'outdated'].map((r) => (
            <button
              key={r}
              onClick={() => setRiskFilter(r)}
              style={{
                padding: '8px 14px',
                borderRadius: 'var(--radius-sm)',
                background: riskFilter === r ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255, 255, 255, 0.04)',
                border: `1px solid ${riskFilter === r ? '#06b6d4' : 'transparent'}`,
                color: riskFilter === r ? '#38bdf8' : 'var(--text-muted)',
                fontSize: '12px',
                fontWeight: 500,
                textTransform: 'capitalize',
                cursor: 'pointer',
              }}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Software Inventory Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filtered.map((item, idx) => {
          const isCritical = item.risk_level === 'Critical';
          const isHigh = item.risk_level === 'High';

          return (
            <div
              key={idx}
              className="glass-panel"
              style={{
                padding: '18px 22px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '16px',
                borderLeft: `4px solid ${
                  isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#10b981'
                }`,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    width: '42px',
                    height: '42px',
                    borderRadius: '10px',
                    background: isCritical
                      ? 'rgba(244, 63, 94, 0.15)'
                      : isHigh
                      ? 'rgba(245, 158, 11, 0.15)'
                      : 'rgba(16, 185, 129, 0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Package
                    size={22}
                    color={isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#10b981'}
                  />
                </div>

                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '3px' }}>
                    <span className="font-display" style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc' }}>
                      {item.name}
                    </span>
                    <span
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 'var(--radius-full)',
                        background: isCritical
                          ? 'rgba(244, 63, 94, 0.2)'
                          : isHigh
                          ? 'rgba(245, 158, 11, 0.2)'
                          : 'rgba(16, 185, 129, 0.2)',
                        color: isCritical ? '#fb7185' : isHigh ? '#fbbf24' : '#34d399',
                      }}
                    >
                      {item.risk_level.toUpperCase()}
                    </span>
                    {item.cve_id && (
                      <span
                        className="font-mono"
                        style={{
                          fontSize: '11px',
                          color: '#f43f5e',
                          background: 'rgba(244, 63, 94, 0.1)',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          border: '1px solid rgba(244, 63, 94, 0.3)',
                        }}
                      >
                        {item.cve_id} (CVSS {item.cvss_score})
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '12px', color: 'var(--text-dim)' }}>
                    <span>Publisher: {item.publisher}</span>
                    <span>•</span>
                    <span style={{ color: '#38bdf8' }}>{item.affected_devices} Endpoints Impacted</span>
                    <span>•</span>
                    <span className="font-mono">{item.drift_type}</span>
                  </div>
                </div>
              </div>

              {/* Version & Staged Remediation Action */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexShrink: 0 }}>
                <div style={{ textAlign: 'right' }}>
                  <div className="font-mono" style={{ fontSize: '13px', color: '#f8fafc' }}>
                    Installed: v{item.installed_version}
                  </div>
                  <div className="font-mono" style={{ fontSize: '12px', color: '#34d399' }}>
                    Target: v{item.available_version}
                  </div>
                </div>

                <button
                  onClick={() => onStartRemediation(item)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 16px',
                    borderRadius: 'var(--radius-sm)',
                    background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
                    border: 'none',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <GitBranch size={13} />
                  <span>Staged Rollout</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
