import { Download } from 'lucide-react';
import identityBanner from '../assets/images/megaphone_identity_banner_1798548473421.jpg';
import iconMasterImg from '../assets/images/megaphone_icon_master_1798548470756.jpg';
import { MegaphoneLogo } from './MegaphoneLogo';

const ICON_SIZES = [16, 24, 32, 48, 64, 128];

const PALETTE = [
  { name: 'Azul Cobalto', hex: '#2563EB', usage: 'Cor principal' },
  { name: 'Ciano Elétrico', hex: '#06B6D4', usage: 'Energia e destaque' },
  { name: 'Azul Marinho', hex: '#0F1E4A', usage: 'Contraste e barra lateral' },
  { name: 'Esmeralda', hex: '#10B981', usage: 'Concluídos' },
  { name: 'Âmbar', hex: '#F59E0B', usage: 'Em alerta' },
];

const ICON_FILES = [
  {
    name: 'icon.ico',
    href: './icon.ico',
    desc: 'Multi-resolução Windows (16, 24, 32, 48, 64, 128 e 256 px)',
    role: 'Executável, instalador .exe e atalho da área de trabalho',
    tone: 'bg-blue-50 text-blue-700',
  },
  {
    name: 'icon-256.png',
    href: './icon-256.png',
    desc: 'PNG RGBA 256×256 com cantos transparentes',
    role: 'Janela principal e Electron Builder',
    tone: 'bg-cyan-50 text-cyan-700',
  },
  {
    name: 'tray.png',
    href: './tray.png',
    desc: 'PNG RGBA 32×32 sem fundo',
    role: 'Bandeja do sistema do Windows (alto contraste)',
    tone: 'bg-indigo-50 text-indigo-700',
  },
  {
    name: 'icon.svg',
    href: './icon.svg',
    desc: 'Matriz vetorial escalável',
    role: 'Interface, favicon e exportações futuras',
    tone: 'bg-emerald-50 text-emerald-700',
  },
];

export function IdentityView() {
  return (
    <div className="space-y-6">
      {/* Banner colorido da identidade visual */}
      <section className="overflow-hidden rounded-2xl border border-blue-200/70 bg-white shadow-sm">
        <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
          <div className="hero-banner-gradient flex flex-col justify-center p-7 text-white lg:col-span-6 lg:p-9">
            <p className="text-xs font-semibold text-cyan-200">Identidade visual exclusiva</p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-white [text-wrap:balance] lg:text-3xl">
              O megafone azul como símbolo de aviso moderno e imediato
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-sky-100">
              Projetado para manter nitidez absoluta desde 16 px na bandeja do Windows até 256 px no instalador e no
              atalho da área de trabalho, combinando azul cobalto, ciano elétrico e marinho profundo.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a
                href="./icon.ico"
                download="icon.ico"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-blue-800 shadow-sm transition-transform hover:-translate-y-0.5 hover:bg-sky-50"
              >
                <Download className="h-4 w-4" />
                Baixar icon.ico
              </a>
              <a
                href="./tray.png"
                download="tray.png"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                <Download className="h-4 w-4" />
                Baixar ícone da bandeja
              </a>
            </div>
          </div>

          <div className="relative min-h-[240px] bg-[#EEF3FC] lg:col-span-6">
            <img
              src={identityBanner}
              alt="Identidade visual do megafone azul do Lembretes Rápidos"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-center"
            />
          </div>
        </div>
      </section>

      {/* Paleta cromática tecnológica */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {PALETTE.map((swatch) => (
          <div
            key={swatch.hex}
            className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs transition-transform hover:-translate-y-0.5"
          >
            <div className="h-16 w-full" style={{ backgroundColor: swatch.hex }} />
            <div className="p-3.5">
              <div className="text-xs font-semibold text-slate-900">{swatch.name}</div>
              <div className="mt-0.5 font-mono text-[11px] font-medium text-slate-500">{swatch.hex}</div>
              <div className="mt-1 text-[11px] text-slate-400">{swatch.usage}</div>
            </div>
          </div>
        ))}
      </section>

      {/* Teste de legibilidade em tamanhos Windows */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-1 border-b border-slate-100 pb-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">
              Visibilidade em todos os tamanhos do Windows
            </h3>
            <p className="text-sm text-slate-600">
              Prévia real do ícone vetorial e do arquivo <span className="font-mono text-xs text-blue-700">build/icon.ico</span> em escala nativa.
            </p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {ICON_SIZES.map((sz) => (
            <div key={sz} className="flex flex-col items-center gap-3">
              <div className="flex h-28 w-full items-center justify-center rounded-xl bg-gradient-to-br from-blue-50 via-sky-50/70 to-cyan-50/50 transition-transform hover:-translate-y-0.5">
                <MegaphoneLogo size={Math.min(sz, 92)} withTile={sz >= 24} />
              </div>
              <div className="text-center">
                <div className="font-mono text-xs font-semibold text-slate-800 tabular-nums">
                  {sz}×{sz} px
                </div>
                <div className="text-[11px] text-slate-500">
                  {sz <= 16
                    ? 'Bandeja'
                    : sz <= 24
                    ? 'Barra de título'
                    : sz <= 32
                    ? 'Barra de tarefas'
                    : sz <= 48
                    ? 'Atalho desktop'
                    : sz <= 64
                    ? 'Menu Iniciar'
                    : 'Instalador'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Aplicação na taskbar + arquivos gerados */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-4">
          <h3 className="font-display text-base font-bold text-slate-900">Aplicação na barra de tarefas</h3>
          <p className="mt-1 text-sm text-slate-600">
            Contraste nítido tanto no tema claro quanto no tema escuro do Windows 11.
          </p>
          <div className="mt-5 rounded-xl bg-gradient-to-br from-blue-50 via-slate-50 to-cyan-50 p-5">
            <img
              src={iconMasterImg}
              alt="Arte principal do ícone de megafone azul"
              referrerPolicy="no-referrer"
              className="mx-auto aspect-square w-40 rounded-2xl object-cover shadow-md shadow-blue-900/10"
            />
          </div>
          <div className="mt-4 space-y-2.5">
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <MegaphoneLogo size={20} withTile={false} />
                <span className="text-xs font-semibold text-slate-800">Taskbar clara</span>
              </div>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">14:30</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-[#0B132B] px-3.5 py-2.5">
              <div className="flex items-center gap-2.5">
                <MegaphoneLogo size={20} withTile={false} />
                <span className="text-xs font-semibold text-sky-100">Taskbar escura</span>
              </div>
              <span className="font-mono text-[11px] text-sky-300/80 tabular-nums">14:30</span>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs lg:col-span-8">
          <h3 className="font-display text-base font-bold text-slate-900">Arquivos de ícone prontos para Windows</h3>
          <p className="mt-1 text-sm text-slate-600">
            Gerados em <span className="font-mono text-xs text-blue-700">build/</span> pelo script{' '}
            <span className="font-mono text-xs text-blue-700">npm run icons</span> e embutidos pelo Electron Builder.
          </p>

          <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {ICON_FILES.map((file) => (
              <div key={file.name} className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-[11px] font-bold ${file.tone}`}>
                    {file.name.split('.').pop()?.toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-mono text-sm font-semibold text-slate-900">build/{file.name}</div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {file.desc} · {file.role}
                    </p>
                  </div>
                </div>
                <a
                  href={file.href}
                  download={file.name}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-blue-50 px-3.5 py-2 text-xs font-semibold whitespace-nowrap text-blue-700 transition-colors hover:bg-blue-100"
                >
                  <Download className="h-3.5 w-3.5" />
                  Baixar
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
