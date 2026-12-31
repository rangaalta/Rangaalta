'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const RAW_PORT = (process.env.PORT || '').trim() || '3000';
const PORT = /^\d+$/.test(RAW_PORT) ? Number(RAW_PORT) : RAW_PORT;
const IS_PASSENGER = Boolean(
  process.env.PASSENGER_APP_ENV ||
    process.env.LSNODE_SOCKET ||
    globalThis.PhusionPassenger
);
const MIN_NODE_MAJOR = 20;
const PACKAGE_JSON_PATH = path.resolve(__dirname, 'package.json');
const DIST_DIR = path.resolve(__dirname, 'dist');
const INDEX_HTML_PATH = path.resolve(DIST_DIR, 'index.html');
const ENV_FILE_PATH = path.resolve(__dirname, '.env');

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function loadEnvFallback(filePath) {
  if (!fs.existsSync(filePath)) return;
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIndex = line.indexOf('=');
      if (eqIndex <= 0) continue;
      const key = line.slice(0, eqIndex).trim();
      if (!/^[A-Z_][A-Z0-9_]*$/.test(key)) continue;
      if (Object.prototype.hasOwnProperty.call(process.env, key)) continue;
      let val = line.slice(eqIndex + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  } catch (err) {
    console.warn(
      '[Ranga Alta Startup] Could not read .env fallback:',
      err instanceof Error ? err.message : err
    );
  }
}

function tryRequirePackage(name) {
  try {
    return { mod: require(name), error: null };
  } catch (err) {
    return { mod: null, error: err };
  }
}

const dotenvLoad = tryRequirePackage('dotenv');
const expressLoad = tryRequirePackage('express');
const missingPackages = [];
if (!dotenvLoad.mod) missingPackages.push('dotenv');
if (!expressLoad.mod) missingPackages.push('express');
const usingEnvFallback = !dotenvLoad.mod;

// Always load .env from the app root, regardless of Passenger's working directory.
if (dotenvLoad.mod && typeof dotenvLoad.mod.config === 'function') {
  dotenvLoad.mod.config({ path: ENV_FILE_PATH });
} else {
  console.warn(
    '[Ranga Alta Startup] Optional helper package "dotenv" is missing — using built-in .env loader. Run "Run NPM Install" in cPanel when convenient.'
  );
  loadEnvFallback(ENV_FILE_PATH);
}

function collectStartupDiagnostics() {
  const nodeVersion = process.version;
  const majorMatch = /^v?(\d+)/.exec(nodeVersion);
  const nodeMajor = majorMatch ? Number(majorMatch[1]) : 0;
  const nodeSupported = nodeMajor >= MIN_NODE_MAJOR;
  const packageJsonFound = fs.existsSync(PACKAGE_JSON_PATH);
  const distReady = fs.existsSync(INDEX_HTML_PATH);
  const criticalIssues =
    !nodeSupported || !packageJsonFound || !expressLoad.mod || !distReady;

  return {
    status: criticalIssues ? 'degraded' : 'ok',
    nodeVersion,
    nodeSupported,
    packageJsonFound,
    distReady,
    missingPackages: missingPackages.slice(),
    usingEnvFallback,
    checks: {
      nodeVersion: nodeSupported ? 'ok' : 'unsupported',
      packageJson: packageJsonFound ? 'ok' : 'missing',
      packages:
        missingPackages.length === 0
          ? 'ok'
          : !expressLoad.mod
          ? 'missing-critical'
          : 'missing-optional',
      storefrontBuild: distReady ? 'ok' : 'missing',
    },
  };
}

