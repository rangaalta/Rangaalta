import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { FIELD_LIMITS, Review, ReviewSource, ReviewStatus } from '../types';
import { auth, db, handleFirestoreError, OperationType } from './config';
import { isValidImageSrc } from './products';

export const STOREFRONT_PRODUCT_ID = 'storefront';
export const STOREFRONT_PRODUCT_LABEL = 'Homepage / Storewide Showcase';

export const REVIEW_SOURCE_LABELS: Record<ReviewSource, string> = {
  website: 'Website',
  facebook: 'Facebook',
  instagram: 'Instagram',
};

function clip(value: string | undefined, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

export function isSafeExternalUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > FIELD_LIMITS.reviewUrl) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function timestampToMillis(ts?: { seconds: number; nanoseconds: number } | null): number {
  if (!ts || typeof ts.seconds !== 'number') return 0;
  return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1e6);
}

function sortByNewest(reviews: Review[]): Review[] {
  return [...reviews].sort((a, b) => timestampToMillis(b.createdAt) - timestampToMillis(a.createdAt));
}

function normalizeReviewDoc(id: string, data: Record<string, unknown>): Review {
  const source: ReviewSource =
    data.source === 'facebook' || data.source === 'instagram' || data.source === 'website'
      ? data.source
      : 'website';

  const status: ReviewStatus =
    data.status === 'approved' || data.status === 'rejected' || data.status === 'pending'
      ? data.status
      : 'pending';

  const rawRating = Number(data.rating);
  const rating = Number.isFinite(rawRating) ? Math.min(5, Math.max(1, Math.round(rawRating))) : 5;

  const rawSourceUrl = typeof data.sourceUrl === 'string' ? data.sourceUrl.trim() : '';
  const rawPhotoUrl = typeof data.photoUrl === 'string' ? data.photoUrl.trim() : '';
  const rawTitle = typeof data.title === 'string' ? data.title.trim() : '';
  const rawDateLabel = typeof data.reviewDateLabel === 'string' ? data.reviewDateLabel.trim() : '';

  return {
    id,
    productId: clip(typeof data.productId === 'string' ? data.productId : STOREFRONT_PRODUCT_ID, FIELD_LIMITS.id),
    productName: clip(
      typeof data.productName === 'string' ? data.productName : STOREFRONT_PRODUCT_LABEL,
      120
    ),
    userId: clip(typeof data.userId === 'string' ? data.userId : '', FIELD_LIMITS.id),
    authorName: clip(typeof data.authorName === 'string' ? data.authorName : 'Verified Customer', FIELD_LIMITS.reviewAuthor),
    rating,
    title: rawTitle || undefined,
    body: clip(typeof data.body === 'string' ? data.body : '', FIELD_LIMITS.reviewBody),
    source,
    sourceUrl: rawSourceUrl && isSafeExternalUrl(rawSourceUrl) ? rawSourceUrl : undefined,
    photoUrl: rawPhotoUrl && isValidImageSrc(rawPhotoUrl) ? rawPhotoUrl : undefined,
    reviewDateLabel: rawDateLabel || undefined,
    status,
    createdAt: (data.createdAt as Review['createdAt']) ?? null,
    updatedAt: (data.updatedAt as Review['updatedAt']) ?? null,
  };
}

export function formatReviewDate(review: Review): string {
  if (review.reviewDateLabel?.trim()) {
    return review.reviewDateLabel.trim();
  }
  const ms = timestampToMillis(review.createdAt);
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return '';
  }
}

export function computeRatingSummary(reviews: Review[]): { average: number; count: number } {
  const approved = reviews.filter((r) => r.status === 'approved');
  if (approved.length === 0) return { average: 0, count: 0 };
  const sum = approved.reduce((acc, r) => acc + r.rating, 0);
  return {
    average: Math.round((sum / approved.length) * 10) / 10,
    count: approved.length,
  };
}

