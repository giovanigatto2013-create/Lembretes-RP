import { useEffect, useState, type FormEvent } from 'react';
import { Volume2, X } from 'lucide-react';
import type { Reminder, ReminderInput, ReminderPriority, RepeatRule } from '../types';
import { MegaphoneLogo } from './MegaphoneLogo';

interface ReminderModalProps {
  open: boolean;
  editingReminder: Reminder | null;
  onClose: () => void;
  onSave: (input: ReminderInput, editingId?: string) => void;
}

function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(
    date.getMinutes()
  )}`;
}

export function ReminderModal({ open, editingReminder, onClose, onSave }: ReminderModalProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dateTimeLocal, setDateTimeLocal] = useState('');
  const [quickSecondsOffset, setQuickSecondsOffset] = useState<number | null>(null);
  const [repeat, setRepeat] = useState<RepeatRule>('none');
  const [priority, setPriority] = useState<ReminderPriority>('normal');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setQuickSecondsOffset(null);
    if (editingReminder) {
      setTitle(editingReminder.title);
      setNotes(editingReminder.notes || '');
      setDateTimeLocal(toLocalInputValue(new Date(editingReminder.scheduledAt)));
      setRepeat(editingReminder.repeat);
      setPriority(editingReminder.priority);
      setSoundEnabled(editingReminder.soundEnabled !== false);
    } else {
      const next = new Date(Date.now() + 15 * 60 * 1000);
      setTitle('');
      setNotes('');
      setDateTimeLocal(toLocalInputValue(next));
      setRepeat('none');
      setPriority('normal');
      setSoundEnabled(true);
    }
  }, [open, editingReminder]);

  if (!open) return null;

  const applyPreset = (offsetSeconds: number, labelDate?: Date) => {
    if (labelDate) {
      setQuickSecondsOffset(null);
      setDateTimeLocal(toLocalInputValue(labelDate));
      return;
    }
    if (offsetSeconds < 60) {
      setQuickSecondsOffset(offsetSeconds);
      setDateTimeLocal(toLocalInputValue(new Date(Date.now() + offsetSeconds * 1000)));
    } else {
      setQuickSecondsOffset(null);
      setDateTimeLocal(toLocalInputValue(new Date(Date.now() + offsetSeconds * 1000)));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Digite um título para o lembrete.');
      return;
    }

    let scheduledIso: string;
    if (quickSecondsOffset !== null) {
      scheduledIso = new Date(Date.now() + quickSecondsOffset * 1000).toISOString();
    } else {
      const parsed = new Date(dateTimeLocal);
      if (Number.isNaN(parsed.getTime())) {
        setError('Informe uma data e horário válidos.');
        return;
      }
      scheduledIso = parsed.toISOString();
    }

    onSave(
      {
        title: cleanTitle,
        notes: notes.trim(),
        scheduledAt: scheduledIso,
        repeat,
        priority,
        soundEnabled,
      },
      editingReminder?.id
    );
    onClose();
  };

  const tomorrow9 = new Date();
  tomorrow9.setDate(tomorrow9.getDate() + 1);
  tomorrow9.setHours(9, 0, 0, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reminder-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-alert-in w-full max-w-lg overflow-hidden rounded-2xl border border-blue-200/60 bg-white shadow-[0_30px_70px_-15px_rgba(11,19,43,0.45)]">
        <div className="hero-banner-gradient flex items-center justify-between px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/95 shadow-sm">
              <MegaphoneLogo size={24} withTile={false} />
            </div>
            <h2 id="reminder-modal-title" className="font-display text-lg font-bold tracking-tight">
              {editingReminder ? 'Editar lembrete' : 'Novo lembrete'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-white/85 transition-colors hover:bg-white/20 hover:text-white"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 p-6">
          <div>
            <label htmlFor="rem-title" className="mb-1.5 block text-sm font-semibold text-slate-800">
              O que você precisa lembrar?
            </label>
            <input
              id="rem-title"
              type="text"
              autoFocus
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ex.: Enviar contrato assinado para o cliente"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-3 focus:ring-blue-500/15"
            />
            {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
          </div>

          <div>
            <label htmlFor="rem-notes" className="mb-1.5 block text-sm font-semibold text-slate-800">
              Observações (opcional)
            </label>
            <textarea
              id="rem-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Detalhes adicionais que aparecerão no alerta"
              className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-all placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-3 focus:ring-blue-500/15"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label htmlFor="rem-date" className="text-sm font-semibold text-slate-800">
                Data e horário
              </label>
              {quickSecondsOffset !== null && (
                <span className="font-mono text-xs font-semibold text-cyan-700 tabular-nums">
                  Dispara em {quickSecondsOffset}s
                </span>
              )}
            </div>
            <input
              id="rem-date"
              type="datetime-local"
              value={dateTimeLocal}
              onChange={(e) => {
                setQuickSecondsOffset(null);
                setDateTimeLocal(e.target.value);
              }}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-2.5 font-mono text-sm text-slate-900 tabular-nums outline-none transition-all focus:border-blue-500 focus:bg-white focus:ring-3 focus:ring-blue-500/15"
            />
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset(10)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${
                  quickSecondsOffset === 10
                    ? 'bg-gradient-to-r from-blue-600 to-cyan-500 text-white shadow-sm'
                    : 'bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                }`}
              >
                Em 10 seg (teste)
              </button>
              <button
                type="button"
                onClick={() => applyPreset(5 * 60)}
                className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-blue-800 transition-colors hover:bg-blue-100"
              >
                +5 min
              </button>
              <button
                type="button"
                onClick={() => applyPreset(30 * 60)}
                className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-blue-800 transition-colors hover:bg-blue-100"
              >
                +30 min
              </button>
              <button
                type="button"
                onClick={() => applyPreset(60 * 60)}
                className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-blue-800 transition-colors hover:bg-blue-100"
              >
                +1 hora
              </button>
              <button
                type="button"
                onClick={() => applyPreset(0, tomorrow9)}
                className="rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-indigo-800 transition-colors hover:bg-indigo-100"
              >
                Amanhã 09:00
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="rem-repeat" className="mb-1.5 block text-sm font-semibold text-slate-800">
                Repetição
              </label>
              <select
                id="rem-repeat"
                value={repeat}
                onChange={(e) => setRepeat(e.target.value as RepeatRule)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/60 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white focus:ring-3 focus:ring-blue-500/15"
              >
                <option value="none">Não repetir</option>
                <option value="daily">Todos os dias</option>
                <option value="weekdays">Dias úteis (seg–sex)</option>
                <option value="weekly">Semanalmente</option>
              </select>
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-semibold text-slate-800">Prioridade</span>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setPriority('normal')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    priority === 'normal'
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => setPriority('high')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    priority === 'high'
                      ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Alta
                </button>
              </div>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={soundEnabled}
            onClick={() => setSoundEnabled((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-left transition-colors hover:bg-blue-50/50"
          >
            <div className="flex items-center gap-2.5">
              <Volume2 className={`h-4 w-4 ${soundEnabled ? 'text-blue-600' : 'text-slate-400'}`} />
              <span className="text-sm font-medium text-slate-800">Reproduzir som ao alertar</span>
            </div>
            <span
              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                soundEnabled ? 'bg-blue-600' : 'bg-slate-300'
              }`}
            >
              <span
                className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                  soundEnabled ? 'translate-x-4.5' : 'translate-x-1'
                }`}
              />
            </span>
          </button>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-5 py-2 text-sm font-semibold whitespace-nowrap text-white shadow-md shadow-blue-600/25 transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
            >
              {editingReminder ? 'Salvar alterações' : 'Agendar lembrete'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
