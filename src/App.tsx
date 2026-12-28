import { useCallback, useEffect, useState } from 'react';
import { AdminProductsView } from './components/AdminProductsView';
import { AdminReviewsView } from './components/AdminReviewsView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { ContactView } from './components/ContactView';
import { CraftView } from './components/CraftView';
import { DeliveryPolicyView } from './components/DeliveryPolicyView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { OrdersView } from './components/OrdersView';
import { ProductDetailView } from './components/ProductDetailView';
import { ShopView } from './components/ShopView';
import { SignInModal } from './components/SignInModal';
import { TermsConditionsView } from './components/TermsConditionsView';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { CatalogProvider, useCatalog } from './context/CatalogContext';
import { AppRoute, ProductCategory } from './types';

const VALID_CATEGORIES = new Set<ProductCategory>(['all', 'sindur', 'halud', 'sets', 'custom']);

function parseHash(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { page: 'home' };
  const parts = hash.split('?')[0].split('/').filter(Boolean);
  if (parts[0] === 'admin' && parts[1] === 'products') return { page: 'admin-products' };
  if (parts[0] === 'admin' && parts[1] === 'reviews') return { page: 'admin-reviews' };
  if (parts[0] === 'shop') {
    const maybeCat = parts[1] as ProductCategory | undefined;
    return {
      page: 'shop',
      category: maybeCat && VALID_CATEGORIES.has(maybeCat) ? maybeCat : 'all',
    };
  }
  if (parts[0] === 'craft') return { page: 'craft' };
  if (parts[0] === 'contact') return { page: 'contact' };
  if (parts[0] === 'delivery-policy') return { page: 'delivery-policy' };
  if (parts[0] === 'terms') return { page: 'terms' };
  if (parts[0] === 'checkout') return { page: 'checkout' };
  if (parts[0] === 'orders') {
    const tab =
      parts[1] === 'studio' || parts[1] === 'inquiries' || parts[1] === 'my-orders'
        ? parts[1]
        : undefined;
    return { page: 'orders', tab };
  }
  if (parts[0] === 'product' && parts[1]) {
    return { page: 'product', slug: parts[1] };
  }
  return { page: 'home' };
}

function toHash(route: AppRoute): string {
  if (route.page === 'admin-products') return '#/admin/products';
  if (route.page === 'admin-reviews') return '#/admin/reviews';
  if (route.page === 'shop') {
    return route.category && route.category !== 'all'
      ? `#/shop/${route.category}`
      : '#/shop';
  }
  if (route.page === 'craft') return '#/craft';
  if (route.page === 'contact') return '#/contact';
  if (route.page === 'delivery-policy') return '#/delivery-policy';
  if (route.page === 'terms') return '#/terms';
  if (route.page === 'checkout') return '#/checkout';
  if (route.page === 'orders') {
    return route.tab ? `#/orders/${route.tab}` : '#/orders';
  }
  if (route.page === 'product') return `#/product/${route.slug}`;
  return '#/';
}

function AppShell() {
  const [route, setRoute] = useState<AppRoute>(() => parseHash());
  const [signInOpen, setSignInOpen] = useState(false);
  const { clearAuthError } = useAuth();
  const { products, findBySlug } = useCatalog();

  const handleOpenSignIn = useCallback(() => {
    clearAuthError();
    setSignInOpen(true);
  }, [clearAuthError]);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let title = 'Ranga Alta — Handcrafted Bengali Wedding Gachkouto';
    if (route.page === 'shop') title = 'Shop Collection — Ranga Alta';
    else if (route.page === 'craft') title = 'Our Craft — Ranga Alta';
    else if (route.page === 'contact') title = 'Contact & Custom Orders — Ranga Alta';
    else if (route.page === 'delivery-policy') title = 'Delivery & Shipping Policy — Ranga Alta';
    else if (route.page === 'terms') title = 'Terms & Conditions — Ranga Alta';
    else if (route.page === 'checkout') title = 'Checkout — Ranga Alta';
    else if (route.page === 'orders') title = 'Orders & Tracking — Ranga Alta';
    else if (route.page === 'admin-products') title = 'Manage Products — Ranga Alta';
    else if (route.page === 'admin-reviews') title = 'Manage Reviews — Ranga Alta';
    else if (route.page === 'product') {
      const prod = findBySlug(route.slug);
      title = prod ? `${prod.name} — Ranga Alta` : 'Product — Ranga Alta';
    }
    document.title = title;
  }, [route, findBySlug]);

  const navigate = useCallback((next: AppRoute, sectionId?: string) => {
    setRoute(next);
    const nextHash = toHash(next);
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }

    if (sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const activeProduct =
    route.page === 'product'
      ? findBySlug(route.slug) ?? products[0] ?? null
      : null;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1F1916]">
      <Header route={route} onNavigate={navigate} onOpenSignIn={handleOpenSignIn} />

      <div className="flex-1">
        {route.page === 'home' && <HomeView onNavigate={navigate} />}
        {route.page === 'shop' && (
          <ShopView
            key={route.category || 'all'}
            initialCategory={route.category}
            onNavigate={navigate}
          />
        )}
        {route.page === 'craft' && <CraftView onNavigate={navigate} />}
        {route.page === 'contact' && <ContactView onNavigate={navigate} />}
        {route.page === 'delivery-policy' && <DeliveryPolicyView onNavigate={navigate} />}
        {route.page === 'terms' && <TermsConditionsView onNavigate={navigate} />}
        {route.page === 'product' && activeProduct && (
          <ProductDetailView
            product={activeProduct}
            onNavigate={navigate}
            onOpenSignIn={handleOpenSignIn}
          />
        )}
        {route.page === 'checkout' && <CheckoutView onNavigate={navigate} />}
        {route.page === 'orders' && (
          <OrdersView
            initialOrderId={route.orderId}
            initialTab={route.tab}
            onNavigate={navigate}
          />
        )}
        {route.page === 'admin-products' && <AdminProductsView onNavigate={navigate} />}
        {route.page === 'admin-reviews' && <AdminReviewsView onNavigate={navigate} />}
      </div>

      <Footer onNavigate={navigate} />

      <CartDrawer
        onCheckout={() => navigate({ page: 'checkout' })}
        onSelectProduct={(slug) => navigate({ page: 'product', slug })}
      />

      <SignInModal
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        onNavigate={navigate}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CatalogProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </CatalogProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
