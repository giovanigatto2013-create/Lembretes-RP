export type RepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly';
export type ReminderPriority = 'normal' | 'high';
export type ReminderStatus = 'pending' | 'alerted' | 'snoozed' | 'completed' | 'dismissed';
export type AlertSoundType = 'chime' | 'bell' | 'pulse';

export interface Reminder {
  id: string;
  title: string;
  notes: string;
  scheduledAt: string;
  repeat: RepeatRule;
  priority: ReminderPriority;
  status: ReminderStatus;
  soundEnabled: boolean;
  snoozeCount: number;
  lastTriggeredAt: string | null;
  triggeredKey: string | null;
  createdAt: string;
  updatedAt: string;
  recoveredAfterRestart?: boolean;
  isTest?: boolean;
  queuedAt?: string;
}

export interface AppSettings {
  autoStart: boolean;
  startMinimized: boolean;
  closeToTray: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  alertSoundType: AlertSoundType;
  recoverMissedOnStartup: boolean;
  defaultSnoozeMinutes: number;
}

export interface AlertHistoryItem {
  reminderId: string;
  title: string;
  triggerKey: string;
  recoveredAfterRestart: boolean;
  scheduledAt: string;
  firedAt: string;
}

export interface AppState {
  reminders: Reminder[];
  settings: AppSettings;
  alertHistory: AlertHistoryItem[];
  storagePath?: string;
}

export interface ReminderInput {
  title: string;
  notes: string;
  scheduledAt: string;
  repeat: RepeatRule;
  priority: ReminderPriority;
  soundEnabled: boolean;
}

export type ActiveSection = 'lembretes' | 'identidade' | 'bandeja' | 'compilacao';

export interface ElectronAPI {
  isElectron: boolean;
  platform: string;
  appVersion: string;
  getState: () => Promise<AppState>;
  createReminder: (input: ReminderInput) => Promise<Reminder>;
  updateReminder: (id: string, patch: Partial<Reminder>) => Promise<Reminder | null>;
  deleteReminder: (id: string) => Promise<boolean>;
  completeReminder: (id: string) => Promise<Reminder | null>;
  dismissReminder: (id: string) => Promise<Reminder | null>;
  snoozeReminder: (id: string, minutes: number) => Promise<Reminder | null>;
  triggerTestAlert: () => Promise<boolean>;
  getActiveAlerts: () => Promise<Reminder[]>;
  sendAlertAction: (id: string, action: 'complete' | 'dismiss' | 'snooze', minutes?: number) => Promise<Reminder[]>;
  updateSettings: (patch: Partial<AppSettings>) => Promise<AppSettings>;
  getAutoStart: () => Promise<boolean>;
  setAutoStart: (enabled: boolean) => Promise<boolean>;
  openDataFolder: () => Promise<string>;
  exportBackup: () => Promise<{ canceled: boolean; filePath?: string }>;
  importBackup: () => Promise<{ canceled: boolean; state?: AppState }>;
  showMainWindow: () => Promise<void>;
  hideToTray: () => Promise<void>;
  quitApp: () => Promise<void>;
  onStateChanged: (callback: (state: AppState) => void) => () => void;
  onOpenNewReminder: (callback: () => void) => () => void;
  onAlertQueueChanged: (callback: (queue: Reminder[]) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}
