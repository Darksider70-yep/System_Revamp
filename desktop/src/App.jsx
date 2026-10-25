import React, { useState, useEffect, Suspense, lazy } from 'react';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';

// Endpoint Views (ProtectionCenter is eager for 0ms initial dashboard paint)
import { ProtectionCenter } from './components/views/ProtectionCenter';

// Lazy-loaded Views for ultra-fast startup and low memory footprint
const ScanView = lazy(() => import('./components/views/ScanView').then((m) => ({ default: m.ScanView || m.default })));
const DriversView = lazy(() => import('./components/views/DriversView').then((m) => ({ default: m.DriversView || m.default })));
const VulnerabilitiesView = lazy(() => import('./components/views/VulnerabilitiesView').then((m) => ({ default: m.VulnerabilitiesView || m.default })));
const ThreatsView = lazy(() => import('./components/views/ThreatsView').then((m) => ({ default: m.ThreatsView || m.default })));
const SettingsView = lazy(() => import('./components/views/SettingsView').then((m) => ({ default: m.SettingsView || m.default })));

// Fleet Views (Lazy Loaded on Demand)
const OverviewView = lazy(() => import('./components/views/OverviewView').then((m) => ({ default: m.OverviewView || m.default })));
const DevicesView = lazy(() => import('./components/views/DevicesView').then((m) => ({ default: m.DevicesView || m.default })));
const FleetSoftwareView = lazy(() => import('./components/views/FleetSoftwareView').then((m) => ({ default: m.FleetSoftwareView || m.default })));
const RemediationView = lazy(() => import('./components/views/RemediationView').then((m) => ({ default: m.RemediationView || m.default })));
const ReportsView = lazy(() => import('./components/views/ReportsView').then((m) => ({ default: m.ReportsView || m.default })));
const EnrollmentView = lazy(() => import('./components/views/EnrollmentView').then((m) => ({ default: m.EnrollmentView || m.default })));
const AuthView = lazy(() => import('./components/views/AuthView').then((m) => ({ default: m.AuthView || m.default })));

import { desktopApi } from './api/client';

// Cyber HUD View Loading Fallback
function ViewLoadingFallback() {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100%',
        gap: '14px',
        color: 'var(--text-dim)',
      }}
    >
      <div
        style={{
          width: '32px',
          height: '32px',
          border: '2px solid rgba(0, 229, 255, 0.15)',
          borderTopColor: '#00e5ff',
          borderRadius: '50%',
          animation: 'radarSweep 0.75s linear infinite',
        }}
      />
      <span
        style={{
          fontSize: '11px',
          fontWeight: 700,
          fontFamily: 'var(--font-mono)',
          letterSpacing: '0.08em',
          color: 'var(--color-primary)',
        }}
      >
        INITIALIZING MODULE TELEMETRY...
      </span>
    </div>
  );
}

