import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Copy,
  Check,
  Terminal,
  Shield,
  Clock,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { desktopApi } from '../../api/client';

export function EnrollmentView() {
  const [tokens, setTokens] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [tokenName, setTokenName] = useState('');
  const [labName, setLabName] = useState('Computer Science Lab A');
  const [maxUses, setMaxUses] = useState(50);
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    desktopApi.getEnrollmentTokens().then(setTokens);
  }, []);

  const handleCopy = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCreateToken = async (e) => {
    e.preventDefault();
    if (!tokenName) return;
    setIsCreating(true);
    const newToken = await desktopApi.createEnrollmentToken(tokenName, labName, maxUses);
    setTokens((prev) => [newToken, ...prev]);
    setTokenName('');
    setIsCreating(false);
  };

  const psScript = `powershell -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri 'http://127.0.0.1:8000/installer/windows/install-agent.ps1' -OutFile 'install-agent.ps1'; .\\install-agent.ps1 -ServerUrl 'http://127.0.0.1:8000' -EnrollToken 'srt_lab_fall2026_active'"`;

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
          Agent Deployment & One-Click Enrollment
        </h2>
        <p style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
          Generate cryptographically scoped enrollment tokens and deploy the background daemon across Windows and Linux workstations.
        </p>
      </div>

      {/* Deployment One-Liner Box */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Terminal size={16} color="#06b6d4" />
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#f8fafc' }}>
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
              borderRadius: 'var(--radius-sm)',
              background: 'rgba(6, 182, 212, 0.15)',
              border: '1px solid rgba(6, 182, 212, 0.3)',
              color: '#38bdf8',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {copiedId === 'ps-cmd' ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
            <span>{copiedId === 'ps-cmd' ? 'Copied to Clipboard!' : 'Copy Script'}</span>
          </button>
        </div>

        <div
          className="font-mono"
          style={{
            padding: '14px',
            borderRadius: 'var(--radius-sm)',
            background: 'rgba(5, 8, 17, 0.9)',
            border: '1px solid rgba(255, 255, 255, 0.05)',
            color: '#38bdf8',
            fontSize: '11px',
            wordBreak: 'break-all',
            lineHeight: 1.5,
          }}
        >
          {psScript}
        </div>
      </div>

      {/* Create Token Form */}
      <div className="glass-panel" style={{ padding: '24px' }}>
        <h3 className="font-display" style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc', marginBottom: '16px' }}>
          Generate Scoped Enrollment Token
        </h3>

        <form onSubmit={handleCreateToken} style={{ display: 'flex', gap: '14px', alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
              Batch Name
            </label>
            <input
              type="text"
              placeholder="e.g. CS Lab Turing Hall Fall 2026"
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(12, 18, 34, 0.8)',
                border: '1px solid var(--border-subtle)',
                color: '#f8fafc',
                fontSize: '12px',
                outline: 'none',
              }}
            />
          </div>

          <div style={{ width: '220px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
              Target Lab
            </label>
            <select
              value={labName}
              onChange={(e) => setLabName(e.target.value)}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(12, 18, 34, 0.8)',
                border: '1px solid var(--border-subtle)',
                color: '#f8fafc',
                fontSize: '12px',
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="Computer Science Lab A">Computer Science Lab A</option>
              <option value="Advanced Engineering Lab B">Advanced Engineering Lab B</option>
              <option value="Cybersecurity Research Hub">Cybersecurity Research Hub</option>
            </select>
          </div>

          <div style={{ width: '100px' }}>
            <label style={{ display: 'block', fontSize: '12px', color: 'var(--text-muted)', marginBottom: '6px' }}>
              Max Uses
            </label>
            <input
              type="number"
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              style={{
                width: '100%',
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'rgba(12, 18, 34, 0.8)',
                border: '1px solid var(--border-subtle)',
                color: '#f8fafc',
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
              padding: '10px 20px',
              borderRadius: 'var(--radius-sm)',
              background: 'linear-gradient(135deg, #06b6d4, #0284c7)',
              border: 'none',
              color: '#ffffff',
              fontSize: '12px',
              fontWeight: 600,
              cursor: isCreating ? 'not-allowed' : 'pointer',
            }}
          >
            <Plus size={14} />
            <span>Generate Token</span>
          </button>
        </form>
      </div>

      {/* Active Tokens List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <h3 className="font-display" style={{ fontSize: '15px', fontWeight: 700, color: '#f8fafc' }}>
          Active Enrollment Tokens
        </h3>

        {tokens.map((tok) => (
          <div
            key={tok.id}
            className="glass-panel"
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
                  width: '36px',
                  height: '36px',
                  borderRadius: '8px',
                  background: 'rgba(139, 92, 246, 0.15)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <KeyRound size={18} color="#a78bfa" />
              </div>
              <div>
                <div style={{ fontSize: '14px', fontWeight: 600, color: '#f8fafc' }}>{tok.name}</div>
                <div style={{ fontSize: '11px', color: 'var(--text-dim)' }}>
                  Assigned Lab: {tok.lab_name} • Usage: {tok.current_uses || 0} / {tok.max_uses} Workstations
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <span
                style={{
                  fontSize: '11px',
                  fontWeight: 600,
                  padding: '3px 8px',
                  borderRadius: 'var(--radius-full)',
                  background: 'rgba(16, 185, 129, 0.12)',
                  color: '#10b981',
                }}
              >
                ACTIVE
              </span>

              <button
                onClick={() => handleCopy(tok.id, tok.id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'rgba(255, 255, 255, 0.05)',
                  border: '1px solid var(--border-subtle)',
                  color: '#f8fafc',
                  fontSize: '11px',
                  cursor: 'pointer',
                }}
              >
                {copiedId === tok.id ? <Check size={12} color="#10b981" /> : <Copy size={12} />}
                <span>{copiedId === tok.id ? 'Copied' : 'Copy ID'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
