import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ExternalLink,
  EyeOff,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import {
  formatAdminError,
  isValidImageSrc,
  uploadProductImage,
} from '../firebase/products';
import {
  deleteReviewAdmin,
  fetchAllReviewsAdmin,
  formatReviewDate,
  importStarterReviewDraftsAdmin,
  REVIEW_SOURCE_LABELS,
  saveReviewAdmin,
  STARTER_REVIEW_DRAFTS,
  STOREFRONT_PRODUCT_ID,
  STOREFRONT_PRODUCT_LABEL,
  updateReviewStatusAdmin,
} from '../firebase/reviews';
import { AppRoute, FIELD_LIMITS, Review, ReviewSource, ReviewStatus } from '../types';
import { BrandImage } from './BrandImage';
import { StarDisplay, StarPicker } from './StarRating';

interface AdminReviewsViewProps {
  onNavigate: (next: AppRoute) => void;
}

type FilterTab = 'pending' | 'approved' | 'rejected' | 'all';

interface ReviewDraft {
  source: ReviewSource;
  authorName: string;
  productId: string;
  rating: number;
  title: string;
  body: string;
  reviewDateLabel: string;
  sourceUrl: string;
  photoUrl: string;
  status: ReviewStatus;
}

function emptyDraft(): ReviewDraft {
  return {
    source: 'facebook',
    authorName: '',
    productId: STOREFRONT_PRODUCT_ID,
    rating: 5,
    title: '',
    body: '',
    reviewDateLabel: '',
    sourceUrl: '',
    photoUrl: '',
    status: 'approved',
  };
}

function reviewToDraft(review: Review): ReviewDraft {
  return {
    source: review.source,
    authorName: review.authorName,
    productId: review.productId,
    rating: review.rating,
    title: review.title || '',
    body: review.body,
    reviewDateLabel: review.reviewDateLabel || '',
    sourceUrl: review.sourceUrl || '',
    photoUrl: review.photoUrl || '',
    status: review.status,
  };
}