export function App() {
  const [activeMode, setActiveMode] = useState('endpoint'); // 'endpoint' | 'fleet'
  const [currentUser, setCurrentUser] = useState(() => desktopApi.getCurrentUser());
  const [currentTab, setCurrentTab] = useState('protection');
  const [refreshRate, setRefreshRate] = useState('10s');
  const [serverOnline, setServerOnline] = useState(false);
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem('sr_theme', 'dark');
  }, []);

  // Endpoint Local Telemetry States
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(null);
  const [scanReport, setScanReport] = useState(null);
  const [realtimeProtected, setRealtimeProtected] = useState(true);
  const [metrics, setMetrics] = useState({ memoryPercent: 34, cpuPercent: 12 });
  const [drivers, setDrivers] = useState([]);
  const [software, setSoftware] = useState([]);

  // Staged remediation target state
  const [remediationTarget, setRemediationTarget] = useState(null);
  const [isWindowVisible, setIsWindowVisible] = useState(true);

  // Subscribe to window visibility changes from Electron for background throttling
  useEffect(() => {
    if (window.electronAPI?.windowControls?.onVisibilityChange) {
      const unsub = window.electronAPI.windowControls.onVisibilityChange((visible) => {
        setIsWindowVisible(visible);
      });
      return unsub;
    }
  }, []);

  // Check server health, active session & Electron IPC
  useEffect(() => {
    desktopApi.checkServerHealth().then(setServerOnline);
    desktopApi.verifySession().then((user) => {
      if (user) setCurrentUser(user);
    });

    if (window.electronAPI) {
      window.electronAPI.protection?.getState().then(setRealtimeProtected);

      window.electronAPI.scanner?.getLastReport().then((report) => {
        if (report) {
          setScanReport(report);
          if (report.drivers) setDrivers(report.drivers);
          if (report.software) setSoftware(report.software);
        }
      });

      const unsubscribeProgress = window.electronAPI.scanner?.onScanProgress((progress) => {
        setScanProgress(progress);
        if (progress.percent === 100) {
          setIsScanning(false);
          window.electronAPI.scanner?.getLastReport().then((r) => {
            if (r) {
              setScanReport(r);
              if (r.drivers) setDrivers(r.drivers);
              if (r.software) setSoftware(r.software);
            }
          });
        }
      });

      return () => {
        if (unsubscribeProgress) unsubscribeProgress();
      };
    }
  }, []);

  // Live Metrics & Auto-Refresh Interval (Auto-throttles when window is hidden to save battery & CPU)
  useEffect(() => {
    if (!isWindowVisible) return;

    let intervalMs = 10000;
    if (refreshRate === '3s') intervalMs = 3000;
    else if (refreshRate === '5s') intervalMs = 5000;
    else if (refreshRate === '10s') intervalMs = 10000;
    else if (refreshRate === '30s') intervalMs = 30000;

    const tick = async () => {
      // 1. Update hardware metrics
      try {
        const m = await window.electronAPI?.system?.getMetrics();
        if (m) setMetrics(m);
      } catch (err) {}

      // 2. Only check server health if in fleet mode or if server was previously online
      if (activeMode === 'fleet' || serverOnline) {
        desktopApi.checkServerHealth().then(setServerOnline);
      }
    };

    const timer = setInterval(tick, Math.max(3000, intervalMs));
    return () => clearInterval(timer);
  }, [refreshRate, isWindowVisible, activeMode, serverOnline]);

  // Handle Mode Switch
  const handleSwitchMode = (mode) => {
    setActiveMode(mode);
    if (mode === 'endpoint') {
      setCurrentTab('protection');
    } else {
      setCurrentTab('fleet-overview');
      // On-demand start of local fleet backend if offline
      if (!serverOnline && window.electronAPI?.fleet?.startLocalServer) {
        window.electronAPI.fleet.startLocalServer().then(() => {
          setTimeout(() => desktopApi.checkServerHealth().then(setServerOnline), 1200);
        });
      }
    }
  };

  const handleAuthSuccess = (user) => {
    setCurrentUser(user);
    setCurrentTab('fleet-overview');
  };

  const handleLogout = () => {
    desktopApi.logout();
    setCurrentUser(null);
    handleSwitchMode('endpoint');
  };

  const handleStartScan = async (type = 'quick') => {
    setIsScanning(true);
    setCurrentTab('scanner');
    setScanProgress({ percent: 5, label: 'Initializing scanner engine...', item: 'Connecting to local telemetry' });

    if (window.electronAPI?.scanner) {
      try {
        const report = await window.electronAPI.scanner.startScan(type);
        if (report) {
          setScanReport(report);
          if (report.drivers) setDrivers(report.drivers);
          if (report.software) setSoftware(report.software);
        }
      } catch (e) {
        console.error('Scan failed:', e);
      } finally {
        setIsScanning(false);
      }
    } else {
      setTimeout(() => {
        setIsScanning(false);
        setScanProgress({ percent: 100, label: 'Scan Complete', item: 'Finished' });
      }, 2500);
    }
  };

  const handleCancelScan = async () => {
    if (window.electronAPI?.scanner) {
      await window.electronAPI.scanner.cancelScan();
    }
    setIsScanning(false);
  };

  const handleToggleRealtime = async (enabled) => {
    setRealtimeProtected(enabled);
    if (window.electronAPI?.protection) {
      await window.electronAPI.protection.toggleRealtime(enabled);
    }
  };

  const handleRemediateDriver = async (deviceId) => {
    if (window.electronAPI?.drivers) {
      const res = await window.electronAPI.drivers.remediate(deviceId);
      const list = await window.electronAPI.drivers.getList();
      if (list) setDrivers(list);
      return res;
    }
  };

  const handleUpgradeSoftware = async (wingetId) => {
    if (window.electronAPI?.software) {
      const res = await window.electronAPI.software.upgrade(wingetId);
      const list = await window.electronAPI.software.getList();
      if (list) setSoftware(list);
      return res;
    }
  };

  const handleStartRemediation = (softwareItem) => {
    setRemediationTarget(softwareItem);
    setActiveMode('fleet');
    setCurrentTab('fleet-remediation');
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        width: '100vw',
        background: 'var(--bg-primary)',
        overflow: 'hidden',
      }}
    >
      {/* Custom TitleBar */}
      <TitleBar
        isScanning={isScanning}
        realtimeProtected={realtimeProtected}
        activeMode={activeMode}
        onSwitchMode={handleSwitchMode}
        refreshRate={refreshRate}
        onChangeRefreshRate={setRefreshRate}
        serverOnline={serverOnline}
        currentUser={currentUser}
      />

      {/* Main Container */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* Navigation Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          activeMode={activeMode}
          realtimeProtected={realtimeProtected}
          onToggleRealtime={handleToggleRealtime}
          metrics={metrics}
          currentUser={currentUser}
          onLogout={handleLogout}
        />

        {/* Viewport Router */}
        <main
          className="cyber-canvas-bg"
          style={{
            flex: 1,
            minWidth: 0,
            height: '100%',
            overflow: 'hidden',
          }}
        >
          <Suspense fallback={<ViewLoadingFallback />}>
            {/* Unauthenticated Fleet Gate */}
            {activeMode === 'fleet' && !currentUser && (
            <AuthView
              onAuthSuccess={handleAuthSuccess}
              onBackToEndpoint={() => handleSwitchMode('endpoint')}
            />
          )}

          {/* Endpoint Views (Always Accessible) */}
          {activeMode === 'endpoint' && currentTab === 'protection' && (
            <ProtectionCenter
              scanReport={scanReport}
              isScanning={isScanning}
              realtimeProtected={realtimeProtected}
              onStartScan={handleStartScan}
              onNavigate={setCurrentTab}
            />
          )}

          {activeMode === 'endpoint' && currentTab === 'scanner' && (
            <ScanView
              isScanning={isScanning}
              scanProgress={scanProgress}
              scanReport={scanReport}
              onStartScan={handleStartScan}
              onCancelScan={handleCancelScan}
              onNavigate={setCurrentTab}
            />
          )}

          {activeMode === 'endpoint' && currentTab === 'drivers' && (
            <DriversView
              drivers={drivers.length > 0 ? drivers : scanReport?.drivers || []}
              onRemediateDriver={handleRemediateDriver}
              onStartScan={() => handleStartScan('quick')}
              isScanning={isScanning}
            />
          )}

          {activeMode === 'endpoint' && currentTab === 'software' && (
            <VulnerabilitiesView
              software={software.length > 0 ? software : scanReport?.software || []}
              onUpgradeSoftware={handleUpgradeSoftware}
            />
          )}

          {activeMode === 'endpoint' && currentTab === 'threats' && (
            <ThreatsView software={software.length > 0 ? software : scanReport?.software || []} />
          )}

          {/* Fleet Views (Authenticated Gate) */}
          {activeMode === 'fleet' && currentUser && (
            <>
              {currentTab === 'fleet-overview' && (
                <OverviewView onNavigate={setCurrentTab} />
              )}

              {currentTab === 'fleet-devices' && (
                <DevicesView />
              )}

              {currentTab === 'fleet-software' && (
                <FleetSoftwareView onStartRemediation={handleStartRemediation} />
              )}

              {currentTab === 'fleet-drivers' && (
                <DriversView
                  drivers={drivers.length > 0 ? drivers : scanReport?.drivers || []}
                  onRemediateDriver={handleRemediateDriver}
                  onStartScan={() => handleStartScan('quick')}
                  isScanning={isScanning}
                />
              )}

              {currentTab === 'fleet-remediation' && (
                <RemediationView targetSoftware={remediationTarget} />
              )}

              {currentTab === 'fleet-reports' && (
                <ReportsView />
              )}

              {currentTab === 'fleet-enrollment' && (
                <EnrollmentView />
              )}
            </>
          )}

          {/* Settings (Shared) */}
          {currentTab === 'settings' && (
            <SettingsView
              refreshRate={refreshRate}
              onChangeRefreshRate={setRefreshRate}
            />
          )}
          </Suspense>
        </main>
      </div>
    </div>
  );
}

export default App;
