import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  ImagePlus,
  Link as LinkIcon,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCatalog } from '../context/CatalogContext';
import { CATALOG, formatINR } from '../data/catalog';
import {
  CATEGORY_LABELS,
  checkAdminUploadsStatus,
  deleteProductAdmin,
  fetchAllProductsAdmin,
  formatAdminError,
  importStarterCatalogAdmin,
  isValidImageSrc,
  saveProductAdmin,
  slugifyProductName,
  UploadsStatus,
  uploadProductImage,
} from '../firebase/products';
import {
  resetFeaturedProductIdsAdmin,
  resolveFeaturedProducts,
  saveFeaturedProductIdsAdmin,
} from '../firebase/storeSettings';
import { AppRoute, Product, ProductCategory, ProductVariant } from '../types';
import { BrandImage } from './BrandImage';

interface AdminProductsViewProps {
  onNavigate: (next: AppRoute) => void;
}

interface DraftForm {
  id?: string;
  name: string;
  bengaliName: string;
  slug: string;
  category: Exclude<ProductCategory, 'all'>;
  basePrice: string;
  badge: string;
  tagline: string;
  description: string;
  dimensions: string;
  material: string;
  leadTime: string;
  images: string[];
  variants: ProductVariant[];
  allowInscription: boolean;
  inStock: boolean;
  published: boolean;
}

function emptyDraft(): DraftForm {
  return {
    name: '',
    bengaliName: '',
    slug: '',
    category: 'sindur',
    basePrice: '350',
    badge: '',
    tagline: '',
    description: '',
    dimensions: 'Height 16 cm · Base 6.5 cm',
    material: 'Seasoned wood, hand-painted acrylic lacquer, gloss varnish',
    leadTime: '3–4 days crafting + shipping',
    images: [],
    variants: [
      {
        id: 'standard-finish',
        label: 'Standard Finish',
        priceDelta: 0,
        note: 'Hand-painted studio finish',
      },
    ],
    allowInscription: true,
    inStock: true,
    published: true,
  };
}

function productToDraft(product: Product): DraftForm {
  return {
    id: product.id,
    name: product.name,
    bengaliName: product.bengaliName,
    slug: product.slug,
    category: product.category,
    basePrice: String(product.basePrice),
    badge: product.badge || '',
    tagline: product.tagline,
    description: product.description,
    dimensions: product.dimensions,
    material: product.material,
    leadTime: product.leadTime,
    images: [...product.images],
    variants: product.variants.map((v) => ({ ...v })),
    allowInscription: product.allowInscription,
    inStock: product.inStock,
    published: product.published !== false,
  };
}

