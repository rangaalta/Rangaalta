import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  ChevronDown,
  Images,
  LogOut,
  Menu,
  MessageSquareQuote,
  Package,
  ShoppingBag,
  Store,
  User,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { AppRoute } from '../types';
import { BrandImage } from './BrandImage';

interface HeaderProps {
  route: AppRoute;
  onNavigate: (next: AppRoute, sectionId?: string) => void;
  onOpenSignIn: () => void;
}

export function Header({ route, onNavigate, onOpenSignIn }: HeaderProps) {
  const { user, authReady, isAdmin, signOut } = useAuth();
  const { itemCount, openDrawer } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.photoURL]);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const go = (next: AppRoute) => {
    setMobileOpen(false);
    setMenuOpen(false);
    onNavigate(next);
  };

  const handleSignOut = async () => {
    setMenuOpen(false);
    setMobileOpen(false);
    await signOut();
  };

  const displayName = user?.displayName?.trim() || user?.email?.split('@')[0] || 'Account';
  const firstName = displayName.split(/\s+/)[0];
  const initial = firstName.charAt(0).toUpperCase() || 'U';
  const showAvatar = Boolean(user?.photoURL && !avatarFailed);

  const linkClass = (active: boolean) =>
    `transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
      active
        ? 'text-[#8F1D21] underline underline-offset-8'
        : 'hover:text-[#1F1916]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#E6DDD0]">
      <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand logo */}
        <button
          type="button"
          onClick={() => go({ page: 'home' })}
          aria-label="Ranga Alta home"
          className="inline-flex items-center shrink-0 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <BrandImage
            src="/assets/aistudio/Ranga_Alta_Bengali_Bridal_Logo_dfa00654.png"
            alt="Ranga Alta"
            className="h-11 sm:h-12 w-auto object-contain shrink-0"
            fallbackTitle="Ranga Alta"
          />
        </button>

        {/* Zone 2: 5 clean single-line page links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#66594F]">
          <button
            type="button"
            onClick={() => go({ page: 'shop' })}
            className={linkClass(route.page === 'shop' || route.page === 'product')}
          >
            Shop
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'craft' })}
            className={linkClass(route.page === 'craft')}
          >
            Our Craft
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'contact' })}
            className={linkClass(route.page === 'contact')}
          >
            Contact
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'orders' })}
            className={linkClass(route.page === 'orders')}
          >
            Orders
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'checkout' })}
            className={linkClass(route.page === 'checkout')}
          >
            Checkout
          </button>
        </nav>

        {/* Zone 3: Auth trigger + primary Bag action */}
        <div className="flex items-center gap-2.5 shrink-0">
          {authReady && !user && (
            <button
              type="button"
              onClick={onOpenSignIn}
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1F1916] border border-[#D8CCBC] hover:border-[#8F1D21] hover:text-[#8F1D21] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              <User className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sign In</span>
            </button>
          )}

          {authReady && user && (
            <div ref={accountRef} className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-2 px-2.5 py-1.5 text-xs font-medium text-[#1F1916] border border-[#D8CCBC] hover:border-[#8F1D21] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                {showAvatar ? (
                  <img
                    src={user.photoURL!}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-5 h-5 rounded-full object-cover border border-[#E6DDD0]"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-[#F4EFE6] border border-[#E6DDD0] text-[#8F1D21] text-[10px] font-semibold inline-flex items-center justify-center">
                    {initial}
                  </span>
                )}
                <span className="max-w-[96px] truncate">{firstName}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#66594F] transition-transform ${
                    menuOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 bg-white border border-[#E6DDD0] rounded-sm shadow-lg py-1.5 z-50"
                >
                  <div className="px-4 py-2.5 border-b border-[#E6DDD0]">
                    <p className="text-xs font-semibold text-[#1F1916] truncate">
                      {displayName}
                    </p>
                    {user.email && (
                      <p className="text-[11px] text-[#66594F] truncate mt-0.5">
                        {user.email}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => go({ page: 'orders' })}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#1F1916] hover:bg-[#FAF7F2] hover:text-[#8F1D21] flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <Package className="w-3.5 h-3.5 text-[#66594F]" aria-hidden="true" />
                    <span>My Orders</span>
                  </button>

                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => go({ page: 'admin-analytics' })}
                        className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#8F1D21] hover:bg-[#FAF7F2] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Analytics</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => go({ page: 'admin-products' })}
                        className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#8F1D21] hover:bg-[#FAF7F2] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Store className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Manage Products</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => go({ page: 'admin-reviews' })}
                        className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#8F1D21] hover:bg-[#FAF7F2] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <MessageSquareQuote className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Manage Reviews</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => go({ page: 'admin-slides' })}
                        className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#8F1D21] hover:bg-[#FAF7F2] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Images className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Manage Slides</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => go({ page: 'admin-team' })}
                        className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#8F1D21] hover:bg-[#FAF7F2] flex items-center gap-2.5 transition-colors cursor-pointer"
                      >
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Manage Team</span>
                      </button>
                    </>
                  )}

                  <div className="my-1 border-t border-[#E6DDD0]" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleSignOut}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium text-[#66594F] hover:bg-[#FAF7F2] hover:text-[#1F1916] flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={openDrawer}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={`Open shopping bag with ${itemCount} items`}
          >
            <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="tabular-nums">Bag ({itemCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-[#1F1916] hover:text-[#8F1D21] cursor-pointer"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#E6DDD0] bg-[#FAF7F2] px-6 py-4 flex flex-col gap-3 text-sm font-medium text-[#1F1916]">
          <button
            type="button"
            onClick={() => go({ page: 'home' })}
            className="text-left py-2 border-b border-[#E6DDD0]/60 cursor-pointer"
          >
            Home
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'shop' })}
            className="text-left py-2 border-b border-[#E6DDD0]/60 cursor-pointer"
          >
            Shop Collection
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'craft' })}
            className="text-left py-2 border-b border-[#E6DDD0]/60 cursor-pointer"
          >
            Our Craft
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'contact' })}
            className="text-left py-2 border-b border-[#E6DDD0]/60 cursor-pointer"
          >
            Contact & Custom Orders
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'orders' })}
            className="text-left py-2 border-b border-[#E6DDD0]/60 cursor-pointer"
          >
            Orders & Tracking
          </button>
          <button
            type="button"
            onClick={() => go({ page: 'checkout' })}
            className="text-left py-2 border-b border-[#E6DDD0]/60 cursor-pointer"
          >
            Checkout
          </button>

          {authReady && !user && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenSignIn();
              }}
              className="mt-1 py-2.5 text-left text-[#8F1D21] font-semibold flex items-center gap-2 cursor-pointer"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span>Sign In with Google</span>
            </button>
          )}

          {authReady && user && (
            <div className="pt-2 space-y-2.5">
              <div className="flex items-center gap-3 pb-2 border-b border-[#E6DDD0]/60">
                {showAvatar ? (
                  <img
                    src={user.photoURL!}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-8 h-8 rounded-full object-cover border border-[#E6DDD0]"
                  />
                ) : (
                  <span className="w-8 h-8 rounded-full bg-[#F4EFE6] border border-[#E6DDD0] text-[#8F1D21] text-xs font-semibold inline-flex items-center justify-center">
                    {initial}
                  </span>
                )}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#1F1916] truncate">
                    {displayName}
                  </p>
                  {user.email && (
                    <p className="text-xs text-[#66594F] truncate font-normal">
                      {user.email}
                    </p>
                  )}
                </div>
              </div>

              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => go({ page: 'admin-analytics' })}
                    className="w-full text-left py-1.5 text-sm text-[#8F1D21] flex items-center gap-2 cursor-pointer"
                  >
                    <BarChart3 className="w-4 h-4" aria-hidden="true" />
                    <span>Analytics</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => go({ page: 'admin-products' })}
                    className="w-full text-left py-1.5 text-sm text-[#8F1D21] flex items-center gap-2 cursor-pointer"
                  >
                    <Store className="w-4 h-4" aria-hidden="true" />
                    <span>Manage Products</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => go({ page: 'admin-reviews' })}
                    className="w-full text-left py-1.5 text-sm text-[#8F1D21] flex items-center gap-2 cursor-pointer"
                  >
                    <MessageSquareQuote className="w-4 h-4" aria-hidden="true" />
                    <span>Manage Reviews</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => go({ page: 'admin-slides' })}
                    className="w-full text-left py-1.5 text-sm text-[#8F1D21] flex items-center gap-2 cursor-pointer"
                  >
                    <Images className="w-4 h-4" aria-hidden="true" />
                    <span>Manage Slides</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => go({ page: 'admin-team' })}
                    className="w-full text-left py-1.5 text-sm text-[#8F1D21] flex items-center gap-2 cursor-pointer"
                  >
                    <Users className="w-4 h-4" aria-hidden="true" />
                    <span>Manage Team</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={handleSignOut}
                className="w-full text-left py-1.5 text-sm text-[#66594F] flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
