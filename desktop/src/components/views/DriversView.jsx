import React, { useState } from 'react';
import {
  Cpu,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Search,
  Filter,
  Wrench,
  HelpCircle,
} from 'lucide-react';

export function DriversView({ drivers = [], onRemediateDriver }) {
  const [filter, setFilter] = useState('all'); // 'all', 'issues', 'critical'
  const [searchQuery, setSearchQuery] = useState('');
  const [fixingDeviceId, setFixingDeviceId] = useState(null);

  const errorDescriptions = {
    1: 'Device is not configured correctly.',
    3: 'Driver for this device might be corrupted.',
    10: 'This device cannot start (Code 10).',
    14: 'This device requires a restart.',
    18: 'Reinstall the drivers for this device.',
    22: 'This device is disabled (Code 22).',
    28: 'The drivers for this device are not installed (Code 28).',
    31: 'Windows cannot load the drivers required.',
    39: 'Windows cannot load the device driver.',
    43: 'Windows stopped this device due to problems (Code 43).',
  };

  const filteredDrivers = drivers.filter((d) => {
    const isIssue = d.status !== 'OK' || (d.errorCode && d.errorCode !== 0);
    if (filter === 'issues' && !isIssue) return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchName = d.name?.toLowerCase().includes(q);
      const matchId = d.device_id?.toLowerCase().includes(q);
      const matchMfr = d.manufacturer?.toLowerCase().includes(q);
      if (!matchName && !matchId && !matchMfr) return false;
    }
    return true;
  });

  const issueCount = drivers.filter((d) => d.status !== 'OK' || (d.errorCode && d.errorCode !== 0)).length;

  const handleFix = async (deviceId) => {
    setFixingDeviceId(deviceId);
    try {
      if (onRemediateDriver) {
        await onRemediateDriver(deviceId);
      }
    } finally {
      setFixingDeviceId(null);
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
      {/* Header Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
            Hardware & PnP Driver Diagnostics
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Inspecting Windows CIM PnP entities for Code 28 (missing), Code 10 (failed start), and Code 22 (disabled).
          </p>
        </div>

        {/* Stats Badge */}
        <div
          style={{
            padding: '6px 14px',
            borderRadius: 'var(--radius-full)',
            background: issueCount === 0 ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
            border: `1px solid ${issueCount === 0 ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.25)'}`,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {issueCount === 0 ? <CheckCircle2 size={16} color="#10b981" /> : <AlertTriangle size={16} color="#f59e0b" />}
          <span style={{ fontSize: '12px', fontWeight: 600, color: issueCount === 0 ? '#10b981' : '#f59e0b' }}>
            {issueCount === 0 ? 'All Drivers Healthy' : `${issueCount} Problem Device(s)`}
          </span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <div
          style={{
            flex: 1,
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
          <input
            type="text"
            placeholder="Search devices by name, manufacturer, or DeviceID..."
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
          <button
            onClick={() => setFilter('all')}
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              background: filter === 'all' ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${filter === 'all' ? '#06b6d4' : 'transparent'}`,
              color: filter === 'all' ? '#38bdf8' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            All ({drivers.length})
          </button>
          <button
            onClick={() => setFilter('issues')}
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              background: filter === 'issues' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${filter === 'issues' ? '#f59e0b' : 'transparent'}`,
              color: filter === 'issues' ? '#fbbf24' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Issues ({issueCount})
          </button>
        </div>
      </div>

      {/* Driver List Table / Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filteredDrivers.length === 0 ? (
          <div
            className="glass-panel"
            style={{
              padding: '40px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '13px',
            }}
          >
            No hardware devices matched your current filter.
          </div>
        ) : (
          filteredDrivers.map((device, idx) => {
            const hasError = device.status !== 'OK' || (device.errorCode && device.errorCode !== 0);
            const errText = errorDescriptions[device.errorCode] || (hasError ? `Error Code ${device.errorCode}` : 'Operating normally');

            return (
              <div
                key={device.device_id || idx}
                className="glass-panel"
                style={{
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '16px',
                  borderLeft: `3px solid ${hasError ? '#f59e0b' : '#10b981'}`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      width: '36px',
                      height: '36px',
                      borderRadius: '8px',
                      background: hasError ? 'rgba(245, 158, 11, 0.15)' : 'rgba(16, 185, 129, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <Cpu size={18} color={hasError ? '#f59e0b' : '#10b981'} />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '14px',
                        fontWeight: 600,
                        color: '#f8fafc',
                        marginBottom: '3px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {device.name}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '11px', color: 'var(--text-dim)' }}>
                      <span>Mfr: {device.manufacturer || 'Standard System'}</span>
                      <span>•</span>
                      <span className="font-mono" style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {device.device_id}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status & Action */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexShrink: 0 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: hasError ? '#fbbf24' : '#10b981',
                      }}
                    >
                      {hasError ? `Code ${device.errorCode}` : 'Healthy (OK)'}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{errText}</div>
                  </div>

                  {hasError && (
                    <button
                      disabled={fixingDeviceId === device.device_id}
                      onClick={() => handleFix(device.device_id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 14px',
                        borderRadius: 'var(--radius-sm)',
                        background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                        border: 'none',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Wrench size={13} />
                      <span>{fixingDeviceId === device.device_id ? 'Repairing...' : 'Fix Device'}</span>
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
