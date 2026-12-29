import { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';

interface CommandBlockProps {
  label: string;
  command: string;
}

function CommandBlock({ label, command }: CommandBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(command).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="space-y-1.5">
      <div className="text-xs font-semibold text-slate-700">{label}</div>
      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0B132B] px-4 py-3 text-cyan-100 shadow-inner">
        <div className="flex items-center gap-2.5 overflow-x-auto">
          <Terminal className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <code className="font-mono text-xs whitespace-nowrap">{command}</code>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/20"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
    </div>
  );
}

const PROJECT_FILES = [
  { file: 'electron/main.cjs', role: 'Processo principal, trava de instância única, bandeja, inicialização automática e janela de alerta', tone: 'text-blue-700 bg-blue-50' },
  { file: 'electron/preload.cjs', role: 'Ponte IPC segura com contextIsolation ativado', tone: 'text-cyan-700 bg-cyan-50' },
  { file: 'electron/scheduler.cjs', role: 'Agendador contínuo com proteção contra alertas duplicados e recuperação pós-reinicialização', tone: 'text-indigo-700 bg-indigo-50' },
  { file: 'electron/store.cjs', role: 'Armazenamento local atômico em JSON com cópia de segurança (.bak.json)', tone: 'text-emerald-700 bg-emerald-50' },
  { file: 'electron-builder.json', role: 'Empacotamento Windows NSIS (.exe) em português com atalho desktop e Menu Iniciar', tone: 'text-amber-700 bg-amber-50' },
  { file: 'scripts/generate-icons.mjs', role: 'Gera build/icon.ico multi-resolução e PNGs da bandeja sem dependências externas', tone: 'text-blue-700 bg-blue-50' },
  { file: 'scripts/dev-electron.mjs', role: 'Executa Vite e Electron juntos para desenvolvimento desktop local', tone: 'text-cyan-700 bg-cyan-50' },
  { file: 'build/icon.ico', role: 'Ícone oficial do megafone azul (16, 24, 32, 48, 64, 128 e 256 px)', tone: 'text-indigo-700 bg-indigo-50' },
  { file: 'build/tray.png', role: 'Ícone otimizado sem fundo para a bandeja do sistema do Windows', tone: 'text-emerald-700 bg-emerald-50' },
];

export function BuildGuideView() {
  return (
    <div className="space-y-6">
      <section className="overflow-hidden rounded-2xl border border-blue-200/70 bg-white shadow-sm">
        <div className="hero-banner-gradient px-6 py-6 text-white lg:px-8">
          <h2 className="font-display text-xl font-bold tracking-tight lg:text-2xl">
            Gerar o instalador Windows (.exe)
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-sky-100">
            O repositório está pronto para rodar como programa desktop real em Electron. Em um computador com Windows e
            Node.js, execute os comandos abaixo para abrir ou compilar o instalador.
          </p>
        </div>

        <div className="p-6 lg:p-8">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <CommandBlock label="1. Instalar dependências (inclui Electron e Electron Builder)" command="npm install" />
            <CommandBlock label="2. Executar em modo desktop local" command="npm run electron:dev" />
            <CommandBlock label="3. Gerar instalador Windows NSIS (.exe)" command="npm run dist:win" />
            <CommandBlock label="4. Gerar versão portátil (.exe)" command="npm run dist:win:portable" />
          </div>

          <div className="mt-5 rounded-xl bg-gradient-to-r from-blue-50 via-sky-50 to-cyan-50 px-4 py-3.5 text-xs leading-relaxed text-slate-700">
            Saída configurada pelo <span className="font-mono font-semibold text-slate-900">electron-builder.json</span>:{' '}
            <span className="font-mono font-bold text-blue-800">release/Lembretes-Rapidos-Setup-1.0.0.exe</span> ·
            inclui o ícone <span className="font-mono">build/icon.ico</span> no instalador, desinstalador, executável,
            atalho da área de trabalho e Menu Iniciar, preservando todos os lembretes em atualizações (
            <span className="font-mono">deleteAppDataOnUninstall: false</span>).
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <h3 className="font-display text-base font-bold text-slate-900">Arquitetura completa do projeto Electron</h3>
        <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
          {PROJECT_FILES.map((item) => (
            <div key={item.file} className="grid grid-cols-1 gap-2 py-3.5 sm:grid-cols-12 sm:items-center sm:gap-4">
              <div className="sm:col-span-4">
                <span className={`inline-block rounded-lg px-2.5 py-1 font-mono text-xs font-semibold ${item.tone}`}>
                  {item.file}
                </span>
              </div>
              <div className="text-xs leading-relaxed text-slate-600 sm:col-span-8">{item.role}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