export async function fetchApprovedReviews(): Promise<Review[]> {
  try {
    const q = query(collection(db, 'reviews'), where('status', '==', 'approved'), limit(100));
    const snap = await getDocs(q);
    return sortByNewest(
      snap.docs.map((d) => normalizeReviewDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (error) {
    console.warn('Could not load approved reviews:', error);
    return [];
  }
}

export async function fetchUserOwnReviews(uid: string): Promise<Review[]> {
  if (!uid) return [];
  try {
    const q = query(collection(db, 'reviews'), where('userId', '==', uid), limit(50));
    const snap = await getDocs(q);
    return sortByNewest(
      snap.docs.map((d) => normalizeReviewDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (error) {
    console.warn('Could not load user reviews:', error);
    return [];
  }
}

export async function fetchAllReviewsAdmin(): Promise<Review[]> {
  try {
    const q = query(collection(db, 'reviews'), limit(200));
    const snap = await getDocs(q);
    return sortByNewest(
      snap.docs.map((d) => normalizeReviewDoc(d.id, d.data() as Record<string, unknown>))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }
}

export interface CustomerReviewInput {
  productId: string;
  productName: string;
  authorName: string;
  rating: number;
  title?: string;
  body: string;
}

export async function submitCustomerReview(input: CustomerReviewInput): Promise<Review> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google to submit a review.');
  }

  const productId = clip(input.productId, FIELD_LIMITS.id);
  const productName = clip(input.productName, 120);
  const authorName = clip(input.authorName || user.displayName || '', FIELD_LIMITS.reviewAuthor);
  const title = clip(input.title, FIELD_LIMITS.reviewTitle);
  const body = clip(input.body, FIELD_LIMITS.reviewBody);
  const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 0)));

  if (!/^[a-zA-Z0-9_\-]+$/.test(productId)) {
    throw new Error('Invalid product reference for this review.');
  }
  if (authorName.length < 2) {
    throw new Error('Please enter your name (at least 2 characters).');
  }
  if (body.length < 10) {
    throw new Error('Please write at least 10 characters about your experience.');
  }

  const payload: Record<string, unknown> = {
    productId,
    productName: productName.length >= 2 ? productName : 'Ranga Alta Piece',
    userId: user.uid,
    authorName,
    rating,
    body,
    source: 'website',
    status: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (title) {
    payload.title = title;
  }

  try {
    const docRef = await addDoc(collection(db, 'reviews'), payload);
    return {
      id: docRef.id,
      productId,
      productName: payload.productName as string,
      userId: user.uid,
      authorName,
      rating,
      title: title || undefined,
      body,
      source: 'website',
      status: 'pending',
      createdAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
      updatedAt: { seconds: Math.floor(Date.now() / 1000), nanoseconds: 0 },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reviews');
  }
}

export interface AdminReviewInput {
  productId: string;
  productName: string;
  authorName: string;
  rating: number;
  title?: string;
  body: string;
  source: ReviewSource;
  sourceUrl?: string;
  photoUrl?: string;
  reviewDateLabel?: string;
  status: ReviewStatus;
}

export async function saveReviewAdmin(
  input: AdminReviewInput,
  existing?: Review | null
): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as store admin to manage reviews.');
  }

  const productId = clip(input.productId, FIELD_LIMITS.id);
  const productName = clip(input.productName, 120);
  const authorName = clip(input.authorName, FIELD_LIMITS.reviewAuthor);
  const title = clip(input.title, FIELD_LIMITS.reviewTitle);
  const body = clip(input.body, FIELD_LIMITS.reviewBody);
  const sourceUrl = clip(input.sourceUrl, FIELD_LIMITS.reviewUrl);
  const photoUrl = clip(input.photoUrl, FIELD_LIMITS.reviewUrl);
  const reviewDateLabel = clip(input.reviewDateLabel, FIELD_LIMITS.reviewDateLabel);
  const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating) || 0)));

  if (!/^[a-zA-Z0-9_\-]+$/.test(productId)) {
    throw new Error('Please choose a valid product or Homepage showcase.');
  }
  if (authorName.length < 2) {
    throw new Error('Customer name must be at least 2 characters.');
  }
  if (body.length < 10) {
    throw new Error('Review text must be at least 10 characters.');
  }
  if (sourceUrl && !isSafeExternalUrl(sourceUrl)) {
    throw new Error('Post link must start with https:// or http://.');
  }
  if (photoUrl && !isValidImageSrc(photoUrl)) {
    throw new Error('Photo must be an uploaded image or a valid https:// image link.');
  }

  if (existing) {
    const patch: Record<string, unknown> = {
      productId,
      productName: productName.length >= 2 ? productName : STOREFRONT_PRODUCT_LABEL,
      authorName,
      rating,
      title,
      body,
      source: input.source,
      sourceUrl,
      photoUrl,
      reviewDateLabel,
      status: input.status,
      updatedAt: serverTimestamp(),
    };

    try {
      await updateDoc(doc(db, 'reviews', existing.id), patch);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reviews/${existing.id}`);
    }
    return;
  }

  const createStatus: ReviewStatus = input.status === 'pending' ? 'pending' : 'approved';
  const payload: Record<string, unknown> = {
    productId,
    productName: productName.length >= 2 ? productName : STOREFRONT_PRODUCT_LABEL,
    userId: user.uid,
    authorName,
    rating,
    body,
    source: input.source,
    status: createStatus,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (title) payload.title = title;
  if (sourceUrl) payload.sourceUrl = sourceUrl;
  if (photoUrl) payload.photoUrl = photoUrl;
  if (reviewDateLabel) payload.reviewDateLabel = reviewDateLabel;

  try {
    await addDoc(collection(db, 'reviews'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'reviews');
  }
}

export async function updateReviewStatusAdmin(
  reviewId: string,
  status: ReviewStatus
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function deleteReviewAdmin(reviewId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export interface StarterReviewDraft {
  id: string;
  productId: string;
  productName: string;
  authorName: string;
  rating: number;
  title: string;
  body: string;
  source: ReviewSource;
  reviewDateLabel: string;
}

export const STARTER_REVIEW_DRAFTS: StarterReviewDraft[] = [
  {
    id: 'starter-review-01',
    productId: 'sindur-pearl-gachkouto',
    productName: 'Sindur Pearl Gachkouto',
    authorName: 'Sample Draft · Ananya C. (Replace)',
    rating: 5,
    title: 'Perfect for Shubho Drishti & Sindoor Daan',
    body: 'The deep alta-red finish and twin pearl borders looked radiant under our wedding mandap lights. Every tiny white kolka stroke feels genuinely hand-painted, and the parcel reached Kolkata safely with thick cushioning.',
    source: 'instagram',
    reviewDateLabel: 'Sample Draft',
  },
  {
    id: 'starter-review-02',
    productId: 'halud-alta-gachkouto',
    productName: 'Halud Alta Classic Gachkouto',
    authorName: 'Sample Draft · Moumita S. (Replace)',
    rating: 5,
    title: 'Sunlit colour for our Gaye Holud morning',
    body: 'We picked this turmeric-yellow and maroon Gachkouto for my sister’s Gaye Holud ceremony. It stood out beautifully beside the marigolds in every photograph, and our relatives kept asking which Nabadwip studio painted it.',
    source: 'facebook',
    reviewDateLabel: 'Sample Draft',
  },
  {
    id: 'starter-review-03',
    productId: 'ranga-alta-wedding-duo',
    productName: 'Ranga Alta Bridal Duo Set',
    authorName: 'Sample Draft · Debjani M. (Replace)',
    rating: 5,
    title: 'Ready for Tatta gifting right out of the box',
    body: 'Ordered the matching red and halud duo set as part of our bridal Tatta basket. Both pieces feel sturdy in hand with a clean protective gloss coat, and the handwritten blessing note made the gifting feel truly personal.',
    source: 'website',
    reviewDateLabel: 'Sample Draft',
  },
  {
    id: 'starter-review-04',
    productId: 'bridal-couple-plate',
    productName: 'Bridal Couple Ceremonial Plate',
    authorName: 'Sample Draft · Rituparna B. (Replace)',
    rating: 5,
    title: 'Lovely Bor-Kone portrait brushwork',
    body: 'The Topor and Mukut detailing framed in crimson blossoms brought such a warm traditional Bengal feel to our Ashirbad table. We have placed it on a small stand in our living room as a Shubho Bibaho keepsake.',
    source: 'instagram',
    reviewDateLabel: 'Sample Draft',
  },
  {
    id: 'starter-review-05',
    productId: 'custom-inscribed-gachkouto',
    productName: 'Name-Inscribed Sindur Gachkouto',
    authorName: 'Sample Draft · Subhajit D. (Replace)',
    rating: 4,
    title: 'Thoughtful Bengali calligraphy keepsake',
    body: 'The bride and groom’s names blended seamlessly into the white floral vines. Custom lettering took a couple of extra days before dispatch as expected, so order at least a week ahead of your wedding date.',
    source: 'facebook',
    reviewDateLabel: 'Sample Draft',
  },
  {
    id: 'starter-review-06',
    productId: 'gaye-holud-keepsake',
    productName: 'Gaye Holud Keepsake Gachkouto',
    authorName: 'Sample Draft · Piyali G. (Replace)',
    rating: 5,
    title: 'Crisp alpana work that stays glossy',
    body: 'You can see real care in the marigold ochre and alta maroon strokes along the base. The sealed varnish wipes clean easily after rituals, and it arrived neatly wrapped ahead of the trousseau packing.',
    source: 'website',
    reviewDateLabel: 'Sample Draft',
  },
];

export async function importStarterReviewDraftsAdmin(
  existingIds: Set<string>
): Promise<number> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in as store admin to load starter review drafts.');
  }

  const toImport = STARTER_REVIEW_DRAFTS.filter((draft) => !existingIds.has(draft.id));
  if (toImport.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const draft of toImport) {
      batch.set(doc(db, 'reviews', draft.id), {
        productId: draft.productId,
        productName: draft.productName,
        userId: user.uid,
        authorName: clip(draft.authorName, FIELD_LIMITS.reviewAuthor),
        rating: draft.rating,
        title: clip(draft.title, FIELD_LIMITS.reviewTitle),
        body: clip(draft.body, FIELD_LIMITS.reviewBody),
        source: draft.source,
        reviewDateLabel: clip(draft.reviewDateLabel, FIELD_LIMITS.reviewDateLabel),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return toImport.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'reviews');
  }
}