function buildDiagnosticHtml(diag) {
  const steps = [];
  if (!diag.nodeSupported) {
    steps.push(
      `Switch <strong>Node.js version</strong> in <strong>cPanel &rarr; Setup Node.js App</strong> to <code>22.x</code> (found <code>${escapeHtml(diag.nodeVersion)}</code>; requires <code>&gt;=20</code>).`
    );
  }
  if (!diag.packageJsonFound) {
    steps.push(
      'Update <strong>Application root</strong> in <strong>cPanel &rarr; Setup Node.js App</strong> to <code>repositories/ranga-alta</code> (the folder containing <code>package.json</code>).'
    );
  }
  if (diag.missingPackages.length > 0) {
    steps.push(
      `Click <strong>Run NPM Install</strong> inside <strong>cPanel &rarr; Setup Node.js App</strong> to install missing package${diag.missingPackages.length > 1 ? 's' : ''}: <code>${escapeHtml(diag.missingPackages.join(', '))}</code>.`
    );
  }
  if (!diag.distReady) {
    steps.push(
      'Build the storefront by clicking <strong>Run JS script &rarr; build</strong> inside <strong>cPanel &rarr; Setup Node.js App</strong>.'
    );
  }
  steps.push('Click <strong>Restart</strong> and refresh this page.');

  const row = (label, ok, detail) => {
    const badgeClass = ok ? 'badge ok' : 'badge warn';
    const badgeText = ok ? 'OK' : 'Action needed';
    return `<li><span class="row-label">${escapeHtml(label)}</span><span class="row-detail">${escapeHtml(detail)}</span><span class="${badgeClass}">${badgeText}</span></li>`;
  };

  const rowsHtml = [
    row(
      'Node.js version',
      diag.nodeSupported,
      `${diag.nodeVersion} (requires >=20, recommended 22.x)`
    ),
    row(
      'package.json',
      diag.packageJsonFound,
      diag.packageJsonFound ? 'Found in app root' : 'Missing in app root'
    ),
    row(
      'Required packages',
      diag.missingPackages.length === 0,
      diag.missingPackages.length === 0
        ? 'express & dotenv installed'
        : `Missing: ${diag.missingPackages.join(', ')}`
    ),
    row(
      'Storefront build (dist/)',
      diag.distReady,
      diag.distReady ? 'Ready' : 'Not built yet'
    ),
  ].join('');

  const stepsHtml = steps.map((s) => `<li>${s}</li>`).join('');
  const heading = !expressLoad.mod
    ? 'Ranga Alta Needs Package Setup'
    : 'Ranga Alta Is Completing Setup';
  const subtitle = !expressLoad.mod
    ? 'The server stayed online in safe diagnostic mode so you can fix the missing setup items below.'
    : 'The backend started cleanly on cPanel, and a few setup items still need attention below.';

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Ranga Alta — Setup Diagnostics</title>
    <style>
      body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #FAF7F2; color: #1F1916; display: flex; min-height: 100vh; align-items: center; justify-content: center; padding: 24px; }
      .card { max-width: 600px; width: 100%; background: #FFFFFF; border: 1px solid #E7DED2; border-radius: 16px; padding: 32px; box-shadow: 0 12px 32px rgba(31,25,22,0.06); }
      h1 { margin: 0 0 8px; font-size: 24px; color: #6E1216; }
      p { margin: 0 0 18px; line-height: 1.6; color: #544A43; font-size: 15px; }
      .checks { list-style: none; margin: 0 0 20px; padding: 0; border: 1px solid #ECE4D9; border-radius: 12px; overflow: hidden; }
      .checks li { display: grid; grid-template-columns: 1.2fr 1.6fr auto; gap: 10px; align-items: center; padding: 12px 14px; border-bottom: 1px solid #ECE4D9; font-size: 13px; }
      .checks li:last-child { border-bottom: none; }
      .row-label { font-weight: 600; color: #1F1916; }
      .row-detail { color: #62564E; word-break: break-word; }
      .badge { font-size: 11px; font-weight: 700; padding: 3px 8px; border-radius: 999px; white-space: nowrap; }
      .badge.ok { background: #E9F5EE; color: #1E6B3E; }
      .badge.warn { background: #FBEAEA; color: #8F1D21; }
      h2 { margin: 0 0 8px; font-size: 15px; color: #1F1916; }
      ol { margin: 0 0 18px; padding-left: 20px; line-height: 1.8; color: #3D3530; font-size: 14px; }
      code { background: #F4EDE4; padding: 2px 6px; border-radius: 4px; font-size: 12.5px; }
      a { color: #8F1D21; text-decoration: none; font-weight: 600; }
      .footer { margin: 0; font-size: 13px; color: #6E625A; }
      @media (max-width: 520px) { .checks li { grid-template-columns: 1fr auto; } .row-detail { grid-column: 1 / -1; } }
    </style>
  </head>
  <body>
    <main class="card">
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(subtitle)}</p>
      <ul class="checks">${rowsHtml}</ul>
      <h2>Next steps in cPanel</h2>
      <ol>${stepsHtml}</ol>
      <p class="footer">Diagnostics JSON: <a href="/api/health">/api/health</a></p>
    </main>
  </body>
</html>`;
}

function logDiagnosticSummary(diag) {
  console.error(
    `[Ranga Alta Startup] Diagnostic mode active — node=${diag.nodeVersion} (supported=${diag.nodeSupported}), packageJson=${diag.packageJsonFound}, distReady=${diag.distReady}, missingPackages=[${diag.missingPackages.join(', ')}].`
  );
  if (!diag.packageJsonFound) {
    console.error(
      '[Ranga Alta Startup] Confirm cPanel Setup Node.js App -> Application root points to "repositories/ranga-alta".'
    );
  }
  if (diag.missingPackages.length > 0) {
    console.error(
      '[Ranga Alta Startup] Click "Run NPM Install" in cPanel Setup Node.js App, then click "Restart".'
    );
  }
  if (!diag.nodeSupported) {
    console.error(
      '[Ranga Alta Startup] Switch cPanel Node.js version to 22.x LTS (requires >=20).'
    );
  }
  if (!diag.distReady) {
    console.error(
      '[Ranga Alta Startup] Click "Run JS script -> build" in cPanel Setup Node.js App to generate dist/.'
    );
  }
}

function startDiagnosticHttpServer() {
  const diag = collectStartupDiagnostics();
  logDiagnosticSummary(diag);

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const pathname = reqUrl.pathname;
    const liveDiag = collectStartupDiagnostics();

    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    if (pathname === '/api/health') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          status: liveDiag.status,
          distReady: liveDiag.distReady,
          packageJsonFound: liveDiag.packageJsonFound,
          nodeVersion: liveDiag.nodeVersion,
          nodeSupported: liveDiag.nodeSupported,
          missingPackages: liveDiag.missingPackages,
          usingEnvFallback: liveDiag.usingEnvFallback,
          checks: liveDiag.checks,
          uploadsPersistent: false,
          paymentsConfigured: false,
        })
      );
      return;
    }

    if (pathname.startsWith('/api/')) {
      res.writeHead(503, {
        'Content-Type': 'application/json; charset=utf-8',
        'Retry-After': '30',
      });
      res.end(
        JSON.stringify({
          error:
            'Server setup is incomplete. Open / for the cPanel setup checklist.',
          missingPackages: liveDiag.missingPackages,
          packageJsonFound: liveDiag.packageJsonFound,
          nodeSupported: liveDiag.nodeSupported,
          distReady: liveDiag.distReady,
        })
      );
      return;
    }

    res.writeHead(503, {
      'Content-Type': 'text/html; charset=utf-8',
      'Retry-After': '30',
    });
    res.end(buildDiagnosticHtml(liveDiag));
  });

  if (typeof PORT === 'number' && !IS_PASSENGER) {
    server.listen(PORT, '0.0.0.0', () => {
      console.log(
        `Ranga Alta diagnostic server listening on http://localhost:${PORT}`
      );
    });
  } else {
    server.listen(PORT, () => {
      console.log(`Ranga Alta diagnostic server listening on ${PORT}`);
    });
  }
  return server;
}

if (!expressLoad.mod) {
  module.exports = {
    registerApiAndUploads: () => {},
    registerStaticFrontend: () => {},
    startStandaloneServer: startDiagnosticHttpServer,
    collectStartupDiagnostics,
  };
  if (process.env.RANGA_ALTA_EMBEDDED !== '1') {
    startDiagnosticHttpServer();
  }
  return;
}

const express = expressLoad.mod;

const ADMIN_EMAIL = 'daskushan1@gmail.com';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const DEFAULT_UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const ENV_UPLOADS_DIR = (process.env.UPLOADS_DIR || '').trim();
const UPLOADS_DIR = ENV_UPLOADS_DIR
  ? path.resolve(ENV_UPLOADS_DIR)
  : DEFAULT_UPLOADS_DIR;
const IS_PERSISTENT_UPLOADS = Boolean(
  ENV_UPLOADS_DIR &&
    UPLOADS_DIR !== DEFAULT_UPLOADS_DIR &&
    !UPLOADS_DIR.startsWith(__dirname + path.sep)
);

try {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
} catch (err) {
  console.warn(
    'Could not initialize uploads directory:',
    err instanceof Error ? err.message : err
  );
}

// Private server-side analytics storage (strictly outside both git repo and public /uploads folder).
const ENV_ANALYTICS_DIR = (process.env.ANALYTICS_DIR || '').trim();
const ANALYTICS_DIR = ENV_ANALYTICS_DIR
  ? path.resolve(ENV_ANALYTICS_DIR)
  : IS_PERSISTENT_UPLOADS
  ? path.resolve(path.dirname(UPLOADS_DIR), 'ranga-alta-analytics')
  : path.resolve(__dirname, '.data');
const ANALYTICS_FILE = path.resolve(ANALYTICS_DIR, 'analytics-daily.json');
const ANALYTICS_RETENTION_DAYS = 365;
const ANALYTICS_MAX_PAGES_PER_DAY = 25;
const ANALYTICS_MAX_PRODUCTS_PER_DAY = 80;
const ANALYTICS_FLUSH_MS = 2000;
const ANALYTICS_RATE_WINDOW_MS = 60 * 1000;
const ANALYTICS_RATE_MAX_EVENTS = 60;
const ANALYTICS_EVENTS = new Set([
  'page_view',
  'product_view',
  'add_to_bag',
  'checkout_start',
  'order_placed',
]);
const ANALYTICS_SOURCES = new Set([
  'instagram',
  'whatsapp',
  'google',
  'facebook',
  'direct',
  'other',
]);
const ANALYTICS_PAGES = new Set([
  'home',
  'shop',
  'craft',
  'contact',
  'product',
  'checkout',
  'orders',
  'delivery-policy',
  'terms',
]);
const BOT_UA_PATTERN =
  /bot|crawler|spider|slurp|lighthouse|pagespeed|headless|phantomjs|puppeteer|playwright|curl\/|wget\/|python-requests|go-http-client|facebookexternalhit|whatsapp|bingpreview|twitterbot|linkedinbot|telegrambot|slackbot|discordbot|ahrefs|semrush|mj12bot|dotbot|uptime|monitor/i;
const PRODUCT_SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,79}$/;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

function getIstDateKey(offsetDays = 0) {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000 + offsetDays * 86400 * 1000;
  const d = new Date(istMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function createEmptySources() {
  return {
    instagram: 0,
    whatsapp: 0,
    google: 0,
    facebook: 0,
    direct: 0,
    other: 0,
  };
}

function createEmptyDayBucket() {
  return {
    sessions: 0,
    pageViews: 0,
    productViews: 0,
    addToBag: 0,
    checkoutStarts: 0,
    ordersPlaced: 0,
    sources: createEmptySources(),
    pages: Object.create(null),
    products: Object.create(null),
  };
}

function sanitizeCount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.min(100000000, Math.round(n)) : 0;
}

function sanitizeDayBucket(raw) {
  const bucket = createEmptyDayBucket();
  if (!raw || typeof raw !== 'object') return bucket;
  bucket.sessions = sanitizeCount(raw.sessions);
  bucket.pageViews = sanitizeCount(raw.pageViews);
  bucket.productViews = sanitizeCount(raw.productViews);
  bucket.addToBag = sanitizeCount(raw.addToBag);
  bucket.checkoutStarts = sanitizeCount(raw.checkoutStarts);
  bucket.ordersPlaced = sanitizeCount(raw.ordersPlaced);

  if (raw.sources && typeof raw.sources === 'object') {
    for (const src of ANALYTICS_SOURCES) {
      if (Object.prototype.hasOwnProperty.call(raw.sources, src)) {
        bucket.sources[src] = sanitizeCount(raw.sources[src]);
      }
    }
  }

  if (raw.pages && typeof raw.pages === 'object') {
    let pageCount = 0;
    for (const pg of Object.keys(raw.pages)) {
      if (!ANALYTICS_PAGES.has(pg) || pageCount >= ANALYTICS_MAX_PAGES_PER_DAY) continue;
      bucket.pages[pg] = sanitizeCount(raw.pages[pg]);
      pageCount += 1;
    }
  }

  if (raw.products && typeof raw.products === 'object') {
    let prodCount = 0;
    for (const slug of Object.keys(raw.products)) {
      if (!PRODUCT_SLUG_PATTERN.test(slug) || prodCount >= ANALYTICS_MAX_PRODUCTS_PER_DAY) {
        continue;
      }
      const entry = raw.products[slug];
      if (!entry || typeof entry !== 'object') continue;
      bucket.products[slug] = {
        views: sanitizeCount(entry.views),
        addToBag: sanitizeCount(entry.addToBag),
      };
      prodCount += 1;
    }
  }
  return bucket;
}

let analyticsDaysCache = null;
let analyticsFlushTimer = null;
const analyticsRateMap = new Map();

function loadAnalyticsDays() {
  if (analyticsDaysCache) return analyticsDaysCache;
  const days = Object.create(null);
  try {
    if (ANALYTICS_FILE.startsWith(ANALYTICS_DIR + path.sep) && fs.existsSync(ANALYTICS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(ANALYTICS_FILE, 'utf8'));
      const rawDays = parsed && typeof parsed === 'object' && parsed.days;
      if (rawDays && typeof rawDays === 'object') {
        for (const key of Object.keys(rawDays)) {
          if (!DATE_KEY_PATTERN.test(key)) continue;
          days[key] = sanitizeDayBucket(rawDays[key]);
        }
      }
    }
  } catch (err) {
    console.warn(
      'Could not load analytics store, starting fresh:',
      err instanceof Error ? err.message : err
    );
  }
  analyticsDaysCache = days;
  return analyticsDaysCache;
}

function pruneAnalyticsDays(days) {
  const cutoff = getIstDateKey(-(ANALYTICS_RETENTION_DAYS - 1));
  for (const key of Object.keys(days)) {
    if (!DATE_KEY_PATTERN.test(key) || key < cutoff) {
      delete days[key];
    }
  }
}

function flushAnalyticsSync() {
  if (analyticsFlushTimer) {
    clearTimeout(analyticsFlushTimer);
    analyticsFlushTimer = null;
  }
  if (!analyticsDaysCache) return;
  if (!ANALYTICS_FILE.startsWith(ANALYTICS_DIR + path.sep)) return;
  try {
    pruneAnalyticsDays(analyticsDaysCache);
    if (!fs.existsSync(ANALYTICS_DIR)) {
      fs.mkdirSync(ANALYTICS_DIR, { recursive: true });
    }
    const serialized = JSON.stringify({
      version: 1,
      updatedAt: new Date().toISOString(),
      days: analyticsDaysCache,
    });
    const tmpFile = path.resolve(
      ANALYTICS_DIR,
      `analytics-daily.${process.pid}.${Date.now()}.tmp`
    );
    if (!tmpFile.startsWith(ANALYTICS_DIR + path.sep)) return;
    fs.writeFileSync(tmpFile, serialized, 'utf8');
    fs.renameSync(tmpFile, ANALYTICS_FILE);
  } catch (err) {
    console.warn(
      'Could not persist analytics store:',
      err instanceof Error ? err.message : err
    );
  }
}

function scheduleAnalyticsFlush() {
  if (analyticsFlushTimer) return;
  analyticsFlushTimer = setTimeout(() => {
    analyticsFlushTimer = null;
    flushAnalyticsSync();
  }, ANALYTICS_FLUSH_MS);
  if (typeof analyticsFlushTimer.unref === 'function') {
    analyticsFlushTimer.unref();
  }
}

process.once('beforeExit', flushAnalyticsSync);

function checkAnalyticsRateLimit(rawIp) {
  const now = Date.now();
  const key = String(rawIp || 'unknown').slice(0, 80);
  if (analyticsRateMap.size > 2000) {
    for (const [k, v] of analyticsRateMap.entries()) {
      if (now >= v.resetAt) analyticsRateMap.delete(k);
    }
  }
  const existing = analyticsRateMap.get(key);
  if (!existing || now >= existing.resetAt) {
    analyticsRateMap.set(key, { count: 1, resetAt: now + ANALYTICS_RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= ANALYTICS_RATE_MAX_EVENTS) {
    return false;
  }
  existing.count += 1;
  return true;
}

function recordAnalyticsEvent(payload) {
  if (!payload || typeof payload !== 'object') return false;
  const eventType = typeof payload.event === 'string' ? payload.event.trim() : '';
  if (!ANALYTICS_EVENTS.has(eventType)) return false;

  const days = loadAnalyticsDays();
  const todayKey = getIstDateKey(0);
  let bucket = Object.prototype.hasOwnProperty.call(days, todayKey)
    ? days[todayKey]
    : null;
  if (!bucket) {
    bucket = createEmptyDayBucket();
    days[todayKey] = bucket;
  }

  const rawSource = typeof payload.source === 'string' ? payload.source.trim().toLowerCase() : '';
  const safeSource = ANALYTICS_SOURCES.has(rawSource) ? rawSource : 'direct';

  if (payload.newSession === true) {
    bucket.sessions += 1;
    bucket.sources[safeSource] = (bucket.sources[safeSource] || 0) + 1;
  }

  if (eventType === 'page_view') {
    bucket.pageViews += 1;
    const rawPage = typeof payload.page === 'string' ? payload.page.trim().toLowerCase() : '';
    if (ANALYTICS_PAGES.has(rawPage)) {
      const hasPage = Object.prototype.hasOwnProperty.call(bucket.pages, rawPage);
      if (hasPage || Object.keys(bucket.pages).length < ANALYTICS_MAX_PAGES_PER_DAY) {
        bucket.pages[rawPage] = (hasPage ? bucket.pages[rawPage] : 0) + 1;
      }
    }
  } else if (eventType === 'product_view') {
    bucket.productViews += 1;
    const rawSlug =
      typeof payload.productSlug === 'string' ? payload.productSlug.trim().toLowerCase() : '';
    if (PRODUCT_SLUG_PATTERN.test(rawSlug)) {
      const hasSlug = Object.prototype.hasOwnProperty.call(bucket.products, rawSlug);
      if (hasSlug || Object.keys(bucket.products).length < ANALYTICS_MAX_PRODUCTS_PER_DAY) {
        if (!hasSlug) bucket.products[rawSlug] = { views: 0, addToBag: 0 };
        bucket.products[rawSlug].views += 1;
      }
    }
  } else if (eventType === 'add_to_bag') {
    bucket.addToBag += 1;
    const rawSlug =
      typeof payload.productSlug === 'string' ? payload.productSlug.trim().toLowerCase() : '';
    if (PRODUCT_SLUG_PATTERN.test(rawSlug)) {
      const hasSlug = Object.prototype.hasOwnProperty.call(bucket.products, rawSlug);
      if (hasSlug || Object.keys(bucket.products).length < ANALYTICS_MAX_PRODUCTS_PER_DAY) {
        if (!hasSlug) bucket.products[rawSlug] = { views: 0, addToBag: 0 };
        bucket.products[rawSlug].addToBag += 1;
      }
    }
  } else if (eventType === 'checkout_start') {
    bucket.checkoutStarts += 1;
  } else if (eventType === 'order_placed') {
    bucket.ordersPlaced += 1;
  }

  scheduleAnalyticsFlush();
  return true;
}

function buildAnalyticsSummary(rangeDays) {
  const safeDays = rangeDays === 7 || rangeDays === 90 ? rangeDays : 30;
  const days = loadAnalyticsDays();
  const totals = {
    sessions: 0,
    pageViews: 0,
    productViews: 0,
    addToBag: 0,
    checkoutStarts: 0,
    ordersPlaced: 0,
  };
  const sources = createEmptySources();
  const pageTotals = Object.create(null);
  const productTotals = Object.create(null);
  const daily = [];

  for (let i = safeDays - 1; i >= 0; i -= 1) {
    const key = getIstDateKey(-i);
    const bucket = Object.prototype.hasOwnProperty.call(days, key)
      ? days[key]
      : null;

    const row = {
      date: key,
      sessions: bucket ? bucket.sessions : 0,
      pageViews: bucket ? bucket.pageViews : 0,
      productViews: bucket ? bucket.productViews : 0,
      addToBag: bucket ? bucket.addToBag : 0,
      checkoutStarts: bucket ? bucket.checkoutStarts : 0,
      ordersPlaced: bucket ? bucket.ordersPlaced : 0,
    };
    daily.push(row);

    if (!bucket) continue;
    totals.sessions += bucket.sessions;
    totals.pageViews += bucket.pageViews;
    totals.productViews += bucket.productViews;
    totals.addToBag += bucket.addToBag;
    totals.checkoutStarts += bucket.checkoutStarts;
    totals.ordersPlaced += bucket.ordersPlaced;

    for (const src of ANALYTICS_SOURCES) {
      sources[src] += bucket.sources[src] || 0;
    }

    for (const pg of Object.keys(bucket.pages)) {
      if (!ANALYTICS_PAGES.has(pg)) continue;
      pageTotals[pg] = (pageTotals[pg] || 0) + (bucket.pages[pg] || 0);
    }

    for (const slug of Object.keys(bucket.products)) {
      if (!PRODUCT_SLUG_PATTERN.test(slug)) continue;
      const entry = bucket.products[slug];
      if (!entry) continue;
      if (!Object.prototype.hasOwnProperty.call(productTotals, slug)) {
        productTotals[slug] = { views: 0, addToBag: 0 };
      }
      productTotals[slug].views += entry.views || 0;
      productTotals[slug].addToBag += entry.addToBag || 0;
    }
  }

  const topPages = Object.keys(pageTotals)
    .map((page) => ({ page, views: pageTotals[page] }))
    .sort((a, b) => b.views - a.views)
    .slice(0, 10);

  const topProducts = Object.keys(productTotals)
    .map((slug) => ({
      slug,
      views: productTotals[slug].views,
      addToBag: productTotals[slug].addToBag,
    }))
    .sort((a, b) => b.views - a.views || b.addToBag - a.addToBag)
    .slice(0, 15);

  return {
    rangeDays: safeDays,
    startDate: daily.length > 0 ? daily[0].date : getIstDateKey(-(safeDays - 1)),
    endDate: daily.length > 0 ? daily[daily.length - 1].date : getIstDateKey(0),
    totals,
    daily,
    sources,
    topPages,
    topProducts,
  };
}

// Canonical starter pricing table (fallback when a starter product is not yet imported to Firestore).
const STARTER_PRICING = {
  'sindur-pearl-gachkouto': {
    basePrice: 350,
    variants: { 'classic-pearl': 0, 'with-sindur': 60, 'extra-pearl': 90 },
  },
  'halud-alta-gachkouto': {
    basePrice: 320,
    variants: { 'classic-halud': 0, 'halud-pearl': 50 },
  },
  'bridal-couple-plate': {
    basePrice: 590,
    variants: { 'plate-8in': 0, 'plate-10in': 160 },
  },
  'ranga-alta-wedding-duo': {
    basePrice: 640,
    variants: { 'duo-classic': 0, 'duo-keepsake': 80 },
  },
  'custom-inscribed-gachkouto': {
    basePrice: 420,
    variants: { 'bengali-script': 0, 'english-script': 0 },
  },
  'gaye-holud-keepsake': {
    basePrice: 380,
    variants: { 'single-keepsake': 0, 'with-alta-jar': 70 },
  },
};

const GIFT_WRAP_FEE = 50;
const FREE_SHIPPING_THRESHOLD = 999;
const WEST_BENGAL_SHIPPING = 60;
const INDIA_SHIPPING = 90;
const PROMO_RULES = {
  BIYE10: { discountPercent: 10, minSubtotal: 500 },
};

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseApiKey = '';
let firebaseProjectId = '';
let firestoreDatabaseId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
    firebaseApiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey : '';
    firebaseProjectId = typeof parsed.projectId === 'string' ? parsed.projectId : '';
    firestoreDatabaseId =
      typeof parsed.firestoreDatabaseId === 'string'
        ? parsed.firestoreDatabaseId
        : '';
  } catch {
    firebaseApiKey = '';
  }
}

async function verifyFirebaseBearerToken(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096 || !firebaseApiKey) {
    return null;
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = await resp.json();
    const user = data && Array.isArray(data.users) ? data.users[0] : null;
    if (!user || !user.localId || !user.email) return null;
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
      idToken,
    };
  } catch {
    return null;
  }
}

async function isAdminUser(user) {
  if (!user.emailVerified) return false;
  if (user.email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) return true;
  if (!firebaseProjectId || !firestoreDatabaseId) return false;

  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseProjectId
    )}/databases/${encodeURIComponent(
      firestoreDatabaseId
    )}/documents/admins/${encodeURIComponent(user.uid)}`;
    const resp = await fetch(docUrl, {
      headers: { Authorization: `Bearer ${user.idToken}` },
    });
    return resp.ok;
  } catch {
    return false;
  }
}

function readNumberField(field) {
  if (!field) return null;
  if (typeof field.doubleValue === 'number' && Number.isFinite(field.doubleValue)) {
    return field.doubleValue;
  }
  if (typeof field.integerValue === 'string') {
    const parsed = Number(field.integerValue);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

async function lookupProductPricing(productId) {
  if (!/^[a-zA-Z0-9_\-]{1,128}$/.test(productId)) {
    return null;
  }

  if (firebaseProjectId && firestoreDatabaseId) {
    try {
      const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseProjectId
      )}/databases/${encodeURIComponent(
        firestoreDatabaseId
      )}/documents/products/${encodeURIComponent(productId)}`;
      const resp = await fetch(docUrl);
      if (resp.ok) {
        const doc = await resp.json();
        const fields = doc && doc.fields;
        const basePrice = readNumberField(fields && fields.basePrice);
        const published =
          fields && fields.published && fields.published.booleanValue === true;
        if (published && basePrice !== null && basePrice >= 1) {
          const variants = {};
          const rawVariants =
            (fields.variants &&
              fields.variants.arrayValue &&
              fields.variants.arrayValue.values) ||
            [];
          for (const entry of rawVariants) {
            const vf = entry && entry.mapValue && entry.mapValue.fields;
            const id = vf && vf.id && vf.id.stringValue;
            const delta = readNumberField(vf && vf.priceDelta) ?? 0;
            if (id) variants[id] = delta;
          }
          if (Object.keys(variants).length > 0) {
            return { basePrice, variants };
          }
        }
      }
    } catch {
      // Fall back to starter pricing below if Firestore lookup is temporarily unavailable
    }
  }

  return STARTER_PRICING[productId] || null;
}

function detectImageExtension(buf) {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'jpg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'png';
  }
  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
}

function getRazorpayCredentials() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

async function computeOrderTotals(rawItems, stateInput, promoInput) {
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 20) {
    return { error: 'Cart must contain between 1 and 20 items.' };
  }

  let subtotal = 0;
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') {
      return { error: 'Invalid cart item format.' };
    }
    if (
      typeof item.productId !== 'string' ||
      typeof item.variantId !== 'string'
    ) {
      return { error: 'Each item must include productId and variantId.' };
    }
    const catalogEntry = await lookupProductPricing(item.productId);
    if (!catalogEntry) {
      return { error: `Unknown or unavailable product: ${item.productId}` };
    }
    const variantDelta = catalogEntry.variants[item.variantId];
    if (variantDelta === undefined) {
      return { error: `Invalid finish selected for ${item.productId}.` };
    }
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 25) {
      return { error: 'Item quantity must be between 1 and 25.' };
    }
    const giftFee = item.giftWrap ? GIFT_WRAP_FEE : 0;
    subtotal += (catalogEntry.basePrice + variantDelta + giftFee) * qty;
  }

  const normalizedPromo =
    typeof promoInput === 'string' ? promoInput.trim().toUpperCase() : '';
  const promoRule = PROMO_RULES[normalizedPromo];
  const discountAmount =
    promoRule && subtotal >= promoRule.minSubtotal
      ? Math.round((subtotal * promoRule.discountPercent) / 100)
      : 0;
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const state =
    typeof stateInput === 'string' ? stateInput.trim() : 'West Bengal';
  const shippingFee =
    subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD
      ? 0
      : state === 'West Bengal'
      ? WEST_BENGAL_SHIPPING
      : INDIA_SHIPPING;
  const totalAmount = subtotalAfterDiscount + shippingFee;

  if (!Number.isFinite(totalAmount) || totalAmount <= 0 || totalAmount > 550000) {
    return { error: 'Calculated order total is out of allowed bounds.' };
  }

  return {
    subtotal,
    discountAmount,
    shippingFee,
    totalAmount,
    amountPaise: Math.round(totalAmount * 100),
    appliedPromo: discountAmount > 0 ? normalizedPromo : '',
  };
}


