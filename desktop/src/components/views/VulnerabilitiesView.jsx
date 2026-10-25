import React, { useState } from 'react';
import {
  Package,
  Download,
  AlertTriangle,
  CheckCircle2,
  Search,
} from 'lucide-react';
import { vulnerability } from '../../assets/illustrations';

export function VulnerabilitiesView({ software = [], onUpgradeSoftware }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [upgradingId, setUpgradingId] = useState(null);

  const filtered = software.filter((app) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      app.name?.toLowerCase().includes(q) ||
      app.publisher?.toLowerCase().includes(q) ||
      app.winget_id?.toLowerCase().includes(q)
    );
  });

  const outdated = software.filter(
    (app) => app.available_version && app.available_version !== app.version
  );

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
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <img
            src={vulnerability}
            alt="Software Vulnerability Diagnostics"
            style={{
              width: '52px',
              height: 'auto',
              filter: 'drop-shadow(0 4px 12px rgba(225, 29, 72, 0.35))',
            }}
          />
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>
              Endpoint Packages
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
              Software Vulnerabilities & Package Updates
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Traversing Windows registry software and comparing installed binaries against upstream winget packages.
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
              padding: '7px 14px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--color-emerald)',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Download size={13} />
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
          filtered.map((item, idx) => {
            const isOutdated = item.available_version && item.available_version !== item.version;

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
    </div>
  );
}

export default VulnerabilitiesView;
