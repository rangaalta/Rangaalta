import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Minus, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { BRAND_INFO, formatINR } from '../data/catalog';
import {
  computeRatingSummary,
  fetchApprovedReviews,
  fetchUserOwnReviews,
} from '../firebase/reviews';
import { AppRoute, Product, Review } from '../types';
import { BrandImage } from './BrandImage';
import { ProductReviewsSection } from './ProductReviewsSection';
import { StarDisplay } from './StarRating';
import { WeddingDeliveryEstimator } from './WeddingDeliveryEstimator';

interface ProductDetailViewProps {
  product: Product;
  onNavigate: (next: AppRoute, sectionId?: string) => void;
  onOpenSignIn: () => void;
}

export function ProductDetailView({
  product,
  onNavigate,
  onOpenSignIn,
}: ProductDetailViewProps) {
  const { user } = useAuth();
  const { addItem, openDrawer } = useCart();
  const { products } = useCatalog();
  const [activeImage, setActiveImage] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0].id);
  const [quantity, setQuantity] = useState(1);
  const [inscription, setInscription] = useState('');
  const [giftWrap, setGiftWrap] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [approvedReviews, setApprovedReviews] = useState<Review[]>([]);
  const [ownReviews, setOwnReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);

  useEffect(() => {
    setActiveImage(0);
    setSelectedVariantId(product.variants[0].id);
    setQuantity(1);
    setInscription('');
    setGiftWrap(false);
    setJustAdded(false);
  }, [product]);

  useEffect(() => {
    let active = true;
    setReviewsLoading(true);
    fetchApprovedReviews()
      .then((all) => {
        if (!active) return;
        setApprovedReviews(all.filter((r) => r.productId === product.id));
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [product.id]);

  useEffect(() => {
    let active = true;
    if (!user?.uid) {
      setOwnReviews([]);
      return;
    }
    fetchUserOwnReviews(user.uid).then((mine) => {
      if (!active) return;
      setOwnReviews(mine.filter((r) => r.productId === product.id));
    });
    return () => {
      active = false;
    };
  }, [user?.uid, product.id]);

  const ratingSummary = computeRatingSummary(approvedReviews);

  const variant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const unitPrice = product.basePrice + variant.priceDelta;
  const lineTotal = (unitPrice + (giftWrap ? BRAND_INFO.giftWrapFee : 0)) * quantity;

  const related = products.filter((p) => p.id !== product.id).slice(0, 3);

  const handleAdd = (goToCheckout = false) => {
    addItem({
      product,
      variant,
      quantity,
      inscription,
      giftWrap,
    });
    if (goToCheckout) {
      onNavigate({ page: 'checkout' });
      return;
    }
    setJustAdded(true);
    openDrawer();
    window.setTimeout(() => setJustAdded(false), 1800);
  };

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-28 md:pb-10 sm:py-10">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'shop' })}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#66594F] hover:text-[#1F1916] mb-5 sm:mb-8 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to Shop
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-14 items-start">
        {/* Left gallery */}
        <div className="lg:col-span-7 space-y-3 sm:space-y-4">
          <div className="aspect-[4/5] w-full bg-[#F4EFE6] border border-[#E6DDD0] overflow-hidden">
            <BrandImage
              src={product.images[activeImage] || product.images[0]}
              alt={`${product.name} view ${activeImage + 1}`}
              className="w-full h-full object-cover object-center"
              fallbackTitle={product.name}
            />
          </div>

          {product.images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar sm:grid sm:grid-cols-4 sm:gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImage(idx)}
                  className={`w-20 h-20 sm:w-auto sm:h-auto sm:aspect-square shrink-0 overflow-hidden bg-[#F4EFE6] border transition-colors cursor-pointer ${
                    activeImage === idx
                      ? 'border-[#8F1D21]'
                      : 'border-[#E6DDD0] hover:border-[#C7B8A5]'
                  }`}
                >
                  <BrandImage
                    src={img}
                    alt={`${product.name} thumbnail ${idx + 1}`}
                    className="w-full h-full object-cover"
                    fallbackTitle={product.name}
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right sticky purchase module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div className="space-y-2 border-b border-[#E6DDD0] pb-5">
            <div className="flex items-center gap-2 text-xs text-[#66594F]">
              <span>{product.categoryLabel}</span>
              {product.badge ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#8F1D21] font-medium">{product.badge}</span>
                </>
              ) : null}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#1F1916]">
              {product.name}
            </h1>
            <p className="font-bengali text-sm text-[#8F1D21]">{product.bengaliName}</p>
            <div className="pt-2 flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <p className="text-2xl font-semibold text-[#1F1916] tabular-nums">
                  {formatINR(unitPrice)}
                </p>
                <span className="text-xs text-[#66594F]">+ shipping (Free ≥ ₹999)</span>
              </div>
              {ratingSummary.count > 0 && (
                <a
                  href="#customer-reviews"
                  onClick={(e) => {
                    e.preventDefault();
                    document
                      .getElementById('customer-reviews')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="inline-flex items-center gap-1.5 text-xs text-[#66594F] hover:text-[#8F1D21] transition-colors"
                >
                  <StarDisplay rating={ratingSummary.average} />
                  <span className="font-semibold text-[#1F1916] tabular-nums">
                    {ratingSummary.average.toFixed(1)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums underline underline-offset-4 decoration-[#C7B8A5]">
                    {ratingSummary.count} {ratingSummary.count === 1 ? 'review' : 'reviews'}
                  </span>
                </a>
              )}
            </div>
          </div>

          <p className="text-sm text-[#66594F] leading-relaxed">{product.description}</p>

          {/* Finish / Variant selector */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-[#1F1916]">Choose Finish</p>
            <div className="space-y-2">
              {product.variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedVariantId(v.id)}
                  className={`w-full text-left px-4 py-3 border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                    selectedVariantId === v.id
                      ? 'border-[#8F1D21] bg-white'
                      : 'border-[#E6DDD0] bg-[#FAF7F2] hover:border-[#C7B8A5]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-medium text-[#1F1916]">{v.label}</p>
                    <p className="text-xs text-[#66594F]">{v.note}</p>
                  </div>
                  <span className="text-xs font-medium text-[#1F1916] tabular-nums whitespace-nowrap shrink-0">
                    {v.priceDelta === 0 ? 'Included' : `+${formatINR(v.priceDelta)}`}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Optional custom inscription */}
          {product.allowInscription && (
            <div className="space-y-1.5">
              <label
                htmlFor="inscription-input"
                className="block text-xs font-semibold text-[#1F1916]"
              >
                Optional Name or Wedding Date Inscription
              </label>
              <input
                id="inscription-input"
                type="text"
                maxLength={80}
                value={inscription}
                onChange={(e) => setInscription(e.target.value)}
                placeholder="e.g. শুভ পরিণয় · Ananya & Sourav"
                className="w-full px-3.5 py-2.5 text-base sm:text-sm border border-[#E6DDD0] bg-white rounded-sm focus:border-[#8F1D21]"
              />
              <p className="text-[11px] text-[#66594F]">
                Hand-lettered by our artist before varnishing. Leave blank for standard floral motif.
              </p>
            </div>
          )}

          {/* Gift wrapping option */}
          <label className="flex items-start gap-3 p-3.5 border border-[#E6DDD0] bg-[#F4EFE6] cursor-pointer">
            <input
              type="checkbox"
              checked={giftWrap}
              onChange={(e) => setGiftWrap(e.target.checked)}
              className="mt-0.5 accent-[#8F1D21]"
            />
            <div className="flex-1 text-xs">
              <span className="font-medium text-[#1F1916]">
                Add Tatta Gift Box & Crimson Ribbon (+{formatINR(BRAND_INFO.giftWrapFee)} per piece)
              </span>
              <p className="text-[#66594F] mt-0.5">
                Ready for Ashirbad, Gaye Holud, or bridal gifting with a handwritten blessing tag.
              </p>
            </div>
          </label>

          {/* Quantity + primary actions */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-[#E6DDD0] bg-white h-12">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-11 h-full inline-flex items-center justify-center text-[#1F1916] hover:bg-[#F4EFE6] cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(25, q + 1))}
                  className="w-11 h-full inline-flex items-center justify-center text-[#1F1916] hover:bg-[#F4EFE6] cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!product.inStock}
                onClick={() => handleAdd(false)}
                className="flex-1 h-12 inline-flex items-center justify-center gap-2 px-6 text-sm font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] disabled:bg-[#E6DDD0] disabled:text-[#66594F] disabled:cursor-not-allowed transition-colors rounded-sm cursor-pointer"
              >
                {!product.inStock ? (
                  'Currently Out of Stock'
                ) : justAdded ? (
                  <>
                    <Check className="w-4 h-4" />
                    Added to Bag
                  </>
                ) : (
                  <span className="tabular-nums">Add to Bag · {formatINR(lineTotal)}</span>
                )}
              </button>
            </div>

            <button
              type="button"
              disabled={!product.inStock}
              onClick={() => handleAdd(true)}
              className="w-full h-12 px-6 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-50 disabled:cursor-not-allowed transition-colors rounded-sm cursor-pointer"
            >
              {product.inStock ? 'Buy Now & Checkout' : 'Unavailable'}
            </button>
          </div>

          {/* Wedding delivery estimator */}
          <WeddingDeliveryEstimator product={product} subtotal={unitPrice * quantity} />

          {/* Craft specs */}
          <dl className="pt-5 border-t border-[#E6DDD0] space-y-2.5 text-xs">
            <div className="flex justify-between gap-4">
              <dt className="text-[#66594F]">Dimensions</dt>
              <dd className="text-[#1F1916] text-right">{product.dimensions}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#66594F]">Materials</dt>
              <dd className="text-[#1F1916] text-right max-w-[65%]">{product.material}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#66594F]">Dispatch Lead Time</dt>
              <dd className="text-[#1F1916] text-right">{product.leadTime}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-[#66594F]">Studio Origin</dt>
              <dd className="text-[#1F1916] text-right">{BRAND_INFO.shortLocation}</dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Customer reviews */}
      <ProductReviewsSection
        product={product}
        approvedReviews={approvedReviews}
        ownReviews={ownReviews}
        loading={reviewsLoading}
        onOpenSignIn={onOpenSignIn}
        onSubmitted={(created) => setOwnReviews((prev) => [created, ...prev])}
      />

      {/* Related pieces */}
      <section className="mt-14 sm:mt-20 pt-10 sm:pt-14 border-t border-[#E6DDD0]">
        <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1916] mb-6 sm:mb-8">
          Pair With Your Wedding Set
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-8">
          {related.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate({ page: 'product', slug: item.slug })}
              className="group text-left bg-white border border-[#E6DDD0] cursor-pointer"
            >
              <div className="aspect-[4/5] overflow-hidden bg-[#F4EFE6]">
                <BrandImage
                  src={item.images[0]}
                  alt={item.name}
                  className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  fallbackTitle={item.name}
                />
              </div>
              <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 sm:gap-2">
                <div className="min-w-0">
                  <p className="font-display text-base sm:text-xl font-semibold text-[#1F1916] truncate">
                    {item.name}
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#66594F] truncate">
                    {item.categoryLabel}
                  </p>
                </div>
                <span className="text-xs sm:text-sm font-semibold text-[#1F1916] tabular-nums shrink-0">
                  {formatINR(item.basePrice)}
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Sticky mobile Add-to-Bag bar */}
      <div className="md:hidden fixed inset-x-0 bottom-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-sm border-t border-[#E6DDD0] px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-3 no-print">
        <div className="min-w-0">
          <p className="text-[11px] text-[#66594F] truncate">{variant.label}</p>
          <p className="text-base font-semibold text-[#1F1916] tabular-nums leading-tight">
            {formatINR(lineTotal)}
          </p>
        </div>
        <button
          type="button"
          disabled={!product.inStock}
          onClick={() => handleAdd(false)}
          className="h-11 px-6 inline-flex items-center justify-center gap-1.5 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:bg-[#E6DDD0] disabled:text-[#66594F] disabled:cursor-not-allowed transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          {!product.inStock ? (
            'Out of Stock'
          ) : justAdded ? (
            <>
              <Check className="w-4 h-4" />
              Added
            </>
          ) : (
            'Add to Bag'
          )}
        </button>
      </div>
    </main>
  );
}