export function AdminProductsView({ onNavigate }: AdminProductsViewProps) {
  const { user, authReady, isAdmin, signInWithGoogle, signingIn } = useAuth();
  const { products: liveCatalogProducts, featuredProductIds, refreshCatalog } = useCatalog();

  const [firestoreItems, setFirestoreItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<'list' | 'edit'>('list');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [slugTouched, setSlugTouched] = useState(false);
  const [draft, setDraft] = useState<DraftForm>(emptyDraft);

  const [urlInput, setUrlInput] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [importing, setImporting] = useState(false);
  const [savingFeatured, setSavingFeatured] = useState(false);
  const [featuredDraft, setFeaturedDraft] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploadsStatus, setUploadsStatus] = useState<UploadsStatus | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadAdminProducts = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const items = await fetchAllProductsAdmin();
      setFirestoreItems(items);
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Unable to load products.'),
      });
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (authReady && isAdmin) {
      void loadAdminProducts();
    }
  }, [authReady, isAdmin, loadAdminProducts]);

  const mergedList = useMemo(() => {
    const map = new Map<string, Product>();
    for (const starter of CATALOG) {
      map.set(starter.id, { ...starter, published: true, source: 'starter' });
    }
    for (const remote of firestoreItems) {
      map.set(remote.id, remote);
    }
    return Array.from(map.values());
  }, [firestoreItems]);

  const publishedChoices = useMemo(() => {
    const fromMerged = mergedList.filter((p) => p.published !== false);
    return fromMerged.length > 0 ? fromMerged : liveCatalogProducts;
  }, [mergedList, liveCatalogProducts]);

  const currentFeaturedOrder = useMemo(
    () => resolveFeaturedProducts(publishedChoices, featuredProductIds, 3),
    [publishedChoices, featuredProductIds]
  );

  const featuredRankById = useMemo(() => {
    const map = new Map<string, number>();
    currentFeaturedOrder.forEach((item, index) => {
      map.set(item.id, index + 1);
    });
    return map;
  }, [currentFeaturedOrder]);

  useEffect(() => {
    const nextIds = currentFeaturedOrder.map((p) => p.id);
    setFeaturedDraft((prev) => {
      if (prev.length === nextIds.length && prev.every((id, idx) => id === nextIds[idx])) {
        return prev;
      }
      return nextIds;
    });
  }, [currentFeaturedOrder]);

  const featuredDirty = useMemo(() => {
    const savedIds = currentFeaturedOrder.map((p) => p.id);
    return (
      featuredDraft.length !== savedIds.length ||
      featuredDraft.some((id, idx) => id !== savedIds[idx])
    );
  }, [featuredDraft, currentFeaturedOrder]);

  const handleFeaturedSlotChange = (slotIdx: number, productId: string) => {
    setFeaturedDraft((prev) => {
      const next = [...prev];
      next[slotIdx] = productId;
      return next;
    });
  };

  const handleSaveFeatured = async () => {
    const picked = featuredDraft.filter(Boolean);
    if (picked.length === 0) return;
    setSavingFeatured(true);
    setFeedback(null);
    try {
      await saveFeaturedProductIdsAdmin(picked);
      await refreshCatalog();
      setFeedback({
        ok: true,
        text: 'Updated your homepage Most-loved wedding pieces trio.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not save featured pieces.'),
      });
    } finally {
      setSavingFeatured(false);
    }
  };

  const handleResetFeatured = async () => {
    setSavingFeatured(true);
    setFeedback(null);
    try {
      await resetFeaturedProductIdsAdmin();
      await refreshCatalog();
      setFeedback({
        ok: true,
        text: 'Reset Most-loved wedding pieces back to the default catalog order.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not reset featured pieces.'),
      });
    } finally {
      setSavingFeatured(false);
    }
  };

  const refreshUploadsHealth = useCallback(async () => {
    if (!isAdmin) return;
    const allUrls = mergedList.flatMap((p) => p.images);
    const status = await checkAdminUploadsStatus(allUrls);
    if (status) {
      setUploadsStatus(status);
    }
  }, [isAdmin, mergedList]);

  useEffect(() => {
    if (authReady && isAdmin && mergedList.length > 0) {
      void refreshUploadsHealth();
    }
  }, [authReady, isAdmin, mergedList, refreshUploadsHealth]);

  const missingUrlSet = useMemo(
    () => new Set(uploadsStatus?.missingUrls ?? []),
    [uploadsStatus]
  );

  const existingFirestoreIds = useMemo(
    () => new Set(firestoreItems.map((p) => p.id)),
    [firestoreItems]
  );

  const unimportedStarterCount = useMemo(
    () => CATALOG.filter((p) => !existingFirestoreIds.has(p.id)).length,
    [existingFirestoreIds]
  );

  const normalizedDraftSlug = useMemo(
    () => slugifyProductName(draft.slug || draft.name),
    [draft.slug, draft.name]
  );

  const slugCollision = useMemo(() => {
    if (editingProduct || !normalizedDraftSlug) return null;
    return (
      mergedList.find(
        (item) =>
          item.id.toLowerCase() === normalizedDraftSlug.toLowerCase() ||
          item.slug.toLowerCase() === normalizedDraftSlug.toLowerCase()
      ) || null
    );
  }, [editingProduct, mergedList, normalizedDraftSlug]);

  const suggestedUniqueSlug = useMemo(() => {
    if (!slugCollision) return '';
    const base = normalizedDraftSlug.replace(/-\d+$/, '') || 'product';
    const taken = new Set(
      mergedList.flatMap((item) => [item.id.toLowerCase(), item.slug.toLowerCase()])
    );
    for (let n = 2; n < 200; n++) {
      const candidate = `${base}-${n}`;
      if (!taken.has(candidate)) return candidate;
    }
    return `${base}-${Date.now().toString(36).slice(-4)}`;
  }, [slugCollision, normalizedDraftSlug, mergedList]);

  const openCreate = () => {
    setEditingProduct(null);
    setDraft(emptyDraft());
    setSlugTouched(false);
    setUrlInput('');
    setFeedback(null);
    setMode('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEdit = (product: Product) => {
    setEditingProduct(product);
    setDraft(productToDraft(product));
    setSlugTouched(true);
    setUrlInput('');
    setFeedback(null);
    setMode('edit');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleImportStarters = async () => {
    setImporting(true);
    setFeedback(null);
    try {
      const count = await importStarterCatalogAdmin(existingFirestoreIds);
      await loadAdminProducts();
      await refreshCatalog();
      setFeedback({
        ok: true,
        text:
          count > 0
            ? `Imported ${count} starter piece(s) into your live database.`
            : 'All starter pieces are already in your database.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not import starter catalog.'),
      });
    } finally {
      setImporting(false);
    }
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (draft.images.length >= 8) {
      setFeedback({ ok: false, text: 'Maximum 8 photos per product.' });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const uploadedUrl = await uploadProductImage(file);
      setDraft((prev) => ({ ...prev, images: [...prev.images, uploadedUrl].slice(0, 8) }));
      setUploadsStatus((prev) =>
        prev ? { ...prev, fileCount: prev.fileCount + 1 } : prev
      );
      setFeedback({ ok: true, text: 'Photo uploaded and attached.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Photo upload failed.'),
      });
    } finally {
      setUploading(false);
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = urlInput.trim();
    if (!isValidImageSrc(trimmed)) {
      setFeedback({
        ok: false,
        text: 'Enter a valid https:// image link (or /assets/... path).',
      });
      return;
    }
    if (draft.images.length >= 8) {
      setFeedback({ ok: false, text: 'Maximum 8 photos per product.' });
      return;
    }
    setDraft((prev) => ({ ...prev, images: [...prev.images, trimmed] }));
    setUrlInput('');
    setFeedback(null);
  };

  const setAsCover = (index: number) => {
    if (index === 0) return;
    setDraft((prev) => {
      const next = [...prev.images];
      const [picked] = next.splice(index, 1);
      next.unshift(picked);
      return { ...prev, images: next };
    });
  };

  const removeImage = (index: number) => {
    setDraft((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== index),
    }));
  };

  const updateVariant = (idx: number, patch: Partial<ProductVariant>) => {
    setDraft((prev) => ({
      ...prev,
      variants: prev.variants.map((v, i) => (i === idx ? { ...v, ...patch } : v)),
    }));
  };

  const addVariantRow = () => {
    if (draft.variants.length >= 12) return;
    setDraft((prev) => ({
      ...prev,
      variants: [
        ...prev.variants,
        {
          id: `finish-${Date.now().toString(36)}`,
          label: '',
          priceDelta: 0,
          note: '',
        },
      ],
    }));
  };

  const removeVariantRow = (idx: number) => {
    if (draft.variants.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (draft.images.length === 0) {
      setFeedback({
        ok: false,
        text: 'Please upload a photo or add an image link before saving.',
      });
      return;
    }

    const basePriceNum = Number(draft.basePrice);
    if (!Number.isFinite(basePriceNum) || basePriceNum < 1) {
      setFeedback({ ok: false, text: 'Base price must be at least ₹1.' });
      return;
    }

    if (slugCollision) {
      setFeedback({
        ok: false,
        text: `A product with the URL slug "${normalizedDraftSlug}" already exists. Choose a unique slug (for example "${suggestedUniqueSlug}") or edit "${slugCollision.name}".`,
      });
      return;
    }

    setSaving(true);
    try {
      await saveProductAdmin(
        {
          id: editingProduct?.id || draft.id,
          name: draft.name,
          bengaliName: draft.bengaliName || draft.name,
          slug: draft.slug || slugifyProductName(draft.name),
          category: draft.category,
          basePrice: basePriceNum,
          badge: draft.badge,
          tagline: draft.tagline || draft.name,
          description: draft.description || draft.tagline || draft.name,
          dimensions: draft.dimensions,
          material: draft.material,
          leadTime: draft.leadTime,
          images: draft.images,
          variants: draft.variants,
          allowInscription: draft.allowInscription,
          inStock: draft.inStock,
          published: draft.published,
        },
        editingProduct
      );

      await loadAdminProducts();
      await refreshCatalog();
      setMode('list');
      setFeedback({
        ok: true,
        text: editingProduct
          ? `Updated "${draft.name}". Changes are now live on the Shop page.`
          : `Published "${draft.name}". It is now visible on your Collection page.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Unable to save product.'),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (product: Product) => {
    if (product.source !== 'firestore') {
      setFeedback({
        ok: false,
        text: 'Import starter pieces first if you want to edit or hide them permanently.',
      });
      return;
    }
    try {
      await deleteProductAdmin(product.id);
      setConfirmDeleteId(null);
      await loadAdminProducts();
      await refreshCatalog();
      setFeedback({ ok: true, text: `Deleted "${product.name}".` });
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not delete product.'),
      });
    }
  };

  const handleToggleStock = async (product: Product) => {
    try {
      await saveProductAdmin(
        {
          id: product.id,
          slug: product.slug,
          name: product.name,
          bengaliName: product.bengaliName,
          category: product.category,
          basePrice: product.basePrice,
          tagline: product.tagline,
          description: product.description,
          images: product.images,
          badge: product.badge,
          dimensions: product.dimensions,
          material: product.material,
          leadTime: product.leadTime,
          variants: product.variants,
          allowInscription: product.allowInscription,
          inStock: !product.inStock,
          published: product.published !== false,
        },
        product
      );
      await loadAdminProducts();
      await refreshCatalog();
    } catch (err) {
      setFeedback({
        ok: false,
        text: formatAdminError(err, 'Could not update stock status.'),
      });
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
            Manage Products
          </h1>
          <p className="text-sm text-[#66594F]">
            Sign in with your store manager Google account to add or edit Gachkouto listings.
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

  const previewPrice = Math.max(0, Math.round(Number(draft.basePrice) || 0));

  return (
    <main className="max-w-6xl mx-auto px-6 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6DDD0] pb-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#66594F]">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'orders', tab: 'studio' })}
              className="inline-flex items-center gap-1 hover:text-[#8F1D21] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Studio Orders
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
              onClick={() => onNavigate({ page: 'admin-analytics' })}
              className="hover:text-[#8F1D21] cursor-pointer"
            >
              Analytics
            </button>
          </div>
          <h1 className="font-display text-4xl font-semibold text-[#1F1916]">
            {mode === 'edit'
              ? editingProduct
                ? `Edit ${editingProduct.name}`
                : 'Add New Product'
              : 'Manage Products'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {mode === 'edit' ? (
            <button
              type="button"
              onClick={() => {
                setMode('list');
                setFeedback(null);
              }}
              className="px-4 py-2 text-xs font-medium border border-[#E6DDD0] bg-white text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
            >
              Back to Inventory
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => void loadAdminProducts()}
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
                Add Product
              </button>
            </>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`text-xs p-3.5 border flex items-start gap-2 max-w-full overflow-hidden ${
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
          <span className="min-w-0 break-words [overflow-wrap:anywhere] leading-relaxed">
            {feedback.text}
          </span>
        </div>
      )}

      {mode === 'list' ? (
        <div className="space-y-6">
          {/* Quick stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Total Listings</p>
              <p className="font-display text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
                {mergedList.length}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Saved in Database</p>
              <p className="font-display text-3xl font-semibold text-[#8F1D21] tabular-nums mt-1">
                {firestoreItems.length}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">In Stock</p>
              <p className="font-display text-3xl font-semibold text-[#1F1916] tabular-nums mt-1">
                {mergedList.filter((p) => p.inStock).length}
              </p>
            </div>
            <div className="bg-white border border-[#E6DDD0] p-4">
              <p className="text-xs text-[#66594F]">Hidden Drafts</p>
              <p className="font-display text-3xl font-semibold text-[#66594F] tabular-nums mt-1">
                {mergedList.filter((p) => p.published === false).length}
              </p>
            </div>
          </div>

          {uploadsStatus &&
            (!uploadsStatus.persistentConfigured || missingUrlSet.size > 0) && (
              <div className="bg-[#FAF7F2] border border-[#E6DDD0] p-4 sm:p-5 space-y-1.5 text-xs text-[#3F352E] leading-relaxed">
                <p className="font-semibold text-[#1F1916] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-[#8F1D21] shrink-0" aria-hidden="true" />
                  <span>
                    {missingUrlSet.size > 0
                      ? `${missingUrlSet.size} uploaded photo(s) are missing from the server`
                      : 'Persistent photo storage is not configured yet'}
                  </span>
                </p>
                {missingUrlSet.size > 0 && (
                  <p className="text-[#66594F] break-words">
                    Your product listings are still saved safely. Click <strong>Edit</strong> on
                    any flagged item below to remove missing frames and re-upload photos (or paste
                    permanent HTTPS image links).
                  </p>
                )}
                {!uploadsStatus.persistentConfigured && (
                  <p className="text-[#66594F] break-words">
                    On Hostinger, create a folder outside your app directory and set{' '}
                    <span className="font-medium text-[#1F1916]">UPLOADS_DIR</span> to its full
                    path in Environment Variables so future redeploys never erase uploaded photos.
                  </p>
                )}
              </div>
            )}

          {unimportedStarterCount > 0 && (
            <div className="bg-[#F4EFE6] border border-[#E6DDD0] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="text-sm">
                <p className="font-semibold text-[#1F1916]">
                  {unimportedStarterCount} built-in starter piece(s) are not yet saved in your
                  live database
                </p>
                <p className="text-xs text-[#66594F] mt-0.5">
                  Import them with one click so every item can be edited, restocked, or hidden.
                </p>
              </div>
              <button
                type="button"
                disabled={importing}
                onClick={() => void handleImportStarters()}
                className="px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] disabled:opacity-60 rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                {importing ? 'Importing…' : 'Import Starter Catalog'}
              </button>
            </div>
          )}

          {/* Homepage Featured Pieces 3-slot selector */}
          <section className="bg-white border border-[#E6DDD0] p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#E6DDD0] pb-4">
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#8F1D21]">Homepage Curation</p>
                <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
                  Most-loved wedding pieces (3 Slots)
                </h2>
                <p className="text-xs text-[#66594F]">
                  Choose which 3 published pieces appear side by side on your homepage and in what
                  order.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {featuredProductIds.length > 0 && (
                  <button
                    type="button"
                    disabled={savingFeatured}
                    onClick={() => void handleResetFeatured()}
                    className="px-3.5 py-2 text-xs font-medium border border-[#E6DDD0] bg-[#FAF7F2] text-[#66594F] hover:text-[#1F1916] hover:border-[#8F1D21] disabled:opacity-50 rounded-sm whitespace-nowrap cursor-pointer"
                  >
                    Reset to Default
                  </button>
                )}
                <button
                  type="button"
                  disabled={savingFeatured || (!featuredDirty && featuredProductIds.length > 0)}
                  onClick={() => void handleSaveFeatured()}
                  className="px-4 py-2 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-50 rounded-sm whitespace-nowrap cursor-pointer"
                >
                  {savingFeatured ? 'Saving…' : 'Save Featured Pieces'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0, 1, 2].map((slotIdx) => {
                const selectedId = featuredDraft[slotIdx] || '';
                const selectedProduct = publishedChoices.find((p) => p.id === selectedId);
                const takenByOthers = new Set(
                  featuredDraft.filter((id, idx) => idx !== slotIdx && Boolean(id))
                );

                return (
                  <div
                    key={slotIdx}
                    className="bg-[#FAF7F2] border border-[#E6DDD0] p-4 space-y-3 flex flex-col justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <BrandImage
                        src={selectedProduct?.images[0] || '/assets/brand/sindur_pearl_gachkouto.jpg'}
                        alt={selectedProduct?.name || `Featured slot ${slotIdx + 1}`}
                        className="w-12 h-14 object-cover bg-[#F4EFE6] border border-[#E6DDD0] shrink-0"
                        fallbackTitle={`Slot ${slotIdx + 1}`}
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#8F1D21]">
                          Slot {slotIdx + 1}
                        </p>
                        <p className="text-sm font-medium text-[#1F1916] truncate">
                          {selectedProduct?.name || 'Choose a piece'}
                        </p>
                        {selectedProduct && (
                          <p className="text-xs text-[#66594F] tabular-nums">
                            {formatINR(selectedProduct.basePrice)}
                          </p>
                        )}
                      </div>
                    </div>

                    <select
                      aria-label={`Select product for homepage slot ${slotIdx + 1}`}
                      value={selectedId}
                      onChange={(e) => handleFeaturedSlotChange(slotIdx, e.target.value)}
                      className="w-full px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-white text-[#1F1916] rounded-sm focus:border-[#8F1D21]"
                    >
                      {publishedChoices.map((choice) => (
                        <option
                          key={choice.id}
                          value={choice.id}
                          disabled={takenByOthers.has(choice.id)}
                        >
                          {choice.name} ({formatINR(choice.basePrice)})
                          {takenByOthers.has(choice.id) ? ' — selected' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Inventory grid */}
          <div className="bg-white border border-[#E6DDD0] overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F4EFE6] text-xs text-[#66594F] border-b border-[#E6DDD0]">
                <tr>
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Base Price</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DDD0]">
                {mergedList.map((product) => {
                  const missingCount = product.images.filter((url) => missingUrlSet.has(url)).length;
                  return (
                  <tr key={product.id} className="align-middle">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <BrandImage
                          src={product.images[0]}
                          alt={product.name}
                          className="w-12 h-14 object-cover bg-[#F4EFE6] border border-[#E6DDD0] shrink-0"
                          fallbackTitle={product.name}
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-[#1F1916] truncate">{product.name}</p>
                          <p className="font-bengali text-xs text-[#66594F] truncate">
                            {product.bengaliName}
                          </p>
                          <p className="text-[11px] text-[#66594F] mt-0.5 tabular-nums">
                            {product.variants.length} finish(es) · {product.images.length} photo(s)
                            {product.source === 'starter' ? ' · Starter' : ''}
                            {featuredRankById.has(product.id) ? (
                              <>
                                {' · '}
                                <span className="text-[#8F1D21] font-medium">
                                  Featured #{featuredRankById.get(product.id)}
                                </span>
                              </>
                            ) : null}
                          </p>
                          {missingCount > 0 && (
                            <p className="text-[11px] text-[#8F1D21] font-medium mt-0.5">
                              {missingCount} photo{missingCount > 1 ? 's' : ''} missing — edit to
                              re-upload
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#66594F] whitespace-nowrap">
                      {product.categoryLabel}
                    </td>
                    <td className="py-3.5 px-4 text-sm font-semibold text-[#1F1916] tabular-nums whitespace-nowrap">
                      {formatINR(product.basePrice)}
                    </td>
                    <td className="py-3.5 px-4 text-xs whitespace-nowrap">
                      <div className="space-y-1">
                        <button
                          type="button"
                          onClick={() => void handleToggleStock(product)}
                          className={`font-medium underline underline-offset-4 cursor-pointer ${
                            product.inStock ? 'text-[#2D6A4F]' : 'text-[#8F1D21]'
                          }`}
                        >
                          {product.inStock ? 'In Stock' : 'Out of Stock'}
                        </button>
                        {product.published === false && (
                          <p className="text-[11px] text-[#66594F]">Hidden from shop</p>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate({ page: 'product', slug: product.slug })}
                          className="p-2 text-[#66594F] hover:text-[#1F1916] cursor-pointer"
                          title="View live page"
                          aria-label={`View ${product.name}`}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(product)}
                          className="px-3 py-1.5 text-xs font-medium border border-[#E6DDD0] bg-[#FAF7F2] text-[#1F1916] hover:border-[#8F1D21] rounded-sm cursor-pointer"
                        >
                          Edit
                        </button>
                        {product.source === 'firestore' &&
                          (confirmDeleteId === product.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDelete(product)}
                                className="px-2.5 py-1.5 text-xs font-medium bg-[#8F1D21] text-white rounded-sm cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs text-[#66594F] cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(product.id)}
                              className="p-2 text-[#66594F] hover:text-[#8F1D21] cursor-pointer"
                              title="Delete product"
                              aria-label={`Delete ${product.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Editor Form */
        <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Product Details & Variants */}
          <div className="lg:col-span-7 space-y-6">
            <section className="bg-white border border-[#E6DDD0] p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
                Product Identity
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1916] mb-1">
                    Product Name *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={120}
                    value={draft.name}
                    onChange={(e) => {
                      const nextName = e.target.value;
                      setDraft((prev) => ({
                        ...prev,
                        name: nextName,
                        slug: slugTouched ? prev.slug : slugifyProductName(nextName),
                      }));
                    }}
                    placeholder="e.g. Royal Lotus Gachkouto"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1916] mb-1">
                    Bengali Name *
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={120}
                    value={draft.bengaliName}
                    onChange={(e) => setDraft((prev) => ({ ...prev, bengaliName: e.target.value }))}
                    placeholder="e.g. রাজকীয় পদ্ম গাছকৌটো"
                    className="w-full px-3.5 py-2.5 text-sm font-bengali border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1916] mb-1">
                    Category *
                  </label>
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        category: e.target.value as Exclude<ProductCategory, 'all'>,
                      }))
                    }
                    className="w-full px-3 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                  >
                    {(Object.keys(CATEGORY_LABELS) as Exclude<ProductCategory, 'all'>[]).map(
                      (key) => (
                        <option key={key} value={key}>
                          {CATEGORY_LABELS[key]}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1F1916] mb-1">
                    Base Price (₹) *
                  </label>
                  <input
                    required
                    type="number"
                    min={1}
                    max={500000}
                    value={draft.basePrice}
                    onChange={(e) => setDraft((prev) => ({ ...prev, basePrice: e.target.value }))}
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm tabular-nums focus:border-[#8F1D21]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#1F1916] mb-1">
                    Badge (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={40}
                    value={draft.badge}
                    onChange={(e) => setDraft((prev) => ({ ...prev, badge: e.target.value }))}
                    placeholder="e.g. Limited Run"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  URL Slug *
                </label>
                <input
                  required
                  type="text"
                  maxLength={100}
                  value={draft.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setDraft((prev) => ({
                      ...prev,
                      slug: slugifyProductName(e.target.value),
                    }));
                  }}
                  placeholder="royal-lotus-gachkouto"
                  className={`w-full px-3.5 py-2 text-xs border bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] ${
                    slugCollision ? 'border-[#8F1D21]' : 'border-[#E6DDD0]'
                  }`}
                />
                {slugCollision && (
                  <div className="mt-2 p-3 bg-[#8F1D21]/5 border border-[#8F1D21]/25 text-xs text-[#8F1D21] space-y-2">
                    <p className="break-words leading-relaxed">
                      A listing with slug <strong>{normalizedDraftSlug}</strong> already exists (
                      <strong>{slugCollision.name}</strong>). Choose a unique slug or edit the
                      existing listing.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSlugTouched(true);
                          setDraft((prev) => ({ ...prev, slug: suggestedUniqueSlug }));
                          setFeedback(null);
                        }}
                        className="px-3 py-1.5 text-[11px] font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
                      >
                        Use {suggestedUniqueSlug}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(slugCollision)}
                        className="px-3 py-1.5 text-[11px] font-medium border border-[#8F1D21] text-[#8F1D21] hover:bg-white rounded-sm cursor-pointer"
                      >
                        Edit existing
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Short Tagline *
                </label>
                <input
                  required
                  type="text"
                  maxLength={240}
                  value={draft.tagline}
                  onChange={(e) => setDraft((prev) => ({ ...prev, tagline: e.target.value }))}
                  placeholder="One crisp line summarizing the finish and craft"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Full Description *
                </label>
                <textarea
                  required
                  rows={4}
                  minLength={5}
                  maxLength={2000}
                  value={draft.description}
                  onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
                  placeholder="Tell brides and families about the painting technique, ritual use, and finishing…"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#1F1916] mb-1">
                    Dimensions
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={160}
                    value={draft.dimensions}
                    onChange={(e) => setDraft((prev) => ({ ...prev, dimensions: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1916] mb-1">
                    Materials
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={240}
                    value={draft.material}
                    onChange={(e) => setDraft((prev) => ({ ...prev, material: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1F1916] mb-1">
                    Lead Time
                  </label>
                  <input
                    required
                    type="text"
                    maxLength={120}
                    value={draft.leadTime}
                    onChange={(e) => setDraft((prev) => ({ ...prev, leadTime: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-wrap gap-6 text-xs">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.inStock}
                    onChange={(e) => setDraft((prev) => ({ ...prev, inStock: e.target.checked }))}
                    className="accent-[#8F1D21]"
                  />
                  <span className="font-medium text-[#1F1916]">In Stock</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.published}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, published: e.target.checked }))
                    }
                    className="accent-[#8F1D21]"
                  />
                  <span className="font-medium text-[#1F1916]">Published on Shop</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.allowInscription}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, allowInscription: e.target.checked }))
                    }
                    className="accent-[#8F1D21]"
                  />
                  <span className="font-medium text-[#1F1916]">Allow Name Inscription</span>
                </label>
              </div>
            </section>

            {/* Finishes / Variants Builder */}
            <section className="bg-white border border-[#E6DDD0] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6DDD0] pb-3">
                <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
                  Finishes & Variants
                </h2>
                <button
                  type="button"
                  onClick={addVariantRow}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#8F1D21] hover:text-[#6E1216] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Finish
                </button>
              </div>

              <div className="space-y-3">
                {draft.variants.map((v, idx) => (
                  <div
                    key={`${v.id}-${idx}`}
                    className="p-3.5 bg-[#FAF7F2] border border-[#E6DDD0] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                  >
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] text-[#66594F] mb-1">
                        Finish Name *
                      </label>
                      <input
                        required
                        type="text"
                        maxLength={80}
                        value={v.label}
                        onChange={(e) => updateVariant(idx, { label: e.target.value })}
                        placeholder="e.g. With Bridal Sindur"
                        className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-white rounded-sm"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-[#66594F] mb-1">
                        Extra Price (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={200000}
                        value={v.priceDelta}
                        onChange={(e) =>
                          updateVariant(idx, { priceDelta: Number(e.target.value) || 0 })
                        }
                        className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-white rounded-sm tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] text-[#66594F] mb-1">Short Note</label>
                      <input
                        type="text"
                        maxLength={140}
                        value={v.note}
                        onChange={(e) => updateVariant(idx, { note: e.target.value })}
                        placeholder="Included detail"
                        className="w-full px-3 py-2 text-xs border border-[#E6DDD0] bg-white rounded-sm"
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        disabled={draft.variants.length <= 1}
                        onClick={() => removeVariantRow(idx)}
                        className="p-2 text-[#66594F] hover:text-[#8F1D21] disabled:opacity-30 cursor-pointer"
                        aria-label="Remove finish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Right: Photos + Live Card Preview + Save */}
          <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
            <section className="bg-white border border-[#E6DDD0] p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E6DDD0] pb-3">
                <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
                  Product Photos ({draft.images.length}/8)
                </h2>
              </div>

              {/* Upload button */}
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploading || draft.images.length >= 8}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-3.5 px-4 border border-dashed border-[#C7B8A5] bg-[#FAF7F2] hover:border-[#8F1D21] text-sm text-[#1F1916] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {uploading ? (
                    <>Uploading photo…</>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-[#8F1D21]" />
                      Upload from Phone or Computer
                    </>
                  )}
                </button>
                <p className="text-[11px] text-[#66594F] mt-1">JPEG, PNG, or WebP · Max 5 MB</p>
              </div>

              {/* Paste URL */}
              <div className="flex gap-2">
                <div className="relative flex-1 min-w-0">
                  <LinkIcon className="w-3.5 h-3.5 text-[#66594F] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="Or paste https:// image URL"
                    className="w-full pl-8 pr-3 py-2 text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  className="px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Add Link
                </button>
              </div>

              {/* Gallery strip */}
              {draft.images.length === 0 ? (
                <div className="py-8 text-center border border-[#E6DDD0] bg-[#FAF7F2] text-xs text-[#66594F] space-y-1">
                  <ImagePlus className="w-6 h-6 mx-auto text-[#C7B8A5]" />
                  <p>No photos added yet.</p>
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  {draft.images.map((img, idx) => {
                    const isMissing = missingUrlSet.has(img);
                    return (
                    <div
                      key={`${img}-${idx}`}
                      className={`border bg-[#FAF7F2] p-1 space-y-1 ${
                        isMissing ? 'border-[#8F1D21]' : 'border-[#E6DDD0]'
                      }`}
                    >
                      <div className="aspect-square overflow-hidden bg-white">
                        <BrandImage
                          src={img}
                          alt={`Product photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                          fallbackTitle={isMissing ? 'Missing' : 'Photo'}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] px-0.5 gap-1">
                        {isMissing ? (
                          <span className="font-semibold text-[#8F1D21]">Missing</span>
                        ) : idx === 0 ? (
                          <span className="font-semibold text-[#8F1D21]">Cover</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setAsCover(idx)}
                            className="text-[#66594F] hover:text-[#1F1916] cursor-pointer"
                          >
                            Make cover
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removeImage(idx)}
                          className="text-[#66594F] hover:text-[#8F1D21] cursor-pointer"
                          aria-label="Remove photo"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Live Shop Card Preview */}
            <section className="space-y-2">
              <p className="text-xs font-medium text-[#66594F]">Live Shop Card Preview</p>
              <div className="bg-white border border-[#E6DDD0]">
                <div className="aspect-[4/3] bg-[#F4EFE6] overflow-hidden">
                  {draft.images[0] ? (
                    <BrandImage
                      src={draft.images[0]}
                      alt={draft.name || 'Preview'}
                      className="w-full h-full object-cover"
                      fallbackTitle={draft.name || 'Product'}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-[#66594F]">
                      Cover photo preview
                    </div>
                  )}
                </div>
                <div className="p-4 space-y-1">
                  <div className="flex items-center justify-between text-xs text-[#66594F]">
                    <span>{CATEGORY_LABELS[draft.category]}</span>
                    {draft.badge ? (
                      <span className="text-[#8F1D21] font-medium">{draft.badge}</span>
                    ) : null}
                  </div>
                  <p className="font-display text-2xl font-semibold text-[#1F1916]">
                    {draft.name || 'Your Product Name'}
                  </p>
                  <p className="font-bengali text-xs text-[#66594F]">
                    {draft.bengaliName || 'বাংলা নাম'}
                  </p>
                  <p className="text-base font-semibold text-[#1F1916] tabular-nums pt-2">
                    {formatINR(previewPrice)}
                  </p>
                </div>
              </div>
            </section>

            <button
              type="submit"
              disabled={saving || uploading}
              className="w-full py-3.5 px-6 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 transition-colors rounded-sm cursor-pointer"
            >
              {saving
                ? 'Saving Product…'
                : editingProduct
                ? 'Save Product Changes'
                : 'Publish Product to Collection'}
            </button>
          </div>
        </form>
      )}
    </main>
  );
}