function registerApiAndUploads(app) {
  app.disable('x-powered-by');
  // Trust single reverse proxy hop (cPanel Apache/Nginx/LiteSpeed).
  app.set('trust proxy', 1);

  // Serve admin-uploaded product images with strict nosniff header, no directory listing,
  // and a clean 404 (no ENOENT crash/log spam) if an upload file is missing.
  app.use(
    '/uploads',
    (_req, res, next) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      next();
    },
    express.static(UPLOADS_DIR, { index: false, fallthrough: true }),
    (_req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      res.status(404).type('text/plain').send('Image not found');
    }
  );

  // Admin-only product image upload endpoint (JPEG/PNG/WebP up to 5 MB decoded).
  app.post(
    '/api/admin/upload-image',
    express.json({ limit: '8mb' }),
    async (req, res) => {
      const user = await verifyFirebaseBearerToken(req);
      if (!user || !(await isAdminUser(user))) {
        res
          .status(403)
          .json({ error: 'Only verified store admins can upload product photos.' });
        return;
      }

      const dataUrl = req.body && req.body.dataUrl;
      if (typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Expected a base64 image dataUrl.' });
        return;
      }

      const match =
        /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res
          .status(400)
          .json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
        return;
      }

      const buffer = Buffer.from(match[1], 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(413).json({ error: 'Image must be smaller than 5 MB.' });
        return;
      }

      const ext = detectImageExtension(buffer);
      if (!ext) {
        res
          .status(400)
          .json({ error: 'Uploaded file is not a valid JPEG, PNG, or WebP image.' });
        return;
      }

      const filename = `product_${crypto.randomUUID()}.${ext}`;
      const destination = path.resolve(UPLOADS_DIR, filename);
      if (!destination.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      try {
        if (!fs.existsSync(UPLOADS_DIR)) {
          fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }
        fs.writeFileSync(destination, buffer, { flag: 'wx' });
        res.json({ url: `/uploads/${filename}` });
      } catch {
        res.status(500).json({ error: 'Could not save uploaded image.' });
      }
    }
  );

  app.use(express.json({ limit: '64kb' }));

  // Public privacy-first analytics ingestion (no PII stored, bots filtered, burst rate-limited).
  app.post('/api/analytics/event', (req, res) => {
    const ua = String(req.headers['user-agent'] || '');
    if (BOT_UA_PATTERN.test(ua)) {
      res.status(204).end();
      return;
    }
    const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
    if (!checkAnalyticsRateLimit(clientIp)) {
      res.status(204).end();
      return;
    }
    recordAnalyticsEvent(req.body);
    res.status(204).end();
  });

  // Admin-only analytics summary endpoint (verified Firebase ID token + store admin check).
  app.get('/api/admin/analytics', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !(await isAdminUser(user))) {
      res
        .status(403)
        .json({ error: 'Only verified store admins can view storefront analytics.' });
      return;
    }
    const rawDays = Number(req.query && req.query.days);
    const rangeDays = rawDays === 7 || rawDays === 90 ? rawDays : 30;
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildAnalyticsSummary(rangeDays));
  });

  // Admin-only diagnostic endpoint checking which referenced /uploads/ files exist on disk.
  app.post('/api/admin/uploads-status', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !(await isAdminUser(user))) {
      res
        .status(403)
        .json({ error: 'Only verified store admins can check photo storage.' });
      return;
    }

    const rawUrls = req.body && req.body.urls;
    const urls = Array.isArray(rawUrls)
      ? rawUrls.filter((u) => typeof u === 'string').slice(0, 200)
      : [];

    const missingUrls = [];
    const seen = new Set();
    for (const rawUrl of urls) {
      const trimmed = rawUrl.trim();
      if (seen.has(trimmed)) continue;
      seen.add(trimmed);
      const match = /^\/uploads\/([a-zA-Z0-9._-]{1,120})$/.exec(trimmed);
      if (!match) continue;
      const candidate = path.resolve(UPLOADS_DIR, match[1]);
      if (
        !candidate.startsWith(UPLOADS_DIR + path.sep) ||
        !fs.existsSync(candidate)
      ) {
        missingUrls.push(trimmed);
      }
    }

    let fileCount = 0;
    try {
      if (fs.existsSync(UPLOADS_DIR)) {
        fileCount = fs
          .readdirSync(UPLOADS_DIR)
          .filter((name) => !name.startsWith('.')).length;
      }
    } catch {
      fileCount = 0;
    }

    res.json({
      persistentConfigured: IS_PERSISTENT_UPLOADS,
      fileCount,
      missingUrls,
    });
  });

  // Lightweight public health check (never exposes secrets or filesystem paths).
  app.get('/api/health', (_req, res) => {
    const creds = getRazorpayCredentials();
    const diag = collectStartupDiagnostics();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: diag.status,
      distReady: diag.distReady,
      packageJsonFound: diag.packageJsonFound,
      nodeVersion: diag.nodeVersion,
      nodeSupported: diag.nodeSupported,
      missingPackages: diag.missingPackages,
      usingEnvFallback: diag.usingEnvFallback,
      checks: diag.checks,
      uploadsPersistent: IS_PERSISTENT_UPLOADS,
      paymentsConfigured: Boolean(creds),
    });
  });

  // Public gateway readiness endpoint (never exposes secrets).
  app.get('/api/payments/config', (_req, res) => {
    const creds = getRazorpayCredentials();
    res.json({
      provider: 'razorpay',
      configured: Boolean(creds),
      keyId: creds ? creds.keyId : null,
    });
  });

  // Create a Razorpay order with live server-computed INR total.
  app.post('/api/payments/create-order', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !user.emailVerified) {
      res
        .status(401)
        .json({ error: 'Please sign in with a verified Google account first.' });
      return;
    }

    const creds = getRazorpayCredentials();
    if (!creds) {
      res.status(503).json({
        error:
          'Online payment gateway is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in your cPanel Environment Variables, or choose Cash on Delivery / UPI.',
      });
      return;
    }

    const body = req.body || {};
    const totals = await computeOrderTotals(body.items, body.state, body.promoCode);
    if (totals.error) {
      res.status(400).json({ error: totals.error });
      return;
    }

    const rawReceipt =
      typeof body.receiptHint === 'string'
        ? body.receiptHint.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)
        : '';
    const receipt = rawReceipt || `RA_${Date.now()}`;

    try {
      const authToken = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString(
        'base64'
      );
      const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: totals.amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            brand: 'Ranga Alta',
            userId: user.uid,
          },
        }),
      });

      const rzpData = await rzpResp.json();
      if (!rzpResp.ok || !rzpData || !rzpData.id) {
        console.error('Razorpay order creation failed:', rzpResp.status);
        res.status(502).json({
          error:
            (rzpData && rzpData.error && rzpData.error.description) ||
            'Could not initialize Razorpay checkout.',
        });
        return;
      }

      res.json({
        keyId: creds.keyId,
        razorpayOrderId: rzpData.id,
        amountPaise: rzpData.amount ?? totals.amountPaise,
        currency: rzpData.currency ?? 'INR',
        totals,
      });
    } catch {
      res.status(502).json({ error: 'Unable to reach Razorpay servers right now.' });
    }
  });

  // Verify Razorpay checkout signature with HMAC-SHA256 and constant-time comparison.
  app.post('/api/payments/verify', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !user.emailVerified) {
      res.status(401).json({ error: 'Authentication required to verify payment.' });
      return;
    }

    const creds = getRazorpayCredentials();
    if (!creds) {
      res
        .status(503)
        .json({ error: 'Payment gateway is not configured on the server.' });
      return;
    }

    const body = req.body || {};
    const orderId =
      typeof body.razorpay_order_id === 'string'
        ? body.razorpay_order_id.trim()
        : '';
    const paymentId =
      typeof body.razorpay_payment_id === 'string'
        ? body.razorpay_payment_id.trim()
        : '';
    const signature =
      typeof body.razorpay_signature === 'string'
        ? body.razorpay_signature.trim()
        : '';

    if (
      !/^[a-zA-Z0-9_]{6,64}$/.test(orderId) ||
      !/^[a-zA-Z0-9_]{6,64}$/.test(paymentId) ||
      !/^[a-fA-F0-9]{64}$/.test(signature)
    ) {
      res.status(400).json({ error: 'Invalid payment verification payload.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha256', creds.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const actualBuf = Buffer.from(signature, 'hex');
    const valid =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!valid) {
      res
        .status(400)
        .json({ verified: false, error: 'Payment signature mismatch.' });
      return;
    }

    res.json({
      verified: true,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
    });
  });
}

