import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const RAW_PORT = (process.env.PORT || '').trim() || '3000';
const PORT: number | string = /^\d+$/.test(RAW_PORT) ? Number(RAW_PORT) : RAW_PORT;
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  __filename.endsWith('.js') ||
  __filename.endsWith('.cjs');
const IS_PASSENGER = Boolean(
  process.env.PASSENGER_APP_ENV ||
    process.env.LSNODE_SOCKET ||
    (globalThis as Record<string, unknown>).PhusionPassenger
);
const ADMIN_EMAIL = 'daskushan1@gmail.com';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const DEFAULT_UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const ENV_UPLOADS_DIR = (process.env.UPLOADS_DIR || '').trim();
const UPLOADS_DIR = ENV_UPLOADS_DIR ? path.resolve(ENV_UPLOADS_DIR) : DEFAULT_UPLOADS_DIR;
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
  console.warn('Could not initialize uploads directory:', err instanceof Error ? err.message : err);
}

// Canonical starter pricing table (fallback when a starter product is not yet imported to Firestore).
const STARTER_PRICING: Record<string, { basePrice: number; variants: Record<string, number> }> = {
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
const PROMO_RULES: Record<string, { discountPercent: number; minSubtotal: number }> = {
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
      typeof parsed.firestoreDatabaseId === 'string' ? parsed.firestoreDatabaseId : '';
  } catch {
    firebaseApiKey = '';
  }
}

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
}

async function verifyFirebaseBearerToken(req: express.Request): Promise<VerifiedUser | null> {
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
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.email) return null;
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

