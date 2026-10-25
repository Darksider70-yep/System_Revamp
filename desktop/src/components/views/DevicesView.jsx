import React, { useState, useEffect } from 'react';
import {
  Monitor,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Filter,
  RefreshCw,
  Cpu,
  Package,
  Layers,
  ChevronRight,
} from 'lucide-react';
import { desktopApi } from '../../api/client';
import { DeviceDetailModal } from './DeviceDetailModal';

export function DevicesView() {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState('all'); // 'all', 'online', 'critical'
  const [selectedDevice, setSelectedDevice] = useState(null);

  const loadDevices = async () => {
    setLoading(true);
    const list = await desktopApi.getDevices();
    setDevices(list || []);
    setLoading(false);
  };

  useEffect(() => {
    loadDevices();
  }, []);

  const filtered = devices.filter((d) => {
    if (filter === 'online' && d.status !== 'online') return false;
    if (filter === 'critical' && d.risk_level !== 'Critical') return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchHost = d.hostname?.toLowerCase().includes(q);
      const matchIp = d.ip_address?.toLowerCase().includes(q);
      const matchLab = d.lab_name?.toLowerCase().includes(q);
      if (!matchHost && !matchIp && !matchLab) return false;
    }
    return true;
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
      {/* Header Strip */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <h2 className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
            Workstations & Lab Endpoints
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Authoritative fleet inventory of academic computers, telemetry heartbeats, and hardware health.
          </p>
        </div>

        <button
          onClick={loadDevices}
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
          <span>Refresh Fleet</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Search size={16} color="var(--text-dim)" style={{ position: 'absolute', left: '12px' }} />
          <input
            type="text"
            placeholder="Search by hostname, IP address, or lab room..."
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
              background: filter === 'all' ? 'rgba(6, 182, 212, 0.2)' : 'rgba(255, 255, 255, 0.04)',
              border: `1px solid ${filter === 'all' ? '#06b6d4' : 'transparent'}`,
              color: filter === 'all' ? '#38bdf8' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            All ({devices.length})
          </button>
          <button
            onClick={() => setFilter('online')}
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              background: filter === 'online' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.04)',
              border: `1px solid ${filter === 'online' ? '#10b981' : 'transparent'}`,
              color: filter === 'online' ? '#34d399' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Online
          </button>
          <button
            onClick={() => setFilter('critical')}
            style={{
              padding: '8px 14px',
              borderRadius: 'var(--radius-sm)',
              background: filter === 'critical' ? 'rgba(244, 63, 94, 0.2)' : 'rgba(255, 255, 255, 0.04)',
              border: `1px solid ${filter === 'critical' ? '#f43f5e' : 'transparent'}`,
              color: filter === 'critical' ? '#fb7185' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Critical Risk
          </button>
        </div>
      </div>

      {/* Devices List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {filtered.length === 0 ? (
          <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No workstations match your current filter.
          </div>
        ) : (
          filtered.map((device) => {
            const isCritical = device.risk_level === 'Critical';
            const isMedium = device.risk_level === 'Medium';

            return (
              <div
                key={device.device_id}
                className="glass-panel-interactive"
                onClick={() => setSelectedDevice(device)}
                style={{
                  padding: '16px 20px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  borderLeft: `4px solid ${
                    isCritical ? '#f43f5e' : isMedium ? '#f59e0b' : '#10b981'
                  }`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '10px',
                      background: isCritical
                        ? 'rgba(244, 63, 94, 0.15)'
                        : isMedium
                        ? 'rgba(245, 158, 11, 0.15)'
                        : 'rgba(16, 185, 129, 0.15)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Monitor
                      size={20}
                      color={isCritical ? '#f43f5e' : isMedium ? '#f59e0b' : '#10b981'}
                    />
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '3px' }}>
                      <span className="font-display" style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc' }}>
                        {device.hostname}
                      </span>
                      <span
                        style={{
                          fontSize: '11px',
                          fontWeight: 600,
                          padding: '2px 8px',
                          borderRadius: 'var(--radius-full)',
                          background: isCritical
                            ? 'rgba(244, 63, 94, 0.15)'
                            : isMedium
                            ? 'rgba(245, 158, 11, 0.15)'
                            : 'rgba(16, 185, 129, 0.15)',
                          color: isCritical ? '#fb7185' : isMedium ? '#fbbf24' : '#34d399',
                        }}
                      >
                        {device.risk_level} Risk
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', fontSize: '11px', color: 'var(--text-dim)' }}>
                      <span>IP: {device.ip_address}</span>
                      <span>•</span>
                      <span>{device.lab_name}</span>
                      <span>•</span>
                      <span>{device.os_release}</span>
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
                  <div style={{ textAlign: 'right', fontSize: '12px' }}>
                    <div style={{ color: '#f8fafc', fontWeight: 500 }}>
                      {device.driver_issues > 0 ? (
                        <span style={{ color: '#fbbf24' }}>{device.driver_issues} Driver Error</span>
                      ) : (
                        <span style={{ color: '#10b981' }}>Drivers OK</span>
                      )}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                      Last heartbeat: {device.last_seen}
                    </div>
                  </div>

                  <ChevronRight size={18} color="var(--text-dim)" />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Deep Inspection Modal */}
      {selectedDevice && (
        <DeviceDetailModal
          device={selectedDevice}
          onClose={() => setSelectedDevice(null)}
        />
      )}
    </div>
  );
}
