/**
 * Processo principal Electron — Lembretes Rápidos (Windows Desktop)
 * Inclui:
 *  - Bloqueio de instância única (evita alertas duplicados)
 *  - Ícone personalizado de megafone azul na janela, barra de tarefas e bandeja
 *  - Bandeja do sistema com menu: Abrir, Novo lembrete, Testar alerta, Iniciar com Windows, Sair
 *  - Fechamento da janela mantendo o aplicativo ativo em segundo plano
 *  - Inicialização automática com o Windows
 *  - Agendamento confiável + recuperação após reinicialização/suspensão
 *  - Janela de alerta em primeiro plano com som e botões de ação
 */
const { app, BrowserWindow, Tray, Menu, ipcMain, nativeImage, screen, shell, dialog, powerMonitor } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { LocalStore } = require('./store.cjs');
const { ReminderScheduler } = require('./scheduler.cjs');

// Identidade do aplicativo no Windows (barra de tarefas, atalho e notificações)
app.setAppUserModelId('br.com.lembretesrapidos.desktop');

// Permite som automático na janela de alerta em primeiro plano sem bloqueio de gesto
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const isDev = process.env.VITE_DEV_SERVER_URL !== undefined || !app.isPackaged;
const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:3000';
const startedHidden = process.argv.includes('--hidden');

let mainWindow = null;
let alertWindow = null;
let tray = null;
let store = null;
let scheduler = null;
let isQuitting = false;
let hasShownTrayHint = false;
let activeAlertQueue = [];

// Bloqueio de instância única para garantir apenas um agendador e zero alertas duplicados
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
  process.exit(0);
}

app.on('second-instance', () => {
  showMainWindow();
});

function resolveAssetPath(...segments) {
  const appPath = app.getAppPath();
  const candidates = [
    path.join(appPath, ...segments),
    path.join(process.resourcesPath || '', ...segments),
    path.join(__dirname, '..', ...segments),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return candidates[0];
}

function getWindowIcon() {
  const icoPath = resolveAssetPath('build', 'icon.ico');
  if (process.platform === 'win32' && fs.existsSync(icoPath)) {
    return icoPath;
  }
  return resolveAssetPath('build', 'icon-256.png');
}

function getTrayIcon() {
  const trayPath = resolveAssetPath('build', 'tray.png');
  const fallback = resolveAssetPath('build', 'icon-256.png');
  const img = nativeImage.createFromPath(fs.existsSync(trayPath) ? trayPath : fallback);
  return img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 16, height: 16 });
}

function loadRenderer(win, query = '') {
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(`${devUrl}${query}`);
  } else {
    const indexPath = path.join(__dirname, '..', 'dist', 'index.html');
    const search = query.startsWith('?') ? query.slice(1) : query;
    win.loadFile(indexPath, search ? { search } : undefined);
  }
}

function broadcastState() {
  const state = store.getState();
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('state:changed', state);
  }
  updateTrayMenu();
}

function broadcastAlertQueue() {
  if (alertWindow && !alertWindow.isDestroyed()) {
    alertWindow.webContents.send('alerts:queueChanged', activeAlertQueue);
  }
}

function syncAutoStart(enabled) {
  try {
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: process.execPath,
      args: ['--hidden'],
    });
  } catch (err) {
    console.warn('[autoStart] Não foi possível atualizar inicialização automática:', err.message);
  }
}

function getAutoStartStatus() {
  try {
    const loginSettings = app.getLoginItemSettings({
      path: process.execPath,
      args: ['--hidden'],
    });
    return Boolean(loginSettings.openAtLogin);
  } catch {
    return Boolean(store?.data?.settings?.autoStart);
  }
}

function createMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) return mainWindow;

  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 900,
    minHeight: 620,
    show: false,
    title: 'Lembretes Rápidos',
    backgroundColor: '#EEF3FC',
    icon: getWindowIcon(),
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.setMenuBarVisibility(false);
  loadRenderer(mainWindow);

  mainWindow.once('ready-to-show', () => {
    const shouldStartHidden = startedHidden && store.data.settings.startMinimized;
    if (!shouldStartHidden) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Mantém o aplicativo ativo em segundo plano ao fechar a janela principal
  mainWindow.on('close', (event) => {
    if (!isQuitting && store.data.settings.closeToTray) {
      event.preventDefault();
      mainWindow.hide();
      if (!hasShownTrayHint && tray && process.platform === 'win32') {
        hasShownTrayHint = true;
        try {
          tray.displayBalloon({
            icon: nativeImage.createFromPath(resolveAssetPath('build', 'icon-256.png')),
            title: 'Lembretes Rápidos ativo em segundo plano',
            content: 'Seus lembretes continuarão tocando normalmente. Clique no megafone na bandeja para abrir.',
          });
        } catch {
          // Alguns ambientes Windows desabilitam balões clássicos
        }
      }
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  return mainWindow;
}

function showMainWindow(openNewModal = false) {
  const win = createMainWindow();
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();

  if (openNewModal) {
    if (win.webContents.isLoading()) {
      win.webContents.once('did-finish-load', () => {
        win.webContents.send('ui:newReminder');
      });
    } else {
      win.webContents.send('ui:newReminder');
    }
  }
}

function positionAlertWindow(win) {
  const { workArea } = screen.getPrimaryDisplay();
  const [winWidth, winHeight] = win.getSize();
  const margin = 18;
  const x = workArea.x + workArea.width - winWidth - margin;
  const y = workArea.y + workArea.height - winHeight - margin;
  win.setPosition(Math.round(x), Math.round(y));
}

function ensureAlertWindow() {
  if (alertWindow && !alertWindow.isDestroyed()) return alertWindow;

  alertWindow = new BrowserWindow({
    width: 432,
    height: 292,
    frame: false,
    transparent: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    alwaysOnTop: true,
    focusable: true,
    skipTaskbar: false,
    show: false,
    title: 'Alerta — Lembretes Rápidos',
    backgroundColor: '#FFFFFF',
    icon: getWindowIcon(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  alertWindow.setAlwaysOnTop(true, 'screen-saver');
  alertWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  loadRenderer(alertWindow, '?view=alert');
  positionAlertWindow(alertWindow);

  alertWindow.on('closed', () => {
    alertWindow = null;
  });

  return alertWindow;
}

function enqueueForegroundAlert(reminder, meta = {}) {
  // Evita entrada duplicada na fila de exibição
  const alreadyQueued = activeAlertQueue.some((item) => item.id === reminder.id && !item.isTest);
  if (alreadyQueued && !meta.isTest) return;

  activeAlertQueue.push({
    ...reminder,
    recoveredAfterRestart: Boolean(meta.recovered),
    isTest: Boolean(meta.isTest),
    queuedAt: new Date().toISOString(),
  });

  const win = ensureAlertWindow();
  positionAlertWindow(win);

  const reveal = () => {
    if (!win || win.isDestroyed()) return;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.show();
    win.moveTop();
    win.focus();
    win.flashFrame(true);
    broadcastAlertQueue();
    if (store.data.settings.soundEnabled && reminder.soundEnabled !== false) {
      shell.beep();
    }
  };

  if (win.webContents.isLoading()) {
    win.webContents.once('did-finish-load', reveal);
  } else {
    reveal();
  }
}

function updateTrayMenu() {
  if (!tray) return;
  const autoStartEnabled = store.data.settings.autoStart;
  const pendingCount = store.data.reminders.filter(
    (r) => r.status === 'pending' || r.status === 'snoozed' || r.status === 'alerted'
  ).length;

  tray.setToolTip(
    pendingCount > 0
      ? `Lembretes Rápidos (${pendingCount} ${pendingCount === 1 ? 'ativo' : 'ativos'})`
      : 'Lembretes Rápidos'
  );

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Abrir',
      click: () => showMainWindow(false),
    },
    {
      label: 'Novo lembrete',
      click: () => showMainWindow(true),
    },
    { type: 'separator' },
    {
      label: 'Testar alerta',
      click: () => triggerTestAlert(),
    },
    {
      label: 'Iniciar com o Windows',
      type: 'checkbox',
      checked: Boolean(autoStartEnabled),
      click: (menuItem) => {
        store.updateSettings({ autoStart: menuItem.checked });
        syncAutoStart(menuItem.checked);
        broadcastState();
      },
    },
    { type: 'separator' },
    {
      label: 'Sair',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function createTray() {
  tray = new Tray(getTrayIcon());
  tray.setToolTip('Lembretes Rápidos');
  tray.on('click', () => showMainWindow(false));
  tray.on('double-click', () => showMainWindow(false));
  updateTrayMenu();
}

function triggerTestAlert() {
  const sample = {
    id: `test-${Date.now()}`,
    title: 'Teste de alerta com megafone',
    notes: 'Tudo pronto! É assim que seus lembretes aparecerão em primeiro plano no Windows.',
    scheduledAt: new Date().toISOString(),
    repeat: 'none',
    priority: 'high',
    status: 'alerted',
    soundEnabled: store.data.settings.soundEnabled,
    snoozeCount: 0,
  };
  enqueueForegroundAlert(sample, { isTest: true });
}

function registerIpcHandlers() {
  ipcMain.handle('reminders:getState', () => store.getState());

  ipcMain.handle('reminders:create', (_event, input) => {
    const created = store.createReminder(input);
    broadcastState();
    scheduler.checkDue(false);
    return created;
  });

  ipcMain.handle('reminders:update', (_event, { id, patch }) => {
    const updated = store.updateReminder(id, patch);
    broadcastState();
    return updated;
  });

  ipcMain.handle('reminders:delete', (_event, id) => {
    const removed = store.deleteReminder(id);
    activeAlertQueue = activeAlertQueue.filter((a) => a.id !== id);
    broadcastAlertQueue();
    if (activeAlertQueue.length === 0 && alertWindow && !alertWindow.isDestroyed()) {
      alertWindow.hide();
    }
    broadcastState();
    return removed;
  });

  ipcMain.handle('reminders:action', (_event, { id, action, minutes }) => {
    const updated = scheduler.handleAction(id, action, minutes);
    activeAlertQueue = activeAlertQueue.filter((a) => a.id !== id);
    broadcastAlertQueue();
    if (activeAlertQueue.length === 0 && alertWindow && !alertWindow.isDestroyed()) {
      alertWindow.hide();
    }
    return updated;
  });

  ipcMain.handle('alerts:test', () => {
    triggerTestAlert();
    return true;
  });

  ipcMain.handle('alerts:getQueue', () => activeAlertQueue);

  ipcMain.handle('alerts:action', (_event, { id, action, minutes }) => {
    const item = activeAlertQueue.find((a) => a.id === id);
    if (item && !item.isTest) {
      scheduler.handleAction(id, action, minutes);
    }
    activeAlertQueue = activeAlertQueue.filter((a) => a.id !== id);
    broadcastAlertQueue();
    if (activeAlertQueue.length === 0 && alertWindow && !alertWindow.isDestroyed()) {
      alertWindow.flashFrame(false);
      alertWindow.hide();
    }
    return activeAlertQueue;
  });

  ipcMain.handle('settings:update', (_event, patch) => {
    const settings = store.updateSettings(patch);
    if (Object.prototype.hasOwnProperty.call(patch, 'autoStart')) {
      syncAutoStart(patch.autoStart);
    }
    broadcastState();
    return settings;
  });

  ipcMain.handle('system:getAutoStart', () => getAutoStartStatus());

  ipcMain.handle('system:setAutoStart', (_event, enabled) => {
    syncAutoStart(enabled);
    store.updateSettings({ autoStart: Boolean(enabled) });
    broadcastState();
    return getAutoStartStatus();
  });

  ipcMain.handle('system:openDataFolder', async () => {
    await shell.openPath(app.getPath('userData'));
    return app.getPath('userData');
  });

  ipcMain.handle('system:exportBackup', async () => {
    const result = await dialog.showSaveDialog(mainWindow || undefined, {
      title: 'Exportar backup dos lembretes',
      defaultPath: `lembretes-rapidos-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'Backup JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    fs.writeFileSync(result.filePath, JSON.stringify(store.getState(), null, 2), 'utf-8');
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle('system:importBackup', async () => {
    const result = await dialog.showOpenDialog(mainWindow || undefined, {
      title: 'Importar backup dos lembretes',
      properties: ['openFile'],
      filters: [{ name: 'Backup JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePaths?.[0]) return { canceled: true };
    const raw = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf-8'));
    const state = store.replaceBackupData(raw);
    broadcastState();
    return { canceled: false, state };
  });

  ipcMain.handle('window:showMain', () => showMainWindow(false));
  ipcMain.handle('window:hideToTray', () => {
    if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
  });
  ipcMain.handle('app:quit', () => {
    isQuitting = true;
    app.quit();
  });
}

app.whenReady().then(() => {
  store = new LocalStore(app.getPath('userData'));
  syncAutoStart(store.data.settings.autoStart);

  scheduler = new ReminderScheduler(
    store,
    (reminder, meta) => enqueueForegroundAlert(reminder, meta),
    () => broadcastState()
  );

  registerIpcHandlers();
  createTray();
  createMainWindow();
  scheduler.start();

  // Ao acordar de suspensão/hibernação ou desbloquear o Windows, verifica lembretes vencidos imediatamente
  powerMonitor.on('resume', () => scheduler.checkDue(true));
  powerMonitor.on('unlock-screen', () => scheduler.checkDue(false));
});

app.on('before-quit', () => {
  isQuitting = true;
  if (scheduler) scheduler.stop();
});

// Mantém o processo vivo em segundo plano no Windows mesmo sem janelas visíveis
app.on('window-all-closed', () => {
  if (process.platform === 'darwin' && !isQuitting) return;
  if (isQuitting) app.quit();
});
