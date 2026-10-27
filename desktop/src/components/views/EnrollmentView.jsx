import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Copy,
  Check,
  Terminal,
  Plus,
} from 'lucide-react';
import { desktopApi } from '../../api/client';
import { secureServer } from '../../assets/illustrations';

export function EnrollmentView() {
  const [tokens, setTokens] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [tokenName, setTokenName] = useState('');
  const [labName, setLabName] = useState('Lab 1');
  const [maxUses, setMaxUses] = useState(50);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    desktopApi.getEnrollmentTokens()
      .then((res) => setTokens(Array.isArray(res) ? res.filter(Boolean) : []))
      .catch((err) => {
        console.error('[EnrollmentView] Failed to fetch tokens:', err);
        setTokens([]);
      });
  }, []);

  const handleCopy = (text, id) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateToken = async (e) => {
    e.preventDefault();
    if (!tokenName.trim()) return;
    setIsCreating(true);
    setError(null);
    try {
      const newToken = await desktopApi.createEnrollmentToken(tokenName.trim(), labName, maxUses);
      if (newToken && newToken.id) {
        setTokens((prev) => [newToken, ...(Array.isArray(prev) ? prev : [])]);
        setTokenName('');
      } else {
        setError(newToken?.detail || 'Failed to create enrollment token. Verify server permissions.');
      }
    } catch (err) {
      console.error('[EnrollmentView] Create token error:', err);
      setError(err.message || 'Network error while generating token.');
    } finally {
      setIsCreating(false);
    }
  };

  const psScript = `irm http://127.0.0.1:8000/install-agent.ps1 | iex`;

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '20px',
        padding: '24px 28px',
        overflowY: 'auto',
        height: '100%',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '18px' }}>
        <img
          src={secureServer}
          alt="Secure Fleet Server"
          style={{
            width: '60px',
            height: 'auto',
            filter: 'drop-shadow(0 4px 14px rgba(6, 182, 212, 0.35))',
          }}
        />
        <div>
          <h2 style={{ fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px' }}>
            Agent Deployment & Enrollment Tokens
          </h2>
          <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            Generate cryptographically scoped enrollment tokens and deploy the background daemon across Windows and Linux workstations.
          </p>
        </div>
      </div>

      {/* Deployment One-Liner Box */}
      <div className="minimal-card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Terminal size={15} color="var(--color-primary)" />
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
              Windows Silent Deployment One-Liner (GPO / Intune / SCCM)
            </span>
          </div>

          <button
            onClick={() => handleCopy(psScript, 'ps-cmd')}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--bg-base)',
              border: '1px solid var(--border-default)',
              color: 'var(--text-primary)',
              fontSize: '11px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            {copiedId === 'ps-cmd' ? <Check size={12} color="var(--color-emerald)" /> : <Copy size={12} />}
            <span>{copiedId === 'ps-cmd' ? 'Copied' : 'Copy Script'}</span>
          </button>
        </div>

        <div
          className="font-mono"
          style={{
            padding: '12px',
            borderRadius: 'var(--radius-xs)',
            background: 'var(--bg-input)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--color-primary)',
            fontSize: '11px',
            wordBreak: 'break-all',
            lineHeight: 1.5,
          }}
        >
          {psScript}
        </div>
      </div>

      {/* Create Token Form */}
      <div className="minimal-card" style={{ padding: '20px' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', marginBottom: '14px' }}>
          Generate Scoped Token
        </h3>

        <form onSubmit={handleCreateToken} style={{ display: 'flex', gap: '12px', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>
              Batch Name
            </label>
            <input
              type="text"
              placeholder="e.g. Lab 1 Workstations Batch"
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontSize: '12px',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ width: '180px' }}>
            <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>
              Target Lab
            </label>
            <select
              value={labName}
              onChange={(e) => setLabName(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontSize: '12px',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="Lab 1">Lab 1</option>
              <option value="Lab 2">Lab 2</option>
              <option value="Lab 3">Lab 3</option>
            </select>
          </div>

          <div style={{ width: '90px' }}>
            <label style={{ display: 'block', fontSize: '11px', color: 'var(--text-dim)', marginBottom: '4px' }}>
              Max Uses
            </label>
            <input
              type="number"
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              style={{
                width: '100%',
                padding: '8px 10px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontSize: '12px',
                outline: 'none',
              }}
            />
          </div>

          <button
            type="submit"
            disabled={isCreating}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 16px',
              borderRadius: 'var(--radius-xs)',
              background: '#0284c7',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: isCreating ? 'not-allowed' : 'pointer',
            }}
          >
            <Plus size={13} />
            <span>Generate Token</span>
          </button>
        </form>

        {error && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '6px',
              background: 'rgba(239, 68, 68, 0.15)',
              border: '1px solid rgba(239, 68, 68, 0.35)',
              color: '#fca5a5',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Active Tokens List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <h3 style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Active Tokens
        </h3>

        {tokens.length === 0 ? (
          <div className="minimal-card" style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
            No enrollment tokens generated yet. Create a token above to distribute to lab technicians or deploy via GPO.
          </div>
        ) : (
          tokens.map((tok) => (
            <div
              key={tok.id}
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
                    width: '32px',
                    height: '32px',
                    borderRadius: '6px',
                    background: 'var(--bg-subtle)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <KeyRound size={15} color="var(--color-primary)" />
                </div>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>{tok.name}</div>
                  <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                    Lab: {tok.lab_name} • Uses: {tok.current_uses || 0} / {tok.max_uses}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="badge-clean badge-emerald">ACTIVE</span>

                <button
                  onClick={() => handleCopy(tok.id, tok.id)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    padding: '5px 10px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-subtle)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '11px',
                    cursor: 'pointer',
                  }}
                >
                  {copiedId === tok.id ? <Check size={11} color="var(--color-emerald)" /> : <Copy size={11} />}
                  <span>{copiedId === tok.id ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default EnrollmentView;
