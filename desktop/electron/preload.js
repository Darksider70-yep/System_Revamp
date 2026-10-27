const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls
  windowControls: {
    minimize: () => ipcRenderer.invoke('window:minimize'),
    maximize: () => ipcRenderer.invoke('window:maximize'),
    close: () => ipcRenderer.invoke('window:close'),
    forceQuit: () => ipcRenderer.invoke('window:force-quit'),
    isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
    onMaximizeChange: (callback) => {
      const listener = (event, isMaximized) => callback(isMaximized);
      ipcRenderer.on('window:maximize-change', listener);
      return () => ipcRenderer.removeListener('window:maximize-change', listener);
    },
    onVisibilityChange: (callback) => {
      const listener = (event, visible) => callback(visible);
      ipcRenderer.on('window:visibility-change', listener);
      return () => ipcRenderer.removeListener('window:visibility-change', listener);
    },
    onAppClosed: (callback) => {
      const listener = () => callback();
      ipcRenderer.on('window:app-closed', listener);
      return () => ipcRenderer.removeListener('window:app-closed', listener);
    },
  },

  // System & Telemetry Scanner
  scanner: {
    startScan: (scanType) => ipcRenderer.invoke('scanner:start', scanType),
    cancelScan: () => ipcRenderer.invoke('scanner:cancel'),
    getLastReport: () => ipcRenderer.invoke('scanner:getLastReport'),
    onScanProgress: (callback) => {
      const listener = (event, data) => callback(data);
      ipcRenderer.on('scan:progress', listener);
      return () => ipcRenderer.removeListener('scan:progress', listener);
    },
  },

  // System info & live stats
  system: {
    getInfo: () => ipcRenderer.invoke('system:getInfo'),
    getMetrics: () => ipcRenderer.invoke('system:getMetrics'),
  },

  // Hardware Drivers
  drivers: {
    getList: () => ipcRenderer.invoke('drivers:getList'),
    remediate: (deviceId) => ipcRenderer.invoke('drivers:remediate', deviceId),
  },

  // Software & Updates
  software: {
    getList: () => ipcRenderer.invoke('software:getList'),
    upgrade: (wingetId, packageName, targetVersion) =>
      ipcRenderer.invoke('software:upgrade', wingetId, packageName, targetVersion),
    upgradeAll: () => ipcRenderer.invoke('software:upgradeAll'),
  },

  // Real-Time Protection State
  protection: {
    getState: () => ipcRenderer.invoke('protection:getState'),
    toggleRealtime: (enabled) => ipcRenderer.invoke('protection:toggleRealtime', enabled),
  },

  // Fleet Sync (Central Server connection)
  fleet: {
    getStatus: () => ipcRenderer.invoke('fleet:getStatus'),
    enroll: (serverUrl, token) => ipcRenderer.invoke('fleet:enroll', { serverUrl, token }),
    syncNow: () => ipcRenderer.invoke('fleet:syncNow'),
    startLocalServer: () => ipcRenderer.invoke('fleet:startLocalServer'),
  },

  // Crumble Wall & Canary Guard (Rust Daemon)
  canary: {
    getStatus: () => ipcRenderer.invoke('canary:getStatus'),
    toggleAutoContain: (enabled) => ipcRenderer.invoke('canary:toggleAutoContain', enabled),
    deployTraps: () => ipcRenderer.invoke('canary:deployTraps'),
    startDaemon: () => ipcRenderer.invoke('canary:startDaemon'),
    onBreachAlert: (callback) => {
      const listener = (event, data) => callback(data);
      ipcRenderer.on('canary:breach-alert', listener);
      return () => ipcRenderer.removeListener('canary:breach-alert', listener);
    },
    onHeartbeat: (callback) => {
      const listener = (event, data) => callback(data);
      ipcRenderer.on('canary:heartbeat', listener);
      return () => ipcRenderer.removeListener('canary:heartbeat', listener);
    },
  },
});