export function AdminReviewsView({ onNavigate }: AdminReviewsViewProps) {
  const { user, authReady, isAdmin, signInWithGoogle, signingIn } = useAuth();
  const { products } = useCatalog();

  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>('pending');
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [editingReview, setEditingReview] = useState<Review | null>(null);
  const [draft, setDraft] = useState<ReviewDraft>(emptyDraft);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importingStarters, setImportingStarters] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [failedPhotos, setFailedPhotos] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadReviews = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const list = await fetchAllReviewsAdmin();
      setReviews(list);
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Unable to load reviews.'),
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadReviews();
    }
  }, [authReady, isAdmin, loadReviews]);

  const counts = useMemo(() => {
    const pending = reviews.filter((r) => r.status === 'pending').length;
    const approved = reviews.filter((r) => r.status === 'approved').length;
    const rejected = reviews.filter((r) => r.status === 'rejected').length;
    const social = reviews.filter((r) => r.source === 'facebook' || r.source === 'instagram').length;
    return { pending, approved, rejected, all: reviews.length, social };
  }, [reviews]);

  const existingIds = useMemo(() => new Set(reviews.map((r) => r.id)), [reviews]);

  const missingStarterCount = useMemo(
    () => STARTER_REVIEW_DRAFTS.filter((d) => !existingIds.has(d.id)).length,
    [existingIds]
  );

  const visibleReviews = useMemo(() => {
    if (activeTab === 'all') return reviews;
    return reviews.filter((r) => r.status === activeTab);
  }, [reviews, activeTab]);

  // Auto-select "all" on initial load only if zero pending reviews exist and user hasn't switched
  const didAutoTabRef = useRef(false);
  useEffect(() => {
    if (!loading && reviews.length > 0 && !didAutoTabRef.current) {
      didAutoTabRef.current = true;
      if (reviews.every((r) => r.status !== 'pending')) {
        setActiveTab('approved');
      }
    }
  }, [loading, reviews]);

  const openCreateSocial = (defaultSource: 'facebook' | 'instagram' = 'facebook') => {
    setEditingReview(null);
    setDraft({ ...emptyDraft(), source: defaultSource });
    setFeedback(null);
    setMode('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEdit = (review: Review) => {
    setEditingReview(review);
    setDraft(reviewToDraft(review));
    setFeedback(null);
    setMode('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setUploading(true);
    setFeedback(null);
    try {
      const url = await uploadProductImage(file);
      setDraft((prev) => ({ ...prev, photoUrl: url }));
      setFeedback({ ok: true, text: 'Review photo uploaded.' });
    } catch (err) {
      setFeedback({ ok: false, text: formatAdminError(err, 'Photo upload failed.') });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const trimmedPhoto = draft.photoUrl.trim();
    if (trimmedPhoto && !isValidImageSrc(trimmedPhoto)) {
      setFeedback({
        ok: false,
        text: 'Photo link must be an uploaded image or start with https:// or http://.',
      });
      return;
    }

    const selectedProduct = products.find((p) => p.id === draft.productId);
    const productName =
      draft.productId === STOREFRONT_PRODUCT_ID
        ? STOREFRONT_PRODUCT_LABEL
        : selectedProduct?.name || editingReview?.productName || STOREFRONT_PRODUCT_LABEL;

    setSaving(true);
    try {
      await saveReviewAdmin(
        {
          productId: draft.productId,
          productName,
          authorName: draft.authorName,
          rating: draft.rating,
          title: draft.title,
          body: draft.body,
          source: draft.source,
          sourceUrl: draft.sourceUrl,
          photoUrl: trimmedPhoto,
          reviewDateLabel: draft.reviewDateLabel,
          status: draft.status,
        },
        editingReview
      );

      await loadReviews();
      setMode('list');
      setActiveTab(draft.status);
      setFeedback({
        ok: true,
        text: editingReview
          ? `Updated review by "${draft.authorName}".`
          : `Added ${REVIEW_SOURCE_LABELS[draft.source]} review by "${draft.authorName}".`,
      });
    } catch (err) {
      setFeedback({ ok: false, text: formatAdminError(err, 'Unable to save review.') });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (review: Review, status: ReviewStatus) => {
    setBusyId(review.id);
    setFeedback(null);
    try {
      await updateReviewStatusAdmin(review.id, status);
      setReviews((prev) => prev.map((r) => (r.id === review.id ? { ...r, status } : r)));
      setFeedback({
        ok: true,
        text:
          status === 'approved'
            ? `Approved review by "${review.authorName}". It is now live.`
            : `Hid review by "${review.authorName}" from public display.`,
      });
    } catch (err) {
      setFeedback({ ok: false, text: formatAdminError(err, 'Could not update review status.') });
    } finally {
      setBusyId(null);
    }
  };

  const handleLoadStarterDrafts = async () => {
    setImportingStarters(true);
    setFeedback(null);
    try {
      const count = await importStarterReviewDraftsAdmin(existingIds);
      await loadReviews();
      setActiveTab('pending');
      setFeedback({
        ok: true,
        text:
          count > 0
            ? `Loaded ${count} editable starter draft(s) into Pending. Replace the sample name, date, and quote with real customer feedback before clicking Approve.`
            : 'All 6 starter review drafts are already saved in your database.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not load starter review drafts.'),
      });
    } finally {
      setImportingStarters(false);
    }
  };

  const handleDelete = async (review: Review) => {
    setBusyId(review.id);
    setFeedback(null);
    try {
      await deleteReviewAdmin(review.id);
      setConfirmDeleteId(null);
      setReviews((prev) => prev.filter((r) => r.id !== review.id));
      setFeedback({ ok: true, text: `Deleted review by "${review.authorName}".` });
    } catch (err) {
      setFeedback({ ok: false, text: formatAdminError(err, 'Could not delete review.') });
    } finally {
      setBusyId(null);
    }
  };

  if (!authReady) {
    return (
      <main className="max-w-4xl mx-auto px-6 py-24 text-center text-sm text-[#66594F]">
        Checking store access…
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-lg mx-auto px-6 py-24 text-center space-y-5">
        <BrandImage
          src="/assets/aistudio/Ranga_Alta_Bengali_Bridal_Logo_dfa00654.png"
          alt="Ranga Alta"
          className="h-20 w-auto object-contain mx-auto"
          fallbackTitle="Ranga Alta"
        />
        <div className="space-y-2">
          <h1 className="font-display text-4xl font-semibold text-[#1F1916]">
            Manage Reviews
          </h1>
          <p className="text-sm text-[#66594F]">
            Sign in with your store manager Google account to approve customer reviews and add
            Facebook or Instagram testimonials.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void signInWithGoogle()}
          disabled={signingIn}
          className="px-7 py-3 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
        >
          {signingIn ? 'Signing in…' : 'Sign in with Google'}
        </button>
      </main>
    );
  }

  if (!isAdmin) {
    return (
      <main className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-3xl font-semibold text-[#1F1916]">
          Admin Access Required
        </h1>
        <p className="text-sm text-[#66594F]">
          This page is reserved for the Ranga Alta studio owner. You are currently signed in as{' '}
          <span className="font-medium text-[#1F1916]">{user.email}</span>.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'shop' })}
          className="px-6 py-2.5 text-sm font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
        >
          Browse Shop
        </button>
      </main>
    );
  }

  const tabs: { id: FilterTab; label: string; count: number }[] = [
    { id: 'pending', label: 'Pending', count: counts.pending },
    { id: 'approved', label: 'Approved', count: counts.approved },
    { id: 'rejected', label: 'Hidden', count: counts.rejected },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#66594F]">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-products' })}
              className="inline-flex items-center gap-1 hover:text-[#8F1D21] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Manage Products
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-slides' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Slides
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-team' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Team
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'orders', tab: 'studio' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Studio Orders
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'admin-analytics' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Analytics
            </button>
          </div>
          <h1 className="font-display text-4xl font-semibold text-[#1F1916]">
            {mode === 'edit'
              ? editingReview
                ? 'Edit Review'
                : 'Add Social Review'
              : 'Manage Reviews'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'edit' ? (
            <button
              type="button"
              onClick={() => {
                setMode('list');
                setEditingReview(null);
                setFeedback(null);
              }}
              className="px-4 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
            >
              Back to Reviews
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void loadReviews()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={() => openCreateSocial('facebook')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] rounded-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Facebook / Instagram Review
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`text-xs p-3.5 border flex items-start gap-2 ${
            feedback.ok
              ? 'bg-[#2D6A4F]/5 border-[#2D6A4F]/25 text-[#2D6A4F]'
              : 'bg-[#8F1D21]/5 border-[#8F1D21]/25 text-[#8F1D21]'
          }`}
        >
          {feedback.ok ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <span className="leading-relaxed break-words">{feedback.text}</span>
        </div>
      )}

      {mode === 'list' ? (
        <div className="space-y-6">
          {/* Quick stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Pending Approval</p>
              <p className="font-display text-3xl font-semibold text-[#8F1D21] tabular-nums mt-1">
                {counts.pending}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Published Live</p>
              <p className="font-display text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
                {counts.approved}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Facebook & Instagram</p>
              <p className="font-display text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
                {counts.social}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Hidden</p>
              <p className="font-display text-3xl font-semibold text-[#66594F] tabular-nums mt-1">
                {counts.rejected}
              </p>
            </div>
          </div>

          {/* One-click starter drafts banner */}
          {!loading && missingStarterCount > 0 && (
            <div className="bg-[#F4EFE6] border border-[#E6DDD0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-sm">
                <p className="font-semibold text-[#1F1916]">
                  {missingStarterCount === STARTER_REVIEW_DRAFTS.length
                    ? 'Load 6 editable starter review drafts'
                    : `${missingStarterCount} starter review draft(s) are not in your database yet`}
                </p>
                <p className="text-xs text-[#66594F] mt-0.5 leading-relaxed">
                  Adds one draft per main product across Website, Facebook, and Instagram as{' '}
                  <strong>Pending</strong> so you can edit them with real customer details before
                  publishing.
                </p>
              </div>
              <button
                type="button"
                disabled={importingStarters}
                onClick={() => void handleLoadStarterDrafts()}
                className="px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] disabled:opacity-60 rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                {importingStarters
                  ? 'Loading drafts…'
                  : missingStarterCount === STARTER_REVIEW_DRAFTS.length
                    ? 'Load 6 Starter Drafts'
                    : `Load ${missingStarterCount} Missing Draft${missingStarterCount > 1 ? 's' : ''}`}
              </button>
            </div>
          )}

          {/* Filter tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-[#E6DDD0] pb-3">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-4 py-2 text-xs font-medium rounded-sm transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                    active
                      ? 'bg-[#1F1916] text-white'
                      : 'bg-white border border-[#E6DDD0] text-[#66594F] hover:text-[#1F1916] hover:border-[#C7B8A5]'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`tabular-nums ${active ? 'text-[#F4EFE6]/80' : 'text-[#66594F]'}`}
                  >
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Review cards */}
          {loading ? (
            <p className="text-sm text-[#66594F] py-8">Loading reviews…</p>
          ) : visibleReviews.length === 0 ? (
            <div className="bg-white border border-[#E6DDD0] p-10 text-center space-y-3">
              <p className="font-display text-2xl font-semibold text-[#1F1916]">
                No {activeTab === 'all' ? '' : activeTab === 'rejected' ? 'hidden ' : `${activeTab} `}
                reviews yet
              </p>
              <p className="text-sm text-[#66594F] max-w-md mx-auto leading-relaxed">
                {activeTab === 'pending'
                  ? 'New reviews submitted by signed-in customers will wait here until you approve them.'
                  : 'Add real customer feedback from your Facebook page or Instagram comments to feature them on your storefront.'}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => openCreateSocial('instagram')}
                  className="px-5 py-2.5 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
                >
                  Add Facebook / Instagram Review
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleReviews.map((review) => {
                const dateText = formatReviewDate(review);
                const busy = busyId === review.id;
                const showPhoto = Boolean(review.photoUrl && !failedPhotos[review.id]);

                return (
                  <article
                    key={review.id}
                    className="bg-white border border-[#E6DDD0] p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="space-y-2 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#66594F]">
                          <StarDisplay rating={review.rating} />
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-[#1F1916]">
                            {REVIEW_SOURCE_LABELS[review.source]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {review.status === 'approved'
                              ? 'Published'
                              : review.status === 'pending'
                                ? 'Pending approval'
                                : 'Hidden'}
                          </span>
                          {dateText ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{dateText}</span>
                            </>
                          ) : null}
                        </div>

                        {review.title && (
                          <h2 className="font-display text-xl font-semibold text-[#1F1916]">
                            {review.title}
                          </h2>
                        )}

                        <p className="text-sm text-[#3F352E] leading-relaxed whitespace-pre-line">
                          {review.body}
                        </p>

                        <p className="text-xs text-[#66594F] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 pt-1">
                          <span className="font-medium text-[#1F1916]">{review.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{review.productName}</span>
                          {review.sourceUrl ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <a
                                href={review.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-[#8F1D21] hover:underline underline-offset-4"
                              >
                                <span>Original post</span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            </>
                          ) : null}
                        </p>
                      </div>

                      {showPhoto && (
                        <img
                          src={review.photoUrl}
                          alt={`Attached screenshot for ${review.authorName}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedPhotos((prev) => ({ ...prev, [review.id]: true }))
                          }
                          className="w-24 h-24 object-cover border border-[#E6DDD0] bg-[#F4EFE6] shrink-0"
                        />
                      )}
                    </div>

                    {/* Action bar */}
                    <div className="pt-3 border-t border-[#E6DDD0]/80 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {review.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusChange(review, 'approved')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#2D6A4F] text-white hover:opacity-90 disabled:opacity-50 rounded-sm cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Approve
                          </button>
                        )}
                        {review.status !== 'rejected' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleStatusChange(review, 'rejected')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border border-[#E6DDD0] bg-[#FAF7F2] text-[#66594F] hover:text-[#1F1916] hover:border-[#C7B8A5] disabled:opacity-50 rounded-sm cursor-pointer"
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                            Hide
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => openEdit(review)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" />
                          Edit
                        </button>
                      </div>

                      {confirmDeleteId === review.id ? (
                        <div className="inline-flex items-center gap-2">
                          <span className="text-[11px] text-[#8F1D21]">Delete permanently?</span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDelete(review)}
                            className="px-3 py-1.5 text-xs font-medium bg-[#8F1D21] text-white rounded-sm cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1.5 text-xs text-[#66594F] hover:text-[#1F1916] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmDeleteId(review.id)}
                          className="inline-flex items-center gap-1 text-xs text-[#66594F] hover:text-[#8F1D21] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Add / Edit form */
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E6DDD0] p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
              {editingReview ? 'Review Details' : 'Import from Facebook or Instagram'}
            </h2>

            {/* Source toggle */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#1F1916]">Source Platform *</label>
              <div className="flex flex-wrap gap-2">
                {(['facebook', 'instagram'] as ReviewSource[]).map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, source: src }))}
                    className={`px-4 py-2 text-xs font-medium rounded-sm border transition-colors cursor-pointer ${
                      draft.source === src
                        ? 'bg-[#8F1D21] border-[#8F1D21] text-white'
                        : 'bg-[#FAF7F2] border-[#E6DDD0] text-[#1F1916] hover:border-[#8F1D21]'
                    }`}
                  >
                    {REVIEW_SOURCE_LABELS[src]}
                  </button>
                ))}
                {editingReview?.source === 'website' && (
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, source: 'website' }))}
                    className={`px-4 py-2 text-xs font-medium rounded-sm border transition-colors cursor-pointer ${
                      draft.source === 'website'
                        ? 'bg-[#1F1916] border-[#1F1916] text-white'
                        : 'bg-[#FAF7F2] border-[#E6DDD0] text-[#1F1916]'
                    }`}
                  >
                    Website
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                  Customer Name *
                </label>
                <input
                  required
                  type="text"
                  minLength={2}
                  maxLength={FIELD_LIMITS.reviewAuthor}
                  value={draft.authorName}
                  onChange={(e) => setDraft((prev) => ({ ...prev, authorName: e.target.value }))}
                  placeholder="e.g. Rituja Banerjee"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                  Linked Product *
                </label>
                <select
                  value={draft.productId}
                  onChange={(e) => setDraft((prev) => ({ ...prev, productId: e.target.value }))}
                  className="w-full px-3 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                >
                  <option value={STOREFRONT_PRODUCT_ID}>{STOREFRONT_PRODUCT_LABEL}</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#1F1916]">Star Rating *</label>
              <StarPicker
                value={draft.rating}
                onChange={(rating) => setDraft((prev) => ({ ...prev, rating }))}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                Headline (optional)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.reviewTitle}
                value={draft.title}
                onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="Short quote or highlight"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#1F1916]">
                  Review Text *
                </label>
                <span className="text-[11px] text-[#66594F] tabular-nums">
                  {draft.body.length}/{FIELD_LIMITS.reviewBody}
                </span>
              </div>
              <textarea
                required
                rows={4}
                minLength={10}
                maxLength={FIELD_LIMITS.reviewBody}
                value={draft.body}
                onChange={(e) => setDraft((prev) => ({ ...prev, body: e.target.value }))}
                placeholder="Paste the customer's exact Facebook comment or Instagram message…"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                  Display Date (optional)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.reviewDateLabel}
                  value={draft.reviewDateLabel}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, reviewDateLabel: e.target.value }))
                  }
                  placeholder="e.g. Nov 2026"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                  Visibility
                </label>
                {editingReview ? (
                  <select
                    value={draft.status}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, status: e.target.value as ReviewStatus }))
                    }
                    className="w-full px-3 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                  >
                    <option value="approved">Published Live</option>
                    <option value="pending">Pending Approval</option>
                    <option value="rejected">Hidden</option>
                  </select>
                ) : (
                  <select
                    value={draft.status === 'pending' ? 'pending' : 'approved'}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, status: e.target.value as ReviewStatus }))
                    }
                    className="w-full px-3 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                  >
                    <option value="approved">Publish immediately</option>
                    <option value="pending">Save as pending draft</option>
                  </select>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                Original Post Link (optional)
              </label>
              <input
                type="url"
                maxLength={FIELD_LIMITS.reviewUrl}
                value={draft.sourceUrl}
                onChange={(e) => setDraft((prev) => ({ ...prev, sourceUrl: e.target.value }))}
                placeholder="https://www.instagram.com/p/..."
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
              <p className="text-[11px] text-[#66594F] mt-1">
                Adds a quiet “View post” link on the storefront card so shoppers can verify it.
              </p>
            </div>
          </div>

          {/* Right column: Screenshot / photo + Save */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <div className="bg-white border border-[#E6DDD0] p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
                Photo or Screenshot (optional)
              </h2>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleUploadPhoto}
                className="hidden"
              />

              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium border border-[#D8CCBC] bg-[#FAF7F2] text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-60 rounded-sm cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                {uploading ? 'Uploading…' : 'Upload Screenshot / Photo'}
              </button>

              <div>
                <label className="block text-[11px] text-[#66594F] mb-1">
                  Or paste an HTTPS image link
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.reviewUrl}
                  value={draft.photoUrl}
                  onChange={(e) => setDraft((prev) => ({ ...prev, photoUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>

              {draft.photoUrl.trim() && isValidImageSrc(draft.photoUrl.trim()) && (
                <div className="relative w-36 h-36 border border-[#E6DDD0] bg-[#F4EFE6] overflow-hidden">
                  <img
                    src={draft.photoUrl.trim()}
                    alt="Review preview"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, photoUrl: '' }))}
                    aria-label="Remove review photo"
                    className="absolute top-1.5 right-1.5 p-1 bg-[#1F1916]/80 text-white rounded-sm hover:bg-[#8F1D21] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="submit"
                disabled={saving || uploading}
                className="w-full py-3 px-6 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
              >
                {saving
                  ? 'Saving…'
                  : editingReview
                    ? 'Save Changes'
                    : draft.status === 'pending'
                      ? 'Save as Pending'
                      : 'Publish Review'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('list');
                  setEditingReview(null);
                  setFeedback(null);
                }}
                className="w-full py-2.5 px-6 text-xs font-medium border border-[#E6DDD0] bg-white text-[#66594F] hover:text-[#1F1916] rounded-sm cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </form>
      )}
    </main>
  );
}
