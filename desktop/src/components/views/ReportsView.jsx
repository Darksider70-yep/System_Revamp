import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Lock,
  RefreshCw,
} from 'lucide-react';
import { desktopApi } from '../../api/client';

export function ReportsView() {
  const [downloading, setDownloading] = useState(null);
  const [exportError, setExportError] = useState(null);

  const handleExportCSV = async (type) => {
    setDownloading(type);
    setExportError(null);
    try {
      const csvData = await desktopApi.generateCSV(type);
      if (!csvData) {
        throw new Error('No report records available for export.');
      }
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `system_revamp_${type}_report_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      console.error('[ReportsView] CSV Export failure:', err);
      setExportError(err.message || 'Report generation interrupted. Check server connection.');
    } finally {
      setDownloading(null);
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
      <div>
        <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>
          Compliance & Auditing
        </div>
        <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
          Compliance & Regulatory Telemetry Reports
        </h1>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Export authoritative RFC-4180 CSV compliance datasets for institutional IT audits and cyber insurance verification.
        </p>
      </div>

      {/* Available Export Datasets */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          RFC-4180 Audit Datasets
        </h3>

        {/* Dataset 1: Software & Vulnerabilities */}
        <div
          className="minimal-card"
          style={{
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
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
              <FileSpreadsheet size={18} color="var(--color-primary)" />
            </div>

            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Fleet Software Inventory & CVE Drift Report
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Authoritative registry and winget software inventory across all connected lab workstations.
              </div>
            </div>
          </div>

          <button
            onClick={() => handleExportCSV('inventory')}
            disabled={downloading === 'inventory'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: downloading === 'inventory' ? 'not-allowed' : 'pointer',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            {downloading === 'inventory' ? <RefreshCw size={12} className="animate-spin" /> : <Download size={12} />}
            <span>Export CSV</span>
          </button>
        </div>

        {/* Dataset 2: Hardware & Devices */}
        <div
          className="minimal-card"
          style={{
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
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
              <FileText size={18} color="var(--color-emerald)" />
            </div>

            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Enrolled Workstations & Telemetry Heartbeats
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Comprehensive list of workstations, OS builds, IP addresses, driver error flags, and last seen timestamps.
              </div>
            </div>
          </div>

          <button
            onClick={() => handleExportCSV('devices')}
            disabled={downloading === 'devices'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 14px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontSize: '12px',
              fontWeight: 500,
              cursor: downloading === 'devices' ? 'not-allowed' : 'pointer',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            {downloading === 'devices' ? <RefreshCw size={12} className="animate-spin" /> : <Download size={12} />}
            <span>Export CSV</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default ReportsView;
