import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import {
  formatAdminError,
  isValidImageSrc,
  uploadProductImage,
} from '../firebase/products';
import {
  deleteSlideAdmin,
  fetchAllSlidesAdmin,
  importStarterSlidesAdmin,
  isSafeSlideHref,
  saveSlideAdmin,
  STARTER_SLIDES,
  swapSlideOrderAdmin,
  toggleSlideActiveAdmin,
} from '../firebase/slides';
import { AppRoute, FIELD_LIMITS, Slide } from '../types';
import { BrandImage } from './BrandImage';

interface AdminSlidesViewProps {
  onNavigate: (next: AppRoute) => void;
}

interface SlideDraft {
  eyebrow: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  sortOrder: string;
  active: boolean;
}

const STATIC_LINK_PRESETS: { label: string; href: string }[] = [
  { label: 'Shop All Pieces', href: '#/shop' },
  { label: 'Sindur Collection', href: '#/shop/sindur' },
  { label: 'Halud & Alta', href: '#/shop/halud' },
  { label: 'Bridal Duo Sets', href: '#/shop/sets' },
  { label: 'Custom Art', href: '#/shop/custom' },
  { label: 'Our Craft Story', href: '#/craft' },
  { label: 'Contact & Custom Orders', href: '#/contact' },
];

function emptyDraft(nextSortOrder: number): SlideDraft {
  return {
    eyebrow: '',
    title: '',
    subtitle: '',
    imageUrl: '',
    ctaLabel: 'Shop Collection',
    ctaHref: '#/shop',
    sortOrder: String(nextSortOrder),
    active: true,
  };
}

function slideToDraft(slide: Slide): SlideDraft {
  return {
    eyebrow: slide.eyebrow || '',
    title: slide.title,
    subtitle: slide.subtitle || '',
    imageUrl: slide.imageUrl,
    ctaLabel: slide.ctaLabel || '',
    ctaHref: slide.ctaHref || '',
    sortOrder: String(slide.sortOrder),
    active: slide.active,
  };
}

