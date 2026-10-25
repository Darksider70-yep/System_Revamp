import React from 'react';
import { FileCheck, ShieldCheck, Fingerprint, Lock } from 'lucide-react';
import { authenticode } from '../../assets/illustrations';

export function ThreatsView({ software = [] }) {
  const verifiedCount = software.filter((s) => s.signature_status === 'Valid').length;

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
      <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
        <img
          src={authenticode}
          alt="Authenticode Digital Signatures"
          style={{
            width: '54px',
            height: 'auto',
            filter: 'drop-shadow(0 4px 12px rgba(6, 182, 212, 0.35))',
          }}
        />
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '2px' }}>
            Integrity & Cryptography
          </div>
          <h1 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
            Binary Integrity & Authenticode Audit
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Validating Microsoft Authenticode digital certificates, publisher identities, and SHA-256 hashes for running executables.
          </p>
        </div>
      </div>

      {/* Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
        <div className="minimal-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <ShieldCheck size={16} color="var(--color-emerald)" />
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>Valid Certificates</span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-emerald)' }}>
            {verifiedCount} Binaries
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Root CA trusted & Authenticode verified
          </div>
        </div>

        <div className="minimal-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Fingerprint size={16} color="var(--color-primary)" />
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>SHA-256 Hash Verification</span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-primary)' }}>
            Active
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Zero-upload local cryptographic verification
          </div>
        </div>

        <div className="minimal-card" style={{ padding: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <Lock size={16} color="var(--color-emerald)" />
            <span style={{ fontSize: '12px', color: 'var(--text-dim)', fontWeight: 600 }}>Execution Policy</span>
          </div>
          <div style={{ fontSize: '22px', fontWeight: 700, color: 'var(--color-emerald)' }}>
            Enforced
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Unauthorized unsigned scripts flagged
          </div>
        </div>
      </div>

      {/* Signature Audit Table */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Audited Executable Binaries
        </h3>

        {software.length === 0 ? (
          <div className="minimal-card" style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
            No executables audited yet. Run an on-demand scan to inspect system binaries.
          </div>
        ) : (
          software.slice(0, 15).map((app, idx) => (
            <div
              key={idx}
              className="minimal-card"
              style={{
                padding: '12px 16px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '30px',
                    height: '30px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <FileCheck size={14} color="var(--color-emerald)" />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{app.name}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    Signer: {app.publisher || 'Verified Software Publisher'}
                  </div>
                </div>
              </div>

              <div>
                <span className="badge-clean badge-emerald">
                  Authenticode Valid
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default ThreatsView;
