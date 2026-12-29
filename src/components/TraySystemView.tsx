import { FolderOpen, Upload, Download, Volume2, RotateCcw, BellRing, Power, ShieldCheck, Layers } from 'lucide-react';
import type { AlertSoundType, AppSettings } from '../types';
import { playAlertSound } from '../lib/sound';
import { MegaphoneLogo } from './MegaphoneLogo';

interface TraySystemViewProps {
  settings: AppSettings;
  storagePath: string;
  isElectron: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenNewReminder: () => void;
  onTestAlert: () => void;
  onSimulateRebootRecovery: () => void;
  onOpenDataFolder: () => void;
  onExportBackup: () => void;
  onImportBackup: () => void;
  onQuitApp: () => void;
  onGoToReminders: () => void;
}

const SOUND_OPTIONS: Array<{ id: AlertSoundType; label: string; desc: string }> = [
  { id: 'chime', label: 'Acorde suave', desc: 'Fluido e atual' },
  { id: 'bell', label: 'Sino nítido', desc: 'Claro e direto' },
  { id: 'pulse', label: 'Pulso ativo', desc: 'Alta atenção' },
];

export function TraySystemView({
  settings,
  storagePath,
  isElectron,
  onUpdateSettings,
  onOpenNewReminder,
  onTestAlert,
  onSimulateRebootRecovery,
  onOpenDataFolder,
  onExportBackup,
  onImportBackup,
  onQuitApp,
  onGoToReminders,
}: TraySystemViewProps) {
  const switchRow = (
    key: keyof AppSettings,
    title: string,
    description: string,
    checked: boolean,
    accentClass: string,
    iconBg: string,
    icon: React.ReactNode
  ) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onUpdateSettings({ [key]: !checked })}
      className="flex w-full items-center justify-between gap-4 py-4 text-left transition-colors hover:opacity-95"
    >
      <div className="flex items-start gap-3.5 min-w-0">
        <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900">{title}</div>
          <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{description}</p>
        </div>
      </div>
      <span
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? accentClass : 'bg-slate-200'
        }`}
      >
        <span
          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-5.5' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Configurações de comportamento Windows */}
      <div className="space-y-6 lg:col-span-7">
        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">Comportamento no Windows</h2>
          <p className="mt-1 text-sm text-slate-600">
            Execução em segundo plano, inicialização automática e recuperação após reinicialização.
          </p>

          <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100">
            {switchRow(
              'autoStart',
              'Iniciar automaticamente com o Windows',
              'Registra o aplicativo no login do usuário via app.setLoginItemSettings com o argumento --hidden.',
              settings.autoStart,
              'bg-gradient-to-r from-blue-600 to-cyan-500',
              'bg-blue-50 text-blue-600',
              <Power className="h-4 w-4" />
            )}
            {switchRow(
              'startMinimized',
              'Iniciar recolhido na bandeja do sistema',
              'Mantém o agendador ativo discretamente ao ligar o computador sem abrir a janela principal.',
              settings.startMinimized,
              'bg-gradient-to-r from-cyan-600 to-teal-500',
              'bg-cyan-50 text-cyan-700',
              <Layers className="h-4 w-4" />
            )}
            {switchRow(
              'closeToTray',
              'Manter ativo ao fechar a janela principal',
              'Ao clicar no X, oculta a janela para a bandeja do Windows para continuar disparando os lembretes.',
              settings.closeToTray,
              'bg-gradient-to-r from-indigo-600 to-blue-500',
              'bg-indigo-50 text-indigo-600',
              <BellRing className="h-4 w-4" />
            )}
            {switchRow(
              'recoverMissedOnStartup',
              'Recuperar lembretes perdidos após reinicialização',
              'Exibe em primeiro plano lembretes cujo horário passou enquanto o computador estava desligado.',
              settings.recoverMissedOnStartup,
              'bg-gradient-to-r from-emerald-600 to-teal-500',
              'bg-emerald-50 text-emerald-600',
              <ShieldCheck className="h-4 w-4" />
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">Som e alertas em primeiro plano</h2>
              <p className="mt-1 text-sm text-slate-600">
                Escolha o toque reproduzido acima dos outros programas no Windows.
              </p>
            </div>
            <button
              type="button"
              onClick={() => playAlertSound(settings.alertSoundType, settings.soundVolume)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-white shadow-sm transition-all hover:brightness-105"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Ouvir toque
            </button>
          </div>

          <div className="mt-5 space-y-5 border-t border-slate-100 pt-5">
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className="flex w-full items-center justify-between gap-4 text-left"
            >
              <span className="text-sm font-semibold text-slate-900">Ativar som nos alertas</span>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  settings.soundEnabled ? 'bg-blue-600' : 'bg-slate-200'
                }`}
              >
                <span
                  className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
                    settings.soundEnabled ? 'translate-x-5.5' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SOUND_OPTIONS.map((opt) => {
                const active = settings.alertSoundType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ alertSoundType: opt.id });
                      playAlertSound(opt.id, settings.soundVolume);
                    }}
                    className={`rounded-xl border p-3.5 text-left transition-all ${
                      active
                        ? 'border-blue-500 bg-gradient-to-br from-blue-50 to-cyan-50 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-blue-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className={`text-xs font-bold ${active ? 'text-blue-800' : 'text-slate-900'}`}>
                      {opt.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500">{opt.desc}</div>
                  </button>
                );
              })}
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700">
                <label htmlFor="sound-volume">Volume do alerta</label>
                <span className="font-mono tabular-nums text-blue-700">
                  {Math.round(settings.soundVolume * 100)}%
                </span>
              </div>
              <input
                id="sound-volume"
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={settings.soundVolume}
                onChange={(e) => onUpdateSettings({ soundVolume: Number(e.target.value) })}
                className="w-full accent-blue-600"
              />
            </div>
          </div>
        </section>
      </div>

      {/* Prévia funcional da Bandeja do Windows + Persistência */}
      <div className="space-y-6 lg:col-span-5">
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs">
          <div className="p-6 pb-4">
            <h2 className="font-display text-base font-bold text-slate-900">Menu da bandeja do sistema</h2>
            <p className="mt-1 text-sm text-slate-600">
              Prévia interativa do menu nativo de <span className="font-mono text-xs text-blue-700">electron/main.cjs</span>.
            </p>
          </div>

          <div className="bg-gradient-to-br from-[#0B132B] via-[#132554] to-[#0E3B5E] p-5">
            <div className="ml-auto w-full max-w-[260px] overflow-hidden rounded-xl border border-white/15 bg-slate-900/85 shadow-2xl backdrop-blur-md">
              <div className="py-1.5 text-sm text-slate-100">
                <button
                  type="button"
                  onClick={onGoToReminders}
                  className="flex w-full items-center justify-between px-4 py-2 text-left transition-colors hover:bg-blue-500/25"
                >
                  <span>Abrir</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenNewReminder}
                  className="flex w-full items-center justify-between px-4 py-2 text-left transition-colors hover:bg-blue-500/25"
                >
                  <span>Novo lembrete</span>
                </button>
                <div className="my-1 border-t border-white/10" />
                <button
                  type="button"
                  onClick={onTestAlert}
                  className="flex w-full items-center justify-between px-4 py-2 text-left text-cyan-200 transition-colors hover:bg-cyan-500/20"
                >
                  <span>Testar alerta</span>
                </button>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ autoStart: !settings.autoStart })}
                  className="flex w-full items-center justify-between px-4 py-2 text-left transition-colors hover:bg-blue-500/25"
                >
                  <span>Iniciar com o Windows</span>
                  <span className={`font-mono text-xs font-semibold ${settings.autoStart ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {settings.autoStart ? 'Ativo' : 'Off'}
                  </span>
                </button>
                <div className="my-1 border-t border-white/10" />
                <button
                  type="button"
                  onClick={onQuitApp}
                  className="flex w-full items-center justify-between px-4 py-2 text-left text-rose-300 transition-colors hover:bg-rose-500/20"
                >
                  <span>Sair</span>
                </button>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-end gap-3 rounded-lg bg-slate-950/75 px-3 py-2 text-slate-200">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-500/25 ring-1 ring-cyan-400/40" title="Lembretes Rápidos">
                <MegaphoneLogo size={18} withTile={false} />
              </div>
              <span className="font-mono text-[11px] tabular-nums text-sky-200">
                {new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>

          <div className="p-4">
            <button
              type="button"
              onClick={onSimulateRebootRecovery}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Simular recuperação após reinicialização
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <h2 className="font-display text-base font-bold text-slate-900">Armazenamento local persistente</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-600">
            Gravação atômica com arquivo de segurança (<span className="font-mono text-blue-700">.bak.json</span>) para preservar lembretes após reinício do computador.
          </p>
          <div className="mt-3 rounded-xl bg-[#0B132B] px-3.5 py-2.5 font-mono text-[11px] text-cyan-200 break-all">
            {storagePath}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-blue-700 transition-colors hover:bg-blue-100"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar backup
            </button>
            <button
              type="button"
              onClick={onImportBackup}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-emerald-700 transition-colors hover:bg-emerald-100"
            >
              <Upload className="h-3.5 w-3.5" />
              Importar backup
            </button>
            {isElectron && (
              <button
                type="button"
                onClick={onOpenDataFolder}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-50"
              >
                <FolderOpen className="h-3.5 w-3.5" />
                Abrir pasta
              </button>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
