import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const RELEASE_DIR = path.join(ROOT_DIR, 'release');

const REQUIRED_PATHS = [
  'dist/index.html',
  'server.js',
  'app.cjs',
  'firebase-applet-config.json',
  'cpanel-package.json',
  'hostinger-package.json',
  '.env.example',
];

function ensureSafeChildPath(baseDir, childName) {
  const resolved = path.resolve(baseDir, childName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw new Error(`Unsafe target path rejected: ${childName}`);
  }
  return resolved;
}

function assertBuildReady() {
  for (const rel of REQUIRED_PATHS) {
    const full = path.join(ROOT_DIR, rel);
    if (!fs.existsSync(full)) {
      throw new Error(`Missing required build artifact: ${rel}. Run "npm run build" first.`);
    }
  }

  const appCjsPath = path.join(ROOT_DIR, 'app.cjs');
  const appCjsStat = fs.statSync(appCjsPath);
  const appCjsContent = fs.readFileSync(appCjsPath, 'utf8');
  if (appCjsStat.size < 4096 || appCjsContent.includes("import('./server.js')")) {
    throw new Error(
      'app.cjs is not a standalone CommonJS bundle. Run "npm run build:server" to regenerate it.'
    );
  }
}

function copyCommonFiles(targetDir, manifestFile, includePassengerTmp) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });

  fs.cpSync(path.join(ROOT_DIR, 'dist'), path.join(targetDir, 'dist'), {
    recursive: true,
    force: true,
  });

  for (const file of ['app.cjs', 'server.js', 'firebase-applet-config.json', '.env.example']) {
    fs.copyFileSync(path.join(ROOT_DIR, file), path.join(targetDir, file));
  }

  fs.copyFileSync(path.join(ROOT_DIR, manifestFile), path.join(targetDir, 'package.json'));

  if (includePassengerTmp) {
    const tmpDir = path.join(targetDir, 'tmp');
    fs.mkdirSync(tmpDir, { recursive: true });
    fs.writeFileSync(path.join(tmpDir, 'restart.txt'), '');
  }
}

function createZipArchive(sourceDir, zipFilePath) {
  fs.rmSync(zipFilePath, { force: true });
  const pyScript = [
    'import os, sys, zipfile',
    'src_dir, out_zip = sys.argv[1], sys.argv[2]',
    'with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:',
    '    for root, dirs, files in os.walk(src_dir):',
    '        dirs.sort()',
    '        for filename in sorted(files):',
    '            if filename.startswith(".env") and filename != ".env.example":',
    '                continue',
    '            full_path = os.path.join(root, filename)',
    '            arc_name = os.path.relpath(full_path, src_dir).replace(os.sep, "/")',
    '            zf.write(full_path, arc_name)',
  ].join('\n');

  execFileSync('python3', ['-c', pyScript, sourceDir, zipFilePath], { stdio: 'inherit' });
}

function formatSize(filePath) {
  const bytes = fs.statSync(filePath).size;
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}

function main() {
  assertBuildReady();
  fs.rmSync(RELEASE_DIR, { recursive: true, force: true });
  fs.mkdirSync(RELEASE_DIR, { recursive: true });

  const targets = [
    {
      name: 'cPanel',
      stageDir: ensureSafeChildPath(RELEASE_DIR, 'cpanel'),
      zipPath: ensureSafeChildPath(RELEASE_DIR, 'ranga-alta-cpanel.zip'),
      manifestFile: 'cpanel-package.json',
      includePassengerTmp: true,
    },
    {
      name: 'Hostinger',
      stageDir: ensureSafeChildPath(RELEASE_DIR, 'hostinger'),
      zipPath: ensureSafeChildPath(RELEASE_DIR, 'ranga-alta-hostinger.zip'),
      manifestFile: 'hostinger-package.json',
      includePassengerTmp: false,
    },
  ];

  for (const target of targets) {
    copyCommonFiles(target.stageDir, target.manifestFile, target.includePassengerTmp);
    createZipArchive(target.stageDir, target.zipPath);
    console.log(`Built ${target.name} archive: release/${path.basename(target.zipPath)} (${formatSize(target.zipPath)})`);
  }
}

main();
