/**
 * Inicia o servidor Vite e o Electron juntos em modo desenvolvimento (Windows/macOS/Linux).
 */
import { spawn } from 'node:child_process';
import http from 'node:http';

const DEV_URL = 'http://localhost:3000';
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';

function waitForServer(url, timeoutMs = 30000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - started > timeoutMs) {
          reject(new Error(`Servidor Vite não respondeu em ${url}`));
          return;
        }
        setTimeout(check, 400);
      });
    };
    check();
  });
}

const vite = spawn(npmCmd, ['run', 'dev'], { stdio: 'inherit' });

try {
  await waitForServer(DEV_URL);
  const electron = spawn(npxCmd, ['electron', '.'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      VITE_DEV_SERVER_URL: DEV_URL,
    },
  });

  electron.on('exit', (code) => {
    vite.kill();
    process.exit(code ?? 0);
  });
} catch (err) {
  console.error(err.message);
  vite.kill();
  process.exit(1);
}

process.on('SIGINT', () => {
  vite.kill();
  process.exit(0);
});
