import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { BRAND_INFO } from '../data/catalog';
import { trackAddToBag } from '../services/analytics';
import { CartItem, Product, ProductVariant } from '../types';

const STORAGE_KEY = 'ranga_alta_cart_v1';
const PROMO_KEY = 'ranga_alta_promo_v1';

interface CartContextValue {
  items: CartItem[];
  drawerOpen: boolean;
  promoCode: string;
  itemCount: number;
  subtotal: number;
  discountAmount: number;
  subtotalAfterDiscount: number;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (params: {
    product: Product;
    variant: ProductVariant;
    quantity: number;
    inscription?: string;
    giftWrap?: boolean;
  }) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
  applyPromoCode: (code: string) => { ok: boolean; message: string };
  clearPromoCode: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadInitialCart);
  const [promoCode, setPromoCode] = useState<string>(() => {
    try {
      return localStorage.getItem(PROMO_KEY) || '';
    } catch {
      return '';
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage quota errors
    }
  }, [items]);

  useEffect(() => {
    try {
      if (promoCode) {
        localStorage.setItem(PROMO_KEY, promoCode);
      } else {
        localStorage.removeItem(PROMO_KEY);
      }
    } catch {
      // Ignore storage errors
    }
  }, [promoCode]);

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  const subtotal = useMemo(
    () =>
      items.reduce(
        (sum, item) =>
          sum +
          (item.unitPrice + (item.giftWrap ? BRAND_INFO.giftWrapFee : 0)) *
            item.quantity,
        0
      ),
    [items]
  );

  const discountAmount = useMemo(() => {
    const rule = BRAND_INFO.promoCodes[promoCode.toUpperCase()];
    if (!rule) return 0;
    if (subtotal < rule.minSubtotal) return 0;
    return Math.round((subtotal * rule.discountPercent) / 100);
  }, [promoCode, subtotal]);

  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);

  const openDrawer = useCallback(() => setDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const addItem = useCallback(
    ({
      product,
      variant,
      quantity,
      inscription,
      giftWrap = false,
    }: {
      product: Product;
      variant: ProductVariant;
      quantity: number;
      inscription?: string;
      giftWrap?: boolean;
    }) => {
      const cleanInscription = (inscription || '').trim().slice(0, 120);
      const cartKey = `${product.id}__${variant.id}__${cleanInscription}__${giftWrap ? 'wrap' : 'plain'}`;
      const unitPrice = product.basePrice + variant.priceDelta;

      setItems((prev) => {
        const existing = prev.find((item) => item.cartKey === cartKey);
        if (existing) {
          return prev.map((item) =>
            item.cartKey === cartKey
              ? { ...item, quantity: Math.min(25, item.quantity + quantity) }
              : item
          );
        }
        return [
          ...prev,
          {
            cartKey,
            productId: product.id,
            slug: product.slug,
            name: product.name,
            image: product.images[0],
            variantId: variant.id,
            variantLabel: variant.label,
            unitPrice,
            quantity: Math.max(1, Math.min(25, quantity)),
            inscription: cleanInscription || undefined,
            giftWrap,
          },
        ];
      });
      trackAddToBag(product.slug);
    },
    []
  );

  const updateQuantity = useCallback((cartKey: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => item.cartKey !== cartKey);
      }
      return prev.map((item) =>
        item.cartKey === cartKey
          ? { ...item, quantity: Math.min(25, quantity) }
          : item
      );
    });
  }, []);

  const removeItem = useCallback((cartKey: string) => {
    setItems((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setPromoCode('');
  }, []);

  const applyPromoCode = useCallback(
    (code: string): { ok: boolean; message: string } => {
      const normalized = code.trim().toUpperCase();
      if (!normalized) {
        return { ok: false, message: 'Enter a promo code to apply.' };
      }
      const rule = BRAND_INFO.promoCodes[normalized];
      if (!rule) {
        return { ok: false, message: 'Code not recognised. Try BIYE10 for 10% off.' };
      }
      if (subtotal < rule.minSubtotal) {
        return {
          ok: false,
          message: `Add ₹${rule.minSubtotal - subtotal} more to unlock ${normalized}.`,
        };
      }
      setPromoCode(normalized);
      return { ok: true, message: `${normalized} applied — ${rule.label}.` };
    },
    [subtotal]
  );

  const clearPromoCode = useCallback(() => setPromoCode(''), []);

  return (
    <CartContext.Provider
      value={{
        items,
        drawerOpen,
        promoCode,
        itemCount,
        subtotal,
        discountAmount,
        subtotalAfterDiscount,
        openDrawer,
        closeDrawer,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        applyPromoCode,
        clearPromoCode,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
