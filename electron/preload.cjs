/**
 * Preload seguro com contextIsolation para comunicação entre a interface React
 * e o processo principal do Electron.
 */
const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, callback) {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  appVersion: '1.0.0',

  // Dados & lembretes
  getState: () => ipcRenderer.invoke('reminders:getState'),
  createReminder: (input) => ipcRenderer.invoke('reminders:create', input),
  updateReminder: (id, patch) => ipcRenderer.invoke('reminders:update', { id, patch }),
  deleteReminder: (id) => ipcRenderer.invoke('reminders:delete', id),
  completeReminder: (id) => ipcRenderer.invoke('reminders:action', { id, action: 'complete' }),
  dismissReminder: (id) => ipcRenderer.invoke('reminders:action', { id, action: 'dismiss' }),
  snoozeReminder: (id, minutes) => ipcRenderer.invoke('reminders:action', { id, action: 'snooze', minutes }),

  // Alertas em primeiro plano
  triggerTestAlert: () => ipcRenderer.invoke('alerts:test'),
  getActiveAlerts: () => ipcRenderer.invoke('alerts:getQueue'),
  sendAlertAction: (id, action, minutes) => ipcRenderer.invoke('alerts:action', { id, action, minutes }),

  // Configurações & inicialização com Windows
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  getAutoStart: () => ipcRenderer.invoke('system:getAutoStart'),
  setAutoStart: (enabled) => ipcRenderer.invoke('system:setAutoStart', enabled),
  openDataFolder: () => ipcRenderer.invoke('system:openDataFolder'),
  exportBackup: () => ipcRenderer.invoke('system:exportBackup'),
  importBackup: () => ipcRenderer.invoke('system:importBackup'),

  // Janela
  showMainWindow: () => ipcRenderer.invoke('window:showMain'),
  hideToTray: () => ipcRenderer.invoke('window:hideToTray'),
  quitApp: () => ipcRenderer.invoke('app:quit'),

  // Eventos em tempo real do processo principal
  onStateChanged: (callback) => subscribe('state:changed', callback),
  onOpenNewReminder: (callback) => subscribe('ui:newReminder', callback),
  onAlertQueueChanged: (callback) => subscribe('alerts:queueChanged', callback),
});
