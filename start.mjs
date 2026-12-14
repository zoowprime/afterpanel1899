// Lance le panel (site web) ET le bot Discord dans le même service.
// Si le bot plante, il est relancé tout seul ; le site, lui, continue de tourner.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const port = process.env.PORT || '3000';
const nextBin = require.resolve('next/dist/bin/next');

let stopping = false;
const children = new Set();

function launch(name, args, { restart }) {
  let delay = 5000;
  const start = () => {
    const startedAt = Date.now();
    const child = spawn(process.execPath, args, { stdio: 'inherit', env: process.env });
    children.add(child);
    console.log(`[start] ${name} lancé`);
    child.on('exit', (code, signal) => {
      children.delete(child);
      if (stopping) return;
      console.error(`[start] ${name} arrêté (code ${code ?? signal})`);
      if (!restart) {
        // Sans le site, le service ne sert plus à rien : Render le relancera.
        shutdown(1);
        return;
      }
      // Relance de plus en plus espacée s'il replante tout de suite (max 1 min).
      delay = Date.now() - startedAt > 60000 ? 5000 : Math.min(delay * 2, 60000);
      console.log(`[start] ${name} relancé dans ${delay / 1000} s`);
      setTimeout(start, delay);
    });
  };
  start();
}

function shutdown(code = 0) {
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  setTimeout(() => process.exit(code), 3000).unref();
  if (children.size === 0) process.exit(code);
}

process.on('SIGTERM', () => shutdown(0));
process.on('SIGINT', () => shutdown(0));

launch('Panel', [nextBin, 'start', '-p', port], { restart: false });
if (process.env.DISABLE_BOT === '1') {
  console.log('[start] Bot désactivé (DISABLE_BOT=1)');
} else {
  launch('Bot', ['bot/src/index.js'], { restart: true });
}
