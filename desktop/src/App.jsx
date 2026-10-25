import React, { useState, useEffect } from 'react';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';

// Endpoint Views
import { ProtectionCenter } from './components/views/ProtectionCenter';
import { ScanView } from './components/views/ScanView';
import { DriversView } from './components/views/DriversView';
import { VulnerabilitiesView } from './components/views/VulnerabilitiesView';
import { ThreatsView } from './components/views/ThreatsView';
import { SettingsView } from './components/views/SettingsView';

// Fleet Views
import { OverviewView } from './components/views/OverviewView';
import { DevicesView } from './components/views/DevicesView';
import { FleetSoftwareView } from './components/views/FleetSoftwareView';
import { RemediationView } from './components/views/RemediationView';
import { ReportsView } from './components/views/ReportsView';
import { EnrollmentView } from './components/views/EnrollmentView';
import { AuthView } from './components/views/AuthView';

import { desktopApi } from './api/client';

export function App() {
  const [activeMode, setActiveMode] = useState('endpoint'); // 'endpoint' | 'fleet'
  const [currentUser, setCurrentUser] = useState(() => desktopApi.getCurrentUser());
  const [currentTab, setCurrentTab] = useState('protection');
  const [refreshRate, setRefreshRate] = useState('10s');
  const [serverOnline, setServerOnline] = useState(false);
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('sr_theme') || 'dark';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('sr_theme', theme);
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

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

  // Live Metrics & Auto-Refresh Interval
  useEffect(() => {
    let intervalMs = 0;
    if (refreshRate === '3s') intervalMs = 3000;
    else if (refreshRate === '5s') intervalMs = 5000;
    else if (refreshRate === '10s') intervalMs = 10000;
    else if (refreshRate === '30s') intervalMs = 30000;

    const timer = setInterval(async () => {
      // 1. Update hardware metrics
      try {
        const m = await window.electronAPI?.system?.getMetrics();
        if (m) setMetrics(m);
      } catch (err) {}

      // 2. Heartbeat check server
      if (intervalMs > 0) {
        desktopApi.checkServerHealth().then(setServerOnline);
      }
    }, Math.max(3000, intervalMs || 5000));

    return () => clearInterval(timer);
  }, [refreshRate]);

  // Handle Mode Switch
  const handleSwitchMode = (mode) => {
    setActiveMode(mode);
    if (mode === 'endpoint') {
      setCurrentTab('protection');
    } else {
      setCurrentTab('fleet-overview');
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
        theme={theme}
        onToggleTheme={handleToggleTheme}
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
          style={{
            flex: 1,
            minWidth: 0,
            height: '100%',
            overflow: 'hidden',
            background: 'var(--bg-base)',
          }}
        >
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
              theme={theme}
              onToggleTheme={handleToggleTheme}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
