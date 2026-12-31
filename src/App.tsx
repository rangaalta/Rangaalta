import { useCallback, useEffect, useState } from 'react';
import { AdminAnalyticsView } from './components/AdminAnalyticsView';
import { AdminProductsView } from './components/AdminProductsView';
import { AdminReviewsView } from './components/AdminReviewsView';
import { AdminSlidesView } from './components/AdminSlidesView';
import { AdminTeamView } from './components/AdminTeamView';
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
import {
  setAnalyticsSuppressed,
  trackCheckoutStart,
  trackPageView,
  trackProductView,
} from './services/analytics';
import { AppRoute, ProductCategory } from './types';

const VALID_CATEGORIES = new Set<ProductCategory>(['all', 'sindur', 'halud', 'sets', 'custom']);

function parseHash(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash) return { page: 'home' };
  const parts = hash.split('?')[0].split('/').filter(Boolean);
  if (parts[0] === 'admin' && parts[1] === 'products') return { page: 'admin-products' };
  if (parts[0] === 'admin' && parts[1] === 'reviews') return { page: 'admin-reviews' };
  if (parts[0] === 'admin' && parts[1] === 'slides') return { page: 'admin-slides' };
  if (parts[0] === 'admin' && parts[1] === 'team') return { page: 'admin-team' };
  if (parts[0] === 'admin' && parts[1] === 'analytics') return { page: 'admin-analytics' };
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
  if (route.page === 'admin-slides') return '#/admin/slides';
  if (route.page === 'admin-team') return '#/admin/team';
  if (route.page === 'admin-analytics') return '#/admin/analytics';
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
  const { clearAuthError, authReady, isAdmin } = useAuth();
  const { products, findBySlug } = useCatalog();

  useEffect(() => {
    setAnalyticsSuppressed(isAdmin);
  }, [isAdmin]);

  const handleOpenSignIn = useCallback(() => {
    clearAuthError();
    setSignInOpen(true);
  }, [clearAuthError]);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const activeProduct =
    route.page === 'product'
      ? findBySlug(route.slug) ?? products[0] ?? null
      : null;

  useEffect(() => {
    if (!authReady || isAdmin) return;
    trackPageView(route.page);
    if (route.page === 'product' && activeProduct) {
      trackProductView(activeProduct.slug);
    } else if (route.page === 'checkout') {
      trackCheckoutStart();
    }
  }, [authReady, isAdmin, route.page, activeProduct?.slug]);

  useEffect(() => {
    let title = 'Ranga Alta – Handcrafted Bengali Wedding Gachkouto';
    let description =
      'Hand-painted Bengali wedding Gachkouto, sindur kouto & bridal keepsakes from Nabadwip. Order custom names with pan-India delivery, COD & UPI.';

    if (route.page === 'shop') {
      title = 'Shop Collection – Ranga Alta';
      description =
        'Browse hand-painted Sindur Gachkouto, Halud vessels, Bridal Duo Sets, and custom Bengali wedding plates from our Nabadwip studio.';
    } else if (route.page === 'craft') {
      title = 'Our Craft – Ranga Alta';
      description =
        'Discover how every Ranga Alta Gachkouto is turned, hand-painted in alta crimson and turmeric ochre, and sealed in Nabadwip.';
    } else if (route.page === 'contact') {
      title = 'Contact & Custom Orders – Ranga Alta';
      description =
        'Reach Diya Das at our Nabadwip studio for custom Bengali name inscriptions, couple portrait plates, or bulk Tatta orders.';
    } else if (route.page === 'delivery-policy') {
      title = 'Delivery & Shipping Policy – Ranga Alta';
      description =
        'Pan-India shipping fees, crafting lead times, fragile bridal packaging, and order tracking policy for Ranga Alta.';
    } else if (route.page === 'terms') {
      title = 'Terms & Conditions – Ranga Alta';
    } else if (route.page === 'checkout') {
      title = 'Checkout – Ranga Alta';
    } else if (route.page === 'orders') {
      title = 'Orders & Tracking – Ranga Alta';
    } else if (route.page === 'admin-products') {
      title = 'Manage Products – Ranga Alta';
    } else if (route.page === 'admin-reviews') {
      title = 'Manage Reviews – Ranga Alta';
    } else if (route.page === 'admin-slides') {
      title = 'Manage Slides – Ranga Alta';
    } else if (route.page === 'admin-team') {
      title = 'Manage Team – Ranga Alta';
    } else if (route.page === 'admin-analytics') {
      title = 'Website Analytics – Ranga Alta';
    } else if (route.page === 'product' && activeProduct) {
      title = `${activeProduct.name} – Ranga Alta`;
      description = activeProduct.tagline.slice(0, 158);
    }

    document.title = title;

    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) descMeta.setAttribute('content', description);

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', title);

    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute('content', description);

    const canonical = document.querySelector('link[rel="canonical"]');
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    if (canonical) canonical.setAttribute('href', canonicalUrl);

    const existingLd = document.getElementById('ranga-product-jsonld');
    if (route.page === 'product' && activeProduct) {
      const imageUrl = activeProduct.images[0]?.startsWith('http')
        ? activeProduct.images[0]
        : `${window.location.origin}${activeProduct.images[0] || '/assets/brand/sindur_pearl_gachkouto.jpg'}`;
      const productLd = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: activeProduct.name,
        description: activeProduct.description || activeProduct.tagline,
        image: imageUrl,
        brand: {
          '@type': 'Brand',
          name: 'Ranga Alta',
        },
        category: activeProduct.categoryLabel,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: activeProduct.basePrice,
          availability: activeProduct.inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
          url: `${canonicalUrl}#/product/${activeProduct.slug}`,
        },
      };
      const script = existingLd ?? document.createElement('script');
      script.id = 'ranga-product-jsonld';
      script.setAttribute('type', 'application/ld+json');
      script.textContent = JSON.stringify(productLd);
      if (!existingLd) document.head.appendChild(script);
    } else if (existingLd) {
      existingLd.remove();
    }
  }, [route, activeProduct]);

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
        {route.page === 'admin-slides' && <AdminSlidesView onNavigate={navigate} />}
        {route.page === 'admin-team' && <AdminTeamView onNavigate={navigate} />}
        {route.page === 'admin-analytics' && <AdminAnalyticsView onNavigate={navigate} />}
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
