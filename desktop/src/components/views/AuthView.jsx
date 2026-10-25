import React, { useState, useEffect } from 'react';
import {
  Shield,
  Lock,
  Mail,
  User,
  Building,
  KeyRound,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  RotateCw,
  Server,
  CheckCircle2,
} from 'lucide-react';
import { desktopApi } from '../../api/client';
import { fleetAuth } from '../../assets/illustrations';

export function AuthView({ onAuthSuccess, onBackToEndpoint }) {
  const [mode, setMode] = useState('login'); // 'login' | 'setup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requires2FA, setRequires2FA] = useState(false);

  // Setup fields
  const [orgName, setOrgName] = useState('Academic Workstation Fleet');
  const [adminName, setAdminName] = useState('Fleet Administrator');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [serverOnline, setServerOnline] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [serverUrl, setServerUrl] = useState(desktopApi.serverUrl);

  const checkHealthAndStatus = async () => {
    const online = await desktopApi.checkServerHealth();
    setServerOnline(online);
    if (online) {
      const status = await desktopApi.getSetupStatus();
      if (status?.setup_required) {
        setSetupRequired(true);
      } else {
        setSetupRequired(false);
      }
    }
  };

  useEffect(() => {
    let isMounted = true;
    const poll = async () => {
      if (!isMounted) return;
      const online = await desktopApi.checkServerHealth();
      if (!isMounted) return;
      setServerOnline(online);
      if (online) {
        const status = await desktopApi.getSetupStatus();
        if (!isMounted) return;
        if (status?.setup_required) {
          setSetupRequired(true);
        } else {
          setSetupRequired(false);
        }
      }
    };

    poll();
    const interval = setInterval(poll, 3000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError('Please provide both email and password.');
      return;
    }

    setLoading(true);
    try {
      const res = await desktopApi.login(email, password, totpCode || null);
      if (res.success) {
        onAuthSuccess(res.user);
      } else if (res.requires_2fa) {
        setRequires2FA(true);
        setError('Two-factor authentication required. Enter your 6-digit TOTP code.');
      } else {
        setError(res.error || 'Authentication failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleQuickFill = () => {
    setMode('login');
    setEmail('admin@systemrevamp.local');
    setPassword('Admin@123456');
    setError(null);
  };

  const handleSetupSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    if (!orgName || !adminName || !email || !password) {
      setError('All fields are required for initial setup.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      const res = await desktopApi.initialSetup(orgName, adminName, email, password);
      if (res.success) {
        onAuthSuccess(res.user);
      } else if (res.error && res.error.toLowerCase().includes('already been completed')) {
        setSetupRequired(false);
        setMode('login');
        handleQuickFill();
        setError('Initial setup is already complete. Please sign in with your administrator password.');
      } else {
        setError(res.error || 'Initial setup failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSaveServerUrl = () => {
    desktopApi.setServerUrl(serverUrl);
    desktopApi.checkServerHealth().then(setServerOnline);
    setShowServerConfig(false);
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        width: '100%',
        padding: '24px',
        background: 'transparent',
        color: 'var(--text-primary)',
        overflowY: 'auto',
      }}
    >
      {/* Return to Endpoint Bar */}
      <button
        onClick={onBackToEndpoint}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          background: 'transparent',
          border: 'none',
          color: 'var(--text-muted)',
          fontSize: '12px',
          fontWeight: 500,
          cursor: 'pointer',
          marginBottom: '20px',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--text-primary)')}
        onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--text-muted)')}
      >
        <ArrowLeft size={14} />
        <span>Return to Local Endpoint Defense</span>
      </button>

      {/* Main Auth Container */}
      <div
        className="tech-panel circuit-cut"
        style={{
          width: '100%',
          maxWidth: '420px',
          padding: '28px 24px',
          boxShadow: 'var(--shadow-md)',
          display: 'flex',
          flexDirection: 'column',
          gap: '18px',
        }}
      >
        {/* Brand Header with Cyber Illustration */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <img
            src={fleetAuth}
            alt="Fleet Authentication"
            style={{
              width: '84px',
              height: 'auto',
              marginBottom: '10px',
              filter: 'drop-shadow(0 4px 16px rgba(0, 229, 255, 0.45))',
            }}
          />

          <h2 style={{ fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)' }}>
            {mode === 'login' ? 'Fleet Operations Login' : 'Initialize Fleet Server'}
          </h2>
          <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '4px' }}>
            {mode === 'login'
              ? 'Authenticate to access multi-workstation lab telemetry & CVE management.'
              : 'Configure root organization and primary fleet administrator account.'}
          </p>
        </div>

        {/* Tab Switcher */}
        <div
          style={{
            display: 'flex',
            background: 'var(--bg-subtle)',
            padding: '3px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            style={{
              flex: 1,
              padding: '6px',
              borderRadius: 'var(--radius-xs)',
              background: mode === 'login' ? 'var(--bg-card)' : 'transparent',
              border: mode === 'login' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: mode === 'login' ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: mode === 'login' ? 600 : 500,
              cursor: 'pointer',
              boxShadow: mode === 'login' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            Sign In
          </button>

          <button
            type="button"
            onClick={() => {
              setMode('setup');
              setError(null);
            }}
            style={{
              flex: 1,
              padding: '6px',
              borderRadius: 'var(--radius-xs)',
              background: mode === 'setup' ? 'var(--bg-card)' : 'transparent',
              border: mode === 'setup' ? '1px solid var(--border-default)' : '1px solid transparent',
              color: mode === 'setup' ? 'var(--text-primary)' : 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: mode === 'setup' ? 600 : 500,
              cursor: 'pointer',
              boxShadow: mode === 'setup' ? 'var(--shadow-sm)' : 'none',
            }}
          >
            {setupRequired ? 'Initial Setup' : 'Fleet Setup'}
          </button>
        </div>

        {/* Server Offline Alert Banner */}
        {!serverOnline && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-xs)',
              background: 'rgba(239, 68, 68, 0.08)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: 'var(--color-rose)',
              fontSize: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}>
                <AlertCircle size={14} />
                <span>Fleet Backend Offline</span>
              </div>
              <button
                type="button"
                onClick={checkHealthAndStatus}
                style={{
                  background: 'transparent',
                  border: '1px solid rgba(239, 68, 68, 0.4)',
                  borderRadius: 'var(--radius-xs)',
                  padding: '2px 8px',
                  color: 'var(--color-rose)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Retry
              </button>
            </div>
            <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Server unreachable at <strong style={{ color: 'var(--text-primary)' }}>{serverUrl}</strong>. Ensure FastAPI is running (<code style={{ color: 'var(--text-primary)' }}>python -m uvicorn server.main:app --port 8000</code>).
            </span>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div
            style={{
              padding: '10px 12px',
              borderRadius: 'var(--radius-xs)',
              background: 'var(--color-rose-bg)',
              border: '1px solid rgba(225, 29, 72, 0.25)',
              color: 'var(--color-rose-text)',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Form Body */}
        {mode === 'login' ? (
          <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '4px' }}>
                Admin Email
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Mail size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '10px' }} />
                <input
                  type="email"
                  placeholder="admin@systemrevamp.local"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 10px 8px 32px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '4px' }}>
                Password
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Lock size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '10px' }} />
                <input
                  type="password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 10px 8px 32px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            {requires2FA && (
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '4px' }}>
                  Authenticator Code (TOTP)
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <KeyRound size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '10px' }} />
                  <input
                    type="text"
                    placeholder="123456"
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    maxLength={6}
                    style={{
                      width: '100%',
                      padding: '8px 10px 8px 32px',
                      borderRadius: 'var(--radius-xs)',
                      background: 'var(--bg-input)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                      fontSize: '13px',
                      outline: 'none',
                      letterSpacing: '2px',
                      fontWeight: 700,
                    }}
                  />
                </div>
              </div>
            )}

            <div
              style={{
                padding: '8px 10px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: '10px', color: 'var(--text-dim)', textTransform: 'uppercase', fontWeight: 600 }}>Default Admin</span>
                <span style={{ fontSize: '11px', color: 'var(--text-primary)', fontFamily: 'monospace' }}>admin@systemrevamp.local</span>
              </div>
              <button
                type="button"
                onClick={handleQuickFill}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-xs)',
                  padding: '3px 8px',
                  color: 'var(--color-primary)',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Auto-Fill
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--color-primary)',
                border: 'none',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? <RotateCw size={14} className="animate-spin" /> : <ArrowRight size={14} />}
              <span>{loading ? 'Authenticating...' : 'Sign In to Fleet'}</span>
            </button>
          </form>
        ) : !setupRequired ? (
          <div
            style={{
              padding: '16px',
              borderRadius: 'var(--radius-sm)',
              background: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} color="var(--color-emerald)" />
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-primary)' }}>
                Fleet Server Initialized
              </span>
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
              Initial setup has already been completed for this deployment. The root organization and primary administrator account are active.
            </p>
            <div
              style={{
                fontSize: '11px',
                color: 'var(--text-dim)',
                background: 'var(--bg-card)',
                padding: '8px 10px',
                borderRadius: 'var(--radius-xs)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              Registered Administrator: <strong style={{ color: 'var(--text-primary)' }}>admin@systemrevamp.local</strong>
            </div>
            <button
              type="button"
              onClick={handleQuickFill}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--color-primary)',
                border: 'none',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <span>Switch to Sign In & Fill Credentials</span>
              <ArrowRight size={14} />
            </button>
          </div>
        ) : (
          <form onSubmit={handleSetupSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '4px' }}>
                Organization Name
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Building size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '10px' }} />
                <input
                  type="text"
                  placeholder="e.g. University CS Lab"
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 10px 8px 32px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '4px' }}>
                Administrator Name
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <User size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '10px' }} />
                <input
                  type="text"
                  placeholder="e.g. John Doe"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 10px 8px 32px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '4px' }}>
                Administrator Email
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Mail size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '10px' }} />
                <input
                  type="email"
                  placeholder="admin@systemrevamp.local"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 10px 8px 32px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--text-dim)', textTransform: 'uppercase', marginBottom: '4px' }}>
                Master Password (min 8 chars)
              </label>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <Lock size={14} color="var(--text-dim)" style={{ position: 'absolute', left: '10px' }} />
                <input
                  type="password"
                  placeholder="••••••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  style={{
                    width: '100%',
                    padding: '8px 10px 8px 32px',
                    borderRadius: 'var(--radius-xs)',
                    background: 'var(--bg-input)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: '4px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '9px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--color-primary)',
                border: 'none',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: loading ? 'not-allowed' : 'pointer',
              }}
            >
              {loading ? <RotateCw size={14} className="animate-spin" /> : <ArrowRight size={14} />}
              <span>{loading ? 'Configuring Fleet...' : 'Initialize & Sign In'}</span>
            </button>
          </form>
        )}

        {/* Quick Fill & Server Status Strip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: '8px',
            borderTop: '1px solid var(--border-subtle)',
            fontSize: '11px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                background: serverOnline ? 'var(--color-emerald)' : 'var(--color-rose)',
              }}
            />
            <span style={{ color: 'var(--text-dim)' }}>
              {serverOnline ? 'Fleet Server Online' : 'Server Offline'}
            </span>
            <button
              type="button"
              onClick={() => setShowServerConfig(!showServerConfig)}
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--color-primary)',
                cursor: 'pointer',
                textDecoration: 'underline',
                fontSize: '11px',
                padding: 0,
              }}
            >
              {showServerConfig ? 'Close' : 'Change'}
            </button>
          </div>

          {mode === 'login' && (
            <button
              type="button"
              onClick={handleQuickFill}
              style={{
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-xs)',
                padding: '3px 8px',
                color: 'var(--text-muted)',
                fontSize: '10px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Fill Default Admin
            </button>
          )}
        </div>

        {/* Server Config Drawer */}
        {showServerConfig && (
          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
            <input
              type="text"
              value={serverUrl}
              onChange={(e) => setServerUrl(e.target.value)}
              placeholder="http://127.0.0.1:8000"
              style={{
                flex: 1,
                padding: '6px 8px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--bg-input)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-primary)',
                fontSize: '11px',
                outline: 'none',
              }}
            />
            <button
              type="button"
              onClick={handleSaveServerUrl}
              style={{
                padding: '6px 10px',
                borderRadius: 'var(--radius-xs)',
                background: 'var(--color-primary)',
                border: 'none',
                color: '#ffffff',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Save
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default AuthView;