function registerStaticFrontend(app) {
  app.use(express.static(DIST_DIR, { index: false }));
  app.get('*', (req, res) => {
    if (req.path.startsWith('/api/')) {
      res.status(404).json({ error: 'API endpoint not found.' });
      return;
    }
    if (
      INDEX_HTML_PATH.startsWith(DIST_DIR + path.sep) &&
      fs.existsSync(INDEX_HTML_PATH)
    ) {
      res.sendFile(INDEX_HTML_PATH);
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Retry-After', '30');
    res.status(503).type('html').send(buildDiagnosticHtml(collectStartupDiagnostics()));
  });
}

function startStandaloneServer() {
  const app = express();
  registerApiAndUploads(app);
  registerStaticFrontend(app);

  if (typeof PORT === 'number' && !IS_PASSENGER) {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Ranga Alta server listening on http://localhost:${PORT}`);
    });
  } else {
    app.listen(PORT, () => {
      console.log(`Ranga Alta server listening on ${PORT}`);
    });
  }
  return app;
}

module.exports = {
  registerApiAndUploads,
  registerStaticFrontend,
  startStandaloneServer,
  collectStartupDiagnostics,
};

// Auto-start when executed directly OR loaded by cPanel Phusion Passenger (require('./app.cjs')).
// Skipped only when server.ts embeds these routes for local Vite dev middleware.
if (process.env.RANGA_ALTA_EMBEDDED !== '1') {
  startStandaloneServer();
}
