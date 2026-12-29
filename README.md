# Lembretes Rápidos — Aplicativo Desktop Windows

Aplicativo desktop real para Windows construído com **Electron**, **React**, **TypeScript**, **Tailwind CSS** e **Electron Builder**, com identidade visual exclusiva centrada no ícone de **megafone azul**.

## Recursos implementados

- **Identidade visual de megafone azul**: ícones em alta definição (`build/icon.ico` multi-resolução 16–256px, `build/icon.png`, `build/icon-256.png`, `build/tray.png`, `build/tray-16.png` e `build/icon.svg`) usados no executável, instalador, atalho da área de trabalho, janela principal e bandeja do Windows.
- **Processo principal Electron (`electron/main.cjs`)**:
  - Bloqueio de instância única (`requestSingleInstanceLock`) evitando janelas e alertas duplicados.
  - Bandeja do sistema (`Tray`) com ícone de megafone e menu: **Abrir**, **Novo lembrete**, **Testar alerta**, **Iniciar com o Windows** e **Sair**.
  - Fechamento da janela principal mantendo o aplicativo ativo em segundo plano.
  - Inicialização automática com o Windows (`app.setLoginItemSettings`) com flag `--hidden`.
- **Agendamento confiável (`electron/scheduler.cjs`)**:
  - Verificação contínua no processo principal mesmo com a janela principal fechada.
  - Escuta de eventos `resume` e `unlock-screen` do Windows (`powerMonitor`).
  - Proteção contra alertas duplicados via chave determinística (`id + timestamp`) salva em memória e disco.
  - Recuperação automática de lembretes perdidos após reinicialização do computador.
- **Armazenamento local persistente (`electron/store.cjs`)**:
  - Gravação atômica (`.tmp` → arquivo final) com cópia de segurança (`.bak.json`) em `%APPDATA%/Lembretes Rápidos/lembretes-data.json`.
  - Backup e restauração manual em JSON direto pela interface.
- **Janela de alerta em primeiro plano**:
  - Janela flutuante sem moldura posicionada acima da barra de tarefas do Windows (`alwaysOnTop: true`).
  - Som de aviso sintetizado com controle de volume e tipo de toque + `shell.beep()` nativo.
  - Botões de ação: **Concluir**, **Adiar (5 min / 15 min / 1 hora)** e **Dispensar**.

## Como executar em modo desktop (Windows)

```bash
npm install
npm run icons
npm run electron:dev
```

## Como gerar o instalador Windows (`.exe`)

No Windows (ou em ambiente com suporte a build Windows via Electron Builder):

```bash
npm install
npm run dist:win
```

O instalador será gerado em:

```
release/Lembretes-Rapidos-Setup-1.0.0.exe
```

Para gerar também a versão portátil:

```bash
npm run dist:win:portable
```

## Estrutura do projeto

- `electron/main.cjs` — Processo principal, bandeja, inicialização automática e janela de alerta.
- `electron/preload.cjs` — Ponte IPC segura (`contextIsolation: true`).
- `electron/scheduler.cjs` — Agendador com proteção contra duplicatas e recuperação pós-reboot.
- `electron/store.cjs` — Persistência local atômica com backup.
- `scripts/generate-icons.mjs` — Gerador sem dependências externas do `icon.ico` multi-resolução e PNGs.
- `electron-builder.json` — Configuração do instalador NSIS `.exe` com ícone de megafone.
- `build/` — Arquivos oficiais de ícone (`icon.ico`, `icon.png`, `tray.png`, `icon.svg`).
- `src/` — Interface React para janela principal, janela de alerta em primeiro plano e preview interativo no navegador.