export function AdminSlidesView({ onNavigate }: AdminSlidesViewProps) {
  const { user, authReady, isAdmin, signInWithGoogle, signingIn } = useAuth();
  const { products } = useCatalog();

  const [slides, setSlides] = useState<Slide[]>([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [editingSlide, setEditingSlide] = useState<Slide | null>(null);
  const [draft, setDraft] = useState<SlideDraft>(() => emptyDraft(0));
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importingStarters, setImportingStarters] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadSlides = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const list = await fetchAllSlidesAdmin();
      setSlides(list);
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Unable to load slideshow banners.'),
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadSlides();
    }
  }, [authReady, isAdmin, loadSlides]);

  const counts = useMemo(() => {
    const active = slides.filter((s) => s.active).length;
    const hidden = slides.length - active;
    return { total: slides.length, active, hidden };
  }, [slides]);

  const existingIds = useMemo(() => new Set(slides.map((s) => s.id)), [slides]);

  const missingStarterCount = useMemo(
    () => STARTER_SLIDES.filter((s) => !existingIds.has(s.id)).length,
    [existingIds]
  );

  const linkPresets = useMemo(
    () => [
      ...STATIC_LINK_PRESETS,
      ...products.map((p) => ({
        label: `Product: ${p.name}`,
        href: `#/product/${p.slug}`,
      })),
    ],
    [products]
  );

  const matchedPresetHref = useMemo(
    () => (linkPresets.some((p) => p.href === draft.ctaHref.trim()) ? draft.ctaHref.trim() : '__custom__'),
    [linkPresets, draft.ctaHref]
  );

  const openCreate = () => {
    const nextOrder =
      slides.length > 0 ? Math.min(1000, Math.max(...slides.map((s) => s.sortOrder)) + 1) : 0;
    setEditingSlide(null);
    setDraft(emptyDraft(nextOrder));
    setFeedback(null);
    setMode('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEdit = (slide: Slide) => {
    setEditingSlide(slide);
    setDraft(slideToDraft(slide));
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
      setDraft((prev) => ({ ...prev, imageUrl: url }));
      setFeedback({ ok: true, text: 'Banner photo uploaded.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Banner photo upload failed.'),
      });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const imageUrl = draft.imageUrl.trim();
    if (!isValidImageSrc(imageUrl)) {
      setFeedback({
        ok: false,
        text: 'Upload a banner photo or paste a valid https:// image link before saving.',
      });
      return;
    }

    const ctaHref = draft.ctaHref.trim();
    if (ctaHref && !isSafeSlideHref(ctaHref)) {
      setFeedback({
        ok: false,
        text: 'Button link must be a storefront path (like #/shop) or start with https://.',
      });
      return;
    }

    setSaving(true);
    try {
      await saveSlideAdmin(
        {
          title: draft.title,
          eyebrow: draft.eyebrow,
          subtitle: draft.subtitle,
          imageUrl,
          ctaLabel: draft.ctaLabel,
          ctaHref,
          sortOrder: Number(draft.sortOrder) || 0,
          active: draft.active,
        },
        editingSlide
      );

      await loadSlides();
      setMode('list');
      setEditingSlide(null);
      setFeedback({
        ok: true,
        text: editingSlide
          ? `Updated slide "${draft.title.trim()}".`
          : `Added slide "${draft.title.trim()}" to your homepage slideshow.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Unable to save slide.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleImportStarters = async () => {
    setImportingStarters(true);
    setFeedback(null);
    try {
      const count = await importStarterSlidesAdmin(existingIds);
      await loadSlides();
      setFeedback({
        ok: true,
        text:
          count > 0
            ? `Imported ${count} starter slide(s) into your live database. Edit photos, text, or order anytime.`
            : 'All 3 starter slides are already saved in your database.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not import starter slides.'),
      });
    } finally {
      setImportingStarters(false);
    }
  };

  const handleToggleActive = async (slide: Slide) => {
    setBusyId(slide.id);
    setFeedback(null);
    try {
      await toggleSlideActiveAdmin(slide);
      setSlides((prev) =>
        prev.map((s) => (s.id === slide.id ? { ...s, active: !s.active } : s))
      );
      setFeedback({
        ok: true,
        text: slide.active
          ? `Hid slide "${slide.title}" from the homepage.`
          : `Slide "${slide.title}" is now live on the homepage.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not update slide visibility.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= slides.length) return;
    const current = slides[index];
    const neighbor = slides[targetIdx];

    // If two slides share identical sortOrder, nudge them cleanly before swapping
    const firstOrder = current.sortOrder === neighbor.sortOrder ? index : current.sortOrder;
    const secondOrder = current.sortOrder === neighbor.sortOrder ? targetIdx : neighbor.sortOrder;

    setBusyId(current.id);
    setFeedback(null);
    try {
      await swapSlideOrderAdmin(
        { ...current, sortOrder: firstOrder },
        { ...neighbor, sortOrder: secondOrder }
      );
      await loadSlides();
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not reorder slides.'),
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (slide: Slide) => {
    setBusyId(slide.id);
    setFeedback(null);
    try {
      await deleteSlideAdmin(slide.id);
      setConfirmDeleteId(null);
      setSlides((prev) => prev.filter((s) => s.id !== slide.id));
      setFeedback({ ok: true, text: `Deleted slide "${slide.title}".` });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not delete slide.'),
      });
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
            Manage Slides
          </h1>
          <p className="text-sm text-[#66594F]">
            Sign in with your store manager Google account to update your homepage slideshow banners.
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

  const hasValidPreviewImage = Boolean(draft.imageUrl.trim() && isValidImageSrc(draft.imageUrl.trim()));

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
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
              onClick={() => onNavigate({ page: 'admin-reviews' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Manage Reviews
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
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">
            {mode === 'edit'
              ? editingSlide
                ? 'Edit Slide Banner'
                : 'Add New Slide'
              : 'Manage Slides'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'edit' ? (
            <button
              type="button"
              onClick={() => {
                setMode('list');
                setEditingSlide(null);
                setFeedback(null);
              }}
              className="px-4 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
            >
              Back to Slides
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void loadSlides()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] rounded-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Slide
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
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Total Slides</p>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
                {counts.total}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Live on Homepage</p>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#8F1D21] tabular-nums mt-1">
                {counts.active}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Hidden</p>
              <p className="font-display text-2xl sm:text-3xl font-semibold text-[#66594F] tabular-nums mt-1">
                {counts.hidden}
              </p>
            </div>
          </div>

          {/* Starter slides import banner */}
          {!loading && missingStarterCount > 0 && (
            <div className="bg-[#F4EFE6] border border-[#E6DDD0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-sm">
                <p className="font-semibold text-[#1F1916]">
                  {missingStarterCount === STARTER_SLIDES.length
                    ? 'Import 3 starter slideshow banners'
                    : `${missingStarterCount} starter slide(s) are not in your database yet`}
                </p>
                <p className="text-xs text-[#66594F] mt-0.5 leading-relaxed">
                  Saves the built-in homepage banners into your live database so you can replace
                  photos, edit text, hide, or reorder them anytime.
                </p>
              </div>
              <button
                type="button"
                disabled={importingStarters}
                onClick={() => void handleImportStarters()}
                className="px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] disabled:opacity-60 rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                {importingStarters
                  ? 'Importing…'
                  : missingStarterCount === STARTER_SLIDES.length
                    ? 'Import 3 Starter Slides'
                    : `Import ${missingStarterCount} Missing Slide${missingStarterCount > 1 ? 's' : ''}`}
              </button>
            </div>
          )}

          {/* Slide cards */}
          {loading ? (
            <p className="text-sm text-[#66594F] py-8">Loading slideshow banners…</p>
          ) : slides.length === 0 ? (
            <div className="bg-white border border-[#E6DDD0] p-10 text-center space-y-3">
              <p className="font-display text-2xl font-semibold text-[#1F1916]">
                Showing built-in starter slides
              </p>
              <p className="text-sm text-[#66594F] max-w-md mx-auto leading-relaxed">
                Your homepage currently displays 3 default Ranga Alta banners. Import them above or
                add your own custom banner to take full control.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={openCreate}
                  className="px-5 py-2.5 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
                >
                  Add First Custom Slide
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {slides.map((slide, idx) => {
                const busy = busyId === slide.id;
                return (
                  <article
                    key={slide.id}
                    className="bg-white border border-[#E6DDD0] p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:gap-5"
                  >
                    <div className="w-full sm:w-48 h-32 bg-[#1F1916] border border-[#E6DDD0] overflow-hidden shrink-0">
                      <BrandImage
                        src={slide.imageUrl}
                        alt={slide.title}
                        className="w-full h-full object-cover"
                        fallbackTitle={slide.title}
                      />
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#66594F]">
                          <span className="tabular-nums font-medium text-[#1F1916]">
                            Slide {idx + 1}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-medium ${
                              slide.active ? 'text-[#2D6A4F]' : 'text-[#66594F]'
                            }`}
                          >
                            {slide.active ? 'Active' : 'Hidden'}
                          </span>
                          {slide.eyebrow && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-bengali truncate max-w-[200px]">
                                {slide.eyebrow}
                              </span>
                            </>
                          )}
                        </div>
                        <h2 className="font-display text-2xl font-semibold text-[#1F1916] leading-snug">
                          {slide.title}
                        </h2>
                        {slide.subtitle && (
                          <p className="text-xs sm:text-sm text-[#66594F] line-clamp-2 leading-relaxed">
                            {slide.subtitle}
                          </p>
                        )}
                        {(slide.ctaLabel || slide.ctaHref) && (
                          <p className="text-xs text-[#8F1D21] pt-0.5 truncate">
                            Button: <strong>{slide.ctaLabel || 'Shop Now'}</strong>
                            {slide.ctaHref ? ` → ${slide.ctaHref}` : ''}
                          </p>
                        )}
                      </div>

                      <div className="pt-3 border-t border-[#E6DDD0]/80 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleActive(slide)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E6DDD0] bg-[#FAF7F2] text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-50 rounded-sm cursor-pointer"
                          >
                            {slide.active ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Hide
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" />
                                Show
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={busy || idx === 0}
                            onClick={() => void handleMove(idx, -1)}
                            aria-label={`Move ${slide.title} up`}
                            className="inline-flex items-center justify-center w-8 h-8 border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-35 rounded-sm cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busy || idx === slides.length - 1}
                            onClick={() => void handleMove(idx, 1)}
                            aria-label={`Move ${slide.title} down`}
                            className="inline-flex items-center justify-center w-8 h-8 border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-35 rounded-sm cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEdit(slide)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                        </div>

                        {confirmDeleteId === slide.id ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="text-[11px] text-[#8F1D21]">Delete slide?</span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleDelete(slide)}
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
                            onClick={() => setConfirmDeleteId(slide.id)}
                            className="inline-flex items-center gap-1 text-xs text-[#66594F] hover:text-[#8F1D21] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Add / Edit Slide Form */
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E6DDD0] p-5 sm:p-6 space-y-5">
            <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
              Slide Copy & Link
            </h2>

            <div>
              <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                Small Label Above Headline (optional)
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.slideEyebrow}
                value={draft.eyebrow}
                onChange={(e) => setDraft((prev) => ({ ...prev, eyebrow: e.target.value }))}
                placeholder="e.g. রাঙা আলতা · Bridal Collection"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm font-bengali border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#1F1916]">
                  Headline *
                </label>
                <span className="text-[11px] text-[#66594F] tabular-nums">
                  {draft.title.length}/{FIELD_LIMITS.slideTitle}
                </span>
              </div>
              <input
                required
                type="text"
                minLength={2}
                maxLength={FIELD_LIMITS.slideTitle}
                value={draft.title}
                onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Hand-painted Sindur Pearl Gachkouto"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-[#1F1916]">
                  Short Note (optional)
                </label>
                <span className="text-[11px] text-[#66594F] tabular-nums">
                  {draft.subtitle.length}/{FIELD_LIMITS.slideSubtitle}
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={FIELD_LIMITS.slideSubtitle}
                value={draft.subtitle}
                onChange={(e) => setDraft((prev) => ({ ...prev, subtitle: e.target.value }))}
                placeholder="One crisp sentence describing the piece, offer, or occasion…"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                  Button Label (optional)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.slideCtaLabel}
                  value={draft.ctaLabel}
                  onChange={(e) => setDraft((prev) => ({ ...prev, ctaLabel: e.target.value }))}
                  placeholder="e.g. Shop Collection"
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                  Display Order (0 = first)
                </label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={draft.sortOrder}
                  onChange={(e) => setDraft((prev) => ({ ...prev, sortOrder: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm tabular-nums focus:border-[#8F1D21]"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F1916] mb-1">
                  Button Destination
                </label>
                <select
                  value={matchedPresetHref}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value === '__custom__') return;
                    setDraft((prev) => ({ ...prev, ctaHref: value }));
                  }}
                  className="w-full px-3 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                >
                  {linkPresets.map((preset) => (
                    <option key={preset.href} value={preset.href}>
                      {preset.label}
                    </option>
                  ))}
                  <option value="__custom__">Custom link…</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] text-[#66594F] mb-1">
                  Target URL (storefront path like #/shop or https://...)
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.slideCtaHref}
                  value={draft.ctaHref}
                  onChange={(e) => setDraft((prev) => ({ ...prev, ctaHref: e.target.value }))}
                  placeholder="#/shop"
                  className="w-full px-3.5 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={draft.active}
                onChange={(e) => setDraft((prev) => ({ ...prev, active: e.target.checked }))}
                className="accent-[#8F1D21]"
              />
              <span className="font-medium text-[#1F1916]">Show this slide live on homepage</span>
            </label>
          </div>

          {/* Right column: Photo upload + live banner preview + save */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <div className="bg-white border border-[#E6DDD0] p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
                Banner Photo *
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
                {uploading ? 'Uploading…' : 'Upload Banner Photo'}
              </button>

              <div>
                <label className="block text-[11px] text-[#66594F] mb-1">
                  Or paste an HTTPS image link (or /assets/brand/...)
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={draft.imageUrl}
                  onChange={(e) => setDraft((prev) => ({ ...prev, imageUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>

              {/* Live preview */}
              <div className="space-y-1.5 pt-2">
                <p className="text-[11px] font-medium text-[#66594F]">Live Banner Preview</p>
                <div className="relative h-48 w-full overflow-hidden bg-[#1F1916] border border-[#E6DDD0]">
                  {hasValidPreviewImage ? (
                    <BrandImage
                      src={draft.imageUrl.trim()}
                      alt="Slide preview"
                      className="w-full h-full object-cover"
                      fallbackTitle={draft.title || 'Slide Preview'}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#F4EFE6]/70 px-4 text-center">
                      Upload a wide landscape photo for best results
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-r from-[#1F1916]/85 via-[#1F1916]/45 to-transparent"
                  />
                  <div className="absolute inset-0 p-4 flex flex-col justify-end space-y-1">
                    {draft.eyebrow.trim() && (
                      <p className="font-bengali text-[10px] text-[#F4EFE6]/90 truncate">
                        {draft.eyebrow.trim()}
                      </p>
                    )}
                    <p className="font-display text-lg font-semibold text-white leading-tight line-clamp-2">
                      {draft.title.trim() || 'Your slide headline'}
                    </p>
                    {draft.subtitle.trim() && (
                      <p className="text-[11px] text-[#F4EFE6]/85 line-clamp-2">
                        {draft.subtitle.trim()}
                      </p>
                    )}
                    {draft.ctaLabel.trim() && draft.ctaHref.trim() && (
                      <span className="mt-1 inline-flex items-center gap-1 self-start px-2.5 py-1 text-[10px] font-medium bg-[#8F1D21] text-white rounded-sm">
                        {draft.ctaLabel.trim()}
                        <ArrowRight className="w-2.5 h-2.5" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="submit"
                disabled={saving || uploading}
                className="w-full py-3 px-6 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 rounded-sm cursor-pointer"
              >
                {saving
                  ? 'Saving…'
                  : editingSlide
                    ? 'Save Changes'
                    : 'Publish Slide'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('list');
                  setEditingSlide(null);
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
