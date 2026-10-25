import React, { useState } from 'react';
import {
  Cpu,
  AlertTriangle,
  CheckCircle2,
  RefreshCw,
  Search,
  Wrench,
} from 'lucide-react';
import { hardwareDrivers } from '../../assets/illustrations';

export function DriversView({ drivers = [], onRemediateDriver }) {
  const [filter, setFilter] = useState('all'); // 'all', 'issues'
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
        padding: '24px 28px',
        overflowY: 'auto',
        height: '100%',
        color: 'var(--text-primary)',
      }}
    >
      {/* Header Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <img
            src={hardwareDrivers}
            alt="Hardware Drivers Diagnostics"
            style={{
              width: '56px',
              height: 'auto',
              filter: 'drop-shadow(0 4px 12px rgba(6, 182, 212, 0.35))',
            }}
          />
          <div>
            <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>
              Hardware Telemetry
            </div>
            <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
              Hardware & PnP Driver Diagnostics
            </h1>
            <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
              Inspecting Windows CIM PnP entities for Code 28 (missing), Code 10 (failed start), and Code 22 (disabled).
            </p>
          </div>
        </div>

        {/* Stats Badge */}
        <div className={`badge-clean ${issueCount === 0 ? 'badge-emerald' : 'badge-amber'}`}>
          {issueCount === 0 ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
          <span>{issueCount === 0 ? 'All Drivers Healthy' : `${issueCount} Problem Device(s)`}</span>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
          <input
            type="text"
            placeholder="Search devices by name, manufacturer, or DeviceID..."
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
          <button
            onClick={() => setFilter('all')}
            style={{
              padding: '5px 12px',
              borderRadius: 'var(--radius-xs)',
              background: filter === 'all' ? 'var(--bg-card)' : 'transparent',
              border: filter === 'all' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: filter === 'all' ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: filter === 'all' ? 600 : 500,
              cursor: 'pointer',
              boxShadow: filter === 'all' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            All ({drivers.length})
          </button>
          <button
            onClick={() => setFilter('issues')}
            style={{
              padding: '5px 12px',
              borderRadius: 'var(--radius-xs)',
              background: filter === 'issues' ? 'var(--bg-card)' : 'transparent',
              border: filter === 'issues' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: filter === 'issues' ? 'var(--color-amber-text)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: filter === 'issues' ? 600 : 500,
              cursor: 'pointer',
              boxShadow: filter === 'issues' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            Issues ({issueCount})
          </button>
        </div>
      </div>

      {/* Driver List Table / Cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {filteredDrivers.length === 0 ? (
          <div
            className="minimal-card"
            style={{
              padding: '40px',
              textAlign: 'center',
              color: 'var(--text-muted)',
              fontSize: '13px',
            }}
          >
            {drivers.length === 0
              ? 'No hardware devices detected. Start an on-demand scan to inspect local CIM PnP entities.'
              : 'No hardware devices matched your current filter.'}
          </div>
        ) : (
          filteredDrivers.map((device, idx) => {
            const hasError = device.status !== 'OK' || (device.errorCode && device.errorCode !== 0);
            const errText = errorDescriptions[device.errorCode] || (hasError ? `Error Code ${device.errorCode}` : 'Operating normally');

            return (
              <div
                key={device.device_id || idx}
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
                    <Cpu size={18} color={hasError ? 'var(--color-amber)' : 'var(--color-emerald)'} />
                  </div>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '13px',
                        fontWeight: 600,
                        color: 'var(--text-primary)',
                        marginBottom: '2px',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {device.name}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '11px', color: 'var(--text-dim)' }}>
                      <span>Mfr: {device.manufacturer || 'Standard System'}</span>
                      <span>•</span>
                      <span className="font-mono" style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {device.device_id}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Status & Action */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexShrink: 0 }}>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: hasError ? 'var(--color-amber-text)' : 'var(--color-emerald-text)',
                      }}
                    >
                      {hasError ? `Code ${device.errorCode}` : 'Healthy (OK)'}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{errText}</div>
                  </div>

                  {hasError && onRemediateDriver && (
                    <button
                      disabled={fixingDeviceId === device.device_id}
                      onClick={() => handleFix(device.device_id)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        padding: '6px 12px',
                        borderRadius: 'var(--radius-xs)',
                        background: 'var(--color-amber)',
                        border: 'none',
                        color: '#ffffff',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <Wrench size={12} />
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

export default DriversView;
