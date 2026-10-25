import React, { useState, useEffect } from 'react';
import { TitleBar } from './components/TitleBar';
import { Sidebar } from './components/Sidebar';
import { ProtectionCenter } from './components/views/ProtectionCenter';
import { ScanView } from './components/views/ScanView';
import { DriversView } from './components/views/DriversView';
import { VulnerabilitiesView } from './components/views/VulnerabilitiesView';
import { ThreatsView } from './components/views/ThreatsView';
import { FleetConnectView } from './components/views/FleetConnectView';
import { SettingsView } from './components/views/SettingsView';

export function App() {
  const [currentTab, setCurrentTab] = useState('protection');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(null);
  const [scanReport, setScanReport] = useState(null);
  const [realtimeProtected, setRealtimeProtected] = useState(true);
  const [metrics, setMetrics] = useState({ memoryPercent: 32, cpuPercent: 12 });
  const [drivers, setDrivers] = useState([]);
  const [software, setSoftware] = useState([]);

  // Setup Electron IPC listeners & initial data
  useEffect(() => {
    if (!window.electronAPI) return;

    // 1. Get initial protection state
    window.electronAPI.protection?.getState().then(setRealtimeProtected);

    // 2. Fetch last scan report if available
    window.electronAPI.scanner?.getLastReport().then((report) => {
      if (report) {
        setScanReport(report);
        if (report.drivers) setDrivers(report.drivers);
        if (report.software) setSoftware(report.software);
      }
    });

    // 3. Listen to scan progress
    const unsubscribeProgress = window.electronAPI.scanner?.onScanProgress((progress) => {
      setScanProgress(progress);
      if (progress.percent === 100) {
        setIsScanning(false);
        // Refresh report
        window.electronAPI.scanner?.getLastReport().then((r) => {
          if (r) {
            setScanReport(r);
            if (r.drivers) setDrivers(r.drivers);
            if (r.software) setSoftware(r.software);
          }
        });
      }
    });

    // 4. Poll live metrics every 3 seconds
    const interval = setInterval(async () => {
      try {
        const m = await window.electronAPI.system?.getMetrics();
        if (m) setMetrics(m);
      } catch (err) {
        // Ignore in browser mock
      }
    }, 3000);

    return () => {
      if (unsubscribeProgress) unsubscribeProgress();
      clearInterval(interval);
    };
  }, []);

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
      // Mock progression if running purely in browser during UI test
      setTimeout(() => {
        setIsScanning(false);
        setScanProgress({ percent: 100, label: 'Scan Complete', item: 'Finished' });
      }, 3000);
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
      // Re-fetch driver list
      const list = await window.electronAPI.drivers.getList();
      if (list) setDrivers(list);
      return res;
    }
  };

  const handleUpgradeSoftware = async (wingetId) => {
    if (window.electronAPI?.software) {
      const res = await window.electronAPI.software.upgrade(wingetId);
      // Re-fetch software
      const list = await window.electronAPI.software.getList();
      if (list) setSoftware(list);
      return res;
    }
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
      {/* Frameless Titlebar */}
      <TitleBar isScanning={isScanning} realtimeProtected={realtimeProtected} />

      {/* Main Workspace Body */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
        {/* McAfee Sidebar */}
        <Sidebar
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          realtimeProtected={realtimeProtected}
          onToggleRealtime={handleToggleRealtime}
          metrics={metrics}
        />

        {/* Viewport Area */}
        <main
          style={{
            flex: 1,
            minWidth: 0,
            height: '100%',
            overflow: 'hidden',
            background: 'radial-gradient(ellipse at 50% 0%, #0d1527 0%, #070a13 75%)',
          }}
        >
          {currentTab === 'protection' && (
            <ProtectionCenter
              scanReport={scanReport}
              isScanning={isScanning}
              realtimeProtected={realtimeProtected}
              onStartScan={handleStartScan}
              onNavigate={setCurrentTab}
            />
          )}

          {currentTab === 'scanner' && (
            <ScanView
              isScanning={isScanning}
              scanProgress={scanProgress}
              scanReport={scanReport}
              onStartScan={handleStartScan}
              onCancelScan={handleCancelScan}
              onNavigate={setCurrentTab}
            />
          )}

          {currentTab === 'drivers' && (
            <DriversView
              drivers={drivers.length > 0 ? drivers : scanReport?.drivers || []}
              onRemediateDriver={handleRemediateDriver}
            />
          )}

          {currentTab === 'software' && (
            <VulnerabilitiesView
              software={software.length > 0 ? software : scanReport?.software || []}
              onUpgradeSoftware={handleUpgradeSoftware}
            />
          )}

          {currentTab === 'threats' && (
            <ThreatsView software={software.length > 0 ? software : scanReport?.software || []} />
          )}

          {currentTab === 'fleet' && <FleetConnectView />}

          {currentTab === 'settings' && <SettingsView />}
        </main>
      </div>
    </div>
  );
}
export default App;
