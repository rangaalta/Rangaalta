import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { CATALOG } from '../data/catalog';
import { fetchPublishedProducts } from '../firebase/products';
import { fetchFeaturedProductIds, resolveFeaturedProducts } from '../firebase/storeSettings';
import { Product } from '../types';

interface CatalogContextValue {
  products: Product[];
  featuredProductIds: string[];
  featuredProducts: Product[];
  loading: boolean;
  refreshCatalog: () => Promise<void>;
  findBySlug: (slug: string) => Product | undefined;
}

const CatalogContext = createContext<CatalogContextValue | null>(null);

const STARTER_PRODUCTS: Product[] = CATALOG.map((item) => ({
  ...item,
  published: true,
  source: 'starter' as const,
}));

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [liveProducts, setLiveProducts] = useState<Product[]>([]);
  const [featuredProductIds, setFeaturedProductIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [remote, featuredIds] = await Promise.all([
        fetchPublishedProducts(),
        fetchFeaturedProductIds(),
      ]);
      setLiveProducts(remote);
      setFeaturedProductIds(featuredIds);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // Overlay live Firestore products on top of starter items by ID so edits immediately replace defaults.
  const products = useMemo(() => {
    if (liveProducts.length === 0) return STARTER_PRODUCTS;
    const byId = new Map<string, Product>();
    for (const starter of STARTER_PRODUCTS) {
      byId.set(starter.id, starter);
    }
    for (const remote of liveProducts) {
      byId.set(remote.id, remote);
    }
    return Array.from(byId.values()).filter((p) => p.published !== false);
  }, [liveProducts]);

  const featuredProducts = useMemo(
    () => resolveFeaturedProducts(products, featuredProductIds, 3),
    [products, featuredProductIds]
  );

  const findBySlug = useCallback(
    (slug: string) => products.find((p) => p.slug === slug),
    [products]
  );

  return (
    <CatalogContext.Provider
      value={{
        products,
        featuredProductIds,
        featuredProducts,
        loading,
        refreshCatalog,
        findBySlug,
      }}
    >
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogContextValue {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error('useCatalog must be used inside CatalogProvider');
  return ctx;
}
