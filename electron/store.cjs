/**
 * Armazenamento local persistente e atômico para o Lembretes Rápidos.
 * Grava em arquivo temporário e renomeia atomicamente para evitar corrupção
 * em caso de desligamento inesperado ou reinicialização do Windows.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DEFAULT_SETTINGS = {
  autoStart: true,
  startMinimized: true,
  closeToTray: true,
  soundEnabled: true,
  soundVolume: 0.85,
  alertSoundType: 'chime',
  recoverMissedOnStartup: true,
  defaultSnoozeMinutes: 10,
};

function createInitialData() {
  const now = new Date();
  const in30Min = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
  const tomorrowMorning = new Date(now);
  tomorrowMorning.setDate(tomorrowMorning.getDate() + 1);
  tomorrowMorning.setHours(9, 0, 0, 0);

  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    reminders: [
      {
        id: crypto.randomUUID(),
        title: 'Revisar agenda do dia',
        notes: 'Conferir reuniões, entregas e prazos prioritários.',
        scheduledAt: in30Min,
        repeat: 'none',
        priority: 'high',
        status: 'pending',
        soundEnabled: true,
        snoozeCount: 0,
        lastTriggeredAt: null,
        triggeredKey: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      {
        id: crypto.randomUUID(),
        title: 'Fazer pausa e beber água',
        notes: 'Levantamento rápido de 5 minutos.',
        scheduledAt: tomorrowMorning.toISOString(),
        repeat: 'weekdays',
        priority: 'normal',
        status: 'pending',
        soundEnabled: true,
        snoozeCount: 0,
        lastTriggeredAt: null,
        triggeredKey: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
    ],
    alertHistory: [],
  };
}

class LocalStore {
  constructor(userDataPath) {
    this.dir = userDataPath;
    this.filePath = path.join(userDataPath, 'lembretes-data.json');
    this.backupPath = path.join(userDataPath, 'lembretes-data.bak.json');
    this.tmpPath = path.join(userDataPath, 'lembretes-data.tmp.json');
    this.data = this._load();
  }

  _normalize(raw) {
    const base = createInitialData();
    if (!raw || typeof raw !== 'object') return base;
    return {
      version: 1,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
      },
      reminders: Array.isArray(raw.reminders)
        ? raw.reminders.filter((item) => item && typeof item.id === 'string' && typeof item.title === 'string')
        : [],
      alertHistory: Array.isArray(raw.alertHistory) ? raw.alertHistory.slice(0, 150) : [],
    };
  }

  _tryReadJson(targetPath) {
    if (!fs.existsSync(targetPath)) return null;
    const content = fs.readFileSync(targetPath, 'utf-8');
    if (!content.trim()) return null;
    return JSON.parse(content);
  }

  _load() {
    fs.mkdirSync(this.dir, { recursive: true });
    try {
      const parsed = this._tryReadJson(this.filePath);
      if (parsed) return this._normalize(parsed);
    } catch (err) {
      console.error('[store] Falha ao ler arquivo principal, tentando backup:', err.message);
    }

    try {
      const backup = this._tryReadJson(this.backupPath);
      if (backup) {
        const normalized = this._normalize(backup);
        this.data = normalized;
        this.save();
        return normalized;
      }
    } catch (err) {
      console.error('[store] Falha ao ler backup:', err.message);
    }

    const fresh = createInitialData();
    this.data = fresh;
    this.save();
    return fresh;
  }

  save() {
    try {
      fs.mkdirSync(this.dir, { recursive: true });
      const serialized = JSON.stringify(this.data, null, 2);
      if (fs.existsSync(this.filePath)) {
        try {
          fs.copyFileSync(this.filePath, this.backupPath);
        } catch {
          // Mantém gravação principal mesmo se cópia de backup falhar
        }
      }
      fs.writeFileSync(this.tmpPath, serialized, 'utf-8');
      fs.renameSync(this.tmpPath, this.filePath);
    } catch (err) {
      console.error('[store] Erro ao persistir lembretes:', err);
    }
  }

  getState() {
    return {
      reminders: this.data.reminders,
      settings: this.data.settings,
      alertHistory: this.data.alertHistory,
      storagePath: this.filePath,
    };
  }

  updateSettings(patch) {
    this.data.settings = {
      ...this.data.settings,
      ...patch,
    };
    this.save();
    return this.data.settings;
  }

  createReminder(input) {
    const now = new Date().toISOString();
    const reminder = {
      id: crypto.randomUUID(),
      title: String(input.title || '').trim() || 'Novo lembrete',
      notes: String(input.notes || '').trim(),
      scheduledAt: input.scheduledAt || new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      repeat: ['none', 'daily', 'weekdays', 'weekly'].includes(input.repeat) ? input.repeat : 'none',
      priority: input.priority === 'high' ? 'high' : 'normal',
      status: 'pending',
      soundEnabled: input.soundEnabled !== false,
      snoozeCount: 0,
      lastTriggeredAt: null,
      triggeredKey: null,
      createdAt: now,
      updatedAt: now,
    };
    this.data.reminders.push(reminder);
    this.save();
    return reminder;
  }

  updateReminder(id, patch) {
    const idx = this.data.reminders.findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const prev = this.data.reminders[idx];
    const nextScheduledAt = patch.scheduledAt || prev.scheduledAt;
    const rescheduled = nextScheduledAt !== prev.scheduledAt;

    const updated = {
      ...prev,
      ...patch,
      id: prev.id,
      title: patch.title !== undefined ? String(patch.title).trim() || prev.title : prev.title,
      notes: patch.notes !== undefined ? String(patch.notes).trim() : prev.notes,
      scheduledAt: nextScheduledAt,
      // Quando reagendado, limpa a chave anterior para permitir o novo disparo legítimo
      triggeredKey: rescheduled ? null : patch.triggeredKey !== undefined ? patch.triggeredKey : prev.triggeredKey,
      status: rescheduled && !patch.status ? 'pending' : patch.status || prev.status,
      updatedAt: new Date().toISOString(),
    };
    this.data.reminders[idx] = updated;
    this.save();
    return updated;
  }

  deleteReminder(id) {
    const prevLen = this.data.reminders.length;
    this.data.reminders = this.data.reminders.filter((r) => r.id !== id);
    if (this.data.reminders.length !== prevLen) {
      this.save();
      return true;
    }
    return false;
  }

  hasTriggeredKey(key) {
    return this.data.alertHistory.some((h) => h.triggerKey === key);
  }

  recordAlertHistory(entry) {
    this.data.alertHistory.unshift({
      ...entry,
      firedAt: new Date().toISOString(),
    });
    if (this.data.alertHistory.length > 150) {
      this.data.alertHistory = this.data.alertHistory.slice(0, 150);
    }
    this.save();
  }

  replaceBackupData(payload) {
    const normalized = this._normalize(payload);
    this.data = normalized;
    this.save();
    return this.getState();
  }
}

module.exports = { LocalStore, DEFAULT_SETTINGS };
