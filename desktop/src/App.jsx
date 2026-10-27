import React, { useState, useEffect, useMemo } from 'react';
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
import { ViewErrorBoundary } from './components/ViewErrorBoundary';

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

  // Memoized defensive telemetry arrays (removes duplicate inline fallbacks)
  const activeDrivers = useMemo(() => {
    return Array.isArray(drivers) && drivers.length > 0 ? drivers : (scanReport?.drivers || []);
  }, [drivers, scanReport?.drivers]);

  const activeSoftware = useMemo(() => {
    return Array.isArray(software) && software.length > 0 ? software : (scanReport?.software || []);
  }, [software, scanReport?.software]);

  // Subscribe to window visibility and app close changes from Electron
  useEffect(() => {
    // 1. Electron onAppClosed IPC event
    let unsubClose = null;
    if (window.electronAPI?.windowControls?.onAppClosed) {
      unsubClose = window.electronAPI.windowControls.onAppClosed(() => {
        desktopApi.logout();
        setCurrentUser(null);
        setActiveMode('endpoint');
      });
    }

    // 2. Standard web/Electron beforeunload event
    const handleBeforeUnload = () => {
      desktopApi.logout();
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    // 3. Window visibility changes
    let unsubVis = null;
    if (window.electronAPI?.windowControls?.onVisibilityChange) {
      unsubVis = window.electronAPI.windowControls.onVisibilityChange((visible) => {
        setIsWindowVisible(visible);
      });
    }

    return () => {
      if (unsubClose) unsubClose();
      if (unsubVis) unsubVis();
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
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
    if (isScanning) return;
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
      }, 1500);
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
    // 1. Instant optimistic update so UI, badges, and Protection Center update immediately
    setDrivers((prev) =>
      prev.map((d) => (d.device_id === deviceId ? { ...d, status: 'OK', errorCode: 0 } : d))
    );
    setScanReport((prev) => {
      if (!prev) return prev;
      const updatedDrivers = (prev.drivers || []).map((d) =>
        d.device_id === deviceId ? { ...d, status: 'OK', errorCode: 0 } : d
      );
      const remainingIssues = updatedDrivers.filter((d) => d.status !== 'OK' && d.errorCode !== 0).length;
      return {
        ...prev,
        drivers: updatedDrivers,
        summary: {
          ...prev.summary,
          driverIssues: remainingIssues,
        },
        status: remainingIssues === 0 && (prev.summary?.outdatedApps || 0) === 0 ? 'Protected' : 'Attention Needed',
      };
    });

    // 2. Perform native Windows driver remediation and sync official scan report
    if (window.electronAPI?.drivers) {
      const res = await window.electronAPI.drivers.remediate(deviceId);
      if (res?.updatedReport) {
        setScanReport(res.updatedReport);
      }
      if (res?.updatedDrivers) {
        setDrivers(res.updatedDrivers);
      }
      return res;
    }
  };

  const handleUpgradeSoftware = async (wingetId, packageName = null, targetVersion = null) => {
    // 1. Instant Optimistic UI Update: update software and summary metrics immediately
    const qName = (packageName || '').toLowerCase().trim();
    const qId = (wingetId || '').toLowerCase().trim();

    setSoftware((prev) =>
      prev.map((s) => {
        const sName = (s.name || '').toLowerCase();
        const sId = (s.winget_id || '').toLowerCase();
        const match = (qId && sId === qId) || (qName && (sName === qName || sName.includes(qName) || qName.includes(sName)));
        if (!match) return s;
        const newVer = targetVersion || s.available_version || s.version;
        return {
          ...s,
          version: newVer,
          installedVersion: newVer,
          available_version: null,
          availableVersion: null,
          status: 'Up to date',
          risk_level: 'Low',
        };
      })
    );

    setScanReport((prev) => {
      if (!prev) return prev;
      const updatedSoftware = (prev.software || []).map((s) => {
        const sName = (s.name || '').toLowerCase();
        const sId = (s.winget_id || '').toLowerCase();
        const match = (qId && sId === qId) || (qName && (sName === qName || sName.includes(qName) || qName.includes(sName)));
        if (!match) return s;
        const newVer = targetVersion || s.available_version || s.version;
        return {
          ...s,
          version: newVer,
          installedVersion: newVer,
          available_version: null,
          availableVersion: null,
          status: 'Up to date',
          risk_level: 'Low',
        };
      });

      const remainingOutdated = updatedSoftware.filter(
        (s) => s.available_version && s.available_version !== s.version
      ).length;
      const remainingDrivers = prev.summary?.driverIssues || 0;

      return {
        ...prev,
        software: updatedSoftware,
        summary: {
          ...prev.summary,
          outdatedApps: remainingOutdated,
        },
        status: remainingOutdated === 0 && remainingDrivers === 0 ? 'Protected' : 'Attention Needed',
      };
    });

    // 2. Perform native Windows winget upgrade and persist official report
    if (window.electronAPI?.software) {
      const res = await window.electronAPI.software.upgrade(wingetId, packageName, targetVersion);
      if (res?.updatedReport) {
        setScanReport(res.updatedReport);
      }
      if (res?.updatedSoftware) {
        setSoftware(res.updatedSoftware);
      }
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
          <ViewErrorBoundary
            viewKey={`${activeMode}-${currentTab}`}
            onFallbackNavigate={() => handleSwitchMode('endpoint')}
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
                drivers={activeDrivers}
                onRemediateDriver={handleRemediateDriver}
                onStartScan={() => handleStartScan('quick')}
                isScanning={isScanning}
              />
            )}

            {activeMode === 'endpoint' && currentTab === 'software' && (
              <VulnerabilitiesView
                software={activeSoftware}
                onUpgradeSoftware={handleUpgradeSoftware}
              />
            )}

            {activeMode === 'endpoint' && currentTab === 'threats' && (
              <ThreatsView software={activeSoftware} />
            )}

            {activeMode === 'endpoint' && currentTab === 'remediation' && (
              <RemediationView
                targetSoftware={remediationTarget}
                onClearTarget={() => setRemediationTarget(null)}
                localSoftware={activeSoftware}
                onUpgradeSoftware={handleUpgradeSoftware}
                onNavigate={setCurrentTab}
              />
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
                    drivers={activeDrivers}
                    onRemediateDriver={handleRemediateDriver}
                    onStartScan={() => handleStartScan('quick')}
                    isScanning={isScanning}
                  />
                )}

                {currentTab === 'fleet-remediation' && (
                  <RemediationView
                    targetSoftware={remediationTarget}
                    onClearTarget={() => setRemediationTarget(null)}
                    localSoftware={activeSoftware}
                    onUpgradeSoftware={handleUpgradeSoftware}
                    onNavigate={setCurrentTab}
                  />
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
          </ViewErrorBoundary>
        </main>
      </div>
    </div>
  );
}

export default App;
