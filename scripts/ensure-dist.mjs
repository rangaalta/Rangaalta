import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_INDEX = path.join(ROOT_DIR, 'dist', 'index.html');
const VITE_BIN = path.join(ROOT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');

if (process.env.SKIP_AUTO_BUILD === '1') {
  process.exit(0);
}

if (fs.existsSync(DIST_INDEX)) {
  console.log('Storefront build already present (dist/index.html). Skipping auto-build.');
  process.exit(0);
}

if (!fs.existsSync(VITE_BIN)) {
  console.log('Vite binary not found yet. Run "npm run build" after installing packages.');
  process.exit(0);
}

try {
  console.log('dist/ not found — building Ranga Alta storefront for cPanel...');
  execFileSync(process.execPath, [VITE_BIN, 'build'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
  console.log('Ranga Alta storefront built successfully.');
} catch (err) {
  console.warn(
    'Automatic storefront build could not complete during install:',
    err instanceof Error ? err.message : err
  );
  console.warn(
    'You can run "build" manually from cPanel -> Setup Node.js App -> Run JS script.'
  );
}
