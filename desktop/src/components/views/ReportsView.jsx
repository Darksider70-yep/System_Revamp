import React, { useState } from 'react';
import {
  FileSpreadsheet,
  Download,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Calendar,
  Lock,
} from 'lucide-react';
import { desktopApi } from '../../api/client';

export function ReportsView() {
  const [downloading, setDownloading] = useState(null);

  const handleExportCSV = (type) => {
    setDownloading(type);
    setTimeout(() => {
      const csvData = desktopApi.generateCSV(type);
      const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `system_revamp_${type}_report_${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setDownloading(null);
    }, 600);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '24px',
        padding: '28px 32px',
        overflowY: 'auto',
        height: '100%',
      }}
    >
      {/* Header */}
      <div>
        <h2 className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
          Compliance & Regulatory Telemetry Reports
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Export authoritative RFC-4180 CSV compliance datasets for institutional IT audits and cyber insurance verification.
        </p>
      </div>

      {/* Compliance Overview Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>CISA KEV Drift</span>
            <ShieldCheck size={18} color="#10b981" />
          </div>
          <div className="font-display" style={{ fontSize: '26px', fontWeight: 800, color: '#10b981' }}>
            0 Exploits
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Zero known exploited vulnerabilities
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>Authenticode Verification</span>
            <Lock size={18} color="#06b6d4" />
          </div>
          <div className="font-display" style={{ fontSize: '26px', fontWeight: 800, color: '#06b6d4' }}>
            98.8%
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Root CA signed executables
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>PnP Driver Health</span>
            <CheckCircle2 size={18} color="#38bdf8" />
          </div>
          <div className="font-display" style={{ fontSize: '26px', fontWeight: 800, color: '#38bdf8' }}>
            96.4%
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Zero Code 28/10 missing hardware
          </div>
        </div>
      </div>

      {/* Available Export Datasets */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <h3 className="font-display" style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc' }}>
          RFC-4180 Audit Datasets
        </h3>

        {/* Dataset 1 */}
        <div
          className="glass-panel"
          style={{
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                background: 'rgba(6, 182, 212, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileSpreadsheet size={22} color="#06b6d4" />
            </div>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', marginBottom: '2px' }}>
                Fleet Software Inventory & CVE Exposure Dataset
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                Includes device hostname, operating system, installed version, upstream winget target, CVE IDs, and CVSS scores.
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
              padding: '10px 18px',
              borderRadius: 'var(--radius-sm)',
              background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Download size={14} />
            <span>{downloading === 'inventory' ? 'Generating...' : 'Export CSV'}</span>
          </button>
        </div>

        {/* Dataset 2 */}
        <div
          className="glass-panel"
          style={{
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '10px',
                background: 'rgba(16, 185, 129, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FileSpreadsheet size={22} color="#10b981" />
            </div>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#f8fafc', marginBottom: '2px' }}>
                Hardware Driver PnP Diagnostics & Fault Dataset
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                Lists all hardware devices with ConfigManager error codes (Code 28, 10, 22), Class GUIDs, and manufacturers.
              </div>
            </div>
          </div>

          <button
            onClick={() => handleExportCSV('drivers')}
            disabled={downloading === 'drivers'}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '10px 18px',
              borderRadius: 'var(--radius-sm)',
              background: 'linear-gradient(135deg, #10b981, #059669)',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Download size={14} />
            <span>{downloading === 'drivers' ? 'Generating...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
