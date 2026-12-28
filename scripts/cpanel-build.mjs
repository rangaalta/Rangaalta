import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const LOG_PATH = path.join(ROOT_DIR, 'build.log');

function resolveViteBin() {
  const direct = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
  if (fs.existsSync(direct)) return direct;
  try {
    const req = createRequire(import.meta.url);
    const vitePkgPath = req.resolve('vite/package.json');
    const candidate = path.join(path.dirname(vitePkgPath), 'bin', 'vite.js');
    if (fs.existsSync(candidate)) return candidate;
  } catch {
    // Handled below
  }
  return null;
}

function writeLog(text) {
  try {
    fs.writeFileSync(LOG_PATH, text, 'utf8');
  } catch {
    // Ignore log write errors on read-only filesystems
  }
}

const header = `[Ranga Alta build] ${new Date().toISOString()} | Node ${process.version}\n`;
const viteBin = resolveViteBin();

if (!viteBin) {
  const msg =
    header +
    'ERROR: Could not locate vite inside node_modules. Click "Run NPM Install" in cPanel Setup Node.js App first, then run "build" again.\n';
  writeLog(msg);
  process.stderr.write(msg);
  process.exit(1);
}

// Keep worker threads and memory conservative for CloudLinux/cPanel shared hosting limits.
const env = {
  ...process.env,
  RAYON_NUM_THREADS: process.env.RAYON_NUM_THREADS || '1',
  TOKIO_WORKER_THREADS: process.env.TOKIO_WORKER_THREADS || '1',
  UV_THREADPOOL_SIZE: process.env.UV_THREADPOOL_SIZE || '1',
  NODE_OPTIONS: process.env.NODE_OPTIONS || '--max-old-space-size=512',
  CI: '1',
};

const result = spawnSync(process.execPath, [viteBin, 'build'], {
  cwd: ROOT_DIR,
  env,
  encoding: 'utf8',
  maxBuffer: 10 * 1024 * 1024,
});

const combined =
  header +
  `exitCode=${result.status ?? 'null'} signal=${result.signal ?? 'none'}\n` +
  (result.error ? `spawnError=${result.error.message}\n` : '') +
  (result.stdout ? `--- stdout ---\n${result.stdout}\n` : '') +
  (result.stderr ? `--- stderr ---\n${result.stderr}\n` : '');

writeLog(combined);

if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error) {
  process.stderr.write(`Build failed to launch: ${result.error.message}\n`);
  process.exit(1);
}

process.exit(result.status ?? 1);