async function isAdminUser(user: VerifiedUser): Promise<boolean> {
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

interface FirestoreField {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  arrayValue?: { values?: FirestoreField[] };
  mapValue?: { fields?: Record<string, FirestoreField> };
}

function readNumberField(field?: FirestoreField): number | null {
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

async function lookupProductPricing(
  productId: string
): Promise<{ basePrice: number; variants: Record<string, number> } | null> {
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
        const doc = (await resp.json()) as { fields?: Record<string, FirestoreField> };
        const fields = doc.fields;
        const basePrice = readNumberField(fields?.basePrice);
        const published = fields?.published?.booleanValue === true;
        if (published && basePrice !== null && basePrice >= 1) {
          const variants: Record<string, number> = {};
          const rawVariants = fields?.variants?.arrayValue?.values || [];
          for (const entry of rawVariants) {
            const vf = entry.mapValue?.fields;
            const id = vf?.id?.stringValue;
            const delta = readNumberField(vf?.priceDelta) ?? 0;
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

function detectImageExtension(buf: Buffer): 'jpg' | 'png' | 'webp' | null {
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

function getRazorpayCredentials(): { keyId: string; keySecret: string } | null {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

interface IncomingItem {
  productId: string;
  variantId: string;
  quantity: number;
  giftWrap?: boolean;
}

async function computeOrderTotals(rawItems: unknown, stateInput: unknown, promoInput: unknown) {
  if (!Array.isArray(rawItems) || rawItems.length < 1 || rawItems.length > 20) {
    return { error: 'Cart must contain between 1 and 20 items.' } as const;
  }

  let subtotal = 0;
  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') {
      return { error: 'Invalid cart item format.' } as const;
    }
    const item = raw as IncomingItem;
    if (typeof item.productId !== 'string' || typeof item.variantId !== 'string') {
      return { error: 'Each item must include productId and variantId.' } as const;
    }
    const catalogEntry = await lookupProductPricing(item.productId);
    if (!catalogEntry) {
      return { error: `Unknown or unavailable product: ${item.productId}` } as const;
    }
    const variantDelta = catalogEntry.variants[item.variantId];
    if (variantDelta === undefined) {
      return { error: `Invalid finish selected for ${item.productId}.` } as const;
    }
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 25) {
      return { error: 'Item quantity must be between 1 and 25.' } as const;
    }
    const giftFee = item.giftWrap ? GIFT_WRAP_FEE : 0;
    subtotal += (catalogEntry.basePrice + variantDelta + giftFee) * qty;
  }

  const normalizedPromo = typeof promoInput === 'string' ? promoInput.trim().toUpperCase() : '';
  const promoRule = PROMO_RULES[normalizedPromo];
  const discountAmount =
    promoRule && subtotal >= promoRule.minSubtotal
      ? Math.round((subtotal * promoRule.discountPercent) / 100)
      : 0;
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const state = typeof stateInput === 'string' ? stateInput.trim() : 'West Bengal';
  const shippingFee =
    subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD
      ? 0
      : state === 'West Bengal'
      ? WEST_BENGAL_SHIPPING
      : INDIA_SHIPPING;
  const totalAmount = subtotalAfterDiscount + shippingFee;

  if (!Number.isFinite(totalAmount) || totalAmount <= 0 || totalAmount > 550000) {
    return { error: 'Calculated order total is out of allowed bounds.' } as const;
  }

  return {
    subtotal,
    discountAmount,
    shippingFee,
    totalAmount,
    amountPaise: Math.round(totalAmount * 100),
    appliedPromo: discountAmount > 0 ? normalizedPromo : '',
  } as const;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');

  // Serve admin-uploaded product images with strict nosniff header, no directory listing,
  // and a clean 404 (no ENOENT crash/log spam) if an ephemeral upload file is missing.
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
        res.status(403).json({ error: 'Only verified store admins can upload product photos.' });
        return;
      }

      const body = req.body as { dataUrl?: unknown };
      if (typeof body?.dataUrl !== 'string') {
        res.status(400).json({ error: 'Expected a base64 image dataUrl.' });
        return;
      }

      const match = /^data:image\/(?:jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(
        body.dataUrl
      );
      if (!match) {
        res.status(400).json({ error: 'Only JPEG, PNG, or WebP images are supported.' });
        return;
      }

      const buffer = Buffer.from(match[1], 'base64');
      if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
        res.status(413).json({ error: 'Image must be smaller than 5 MB.' });
        return;
      }

      const ext = detectImageExtension(buffer);
      if (!ext) {
        res.status(400).json({ error: 'Uploaded file is not a valid JPEG, PNG, or WebP image.' });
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

  // Admin-only diagnostic endpoint checking which referenced /uploads/ files exist on disk.
  app.post('/api/admin/uploads-status', async (req, res) => {
    const user = await verifyFirebaseBearerToken(req);
    if (!user || !(await isAdminUser(user))) {
      res.status(403).json({ error: 'Only verified store admins can check photo storage.' });
      return;
    }

    const body = req.body as { urls?: unknown };
    const urls = Array.isArray(body?.urls)
      ? body.urls.filter((u): u is string => typeof u === 'string').slice(0, 200)
      : [];

    const missingUrls: string[] = [];
    const seen = new Set<string>();
    for (const rawUrl of urls) {
      const trimmed = rawUrl.trim();
      if (seen.has(trimmed)) continue;
      seen.add(trimmed);
      const match = /^\/uploads\/([a-zA-Z0-9._-]{1,120})$/.exec(trimmed);
      if (!match) continue;
      const candidate = path.resolve(UPLOADS_DIR, match[1]);
      if (!candidate.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(candidate)) {
        missingUrls.push(trimmed);
      }
    }

    let fileCount = 0;
    try {
      if (fs.existsSync(UPLOADS_DIR)) {
        fileCount = fs.readdirSync(UPLOADS_DIR).filter((name) => !name.startsWith('.')).length;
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

  // Lightweight public health check for Hostinger and cPanel uptime verification (never exposes secrets or paths).
  app.get('/api/health', (_req, res) => {
    const creds = getRazorpayCredentials();
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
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
      res.status(401).json({ error: 'Please sign in with a verified Google account first.' });
      return;
    }

    const creds = getRazorpayCredentials();
    if (!creds) {
      res.status(503).json({
        error:
          'Online payment gateway is not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings → Secrets, or choose Cash on Delivery / UPI.',
      });
      return;
    }

    const body = req.body as {
      items?: unknown;
      state?: unknown;
      promoCode?: unknown;
      receiptHint?: unknown;
    };

    const totals = await computeOrderTotals(body?.items, body?.state, body?.promoCode);
    if ('error' in totals) {
      res.status(400).json({ error: totals.error });
      return;
    }

    const rawReceipt =
      typeof body?.receiptHint === 'string'
        ? body.receiptHint.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32)
        : '';
    const receipt = rawReceipt || `RA_${Date.now()}`;

    try {
      const authToken = Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64');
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

      const rzpData = (await rzpResp.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };

      if (!rzpResp.ok || !rzpData.id) {
        console.error('Razorpay order creation failed:', rzpResp.status);
        res.status(502).json({
          error: rzpData?.error?.description || 'Could not initialize Razorpay checkout.',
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
      res.status(503).json({ error: 'Payment gateway is not configured on the server.' });
      return;
    }

    const body = req.body as {
      razorpay_order_id?: unknown;
      razorpay_payment_id?: unknown;
      razorpay_signature?: unknown;
    };

    const orderId =
      typeof body?.razorpay_order_id === 'string' ? body.razorpay_order_id.trim() : '';
    const paymentId =
      typeof body?.razorpay_payment_id === 'string' ? body.razorpay_payment_id.trim() : '';
    const signature =
      typeof body?.razorpay_signature === 'string' ? body.razorpay_signature.trim() : '';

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
      expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!valid) {
      res.status(400).json({ verified: false, error: 'Payment signature mismatch.' });
      return;
    }

    res.json({
      verified: true,
      razorpayOrderId: orderId,
      razorpayPaymentId: paymentId,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API endpoint not found.' });
        return;
      }
      const indexHtml = path.resolve(distDir, 'index.html');
      if (indexHtml.startsWith(distDir + path.sep) && fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  if (typeof PORT === 'number' && !IS_PASSENGER) {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Ranga Alta server listening on http://localhost:${PORT}`);
    });
  } else {
    app.listen(PORT, () => {
      console.log(`Ranga Alta server listening on ${PORT}`);
    });
  }
}

void startServer();
