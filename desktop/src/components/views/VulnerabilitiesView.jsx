import React, { useState, useMemo, useEffect } from 'react';
import {
  Package,
  Download,
  AlertTriangle,
  CheckCircle2,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { vulnerability } from '../../assets/illustrations';

export function VulnerabilitiesView({ software = [], onUpgradeSoftware }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [upgradingId, setUpgradingId] = useState(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery]);

  const safeSoftware = useMemo(() => (Array.isArray(software) ? software.filter(Boolean) : []), [software]);

  const filtered = useMemo(() => {
    return safeSoftware.filter((app) => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        app.name?.toLowerCase().includes(q) ||
        app.publisher?.toLowerCase().includes(q) ||
        app.winget_id?.toLowerCase().includes(q)
      );
    });
  }, [safeSoftware, searchQuery]);

  const effectivePageSize = pageSize === 'all' ? (filtered.length || 1) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filtered.length / effectivePageSize));

  const paginatedSoftware = useMemo(() => {
    if (pageSize === 'all') return filtered;
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  const outdated = useMemo(() => {
    return safeSoftware.filter(
      (app) => app.available_version && app.available_version !== app.version
    );
  }, [safeSoftware]);

  const handleUpgrade = async (wingetId) => {
    if (!wingetId) return;
    setUpgradingId(wingetId);
    try {
      if (onUpgradeSoftware) {
        await onUpgradeSoftware(wingetId);
      }
    } finally {
      setUpgradingId(null);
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
            src={vulnerability}
            alt="Software Vulnerability Diagnostics"
            style={{
              width: '64px',
              height: 'auto',
              filter: 'drop-shadow(0 4px 16px rgba(244, 63, 94, 0.4))',
            }}
          />
          <div>
            <div style={{ fontSize: '11px', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '4px' }}>
              SYSTEM REVAMP // REPOSITORY AUDITOR
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Software Vulnerabilities & Package Updates
            </h1>
            <div style={{ width: '38px', height: '2px', background: '#00e5ff', borderRadius: '2px', marginBottom: '8px', boxShadow: '0 0 6px #00e5ff' }} />
            <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
              Inspecting Windows registry software entities and comparing installed binaries against upstream winget security manifests.
            </p>
          </div>
        </div>

        {outdated.length > 0 && (
          <button
            onClick={() => handleUpgrade(outdated[0]?.winget_id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 18px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--color-emerald)',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 0 12px rgba(16, 185, 129, 0.35)',
            }}
          >
            <Download size={14} />
            <span>Update All Outdated ({outdated.length})</span>
          </button>
        )}
      </div>

      {/* Search */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
        <input
          type="text"
          placeholder="Filter applications by name, publisher, or winget ID..."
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

      {/* Software Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {filtered.length === 0 ? (
          <div className="minimal-card" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            {software.length === 0
              ? 'No installed software records collected yet. Run an on-demand scan to inspect installed apps.'
              : 'No installed software matched your query.'}
          </div>
        ) : (
          paginatedSoftware.map((item, idx) => {
            const isOutdated = item.available_version && item.available_version !== item.version;

            return (
              <div
                key={idx}
                className="tech-panel-interactive circuit-cut"
                style={{
                  padding: '14px 18px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  borderLeft: `3px solid ${isOutdated ? 'var(--color-amber)' : 'var(--color-emerald)'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: 'var(--radius-sm)',
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Package size={18} color={isOutdated ? 'var(--color-amber)' : 'var(--color-primary)'} />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '2px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                        {item.name}
                      </span>
                      {isOutdated ? (
                        <span className="badge-clean badge-amber">Update Available</span>
                      ) : (
                        <span className="badge-clean badge-emerald">Up to Date</span>
                      )}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-dim)' }}>
                      <span>Publisher: {item.publisher || 'Unknown'}</span>
                      {item.winget_id && (
                        <>
                          <span>•</span>
                          <span className="font-mono">{item.winget_id}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div className="font-mono" style={{ fontSize: '12px', color: 'var(--text-primary)' }}>
                      v{item.version || '1.0.0'}
                    </div>
                    {isOutdated && (
                      <div className="font-mono" style={{ fontSize: '11px', color: 'var(--color-emerald-text)' }}>
                        &rarr; v{item.available_version}
                      </div>
                    )}
                  </div>

                  {isOutdated && onUpgradeSoftware && item.winget_id && (
                    <button
                      disabled={upgradingId === item.winget_id}
                      onClick={() => handleUpgrade(item.winget_id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 12px',
                        borderRadius: 'var(--radius-xs)',
                        background: 'var(--color-emerald)',
                        border: 'none',
                        color: '#ffffff',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: upgradingId === item.winget_id ? 'not-allowed' : 'pointer',
                      }}
                    >
                      <Download size={12} />
                      <span>{upgradingId === item.winget_id ? 'Upgrading...' : 'Upgrade'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination Controls HUD */}
      {filtered.length > 0 && (
        <div
          className="tech-panel"
          style={{
            padding: '12px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
            marginTop: '10px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-muted)' }}>
            <span>Showing</span>
            <span className="font-mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              {pageSize === 'all'
                ? `1 - ${filtered.length}`
                : `${(currentPage - 1) * pageSize + 1} - ${Math.min(currentPage * pageSize, filtered.length)}`}
            </span>
            <span>of</span>
            <span className="font-mono" style={{ color: 'var(--text-primary)', fontWeight: 600 }}>
              {filtered.length}
            </span>
            <span>packages</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Per Page:</span>
            {[25, 50, 'all'].map((size) => (
              <button
                key={size}
                onClick={() => {
                  setPageSize(size);
                  setCurrentPage(1);
                }}
                style={{
                  padding: '3px 8px',
                  borderRadius: 'var(--radius-xs)',
                  background: pageSize === size ? 'var(--color-primary-bg)' : 'transparent',
                  border: pageSize === size ? '1px solid var(--border-focus)' : '1px solid var(--border-subtle)',
                  color: pageSize === size ? 'var(--color-primary)' : 'var(--text-muted)',
                  fontSize: '11px',
                  fontFamily: 'var(--font-mono)',
                  cursor: 'pointer',
                  fontWeight: pageSize === size ? 700 : 500,
                  transition: 'all 0.15s ease',
                }}
              >
                {size === 'all' ? 'All' : size}
              </button>
            ))}
          </div>

          {pageSize !== 'all' && totalPages > 1 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xs)',
                  background: currentPage <= 1 ? 'rgba(7, 14, 28, 0.4)' : 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  color: currentPage <= 1 ? 'var(--text-dim)' : 'var(--text-primary)',
                  fontSize: '11px',
                  cursor: currentPage <= 1 ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <ChevronLeft size={13} />
                <span>Prev</span>
              </button>

              <span style={{ fontSize: '11px', fontFamily: 'var(--font-mono)', color: 'var(--text-dim)' }}>
                PAGE <span style={{ color: 'var(--color-primary)', fontWeight: 700 }}>{currentPage}</span> / {totalPages}
              </span>

              <button
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xs)',
                  background: currentPage >= totalPages ? 'rgba(7, 14, 28, 0.4)' : 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  color: currentPage >= totalPages ? 'var(--text-dim)' : 'var(--text-primary)',
                  fontSize: '11px',
                  cursor: currentPage >= totalPages ? 'not-allowed' : 'pointer',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>Next</span>
                <ChevronRight size={13} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default VulnerabilitiesView;
