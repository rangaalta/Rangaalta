import { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { BRAND_INFO, formatINR } from '../data/catalog';
import { BrandImage } from './BrandImage';

interface CartDrawerProps {
  onCheckout: () => void;
  onSelectProduct: (slug: string) => void;
}

export function CartDrawer({ onCheckout, onSelectProduct }: CartDrawerProps) {
  const {
    items,
    drawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    subtotal,
    discountAmount,
    subtotalAfterDiscount,
    promoCode,
    applyPromoCode,
    clearPromoCode,
  } = useCart();

  const [codeInput, setCodeInput] = useState(promoCode);
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null);

  if (!drawerOpen) return null;

  const remainingForFree = Math.max(0, BRAND_INFO.freeShippingThreshold - subtotalAfterDiscount);
  const progressPct = Math.min(
    100,
    Math.round((subtotalAfterDiscount / BRAND_INFO.freeShippingThreshold) * 100)
  );

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyPromoCode(codeInput);
    setPromoMsg({ ok: res.ok, text: res.message });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end no-print" role="dialog" aria-modal="true" aria-label="Shopping Bag">
      <div
        className="absolute inset-0 bg-[#1F1916]/45 transition-opacity"
        onClick={closeDrawer}
      />

      <aside className="relative w-full max-w-md bg-[#FAF7F2] h-full flex flex-col border-l border-[#E6DDD0]">
        <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-[#E6DDD0] flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#1F1916]">Your Bag</h2>
            <p className="text-xs text-[#66594F] tabular-nums">
              {items.reduce((sum, i) => sum + i.quantity, 0)} handcrafted item(s)
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="w-10 h-10 inline-flex items-center justify-center text-[#66594F] hover:text-[#1F1916] cursor-pointer"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping indicator */}
        <div className="px-4 sm:px-6 py-3 bg-[#F4EFE6] border-b border-[#E6DDD0]">
          <p className="text-xs text-[#1F1916] mb-1.5 tabular-nums">
            {remainingForFree === 0
              ? 'You unlocked free pan-India shipping.'
              : `Add ${formatINR(remainingForFree)} more for free shipping across India.`}
          </p>
          <div className="w-full h-1 bg-[#E6DDD0] overflow-hidden">
            <div
              className="h-full bg-[#8F1D21] transition-transform origin-left duration-300"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5">
          {items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <p className="font-bengali text-lg text-[#8F1D21]">রাঙা আলতা</p>
              <p className="font-display text-2xl text-[#1F1916]">Your bag is empty</p>
              <p className="text-sm text-[#66594F]">
                Explore our hand-painted Sindur Pearl and Halud Alta Gachkouto pieces.
              </p>
              <button
                type="button"
                onClick={closeDrawer}
                className="mt-2 px-5 py-2.5 text-sm font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] transition-colors rounded-sm cursor-pointer"
              >
                Browse Collection
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6DDD0]">
              {items.map((item) => {
                const lineUnit = item.unitPrice + (item.giftWrap ? BRAND_INFO.giftWrapFee : 0);
                return (
                  <li key={item.cartKey} className="py-3.5 sm:py-4 flex gap-3 sm:gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        closeDrawer();
                        onSelectProduct(item.slug);
                      }}
                      className="w-16 h-20 sm:w-20 sm:h-24 bg-[#F4EFE6] shrink-0 overflow-hidden cursor-pointer"
                    >
                      <BrandImage
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        fallbackTitle={item.name}
                      />
                    </button>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            closeDrawer();
                            onSelectProduct(item.slug);
                          }}
                          className="text-sm font-semibold text-[#1F1916] hover:text-[#8F1D21] text-left truncate cursor-pointer"
                        >
                          {item.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(item.cartKey)}
                          className="text-[#66594F] hover:text-[#8F1D21] p-2 -mr-1.5 -mt-1 cursor-pointer"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <p className="text-xs text-[#66594F] mt-0.5">{item.variantLabel}</p>
                      {item.inscription ? (
                        <p className="text-xs text-[#8F1D21] mt-0.5 font-bengali">
                          Inscription: “{item.inscription}”
                        </p>
                      ) : null}
                      {item.giftWrap ? (
                        <p className="text-xs text-[#66594F] mt-0.5">
                          Includes bridal gift box (+{formatINR(BRAND_INFO.giftWrapFee)})
                        </p>
                      ) : null}

                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center border border-[#E6DDD0] bg-white">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.cartKey, item.quantity - 1)}
                            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center text-[#1F1916] hover:bg-[#F4EFE6] cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </button>
                          <span className="w-8 text-center text-xs font-medium tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.cartKey, item.quantity + 1)}
                            className="w-9 h-9 sm:w-8 sm:h-8 inline-flex items-center justify-center text-[#1F1916] hover:bg-[#F4EFE6] cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </button>
                        </div>

                        <p className="text-sm font-semibold text-[#1F1916] tabular-nums">
                          {formatINR(lineUnit * item.quantity)}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#E6DDD0] bg-white px-4 sm:px-6 pt-4 sm:pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3.5 sm:space-y-4">
            <form onSubmit={handleApplyPromo} className="flex gap-2">
              <input
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Promo code (BIYE10)"
                className="flex-1 min-w-0 px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-[#FAF7F2] text-[#1F1916] focus:border-[#8F1D21] rounded-sm"
              />
              {promoCode ? (
                <button
                  type="button"
                  onClick={() => {
                    clearPromoCode();
                    setCodeInput('');
                    setPromoMsg(null);
                  }}
                  className="px-3 py-2 text-xs font-medium border border-[#E6DDD0] text-[#66594F] hover:text-[#1F1916] rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] transition-colors rounded-sm whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply
                </button>
              )}
            </form>
            {promoMsg && (
              <p
                className={`text-xs ${promoMsg.ok ? 'text-[#2D6A4F]' : 'text-[#8F1D21]'}`}
              >
                {promoMsg.text}
              </p>
            )}

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#66594F]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatINR(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#2D6A4F]">
                  <span>Discount ({promoCode})</span>
                  <span className="tabular-nums">−{formatINR(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between text-xs text-[#66594F]">
                <span>Shipping</span>
                <span>{remainingForFree === 0 ? 'Free' : 'Calculated at checkout'}</span>
              </div>
              <div className="pt-2 border-t border-[#E6DDD0] flex justify-between font-semibold text-[#1F1916]">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatINR(subtotalAfterDiscount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                closeDrawer();
                onCheckout();
              }}
              className="w-full py-3 px-6 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
