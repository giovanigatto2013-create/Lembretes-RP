import type { AlertHistoryItem, AppSettings, AppState, Reminder, ReminderInput, RepeatRule } from '../types';

const STORAGE_KEY = 'lembretes-rapidos-state-v1';

export const DEFAULT_SETTINGS: AppSettings = {
  autoStart: true,
  startMinimized: true,
  closeToTray: true,
  soundEnabled: true,
  soundVolume: 0.85,
  alertSoundType: 'chime',
  recoverMissedOnStartup: true,
  defaultSnoozeMinutes: 10,
};

export function createSeedState(): AppState {
  const now = new Date();
  const in25Min = new Date(now.getTime() + 25 * 60 * 1000).toISOString();
  const in2Hours = new Date(now.getTime() + 120 * 60 * 1000).toISOString();
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);

  return {
    settings: { ...DEFAULT_SETTINGS },
    reminders: [
      {
        id: 'seed-1',
        title: 'Enviar relatório semanal',
        notes: 'Consolidar números do mês e encaminhar para a equipe antes do almoço.',
        scheduledAt: in25Min,
        repeat: 'weekly',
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
        id: 'seed-2',
        title: 'Retornar ligação para Carlos',
        notes: 'Confirmar horário da entrega dos equipamentos.',
        scheduledAt: in2Hours,
        repeat: 'none',
        priority: 'normal',
        status: 'pending',
        soundEnabled: true,
        snoozeCount: 0,
        lastTriggeredAt: null,
        triggeredKey: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      },
      {
        id: 'seed-3',
        title: 'Pausa rápida e hidratação',
        notes: 'Afastar da tela por 5 minutos e alongar.',
        scheduledAt: tomorrow.toISOString(),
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
    storagePath: '%APPDATA%\\Lembretes Rápidos\\lembretes-data.json',
  };
}

export function loadLocalState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createSeedState();
      saveLocalState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      settings: { ...DEFAULT_SETTINGS, ...(parsed.settings || {}) },
      reminders: Array.isArray(parsed.reminders) ? parsed.reminders : [],
      alertHistory: Array.isArray(parsed.alertHistory) ? parsed.alertHistory : [],
      storagePath: parsed.storagePath || '%APPDATA%\\Lembretes Rápidos\\lembretes-data.json',
    };
  } catch {
    return createSeedState();
  }
}

export function saveLocalState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignora cota cheia em modo privado
  }
}

export function buildTriggerKey(reminder: Reminder): string {
  return `${reminder.id}::${new Date(reminder.scheduledAt).getTime()}`;
}

export function getNextOccurrenceIso(isoDate: string, repeat: RepeatRule): string | null {
  if (!repeat || repeat === 'none') return null;
  const next = new Date(isoDate);
  const now = new Date();
  while (next.getTime() <= now.getTime()) {
    if (repeat === 'daily') {
      next.setDate(next.getDate() + 1);
    } else if (repeat === 'weekly') {
      next.setDate(next.getDate() + 7);
    } else if (repeat === 'weekdays') {
      next.setDate(next.getDate() + 1);
      while (next.getDay() === 0 || next.getDay() === 6) {
        next.setDate(next.getDate() + 1);
      }
    } else {
      return null;
    }
  }
  return next.toISOString();
}

export function createReminderObject(input: ReminderInput): Reminder {
  const now = new Date().toISOString();
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `rem-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id,
    title: input.title.trim() || 'Novo lembrete',
    notes: input.notes.trim(),
    scheduledAt: input.scheduledAt,
    repeat: input.repeat,
    priority: input.priority,
    status: 'pending',
    soundEnabled: input.soundEnabled,
    snoozeCount: 0,
    lastTriggeredAt: null,
    triggeredKey: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function appendAlertHistory(history: AlertHistoryItem[], reminder: Reminder, triggerKey: string, recovered: boolean): AlertHistoryItem[] {
  const entry: AlertHistoryItem = {
    reminderId: reminder.id,
    title: reminder.title,
    triggerKey,
    recoveredAfterRestart: recovered,
    scheduledAt: reminder.scheduledAt,
    firedAt: new Date().toISOString(),
  };
  return [entry, ...history].slice(0, 150);
}
