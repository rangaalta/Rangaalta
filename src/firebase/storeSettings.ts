import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { Product } from '../types';
import { db, handleFirestoreError, OperationType } from './config';

export const HOME_SETTINGS_DOC_ID = 'home';
export const MAX_FEATURED_PRODUCTS = 3;

const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]{1,128}$/;

function sanitizeProductIds(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const id = item.trim();
    if (!SAFE_ID_REGEX.test(id) || seen.has(id)) continue;
    seen.add(id);
    cleaned.push(id);
    if (cleaned.length >= MAX_FEATURED_PRODUCTS) break;
  }
  return cleaned;
}

export async function fetchFeaturedProductIds(): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'storeSettings', HOME_SETTINGS_DOC_ID));
    if (!snap.exists()) return [];
    const data = snap.data() as Record<string, unknown>;
    return sanitizeProductIds(data.featuredProductIds);
  } catch (error) {
    console.warn('Could not load featured homepage pieces, using default order:', error);
    return [];
  }
}

export async function saveFeaturedProductIdsAdmin(ids: string[]): Promise<string[]> {
  const featuredProductIds = sanitizeProductIds(ids);
  const ref = doc(db, 'storeSettings', HOME_SETTINGS_DOC_ID);
  try {
    await setDoc(ref, {
      featuredProductIds,
      updatedAt: serverTimestamp(),
    });
    return featuredProductIds;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `storeSettings/${HOME_SETTINGS_DOC_ID}`);
  }
}

export async function resetFeaturedProductIdsAdmin(): Promise<void> {
  const ref = doc(db, 'storeSettings', HOME_SETTINGS_DOC_ID);
  try {
    await setDoc(ref, {
      featuredProductIds: [],
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `storeSettings/${HOME_SETTINGS_DOC_ID}`);
  }
}

/**
 * Returns up to `count` published products matching saved admin slot order,
 * gracefully auto-filling any empty or retired slot with the next catalog item.
 */
export function resolveFeaturedProducts(
  products: Product[],
  featuredProductIds: string[],
  count = MAX_FEATURED_PRODUCTS
): Product[] {
  const byId = new Map<string, Product>();
  for (const product of products) {
    byId.set(product.id, product);
  }

  const picked: Product[] = [];
  const usedIds = new Set<string>();

  for (const id of featuredProductIds) {
    const match = byId.get(id);
    if (match && !usedIds.has(match.id)) {
      picked.push(match);
      usedIds.add(match.id);
    }
    if (picked.length >= count) return picked;
  }

  for (const product of products) {
    if (!usedIds.has(product.id)) {
      picked.push(product);
      usedIds.add(product.id);
    }
    if (picked.length >= count) return picked;
  }

  return picked;
}
