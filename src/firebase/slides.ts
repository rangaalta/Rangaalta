import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AppRoute, FIELD_LIMITS, ProductCategory, Slide } from '../types';
import { db, handleFirestoreError, OperationType } from './config';
import { isValidImageSrc } from './products';

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export function isSafeSlideHref(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > FIELD_LIMITS.slideCtaHref) return false;
  if (trimmed.startsWith('#/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const VALID_CATS = new Set<ProductCategory>(['all', 'sindur', 'halud', 'sets', 'custom']);

export function parseInternalRoute(href?: string): AppRoute | null {
  if (!href) return null;
  const trimmed = href.trim();
  if (!trimmed.startsWith('#/')) return null;
  const parts = trimmed.replace(/^#\/?/, '').split('?')[0].split('/').filter(Boolean);
  if (parts.length === 0) return { page: 'home' };
  if (parts[0] === 'shop') {
    const maybeCat = parts[1] as ProductCategory | undefined;
    return {
      page: 'shop',
      category: maybeCat && VALID_CATS.has(maybeCat) ? maybeCat : 'all',
    };
  }
  if (parts[0] === 'product' && parts[1]) return { page: 'product', slug: parts[1] };
  if (parts[0] === 'craft') return { page: 'craft' };
  if (parts[0] === 'contact') return { page: 'contact' };
  if (parts[0] === 'delivery-policy') return { page: 'delivery-policy' };
  if (parts[0] === 'terms') return { page: 'terms' };
  if (parts[0] === 'orders') return { page: 'orders' };
  if (parts[0] === 'checkout') return { page: 'checkout' };
  return { page: 'shop' };
}

export const STARTER_SLIDES: Slide[] = [
  {
    id: 'starter-slide-01',
    eyebrow: 'রাঙা আলতা · Signature Bridal Piece',
    title: 'Hand-painted Sindur Pearl Gachkouto',
    subtitle: 'Seasoned wood vessels adorned in deep alta crimson and twin rows of ivory pearls for Shubho Drishti.',
    imageUrl: '/assets/brand/sindur_pearl_gachkouto.jpg',
    ctaLabel: 'Shop Sindur Collection',
    ctaHref: '#/product/sindur-pearl-gachkouto',
    sortOrder: 0,
    active: true,
    source: 'starter',
  },
  {
    id: 'starter-slide-02',
    eyebrow: 'Gaye Holud · Nabadwip Studio',
    title: 'Sunlit Turmeric & Maroon Brushwork',
    subtitle: 'Traditional Bengal alpana and kolka scrollwork finished with protective gloss varnish for wedding mornings.',
    imageUrl: '/assets/brand/halud_gachkouto_1.jpg',
    ctaLabel: 'Explore Halud & Alta',
    ctaHref: '#/shop/halud',
    sortOrder: 1,
    active: true,
    source: 'starter',
  },
  {
    id: 'starter-slide-03',
    eyebrow: 'Made to Order · Tatta Gifting',
    title: 'Personalised Bridal Couple Plates',
    subtitle: 'Custom Bengali calligraphy and Bor-Kone portrait plates crafted to order with pan-India delivery.',
    imageUrl: '/assets/brand/wedding_plate.jpg',
    ctaLabel: 'Browse Custom Art',
    ctaHref: '#/shop/custom',
    sortOrder: 2,
    active: true,
    source: 'starter',
  },
];

function sortSlides(list: Slide[]): Slide[] {
  return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
}

function normalizeSlideDoc(id: string, data: Record<string, unknown>): Slide {
  const rawOrder = Number(data.sortOrder);
  const sortOrder = Number.isFinite(rawOrder) ? Math.max(0, Math.min(1000, Math.round(rawOrder))) : 0;
  const rawImage = typeof data.imageUrl === 'string' ? data.imageUrl.trim() : '';
  const rawHref = typeof data.ctaHref === 'string' ? data.ctaHref.trim() : '';

  return {
    id,
    title: clip(typeof data.title === 'string' ? data.title : 'Ranga Alta', FIELD_LIMITS.slideTitle),
    eyebrow: typeof data.eyebrow === 'string' && data.eyebrow.trim() ? clip(data.eyebrow, FIELD_LIMITS.slideEyebrow) : undefined,
    subtitle: typeof data.subtitle === 'string' && data.subtitle.trim() ? clip(data.subtitle, FIELD_LIMITS.slideSubtitle) : undefined,
    imageUrl: rawImage && isValidImageSrc(rawImage) ? rawImage : '/assets/brand/sindur_pearl_gachkouto.jpg',
    ctaLabel: typeof data.ctaLabel === 'string' && data.ctaLabel.trim() ? clip(data.ctaLabel, FIELD_LIMITS.slideCtaLabel) : undefined,
    ctaHref: rawHref && isSafeSlideHref(rawHref) ? rawHref : undefined,
    sortOrder,
    active: data.active !== false,
    source: 'firestore',
    createdAt: (data.createdAt as Slide['createdAt']) ?? null,
    updatedAt: (data.updatedAt as Slide['updatedAt']) ?? null,
  };
}

export async function fetchActiveSlides(): Promise<Slide[]> {
  try {
    const q = query(collection(db, 'slides'), where('active', '==', true), limit(20));
    const snap = await getDocs(q);
    if (snap.empty) return [];
    return sortSlides(
      snap.docs.map((d) => normalizeSlideDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (error) {
    console.warn('Could not load homepage slides, falling back to starter slides:', error);
    return [];
  }
}

export async function fetchAllSlidesAdmin(): Promise<Slide[]> {
  try {
    const q = query(collection(db, 'slides'), limit(50));
    const snap = await getDocs(q);
    return sortSlides(
      snap.docs.map((d) => normalizeSlideDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'slides');
  }
}

export interface SaveSlideInput {
  id?: string;
  title: string;
  eyebrow?: string;
  subtitle?: string;
  imageUrl: string;
  ctaLabel?: string;
  ctaHref?: string;
  sortOrder: number;
  active: boolean;
}

export async function saveSlideAdmin(
  input: SaveSlideInput,
  existing?: Slide | null
): Promise<void> {
  const title = clip(input.title, FIELD_LIMITS.slideTitle);
  const eyebrow = clip(input.eyebrow, FIELD_LIMITS.slideEyebrow);
  const subtitle = clip(input.subtitle, FIELD_LIMITS.slideSubtitle);
  const imageUrl = clip(input.imageUrl, 500);
  const ctaLabel = clip(input.ctaLabel, FIELD_LIMITS.slideCtaLabel);
  const ctaHref = clip(input.ctaHref, FIELD_LIMITS.slideCtaHref);
  const sortOrder = Math.max(0, Math.min(1000, Math.round(Number(input.sortOrder) || 0)));

  if (title.length < 2) {
    throw new Error('Slide headline must be at least 2 characters.');
  }
  if (!isValidImageSrc(imageUrl)) {
    throw new Error('Please upload a slide photo or paste a valid https:// image link.');
  }
  if (ctaHref && !isSafeSlideHref(ctaHref)) {
    throw new Error('Button link must be a storefront path (#/shop) or start with https://.');
  }

  const safeId =
    existing?.id ||
    (input.id && /^[a-zA-Z0-9_\-]{1,128}$/.test(input.id)
      ? input.id
      : `slide-${Date.now().toString(36)}`);

  const ref = doc(db, 'slides', safeId);

  try {
    if (existing?.source === 'firestore') {
      const patch: Record<string, unknown> = {
        title,
        eyebrow,
        subtitle,
        imageUrl,
        ctaLabel,
        ctaHref,
        sortOrder,
        active: Boolean(input.active),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(ref, patch);
    } else {
      const payload: Record<string, unknown> = {
        title,
        imageUrl,
        sortOrder,
        active: Boolean(input.active),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (eyebrow) payload.eyebrow = eyebrow;
      if (subtitle) payload.subtitle = subtitle;
      if (ctaLabel) payload.ctaLabel = ctaLabel;
      if (ctaHref) payload.ctaHref = ctaHref;
      await setDoc(ref, payload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      existing?.source === 'firestore' ? OperationType.UPDATE : OperationType.CREATE,
      `slides/${safeId}`
    );
  }
}

export async function swapSlideOrderAdmin(a: Slide, b: Slide): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'slides', a.id), {
      sortOrder: b.sortOrder,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'slides', b.id), {
      sortOrder: a.sortOrder,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'slides');
  }
}

export async function toggleSlideActiveAdmin(slide: Slide): Promise<void> {
  try {
    await updateDoc(doc(db, 'slides', slide.id), {
      active: !slide.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `slides/${slide.id}`);
  }
}

export async function deleteSlideAdmin(slideId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'slides', slideId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `slides/${slideId}`);
  }
}

export async function importStarterSlidesAdmin(existingIds: Set<string>): Promise<number> {
  const toImport = STARTER_SLIDES.filter((s) => !existingIds.has(s.id));
  if (toImport.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const slide of toImport) {
      batch.set(doc(db, 'slides', slide.id), {
        title: clip(slide.title, FIELD_LIMITS.slideTitle),
        eyebrow: clip(slide.eyebrow, FIELD_LIMITS.slideEyebrow),
        subtitle: clip(slide.subtitle, FIELD_LIMITS.slideSubtitle),
        imageUrl: slide.imageUrl,
        ctaLabel: clip(slide.ctaLabel, FIELD_LIMITS.slideCtaLabel),
        ctaHref: clip(slide.ctaHref, FIELD_LIMITS.slideCtaHref),
        sortOrder: slide.sortOrder,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return toImport.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'slides');
  }
}
