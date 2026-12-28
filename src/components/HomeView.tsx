import { useEffect, useState } from 'react';
import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { BRAND_INFO, formatINR } from '../data/catalog';
import {
  fetchApprovedReviews,
  formatReviewDate,
  REVIEW_SOURCE_LABELS,
  STOREFRONT_PRODUCT_ID,
} from '../firebase/reviews';
import { AppRoute, Product, Review } from '../types';
import { BrandImage } from './BrandImage';
import { StarDisplay } from './StarRating';

interface HomeViewProps {
  onNavigate: (next: AppRoute, sectionId?: string) => void;
}

export function HomeView({ onNavigate }: HomeViewProps) {
  const { addItem, openDrawer } = useCart();
  const { products } = useCatalog();
  const [addedSlug, setAddedSlug] = useState<string | null>(null);
  const [recentReviews, setRecentReviews] = useState<Review[]>([]);

  useEffect(() => {
    let active = true;
    fetchApprovedReviews().then((list) => {
      if (!active) return;
      setRecentReviews(list.slice(0, 3));
    });
    return () => {
      active = false;
    };
  }, []);

  const featuredProducts = products.slice(0, 3);

  const handleQuickAdd = (product: Product) => {
    addItem({
      product,
      variant: product.variants[0],
      quantity: 1,
      giftWrap: false,
    });
    setAddedSlug(product.slug);
    openDrawer();
    window.setTimeout(() => setAddedSlug((cur) => (cur === product.slug ? null : cur)), 1600);
  };

  return (
    <main>
      {/* Section 1: Editorial Hero Split */}
      <section className="max-w-6xl mx-auto px-6 pt-10 pb-16 lg:pt-14 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <div className="flex items-center gap-3 text-sm">
              <span className="font-bengali text-[#8F1D21] font-semibold">
                {BRAND_INFO.bengaliName}
              </span>
              <span aria-hidden="true" className="text-[#C7B8A5]">·</span>
              <span className="text-[#66594F]">{BRAND_INFO.shortLocation}</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[3.75rem] font-semibold leading-[1.06] tracking-tight text-[#1F1916] text-balance">
              Hand-painted Gachkouto for Bengali weddings.
            </h1>

            <p className="text-base text-[#66594F] leading-relaxed max-w-lg">
              <span className="font-bengali text-[#8F1D21]">{BRAND_INFO.tagline}.</span>{' '}
              Seasoned wood vessels finished in auspicious alta crimson, turmeric ochre, and
              ivory pearls — painted by hand for Shubho Drishti, Sindoor Daan, and Tatta gifting.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'shop' })}
                className="inline-flex items-center gap-2 px-7 py-3.5 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Shop Collection
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'craft' })}
                className="text-sm font-medium text-[#1F1916] underline underline-offset-8 decoration-[#C7B8A5] hover:decoration-[#8F1D21] hover:text-[#8F1D21] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Explore Our Craft
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative grid grid-cols-12 gap-4 items-stretch min-h-[380px]">
            <button
              type="button"
              onClick={() =>
                onNavigate({ page: 'product', slug: 'sindur-pearl-gachkouto' })
              }
              className="col-span-7 relative overflow-hidden bg-[#F4EFE6] border border-[#E6DDD0] group cursor-pointer text-left"
            >
              <BrandImage
                src="/assets/brand/sindur_pearl_gachkouto.jpg"
                alt="Sindur Pearl Gachkouto hand-painted in crimson with white pearls"
                className="w-full h-full object-cover object-center min-h-[360px] group-hover:scale-[1.03] transition-transform duration-500"
                fallbackTitle="Sindur Pearl Gachkouto"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1F1916]/80 via-[#1F1916]/35 to-transparent p-5">
                <p className="text-xs text-[#F4EFE6]/85">Signature Piece</p>
                <div className="flex items-baseline justify-between gap-2 text-white">
                  <p className="font-display text-xl font-medium">Sindur Pearl Gachkouto</p>
                  <span className="text-sm tabular-nums">{formatINR(350)}</span>
                </div>
              </div>
            </button>

            <div className="col-span-5 flex flex-col gap-4">
              <button
                type="button"
                onClick={() =>
                  onNavigate({ page: 'product', slug: 'halud-alta-gachkouto' })
                }
                className="flex-1 relative overflow-hidden bg-[#F4EFE6] border border-[#E6DDD0] group cursor-pointer text-left"
              >
                <BrandImage
                  src="/assets/brand/halud_gachkouto_1.jpg"
                  alt="Halud Alta Classic Gachkouto in turmeric yellow and maroon"
                  className="w-full h-full object-cover object-center min-h-[210px] group-hover:scale-[1.03] transition-transform duration-500"
                  fallbackTitle="Halud Alta Gachkouto"
                />
              </button>

              <div className="bg-white border border-[#E6DDD0] p-4 flex items-center gap-3.5">
                <BrandImage
                  src="/assets/brand/logo_round.png"
                  alt="Ranga Alta official crest"
                  className="w-14 h-14 rounded-full object-cover shrink-0 border border-[#E6DDD0]"
                  fallbackTitle="Ranga Alta"
                />
                <div className="min-w-0">
                  <p className="font-bengali text-sm font-semibold text-[#8F1D21] truncate">
                    {BRAND_INFO.bengaliName}
                  </p>
                  <p className="text-xs text-[#66594F] leading-snug">
                    Handcrafted by {BRAND_INFO.managerName}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width quiet studio metrics row below the hero split */}
        <div className="mt-14 pt-8 border-t border-[#E6DDD0] grid grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <p className="font-display text-2xl font-semibold text-[#1F1916] tabular-nums">
              ₹320 – ₹640
            </p>
            <p className="text-xs text-[#66594F] mt-1">Direct from our studio</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-[#1F1916] tabular-nums">
              3–5 Days
            </p>
            <p className="text-xs text-[#66594F] mt-1">Hand-painted & varnished to order</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-[#1F1916] tabular-nums">
              Free ≥ ₹999
            </p>
            <p className="text-xs text-[#66594F] mt-1">Insured pan-India dispatch</p>
          </div>
          <div>
            <p className="font-display text-2xl font-semibold text-[#1F1916]">
              COD & UPI
            </p>
            <p className="text-xs text-[#66594F] mt-1">Flexible wedding payment options</p>
          </div>
        </div>
      </section>

      {/* Section 2: Curated Signature Trio linking to /shop */}
      <section className="max-w-6xl mx-auto px-6 py-16 border-t border-[#E6DDD0]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
          <div className="space-y-2">
            <p className="text-xs text-[#8F1D21] font-medium">Signature Selection</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">
              Most-loved wedding pieces
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigate({ page: 'shop' })}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8F1D21] hover:text-[#6E1216] underline underline-offset-8 whitespace-nowrap shrink-0 cursor-pointer"
          >
            View All {products.length} Pieces
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8">
          {featuredProducts.map((product) => (
            <article
              key={product.id}
              className="group flex flex-col bg-white border border-[#E6DDD0] hover:-translate-y-0.5 transition-transform duration-200"
            >
              <button
                type="button"
                onClick={() => onNavigate({ page: 'product', slug: product.slug })}
                className="relative aspect-[4/5] w-full overflow-hidden bg-[#F4EFE6] cursor-pointer block"
              >
                <BrandImage
                  src={product.images[0]}
                  alt={product.name}
                  className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500"
                  fallbackTitle={product.name}
                />
              </button>

              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#66594F]">
                    <span>{product.categoryLabel}</span>
                    {product.badge ? (
                      <span className="text-[#8F1D21] font-medium">{product.badge}</span>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'product', slug: product.slug })}
                    className="block text-left font-display text-2xl font-semibold leading-snug text-[#1F1916] hover:text-[#8F1D21] transition-colors cursor-pointer"
                  >
                    {product.name}
                  </button>
                  <p className="font-bengali text-xs text-[#66594F]">{product.bengaliName}</p>
                </div>

                <div className="pt-3 border-t border-[#E6DDD0] flex items-center justify-between gap-3">
                  <p className="text-base font-semibold text-[#1F1916] tabular-nums">
                    {formatINR(product.basePrice)}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleQuickAdd(product)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {addedSlug === product.slug ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        Added
                      </>
                    ) : (
                      'Add to Bag'
                    )}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Section 3: Heritage Story & Custom Orders teaser linking to /craft and /contact */}
      <section className="max-w-6xl mx-auto px-6 py-16 border-t border-[#E6DDD0]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="aspect-square overflow-hidden border border-[#E6DDD0] bg-[#F4EFE6]">
              <BrandImage
                src="/assets/brand/sindur_pearl_detail.jpg"
                alt="Fine white floral brushwork on crimson Gachkouto"
                className="w-full h-full object-cover"
                fallbackTitle="Sindur Brushwork"
              />
            </div>
            <div className="aspect-square overflow-hidden border border-[#E6DDD0] bg-[#F4EFE6]">
              <BrandImage
                src="/assets/brand/halud_detail.jpg"
                alt="Maroon alpana scrollwork on turmeric yellow Gachkouto"
                className="w-full h-full object-cover"
                fallbackTitle="Halud Scrollwork"
              />
            </div>
          </div>

          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs text-[#8F1D21] font-medium">Nabadwip Heritage</p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916] text-balance">
              Painted by hand for your most sacred wedding moments.
            </h2>
            <p className="text-sm sm:text-base text-[#66594F] leading-relaxed">
              Every Gachkouto is crafted in small batches by {BRAND_INFO.managerName} at our
              Chakipara Dakshin studio in Nabadwip — sealed in protective gloss and available with
              personalised Bengali names or wedding dates.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate({ page: 'craft' })}
                className="px-6 py-3 text-sm font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] transition-colors rounded-sm cursor-pointer"
              >
                Read Our Craft Story
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'contact' })}
                className="px-6 py-3 text-sm font-medium border border-[#1F1916] text-[#1F1916] hover:bg-[#1F1916] hover:text-white transition-colors rounded-sm cursor-pointer"
              >
                Custom & Bulk Inquiries
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Approved Customer & Social Reviews (only shown when real approved reviews exist) */}
      {recentReviews.length > 0 && (
        <section className="max-w-6xl mx-auto px-6 py-16 border-t border-[#E6DDD0]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <p className="text-xs text-[#8F1D21] font-medium">Customer Stories</p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">
                Words from Brides & Families
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'shop' })}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#8F1D21] hover:text-[#6E1216] underline underline-offset-8 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Browse Pieces
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {recentReviews.map((review) => {
              const dateText = formatReviewDate(review);
              const linkedProduct =
                review.productId !== STOREFRONT_PRODUCT_ID
                  ? products.find((p) => p.id === review.productId)
                  : undefined;

              return (
                <article
                  key={review.id}
                  className="bg-white border border-[#E6DDD0] p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <StarDisplay rating={review.rating} />
                      {review.sourceUrl ? (
                        <a
                          href={review.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8F1D21] hover:underline underline-offset-4 shrink-0"
                        >
                          <span>View post</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>

                    {review.title && (
                      <h3 className="font-display text-xl font-semibold text-[#1F1916] leading-snug">
                        {review.title}
                      </h3>
                    )}

                    <p className="text-sm text-[#3F352E] leading-relaxed line-clamp-5">
                      {review.body}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E6DDD0]/80 space-y-1 text-xs text-[#66594F]">
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="font-medium text-[#1F1916]">{review.authorName}</span>
                      <span aria-hidden="true">·</span>
                      <span>{REVIEW_SOURCE_LABELS[review.source]}</span>
                      {dateText ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{dateText}</span>
                        </>
                      ) : null}
                    </p>
                    {linkedProduct && (
                      <button
                        type="button"
                        onClick={() => onNavigate({ page: 'product', slug: linkedProduct.slug })}
                        className="text-[11px] text-[#8F1D21] hover:underline underline-offset-4 cursor-pointer"
                      >
                        {linkedProduct.name}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
