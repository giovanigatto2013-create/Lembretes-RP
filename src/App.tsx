/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Flame,
  History,
  Layers,
  Package,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  ActiveSection,
  AppSettings,
  AppState,
  Reminder,
  ReminderInput,
} from './types';
import {
  appendAlertHistory,
  buildTriggerKey,
  createReminderObject,
  getNextOccurrenceIso,
  loadLocalState,
  saveLocalState,
} from './lib/storage';
import { MegaphoneLogo } from './components/MegaphoneLogo';
import { ReminderModal } from './components/ReminderModal';
import { AlertWindowView } from './components/AlertWindowView';
import { IdentityView } from './components/IdentityView';
import { TraySystemView } from './components/TraySystemView';
import { BuildGuideView } from './components/BuildGuideView';

type FilterTab = 'ativos' | 'atrasados' | 'concluidos' | 'historico';

const REPEAT_LABELS: Record<Reminder['repeat'], string> = {
  none: 'Uma vez',
  daily: 'Diário',
  weekdays: 'Dias úteis',
  weekly: 'Semanal',
};

function formatSchedule(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const today = new Date();
  const isToday =
    d.getDate() === today.getDate() &&
    d.getMonth() === today.getMonth() &&
    d.getFullYear() === today.getFullYear();
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Hoje às ${time}`;
  const day = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `${day} às ${time}`;
}

function formatCountdown(iso: string, nowMs: number): string {
  const diff = new Date(iso).getTime() - nowMs;
  if (diff <= 0) {
    const agoSec = Math.floor(Math.abs(diff) / 1000);
    if (agoSec < 60) return `há ${agoSec}s`;
    const agoMin = Math.floor(agoSec / 60);
    if (agoMin < 60) return `há ${agoMin} min`;
    const agoHours = Math.floor(agoMin / 60);
    return `há ${agoHours} h`;
  }
  const totalSec = Math.ceil(diff / 1000);
  if (totalSec < 60) return `em ${totalSec}s`;
  const totalMin = Math.floor(totalSec / 60);
  if (totalMin < 60) return `em ${totalMin} min`;
  const totalHours = Math.floor(totalMin / 60);
  if (totalHours < 24) {
    const remMin = totalMin % 60;
    return remMin > 0 ? `em ${totalHours}h ${remMin}m` : `em ${totalHours}h`;
  }
  const days = Math.floor(totalHours / 24);
  return `em ${days} ${days === 1 ? 'dia' : 'dias'}`;
}

function StandaloneAlertApp() {
  const electron = window.electronAPI;
  const [queue, setQueue] = useState<Reminder[]>([]);
  const [settings, setSettings] = useState<AppSettings>(() => loadLocalState().settings);

  useEffect(() => {
    if (!electron) return;
    electron.getState().then((st) => setSettings(st.settings));
    electron.getActiveAlerts().then((q) => setQueue(q));
    const unsubQueue = electron.onAlertQueueChanged((q) => setQueue(q));
    const unsubState = electron.onStateChanged((st) => setSettings(st.settings));
    return () => {
      unsubQueue();
      unsubState();
    };
  }, [electron]);

  const handleAction = async (id: string, action: 'complete' | 'snooze' | 'dismiss', minutes?: number) => {
    if (electron) {
      const next = await electron.sendAlertAction(id, action, minutes);
      setQueue(next);
    } else {
      setQueue((prev) => prev.filter((item) => item.id !== id));
    }
  };

  return (
    <AlertWindowView
      queue={queue}
      soundEnabled={settings.soundEnabled}
      soundType={settings.alertSoundType}
      soundVolume={settings.soundVolume}
      standalone
      onAction={handleAction}
    />
  );
}

export default function App() {
  const isAlertView =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('view') === 'alert';

  if (isAlertView) {
    return <StandaloneAlertApp />;
  }

  return <MainDesktopApp />;
}

function MainDesktopApp() {
  const electron = window.electronAPI;
  const isElectron = Boolean(electron?.isElectron);

  const [appState, setAppState] = useState<AppState>(() => loadLocalState());
  const [activeSection, setActiveSection] = useState<ActiveSection>('lembretes');
  const [filterTab, setFilterTab] = useState<FilterTab>('ativos');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [previewAlertQueue, setPreviewAlertQueue] = useState<Reminder[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const firedKeysRef = useRef<Set<string>>(new Set());
  const stateRef = useRef(appState);
  stateRef.current = appState;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Sincronização inicial com processo principal Electron (ou localStorage no preview)
  useEffect(() => {
    if (!electron) {
      for (const h of appState.alertHistory) {
        if (h.triggerKey) firedKeysRef.current.add(h.triggerKey);
      }
      return;
    }

    electron.getState().then((st) => setAppState(st));
    const unsubState = electron.onStateChanged((st) => setAppState(st));
    const unsubNew = electron.onOpenNewReminder(() => {
      setActiveSection('lembretes');
      setEditingReminder(null);
      setModalOpen(true);
    });
    return () => {
      unsubState();
      unsubNew();
    };
  }, [electron]);

  const commitLocalState = useCallback(
    (updater: (prev: AppState) => AppState) => {
      setAppState((prev) => {
        const next = updater(prev);
        if (!isElectron) {
          saveLocalState(next);
        }
        return next;
      });
    },
    [isElectron]
  );

  // Relógio de atualização e agendador em navegador (quando fora do Electron)
  useEffect(() => {
    const interval = setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      if (isElectron) return;

      const currentState = stateRef.current;
      const dueItems: Array<{ updated: Reminder; recovered: boolean }> = [];

      let changed = false;
      let nextHistory = currentState.alertHistory;
      const nextReminders = currentState.reminders.map((rem) => {
        if (rem.status !== 'pending' && rem.status !== 'snoozed') return rem;
        const scheduledMs = new Date(rem.scheduledAt).getTime();
        if (!Number.isFinite(scheduledMs) || scheduledMs > currentNow) return rem;

        const key = buildTriggerKey(rem);
        if (
          firedKeysRef.current.has(key) ||
          rem.triggeredKey === key ||
          currentState.alertHistory.some((h) => h.triggerKey === key)
        ) {
          return rem;
        }

        const recovered = currentNow - scheduledMs > 60 * 1000;
        if (recovered && !currentState.settings.recoverMissedOnStartup) return rem;

        firedKeysRef.current.add(key);
        const updated: Reminder = {
          ...rem,
          status: 'alerted',
          triggeredKey: key,
          lastTriggeredAt: new Date(currentNow).toISOString(),
          updatedAt: new Date(currentNow).toISOString(),
        };
        nextHistory = appendAlertHistory(nextHistory, rem, key, recovered);
        dueItems.push({ updated, recovered });
        changed = true;
        return updated;
      });

      if (changed) {
        const updatedState: AppState = {
          ...currentState,
          reminders: nextReminders,
          alertHistory: nextHistory,
        };
        saveLocalState(updatedState);
        setAppState(updatedState);

        setPreviewAlertQueue((prev) => {
          const existingIds = new Set(prev.map((p) => p.id));
          const additions = dueItems
            .filter(({ updated }) => !existingIds.has(updated.id))
            .map(({ updated, recovered }) => ({
              ...updated,
              recoveredAfterRestart: recovered,
              queuedAt: new Date().toISOString(),
            }));
          return [...prev, ...additions];
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isElectron]);

  const handleSaveReminder = async (input: ReminderInput, editingId?: string) => {
    if (electron) {
      if (editingId) {
        await electron.updateReminder(editingId, input);
        showToast('Lembrete atualizado.');
      } else {
        await electron.createReminder(input);
        showToast('Lembrete agendado com sucesso.');
      }
      return;
    }

    if (editingId) {
      commitLocalState((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) => {
          if (r.id !== editingId) return r;
          const rescheduled = r.scheduledAt !== input.scheduledAt;
          return {
            ...r,
            ...input,
            triggeredKey: rescheduled ? null : r.triggeredKey,
            status: rescheduled ? 'pending' : r.status,
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      showToast('Lembrete atualizado.');
    } else {
      const created = createReminderObject(input);
      commitLocalState((prev) => ({
        ...prev,
        reminders: [created, ...prev.reminders],
      }));
      showToast('Lembrete agendado com sucesso.');
    }
  };

  const handleDeleteReminder = async (id: string) => {
    if (electron) {
      await electron.deleteReminder(id);
      showToast('Lembrete removido.');
      return;
    }
    commitLocalState((prev) => ({
      ...prev,
      reminders: prev.reminders.filter((r) => r.id !== id),
    }));
    setPreviewAlertQueue((prev) => prev.filter((item) => item.id !== id));
    showToast('Lembrete removido.');
  };

  const handleReminderAction = useCallback(
    async (id: string, action: 'complete' | 'snooze' | 'dismiss', minutes = 10) => {
      if (electron) {
        if (action === 'complete') await electron.completeReminder(id);
        if (action === 'dismiss') await electron.dismissReminder(id);
        if (action === 'snooze') await electron.snoozeReminder(id, minutes);
        showToast(
          action === 'complete'
            ? 'Lembrete concluído.'
            : action === 'snooze'
            ? `Adiado por ${minutes} min.`
            : 'Alerta dispensado.'
        );
        return;
      }

      setPreviewAlertQueue((prev) => prev.filter((item) => item.id !== id));

      commitLocalState((prev) => ({
        ...prev,
        reminders: prev.reminders.map((r) => {
          if (r.id !== id) return r;
          if (action === 'snooze') {
            return {
              ...r,
              scheduledAt: new Date(Date.now() + minutes * 60 * 1000).toISOString(),
              status: 'snoozed',
              triggeredKey: null,
              snoozeCount: (r.snoozeCount || 0) + 1,
              updatedAt: new Date().toISOString(),
            };
          }
          const nextIso = getNextOccurrenceIso(r.scheduledAt, r.repeat);
          if (nextIso && r.repeat !== 'none') {
            return {
              ...r,
              scheduledAt: nextIso,
              status: 'pending',
              triggeredKey: null,
              snoozeCount: 0,
              updatedAt: new Date().toISOString(),
            };
          }
          return {
            ...r,
            status: action === 'complete' ? 'completed' : 'dismissed',
            updatedAt: new Date().toISOString(),
          };
        }),
      }));

      showToast(
        action === 'complete'
          ? 'Lembrete concluído.'
          : action === 'snooze'
          ? `Adiado por ${minutes} min.`
          : 'Alerta dispensado.'
      );
    },
    [commitLocalState, electron, showToast]
  );

  const handleTestAlert = async () => {
    if (electron) {
      await electron.triggerTestAlert();
      return;
    }
    const sample: Reminder = {
      id: `test-${Date.now()}`,
      title: 'Teste de alerta com megafone',
      notes: 'É assim que o Lembretes Rápidos avisa em primeiro plano acima das outras janelas no Windows.',
      scheduledAt: new Date().toISOString(),
      repeat: 'none',
      priority: 'high',
      status: 'alerted',
      soundEnabled: appState.settings.soundEnabled,
      snoozeCount: 0,
      lastTriggeredAt: new Date().toISOString(),
      triggeredKey: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isTest: true,
      queuedAt: new Date().toISOString(),
    };
    setPreviewAlertQueue((prev) => [sample, ...prev]);
  };

  const handleSimulateRebootRecovery = () => {
    const recovered: Reminder = {
      id: `recovered-${Date.now()}`,
      title: 'Pagar fatura de energia',
      notes: 'Horário previsto enquanto o computador estava desligado. Recuperado automaticamente na inicialização.',
      scheduledAt: new Date(Date.now() - 42 * 60 * 1000).toISOString(),
      repeat: 'none',
      priority: 'high',
      status: 'alerted',
      soundEnabled: appState.settings.soundEnabled,
      snoozeCount: 0,
      lastTriggeredAt: new Date().toISOString(),
      triggeredKey: null,
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: new Date().toISOString(),
      recoveredAfterRestart: true,
      isTest: true,
      queuedAt: new Date().toISOString(),
    };
    setPreviewAlertQueue((prev) => [recovered, ...prev]);
  };

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    if (electron) {
      await electron.updateSettings(patch);
      return;
    }
    commitLocalState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  };

  const handleExportBackup = async () => {
    if (electron) {
      const res = await electron.exportBackup();
      if (!res.canceled) showToast('Backup exportado com sucesso.');
      return;
    }
    const blob = new Blob([JSON.stringify(appState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lembretes-rapidos-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup JSON baixado.');
  };

  const handleImportBackup = async () => {
    if (electron) {
      const res = await electron.importBackup();
      if (!res.canceled && res.state) {
        setAppState(res.state);
        showToast('Backup restaurado com sucesso.');
      }
      return;
    }
    fileInputRef.current?.click();
  };

  const handleLocalFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<AppState>;
        if (!Array.isArray(parsed.reminders)) throw new Error('inválido');
        commitLocalState((prev) => ({
          ...prev,
          reminders: parsed.reminders || [],
          settings: { ...prev.settings, ...(parsed.settings || {}) },
          alertHistory: Array.isArray(parsed.alertHistory) ? parsed.alertHistory : prev.alertHistory,
        }));
        showToast('Backup importado com sucesso.');
      } catch {
        showToast('Arquivo de backup inválido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleQuitOrHide = () => {
    if (electron) {
      electron.quitApp();
      return;
    }
    showToast('No Windows, o ícone permanece na bandeja até você clicar em Sair.');
  };

  // Métricas e listas filtradas
  const counts = useMemo(() => {
    const ativos = appState.reminders.filter((r) => r.status === 'pending' || r.status === 'snoozed').length;
    const atrasados = appState.reminders.filter(
      (r) =>
        r.status === 'alerted' ||
        ((r.status === 'pending' || r.status === 'snoozed') && new Date(r.scheduledAt).getTime() <= nowMs)
    ).length;
    const concluidos = appState.reminders.filter((r) => r.status === 'completed' || r.status === 'dismissed').length;
    return { ativos, atrasados, concluidos, historico: appState.alertHistory.length };
  }, [appState.reminders, appState.alertHistory.length, nowMs]);

  const nextUpcoming = useMemo(() => {
    return appState.reminders
      .filter((r) => (r.status === 'pending' || r.status === 'snoozed') && new Date(r.scheduledAt).getTime() > nowMs)
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())[0] || null;
  }, [appState.reminders, nowMs]);

  const filteredReminders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appState.reminders
      .filter((r) => {
        if (filterTab === 'ativos') {
          return r.status === 'pending' || r.status === 'snoozed';
        }
        if (filterTab === 'atrasados') {
          return (
            r.status === 'alerted' ||
            ((r.status === 'pending' || r.status === 'snoozed') && new Date(r.scheduledAt).getTime() <= nowMs)
          );
        }
        if (filterTab === 'concluidos') {
          return r.status === 'completed' || r.status === 'dismissed';
        }
        return false;
      })
      .filter((r) => {
        if (!q) return true;
        return r.title.toLowerCase().includes(q) || (r.notes || '').toLowerCase().includes(q);
      })
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());
  }, [appState.reminders, filterTab, searchQuery, nowMs]);

  const navItems: Array<{ id: ActiveSection; label: string; icon: typeof BellRing }> = [
    { id: 'lembretes', label: 'Lembretes', icon: BellRing },
    { id: 'identidade', label: 'Identidade e ícones', icon: Sparkles },
    { id: 'bandeja', label: 'Bandeja e sistema', icon: Layers },
    { id: 'compilacao', label: 'Compilar .exe', icon: Package },
  ];

  const sectionMeta: Record<ActiveSection, { title: string; subtitle: string }> = {
    lembretes: {
      title: 'Painel de lembretes',
      subtitle: 'Agendamento confiável com proteção contra duplicidade e alerta em primeiro plano com som.',
    },
    identidade: {
      title: 'Identidade visual e ícones',
      subtitle: 'Megafone azul oficial pronto em ICO multi-resolução, PNG e SVG para Windows.',
    },
    bandeja: {
      title: 'Bandeja do sistema e persistência',
      subtitle: 'Controle de segundo plano, inicialização automática com o Windows e backup local.',
    },
    compilacao: {
      title: 'Compilação Windows (.exe)',
      subtitle: 'Projeto Electron + Electron Builder configurado para gerar o instalador NSIS com ícone próprio.',
    },
  };

  const liveClock = new Date(nowMs).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const statCards = [
    {
      label: 'Agendados',
      value: counts.ativos,
      icon: Clock,
      iconClass: 'bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm shadow-blue-600/25',
      valueClass: 'text-slate-900',
      onClick: () => setFilterTab('ativos'),
    },
    {
      label: 'Em alerta',
      value: counts.atrasados,
      icon: Flame,
      iconClass: 'bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/25',
      valueClass: 'text-amber-600',
      onClick: () => setFilterTab('atrasados'),
    },
    {
      label: 'Concluídos',
      value: counts.concluidos,
      icon: CheckCircle2,
      iconClass: 'bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-sm shadow-emerald-500/25',
      valueClass: 'text-emerald-600',
      onClick: () => setFilterTab('concluidos'),
    },
    {
      label: 'Disparados',
      value: counts.historico,
      icon: History,
      iconClass: 'bg-gradient-to-br from-cyan-500 to-sky-600 text-white shadow-sm shadow-cyan-500/25',
      valueClass: 'text-sky-700',
      onClick: () => setFilterTab('historico'),
    },
  ];

  return (
    <div className="app-canvas min-h-screen text-slate-900">
      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleLocalFileChange}
      />

      <div className="flex min-h-screen">
        {/* Barra lateral tecnológica azul-marinho */}
        <aside className="sidebar-shell hidden w-64 shrink-0 flex-col text-white lg:flex">
          <div className="flex items-center gap-3 px-5 py-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-lg shadow-cyan-500/20">
              <MegaphoneLogo size={28} withTile={false} />
            </div>
            <span className="font-display text-[17px] font-bold tracking-tight whitespace-nowrap text-white">
              Lembretes Rápidos
            </span>
          </div>

          <nav className="mt-3 flex-1 space-y-1.5 px-3" aria-label="Navegação principal">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-all ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-md shadow-blue-950/40'
                      : 'text-sky-100/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-white' : 'text-sky-300/80'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-white/10 p-4">
            <button
              type="button"
              onClick={handleTestAlert}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/35 bg-white/10 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap text-cyan-100 backdrop-blur-sm transition-all hover:bg-white/15 hover:text-white"
            >
              <BellRing className="h-3.5 w-3.5 text-cyan-300" />
              Testar alerta agora
            </button>
          </div>
        </aside>

        {/* Área principal */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Topo translúcido moderno */}
          <header className="sticky top-0 z-20 flex items-center justify-between gap-6 border-b border-blue-100/80 bg-white/80 px-5 py-3.5 backdrop-blur-md lg:px-8">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex items-center gap-2.5 lg:hidden">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white shadow-sm ring-1 ring-blue-100">
                  <MegaphoneLogo size={22} withTile={false} />
                </div>
                <span className="font-display text-base font-bold whitespace-nowrap text-slate-900">
                  Lembretes Rápidos
                </span>
              </div>
              <div className="hidden lg:block min-w-0">
                <h1 className="font-display text-xl font-bold tracking-tight text-slate-900 truncate">
                  {sectionMeta[activeSection].title}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingReminder(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-sm font-semibold whitespace-nowrap text-white shadow-md shadow-blue-600/20 transition-all hover:-translate-y-0.5 hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <Plus className="h-4 w-4" />
                Novo lembrete
              </button>
            </div>
          </header>

          {/* Navegação móvel */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-blue-100 bg-white/90 px-4 py-2 lg:hidden">
            {navItems.map((item) => {
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-xs'
                      : 'text-slate-600 hover:bg-blue-50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <main className="mx-auto w-full max-w-[1180px] flex-1 px-5 py-6 lg:px-8 lg:py-8">
            {activeSection !== 'lembretes' && (
              <p className="mb-6 text-sm text-slate-600">{sectionMeta[activeSection].subtitle}</p>
            )}

            {activeSection === 'lembretes' && (
              <div className="space-y-6">
                {/* Banner de destaque moderno com relógio ao vivo e próximo lembrete */}
                <section className="hero-banner-gradient overflow-hidden rounded-2xl p-6 text-white shadow-lg shadow-blue-900/15 lg:p-7">
                  <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="hidden h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white shadow-lg sm:flex">
                        <MegaphoneLogo size={40} withTile={false} />
                      </div>
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-medium text-cyan-200 tabular-nums">
                          {liveClock}
                        </div>
                        <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
                          {nextUpcoming ? nextUpcoming.title : 'Tudo em dia por aqui'}
                        </h2>
                        <p className="mt-1 text-sm text-sky-100">
                          {nextUpcoming
                            ? `Próximo alerta ${formatCountdown(nextUpcoming.scheduledAt, nowMs)} · ${formatSchedule(nextUpcoming.scheduledAt)}`
                            : 'Adicione um lembrete rápido ou teste o aviso em primeiro plano.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReminder(null);
                          setModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-blue-800 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-sky-50"
                      >
                        <Plus className="h-4 w-4" />
                        Criar lembrete
                      </button>
                      <button
                        type="button"
                        onClick={handleTestAlert}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white backdrop-blur-sm transition-colors hover:bg-white/25"
                      >
                        <BellRing className="h-4 w-4" />
                        Testar alerta
                      </button>
                    </div>
                  </div>
                </section>

                {/* Cartões coloridos de resumo */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  {statCards.map((stat) => {
                    const Icon = stat.icon;
                    return (
                      <button
                        key={stat.label}
                        type="button"
                        onClick={stat.onClick}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
                      >
                        <div>
                          <div className="text-xs font-medium text-slate-500">{stat.label}</div>
                          <div className={`mt-1 font-display text-3xl font-bold tabular-nums ${stat.valueClass}`}>
                            {stat.value}
                          </div>
                        </div>
                        <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.iconClass}`}>
                          <Icon className="h-5 w-5" />
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Barra de filtros e busca */}
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-white p-1 shadow-xs">
                    {(
                      [
                        { id: 'ativos', label: `Ativos (${counts.ativos})` },
                        { id: 'atrasados', label: `Alertas (${counts.atrasados})` },
                        { id: 'concluidos', label: `Concluídos (${counts.concluidos})` },
                        { id: 'historico', label: `Histórico (${counts.historico})` },
                      ] as Array<{ id: FilterTab; label: string }>
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setFilterTab(tab.id)}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-all tabular-nums ${
                          filterTab === tab.id
                            ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-xs'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {filterTab !== 'historico' && (
                    <div className="relative w-full sm:w-72">
                      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-blue-500" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar lembretes..."
                        className="w-full rounded-xl border border-slate-200/80 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 shadow-xs outline-none transition-all placeholder:text-slate-400 focus:border-blue-500 focus:ring-3 focus:ring-blue-500/15"
                      />
                    </div>
                  )}
                </div>

                {/* Lista moderna de lembretes ou histórico */}
                <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
                  {filterTab === 'historico' ? (
                    appState.alertHistory.length === 0 ? (
                      <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-cyan-50">
                          <MegaphoneLogo size={42} withTile={false} />
                        </div>
                        <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                          Nenhum disparo registrado ainda
                        </h3>
                        <p className="mt-1 max-w-sm text-xs text-slate-500">
                          Cada alerta gera uma chave única persistida em disco para evitar notificações duplicadas.
                        </p>
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-100">
                        {appState.alertHistory.map((item) => (
                          <div
                            key={item.triggerKey}
                            className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-blue-50/35 sm:flex-row sm:items-center"
                          >
                            <div className="flex items-center gap-3.5 min-w-0">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-700">
                                <History className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-slate-900">{item.title}</div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                  <span className="font-mono tabular-nums">
                                    Disparado em {formatSchedule(item.firedAt)}
                                  </span>
                                  {item.recoveredAfterRestart && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-semibold text-amber-600">Recuperado após reinício</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-slate-400 truncate max-w-[220px]">
                              {item.triggerKey}
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  ) : filteredReminders.length === 0 ? (
                    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-50 to-cyan-50">
                        <MegaphoneLogo size={42} withTile={false} />
                      </div>
                      <h3 className="mt-4 font-display text-base font-bold text-slate-900">
                        {searchQuery.trim()
                          ? 'Nenhum lembrete encontrado para esta busca'
                          : filterTab === 'atrasados'
                          ? 'Nenhum alerta pendente no momento'
                          : filterTab === 'concluidos'
                          ? 'Nenhum lembrete concluído ainda'
                          : 'Você ainda não tem lembretes agendados'}
                      </h3>
                      <p className="mt-1 max-w-sm text-xs text-slate-500">
                        Crie um lembrete rápido com horário exato ou use o atalho de 10 segundos para ver o alerta em ação.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReminder(null);
                          setModalOpen(true);
                        }}
                        className="mt-5 inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-sm transition-all hover:brightness-105"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Criar primeiro lembrete
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {filteredReminders.map((rem) => {
                        const isOverdue =
                          rem.status === 'alerted' ||
                          ((rem.status === 'pending' || rem.status === 'snoozed') &&
                            new Date(rem.scheduledAt).getTime() <= nowMs);
                        const isDone = rem.status === 'completed' || rem.status === 'dismissed';

                        const leadingTileClass = isDone
                          ? 'bg-emerald-50 text-emerald-600'
                          : isOverdue
                          ? 'bg-amber-50 text-amber-600'
                          : rem.priority === 'high'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-blue-50 text-blue-600';

                        return (
                          <div
                            key={rem.id}
                            className="flex flex-col justify-between gap-4 px-5 py-4 transition-colors hover:bg-blue-50/35 sm:flex-row sm:items-center"
                          >
                            <div className="flex items-start gap-3.5 min-w-0 flex-1">
                              <div className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${leadingTileClass}`}>
                                {isDone ? (
                                  <CheckCircle2 className="h-5 w-5" />
                                ) : isOverdue ? (
                                  <BellRing className="h-5 w-5" />
                                ) : rem.priority === 'high' ? (
                                  <Flame className="h-5 w-5" />
                                ) : (
                                  <Clock className="h-5 w-5" />
                                )}
                              </div>

                              <div className="min-w-0 flex-1">
                                <div
                                  className={`text-sm font-semibold ${
                                    isDone ? 'text-slate-400 line-through' : 'text-slate-900'
                                  }`}
                                >
                                  {rem.title}
                                </div>
                                {rem.notes && (
                                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">{rem.notes}</p>
                                )}
                                <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                                  <span className="font-mono font-medium tabular-nums text-slate-700">
                                    {formatSchedule(rem.scheduledAt)}
                                  </span>
                                  {!isDone && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span
                                        className={`font-mono font-semibold tabular-nums ${
                                          isOverdue ? 'text-amber-600' : 'text-cyan-700'
                                        }`}
                                      >
                                        {formatCountdown(rem.scheduledAt, nowMs)}
                                      </span>
                                    </>
                                  )}
                                  <span aria-hidden="true">·</span>
                                  <span>{REPEAT_LABELS[rem.repeat]}</span>
                                  {rem.priority === 'high' && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-semibold text-rose-600">Prioridade alta</span>
                                    </>
                                  )}
                                  {rem.snoozeCount > 0 && !isDone && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="tabular-nums">Adiado {rem.snoozeCount}×</span>
                                    </>
                                  )}
                                  {isDone && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-semibold text-emerald-600">
                                        {rem.status === 'completed' ? 'Concluído' : 'Dispensado'}
                                      </span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {!isDone && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleReminderAction(rem.id, 'complete')}
                                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-emerald-700 transition-colors hover:bg-emerald-100"
                                    title="Marcar como concluído"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    Concluir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleReminderAction(rem.id, 'snooze', 10)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-semibold whitespace-nowrap text-blue-700 transition-colors hover:bg-blue-100"
                                    title="Adiar por 10 minutos"
                                  >
                                    <Clock className="h-3.5 w-3.5" />
                                    +10m
                                  </button>
                                </>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingReminder(rem);
                                  setModalOpen(true);
                                }}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-700"
                                title="Editar lembrete"
                                aria-label="Editar lembrete"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteReminder(rem.id)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                                title="Excluir lembrete"
                                aria-label="Excluir lembrete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {activeSection === 'identidade' && <IdentityView />}

            {activeSection === 'bandeja' && (
              <TraySystemView
                settings={appState.settings}
                storagePath={appState.storagePath || '%APPDATA%\\Lembretes Rápidos\\lembretes-data.json'}
                isElectron={isElectron}
                onUpdateSettings={handleUpdateSettings}
                onOpenNewReminder={() => {
                  setEditingReminder(null);
                  setModalOpen(true);
                }}
                onTestAlert={handleTestAlert}
                onSimulateRebootRecovery={handleSimulateRebootRecovery}
                onOpenDataFolder={() => electron?.openDataFolder()}
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onQuitApp={handleQuitOrHide}
                onGoToReminders={() => setActiveSection('lembretes')}
              />
            )}

            {activeSection === 'compilacao' && <BuildGuideView />}
          </main>
        </div>
      </div>

      <ReminderModal
        open={modalOpen}
        editingReminder={editingReminder}
        onClose={() => {
          setModalOpen(false);
          setEditingReminder(null);
        }}
        onSave={handleSaveReminder}
      />

      {!isElectron && previewAlertQueue.length > 0 && (
        <AlertWindowView
          queue={previewAlertQueue}
          soundEnabled={appState.settings.soundEnabled}
          soundType={appState.settings.alertSoundType}
          soundVolume={appState.settings.soundVolume}
          onAction={handleReminderAction}
        />
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-[#0B132B] px-4 py-2.5 text-xs font-semibold whitespace-nowrap text-cyan-100 shadow-xl ring-1 ring-white/10"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
