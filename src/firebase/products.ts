import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CATALOG } from '../data/catalog';
import { Product, ProductCategory, ProductVariant } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './config';

export const CATEGORY_LABELS: Record<Exclude<ProductCategory, 'all'>, string> = {
  sindur: 'Sindur Gachkouto',
  halud: 'Halud & Alta',
  sets: 'Bridal Sets',
  custom: 'Custom Bridal Art',
};

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export function slugifyProductName(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

export function isValidImageSrc(src: string): boolean {
  const trimmed = src.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/uploads/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface SaveProductInput {
  id?: string;
  slug: string;
  name: string;
  bengaliName: string;
  category: Exclude<ProductCategory, 'all'>;
  basePrice: number;
  tagline: string;
  description: string;
  images: string[];
  badge?: string;
  dimensions: string;
  material: string;
  leadTime: string;
  variants: ProductVariant[];
  allowInscription: boolean;
  inStock: boolean;
  published: boolean;
}

function normalizeProductDoc(id: string, data: Record<string, unknown>): Product {
  const rawVariants = Array.isArray(data.variants) ? data.variants : [];
  const variants: ProductVariant[] = rawVariants
    .map((v, idx) => {
      const m = (v || {}) as Record<string, unknown>;
      return {
        id: clip(typeof m.id === 'string' ? m.id : `variant-${idx + 1}`, 60) || `variant-${idx + 1}`,
        label: clip(typeof m.label === 'string' ? m.label : 'Standard Finish', 80),
        priceDelta: Number.isFinite(Number(m.priceDelta)) ? Math.round(Number(m.priceDelta)) : 0,
        note: clip(typeof m.note === 'string' ? m.note : '', 140),
      };
    })
    .filter((v) => v.label.length > 0);

  const rawImages = Array.isArray(data.images) ? data.images : [];
  const images = rawImages
    .filter((img): img is string => typeof img === 'string' && isValidImageSrc(img))
    .slice(0, 8);

  const category =
    data.category === 'sindur' ||
    data.category === 'halud' ||
    data.category === 'sets' ||
    data.category === 'custom'
      ? data.category
      : 'sindur';

  return {
    id,
    slug: clip(typeof data.slug === 'string' ? data.slug : id, 100),
    name: clip(typeof data.name === 'string' ? data.name : 'Handcrafted Gachkouto', 120),
    bengaliName: clip(typeof data.bengaliName === 'string' ? data.bengaliName : 'রাঙা আলতা', 120),
    category,
    categoryLabel:
      clip(typeof data.categoryLabel === 'string' ? data.categoryLabel : '', 60) ||
      CATEGORY_LABELS[category],
    basePrice: Math.max(1, Math.round(Number(data.basePrice) || 0)),
    tagline: clip(typeof data.tagline === 'string' ? data.tagline : '', 240),
    description: clip(typeof data.description === 'string' ? data.description : '', 2000),
    images: images.length > 0 ? images : ['/assets/brand/sindur_pearl_gachkouto.jpg'],
    badge: typeof data.badge === 'string' && data.badge.trim() ? data.badge.trim() : undefined,
    dimensions: clip(typeof data.dimensions === 'string' ? data.dimensions : 'Height 16 cm', 160),
    material: clip(typeof data.material === 'string' ? data.material : 'Seasoned wood', 240),
    leadTime: clip(typeof data.leadTime === 'string' ? data.leadTime : '3–4 days', 120),
    variants:
      variants.length > 0
        ? variants
        : [{ id: 'standard', label: 'Standard Finish', priceDelta: 0, note: 'Hand-painted studio finish' }],
    allowInscription: Boolean(data.allowInscription),
    inStock: data.inStock !== false,
    published: data.published !== false,
    source: 'firestore',
  };
}

export async function fetchPublishedProducts(): Promise<Product[]> {
  try {
    const q = query(
      collection(db, 'products'),
      where('published', '==', true),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeProductDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    console.warn('Could not load published Firestore products, using starter catalog:', error);
    return [];
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  try {
    const q = query(collection(db, 'products'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => normalizeProductDoc(d.id, d.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

function buildProductPayload(input: SaveProductInput, isCreate: boolean): Record<string, unknown> {
  const safeSlug = slugifyProductName(input.slug || input.name);
  const safeImages = input.images.map((s) => s.trim()).filter(isValidImageSrc).slice(0, 8);
  const safeVariants = input.variants
    .map((v, idx) => ({
      id:
        slugifyProductName(v.id || v.label).slice(0, 50) || `finish-${idx + 1}`,
      label: clip(v.label, 80),
      priceDelta: Math.max(0, Math.min(200000, Math.round(Number(v.priceDelta) || 0))),
      note: clip(v.note, 140),
    }))
    .filter((v) => v.label.length > 0)
    .slice(0, 12);

  if (safeSlug.length < 2) throw new Error('Product URL slug must contain at least 2 letters or numbers.');
  if (safeImages.length === 0) throw new Error('Please add at least one valid product photo.');
  if (safeVariants.length === 0) throw new Error('Please add at least one finish option.');

  const payload: Record<string, unknown> = {
    slug: safeSlug,
    name: clip(input.name, 120),
    bengaliName: clip(input.bengaliName, 120),
    category: input.category,
    categoryLabel: CATEGORY_LABELS[input.category],
    basePrice: Math.max(1, Math.min(500000, Math.round(Number(input.basePrice) || 1))),
    tagline: clip(input.tagline, 240),
    description: clip(input.description, 2000),
    images: safeImages,
    dimensions: clip(input.dimensions, 160),
    material: clip(input.material, 240),
    leadTime: clip(input.leadTime, 120),
    variants: safeVariants,
    allowInscription: Boolean(input.allowInscription),
    inStock: Boolean(input.inStock),
    published: Boolean(input.published),
    updatedAt: serverTimestamp(),
  };

  const badge = clip(input.badge, 40);
  if (badge) payload.badge = badge;
  if (isCreate) payload.createdAt = serverTimestamp();
  return payload;
}

export async function saveProductAdmin(
  input: SaveProductInput,
  existingProduct?: Product | null
): Promise<Product> {
  const safeId =
    input.id && /^[a-zA-Z0-9_\-]{1,128}$/.test(input.id)
      ? input.id
      : slugifyProductName(input.slug || input.name);

  if (!safeId || !/^[a-zA-Z0-9_\-]{1,128}$/.test(safeId)) {
    throw new Error('Could not generate a valid product ID.');
  }

  const isExistingFirestore = existingProduct?.source === 'firestore';
  const ref = doc(db, 'products', safeId);

  try {
    if (isExistingFirestore) {
      const patch = buildProductPayload(input, false);
      // Preserve immutable createdAt using merge:true without overwriting createdAt
      await setDoc(ref, patch, { merge: true });
    } else {
      const payload = buildProductPayload(input, true);
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isExistingFirestore ? OperationType.UPDATE : OperationType.CREATE,
      `products/${safeId}`
    );
  }

  return normalizeProductDoc(safeId, {
    ...input,
    categoryLabel: CATEGORY_LABELS[input.category],
    slug: slugifyProductName(input.slug || input.name),
  });
}

export async function deleteProductAdmin(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

export async function importStarterCatalogAdmin(existingIds: Set<string>): Promise<number> {
  const toImport = CATALOG.filter((p) => !existingIds.has(p.id));
  if (toImport.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const item of toImport) {
      const payload = buildProductPayload(
        {
          id: item.id,
          slug: item.slug,
          name: item.name,
          bengaliName: item.bengaliName,
          category: item.category,
          basePrice: item.basePrice,
          tagline: item.tagline,
          description: item.description,
          images: item.images,
          badge: item.badge,
          dimensions: item.dimensions,
          material: item.material,
          leadTime: item.leadTime,
          variants: item.variants,
          allowInscription: item.allowInscription,
          inStock: item.inStock,
          published: true,
        },
        true
      );
      batch.set(doc(db, 'products', item.id), payload);
    }
    await batch.commit();
    return toImport.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function uploadProductImage(file: File): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in as store admin to upload images.');
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Only JPEG, PNG, or WebP images are allowed.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Please pick an image smaller than 5 MB.');
  }

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read the selected image.'));
    };
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.readAsDataURL(file);
  });

  const token = await user.getIdToken();
  const resp = await fetch('/api/admin/upload-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ dataUrl }),
  });

  const result = (await resp.json()) as { url?: string; error?: string };
  if (!resp.ok || !result.url) {
    throw new Error(result.error || 'Could not upload photo.');
  }
  return result.url;
}

export interface UploadsStatus {
  persistentConfigured: boolean;
  fileCount: number;
  missingUrls: string[];
}

export async function checkAdminUploadsStatus(urls: string[]): Promise<UploadsStatus | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    const token = await user.getIdToken();
    const uploadUrls = urls.filter((u) => u.trim().startsWith('/uploads/')).slice(0, 200);
    const resp = await fetch('/api/admin/uploads-status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ urls: uploadUrls }),
    });
    if (!resp.ok) return null;
    return (await resp.json()) as UploadsStatus;
  } catch {
    return null;
  }
}

export function formatAdminError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : '';
  if (!raw) return fallback;

  try {
    const parsed = JSON.parse(raw) as { error?: string; operationType?: string; path?: string };
    if (typeof parsed?.error === 'string') {
      if (parsed.error.toLowerCase().includes('insufficient permissions')) {
        if (parsed.operationType === 'create' && parsed.path?.startsWith('products/')) {
          return 'Could not add this product — a listing with that URL slug already exists, or your admin sign-in needs a refresh. Try a unique URL slug or edit the existing item.';
        }
        return 'Permission denied. Make sure you are signed in with your verified store admin Google account, then try again.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message; return as-is below.
  }

  return raw.slice(0, 240);
}

