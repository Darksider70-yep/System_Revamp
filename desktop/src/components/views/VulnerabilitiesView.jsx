import React, { useState } from 'react';
import {
  Package,
  Download,
  AlertTriangle,
  CheckCircle2,
  Search,
  ExternalLink,
  ShieldCheck,
  RotateCw,
} from 'lucide-react';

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
        padding: '28px 32px',
        overflowY: 'auto',
        height: '100%',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
            Software Vulnerabilities & Updates
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Traversing Windows registry software and comparing installed binaries against upstream winget packages.
          </p>
        </div>

        {outdated.length > 0 && (
          <button
            onClick={() => handleUpgrade(outdated[0]?.winget_id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: 'var(--radius-full)',
              background: 'linear-gradient(135deg, #10b981, #059669)',
              border: 'none',
              color: '#ffffff',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
              boxShadow: '0 4px 16px rgba(16, 185, 129, 0.3)',
            }}
          >
            <Download size={15} />
            <span>Update All Vulnerable ({outdated.length})</span>
          </button>
        )}
      </div>

      {/* Search */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
        <input
          type="text"
          placeholder="Filter applications by name or publisher..."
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

      {/* Software Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filtered.length === 0 ? (
          <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No installed software matched your query.
          </div>
        ) : (
          filtered.map((item, idx) => {
            const isOutdated = item.available_version && item.available_version !== item.version;

            return (
              <div
                key={item.winget_id || item.name || idx}
                className="glass-panel"
                style={{
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  borderLeft: `3px solid ${isOutdated ? '#f59e0b' : '#10b981'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                      background: isOutdated ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Package size={18} color={isOutdated ? '#f59e0b' : '#10b981'} />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc', marginBottom: '2px' }}>
                      {item.name}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                      Publisher: {item.publisher || 'Independent Software Vendor'}
                    </div>
                  </div>
                </div>

                {/* Version info */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                  <div style={{ textAlign: 'right' }}>
                    <div className="font-mono" style={{ fontSize: '12px', color: '#f8fafc' }}>
                      v{item.version}
                    </div>
                    {isOutdated ? (
                      <div className="font-mono" style={{ fontSize: '11px', color: '#fbbf24' }}>
                        Update: v{item.available_version}
                      </div>
                    ) : (
                      <div style={{ fontSize: '11px', color: '#10b981' }}>Current</div>
                    )}
                  </div>

                  {isOutdated && item.winget_id && (
                    <button
                      disabled={upgradingId === item.winget_id}
                      onClick={() => handleUpgrade(item.winget_id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
                        border: 'none',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {upgradingId === item.winget_id ? (
                        <>
                          <RotateCw size={13} className="animate-spin" />
                          <span>Updating...</span>
                        </>
                      ) : (
                        <>
                          <Download size={13} />
                          <span>Update</span>
                        </>
                      )}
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
