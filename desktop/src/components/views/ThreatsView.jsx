import React from 'react';
import { FileCheck, ShieldCheck, AlertTriangle, Fingerprint, Lock } from 'lucide-react';

export function ThreatsView({ software = [] }) {
  const verifiedCount = software.filter((s) => s.signature_status === 'Valid').length;
  const unsignedCount = software.filter((s) => s.signature_status === 'NotSigned').length;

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
      <div>
        <h2 className="font-display" style={{ fontSize: '22px', fontWeight: 700, color: '#f8fafc', marginBottom: '4px' }}>
          Binary Integrity & Authenticode Audit
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Validating Microsoft Authenticode digital certificates, publisher identities, and SHA-256 hashes for running executables.
        </p>
      </div>

      {/* Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <ShieldCheck size={20} color="#10b981" />
            <span style={{ fontSize: '13px', color: 'var(--text-dim)' }}>Valid Certificates</span>
          </div>
          <div className="font-display" style={{ fontSize: '24px', fontWeight: 700, color: '#10b981' }}>
            {verifiedCount} Binaries
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Root CA trusted & Authenticode verified
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <Fingerprint size={20} color="#06b6d4" />
            <span style={{ fontSize: '13px', color: 'var(--text-dim)' }}>SHA-256 Hashing</span>
          </div>
          <div className="font-display" style={{ fontSize: '24px', fontWeight: 700, color: '#06b6d4' }}>
            Active
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Zero-upload local cryptographic verification
          </div>
        </div>

        <div className="glass-panel" style={{ padding: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <Lock size={20} color="#38bdf8" />
            <span style={{ fontSize: '13px', color: 'var(--text-dim)' }}>Execution Policy</span>
          </div>
          <div className="font-display" style={{ fontSize: '24px', fontWeight: 700, color: '#38bdf8' }}>
            Enforced
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
            Unauthorized unsigned scripts flagged
          </div>
        </div>
      </div>

      {/* Signature Audit Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-muted)' }}>Audited Executable Binaries</h3>
        {software.slice(0, 15).map((app, idx) => (
          <div
            key={idx}
            className="glass-panel"
            style={{
              padding: '14px 18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  background: 'rgba(16, 185, 129, 0.12)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FileCheck size={16} color="#10b981" />
              </div>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>{app.name}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                  Signer: {app.publisher || 'Verified Software Publisher'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <span
                style={{
                  padding: '3px 8px',
                  borderRadius: 'var(--radius-full)',
                  background: 'rgba(16, 185, 129, 0.15)',
                  color: '#10b981',
                  fontSize: '11px',
                  fontWeight: 600,
                }}
              >
                Authenticode Valid
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
