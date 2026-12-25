/**
 * Starts the built server and waits for it to answer its health check. The specs load the sources
 * through Jest, which resolves modules the real server may not have; this catches that.
 *
 * Run after a build: pnpm --filter @safeadventures/api smoke
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('..', import.meta.url));
const entry = process.argv[2] ?? 'dist/main.js';
const port = process.env.SMOKE_PORT ?? '4099';
const DEADLINE_MS = 120_000;

const server = spawn(process.execPath, [entry], {
  cwd: root,
  env: { ...process.env, NODE_ENV: 'development', MONGO_MEMORY: 'true', PORT: port },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let output = '';
for (const stream of [server.stdout, server.stderr]) {
  stream.on('data', (chunk) => (output = (output + chunk).slice(-4000)));
}

async function isHealthy() {
  try {
    const response = await fetch(`http://127.0.0.1:${port}/v1/health`);
    return response.ok && (await response.json()).ok === true;
  } catch {
    return false;
  }
}

async function waitForHealth() {
  const deadline = Date.now() + DEADLINE_MS;
  while (server.exitCode === null && Date.now() < deadline) {
    if (await isHealthy()) return true;
    await delay(500);
  }
  return false;
}

const healthy = await waitForHealth();
if (server.exitCode === null) {
  server.kill();
  await new Promise((resolve) => server.once('exit', resolve));
}
console.log(healthy ? 'Smoke boot: healthy' : `Smoke boot failed. Last output:\n${output}`);
process.exitCode = healthy ? 0 : 1;
