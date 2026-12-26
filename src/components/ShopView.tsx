import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { useCatalog } from '../context/CatalogContext';
import { formatINR } from '../data/catalog';
import { AppRoute, Product, ProductCategory } from '../types';
import { BrandImage } from './BrandImage';

interface ShopViewProps {
  initialCategory?: ProductCategory;
  onNavigate: (next: AppRoute) => void;
}

const CATEGORIES: { id: ProductCategory; label: string }[] = [
  { id: 'all', label: 'All Pieces' },
  { id: 'sindur', label: 'Sindur Gachkouto' },
  { id: 'halud', label: 'Halud & Alta' },
  { id: 'sets', label: 'Bridal Sets' },
  { id: 'custom', label: 'Custom Art' },
];

type SortMode = 'featured' | 'price-asc' | 'price-desc';

export function ShopView({ initialCategory = 'all', onNavigate }: ShopViewProps) {
  const { addItem, openDrawer } = useCart();
  const { products } = useCatalog();
  const [selectedCategory, setSelectedCategory] = useState<ProductCategory>(initialCategory);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('featured');
  const [addedSlug, setAddedSlug] = useState<string | null>(null);

  const visibleProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = products.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.bengaliName.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.categoryLabel.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.basePrice - b.basePrice);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.basePrice - a.basePrice);
    }
    return list;
  }, [products, selectedCategory, searchTerm, sortBy]);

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
    <main className="max-w-6xl mx-auto px-6 py-12 space-y-10">
      {/* Page header */}
      <div className="space-y-3 border-b border-[#E6DDD0] pb-8">
        <p className="text-xs text-[#8F1D21] font-medium">Shop · Handcrafted in Nabadwip</p>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1F1916]">
            Bridal Gachkouto Collection
          </h1>
          <p className="text-sm text-[#66594F] max-w-md">
            Each vessel is turned, hand-painted, and sealed to order. Free shipping across India
            on orders above ₹999 — use code <span className="font-semibold text-[#1F1916]">BIYE10</span>.
          </p>
        </div>
      </div>

      {/* Filters, Search & Sort */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          className="flex flex-wrap items-center gap-1 p-1 bg-[#F4EFE6] border border-[#E6DDD0] rounded-sm"
          role="tablist"
          aria-label="Filter collection by category"
        >
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-white text-[#1F1916] border border-[#E6DDD0]'
                  : 'text-[#66594F] hover:text-[#1F1916] border border-transparent'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:flex-none">
            <Search
              className="w-3.5 h-3.5 text-[#66594F] absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search pieces…"
              className="pl-8 pr-3 py-2 text-xs border border-[#E6DDD0] bg-white rounded-sm w-full sm:w-48 focus:border-[#8F1D21]"
            />
          </div>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="px-3 py-2 text-xs border border-[#E6DDD0] bg-white rounded-sm focus:border-[#8F1D21]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Results count */}
      <p className="text-xs text-[#66594F] tabular-nums">
        Showing {visibleProducts.length} of {products.length} handcrafted pieces
      </p>

      {/* Product Grid */}
      {visibleProducts.length === 0 ? (
        <div className="bg-white border border-[#E6DDD0] p-14 text-center space-y-3">
          <p className="font-display text-2xl font-semibold text-[#1F1916]">
            No matching pieces found
          </p>
          <p className="text-sm text-[#66594F]">
            Try clearing your search or switching back to all categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSearchTerm('');
            }}
            className="mt-2 px-5 py-2.5 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
          {visibleProducts.map((product) => (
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
                  <p className="text-xs text-[#66594F] leading-relaxed pt-1">{product.tagline}</p>
                </div>

                <div className="pt-3 border-t border-[#E6DDD0] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-semibold text-[#1F1916] tabular-nums">
                      {formatINR(product.basePrice)}
                    </p>
                    <p className="text-[11px] text-[#66594F]">+ shipping</p>
                  </div>

                  <button
                    type="button"
                    disabled={!product.inStock}
                    onClick={() => handleQuickAdd(product)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] disabled:bg-[#E6DDD0] disabled:text-[#66594F] disabled:cursor-not-allowed transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {!product.inStock ? (
                      'Out of Stock'
                    ) : addedSlug === product.slug ? (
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
      )}

      {/* Custom order callout strip */}
      <section className="mt-8 bg-[#F4EFE6] border border-[#E6DDD0] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#1F1916]">
            Need a matching Tatta set or custom colour palette?
          </h2>
          <p className="text-sm text-[#66594F]">
            We accept custom name inscriptions and bulk wedding favour orders from Nabadwip.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'contact' })}
          className="px-6 py-3 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
        >
          Request Custom Order
        </button>
      </section>
    </main>
  );
}
