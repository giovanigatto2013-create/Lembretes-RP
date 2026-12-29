import { useEffect, useRef } from 'react';
import { Check, Clock, Volume2, X } from 'lucide-react';
import type { AlertSoundType, Reminder } from '../types';
import { playAlertSound } from '../lib/sound';
import { MegaphoneLogo } from './MegaphoneLogo';

interface AlertWindowViewProps {
  queue: Reminder[];
  soundEnabled: boolean;
  soundType: AlertSoundType;
  soundVolume: number;
  standalone?: boolean;
  onAction: (id: string, action: 'complete' | 'snooze' | 'dismiss', minutes?: number) => void;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '--:--';
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Janela de alerta em primeiro plano.
 * Usada tanto no BrowserWindow frameless alwaysOnTop do Electron (?view=alert)
 * quanto como sobreposição interativa no preview web.
 */
export function AlertWindowView({
  queue,
  soundEnabled,
  soundType,
  soundVolume,
  standalone = false,
  onAction,
}: AlertWindowViewProps) {
  const current = queue[0];
  const playedIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!current) return;
    const playKey = `${current.id}-${current.queuedAt || current.scheduledAt}`;
    if (playedIdsRef.current.has(playKey)) return;
    playedIdsRef.current.add(playKey);

    if (soundEnabled && current.soundEnabled !== false) {
      playAlertSound(soundType, soundVolume);
    }
  }, [current, soundEnabled, soundType, soundVolume]);

  if (!current) {
    if (standalone) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#EEF3FC] p-6 text-center">
          <MegaphoneLogo size={52} />
          <p className="mt-3 text-sm font-semibold text-slate-800">Nenhum alerta pendente</p>
        </div>
      );
    }
    return null;
  }

  const card = (
    <div
      className={`flex flex-col justify-between overflow-hidden bg-white ${
        standalone
          ? 'h-screen w-screen'
          : 'animate-alert-in w-full max-w-[438px] rounded-2xl border border-blue-200/80 shadow-[0_24px_60px_-15px_rgba(15,30,74,0.38)]'
      }`}
      role="alertdialog"
      aria-labelledby="alert-title"
      aria-live="assertive"
    >
      {/* Barra superior elétrica (arrastável no Electron) */}
      <div
        className="hero-banner-gradient flex items-center justify-between px-4 py-3 text-white"
        style={standalone ? ({ WebkitAppRegion: 'drag' } as React.CSSProperties) : undefined}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/95 shadow-sm">
            <MegaphoneLogo size={24} withTile={false} />
          </div>
          <div className="flex items-center gap-2 text-xs truncate">
            <span className="font-display font-bold tracking-tight text-white">Lembretes Rápidos</span>
            <span aria-hidden="true" className="text-sky-200/80">·</span>
            <span className="font-mono font-medium tabular-nums text-sky-100">{formatTime(current.scheduledAt)}</span>
            {queue.length > 1 && (
              <>
                <span aria-hidden="true" className="text-sky-200/80">·</span>
                <span className="tabular-nums text-cyan-100">1 de {queue.length}</span>
              </>
            )}
          </div>
        </div>
        <div
          className="flex items-center gap-1 shrink-0"
          style={standalone ? ({ WebkitAppRegion: 'no-drag' } as React.CSSProperties) : undefined}
        >
          <button
            type="button"
            onClick={() => playAlertSound(soundType, soundVolume)}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/20 hover:text-white"
            title="Ouvir som novamente"
            aria-label="Ouvir som novamente"
          >
            <Volume2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onAction(current.id, 'dismiss')}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-white/90 transition-colors hover:bg-white/20 hover:text-white"
            title="Dispensar"
            aria-label="Dispensar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Corpo do lembrete */}
      <div className="flex-1 bg-gradient-to-b from-blue-50/35 to-white px-5 py-4">
        {(current.recoveredAfterRestart || current.isTest || current.priority === 'high') && (
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold">
            {current.isTest && <span className="text-cyan-700">Teste de alerta</span>}
            {current.recoveredAfterRestart && (
              <span className="text-amber-600">Recuperado após reinicialização</span>
            )}
            {current.priority === 'high' && !current.isTest && (
              <span className="text-rose-600">Prioridade alta</span>
            )}
          </div>
        )}
        <h3 id="alert-title" className="font-display text-lg font-bold leading-snug text-slate-900">
          {current.title}
        </h3>
        {current.notes && (
          <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed text-slate-600">{current.notes}</p>
        )}
      </div>

      {/* Botões de ação */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onAction(current.id, 'complete')}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 px-4 py-2 text-xs font-semibold whitespace-nowrap text-white shadow-sm shadow-emerald-600/25 transition-all hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <Check className="h-3.5 w-3.5" />
            Concluir
          </button>

          <div className="flex items-center gap-1.5">
            <Clock className="mr-0.5 h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
            <button
              type="button"
              onClick={() => onAction(current.id, 'snooze', 5)}
              className="rounded-lg border border-blue-200/80 bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-blue-700 transition-colors hover:bg-blue-50"
            >
              5 min
            </button>
            <button
              type="button"
              onClick={() => onAction(current.id, 'snooze', 15)}
              className="rounded-lg border border-blue-200/80 bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-blue-700 transition-colors hover:bg-blue-50"
            >
              15 min
            </button>
            <button
              type="button"
              onClick={() => onAction(current.id, 'snooze', 60)}
              className="rounded-lg border border-blue-200/80 bg-white px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap text-blue-700 transition-colors hover:bg-blue-50"
            >
              1 h
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  if (standalone) {
    return card;
  }

  return (
    <div className="fixed right-5 bottom-5 z-50 w-[calc(100vw-2.5rem)] max-w-[438px]">
      {card}
    </div>
  );
}
