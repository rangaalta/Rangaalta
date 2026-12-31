import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Copy, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  BRAND_INFO,
  buildWhatsAppLink,
  calculateShipping,
  formatINR,
  INDIAN_STATES,
} from '../data/catalog';
import { createOrder, fetchUserProfile } from '../firebase/orders';
import { trackOrderPlaced } from '../services/analytics';
import {
  fetchPaymentGatewayConfig,
  PaymentGatewayConfig,
  startRazorpayCheckout,
} from '../services/payments';
import { AppRoute, Order, PaymentMethod } from '../types';
import { BrandImage } from './BrandImage';

interface CheckoutViewProps {
  onNavigate: (next: AppRoute, sectionId?: string) => void;
}

export function CheckoutView({ onNavigate }: CheckoutViewProps) {
  const { user, signInWithGoogle, signingIn, authError } = useAuth();
  const {
    items,
    subtotal,
    discountAmount,
    subtotalAfterDiscount,
    promoCode,
    applyPromoCode,
    clearPromoCode,
    clearCart,
  } = useCart();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('West Bengal');
  const [pinCode, setPinCode] = useState('');
  const [weddingDate, setWeddingDate] = useState('');
  const [specialNotes, setSpecialNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [upiReference, setUpiReference] = useState('');

  const [promoInput, setPromoInput] = useState(promoCode);
  const [promoFeedback, setPromoFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [gatewayConfig, setGatewayConfig] = useState<PaymentGatewayConfig | null>(null);

  useEffect(() => {
    let active = true;
    fetchPaymentGatewayConfig().then((cfg) => {
      if (!active) return;
      setGatewayConfig(cfg);
      if (cfg.configured) {
        setPaymentMethod('razorpay');
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Pre-fill saved profile defaults when authenticated
  useEffect(() => {
    if (!user) return;
    if (!customerName && user.displayName) setCustomerName(user.displayName);
    if (!customerEmail && user.email) setCustomerEmail(user.email);

    let active = true;
    fetchUserProfile(user.uid)
      .then((profile) => {
        if (!active || !profile) return;
        setCustomerName((prev) => prev || profile.displayName || '');
        setCustomerPhone((prev) => prev || profile.phone || '');
        setAddressLine((prev) => prev || profile.defaultAddress || '');
        setCity((prev) => prev || profile.defaultCity || '');
        if (profile.defaultState) setState(profile.defaultState);
        setPinCode((prev) => prev || profile.defaultPinCode || '');
      })
      .catch(() => {
        // Silent fallback if no profile exists yet
      });
    return () => {
      active = false;
    };
  }, [user]);

  const shippingFee = calculateShipping(subtotalAfterDiscount, state);
  const totalAmount = subtotalAfterDiscount + shippingFee;

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(BRAND_INFO.upiId).catch(() => {});
    setCopiedUpi(true);
    window.setTimeout(() => setCopiedUpi(false), 1800);
  };

  const handlePromo = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyPromoCode(promoInput);
    setPromoFeedback({ ok: res.ok, text: res.message });
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (items.length === 0) {
      setFormError('Your bag is empty. Please add a Gachkouto before placing an order.');
      return;
    }

    if (customerPhone.replace(/\D/g, '').length < 10) {
      setFormError('Please enter a valid 10-digit phone or WhatsApp number.');
      return;
    }

    if (pinCode.replace(/\D/g, '').length !== 6) {
      setFormError('Please enter a valid 6-digit Indian PIN code.');
      return;
    }

    if (!user) {
      const signed = await signInWithGoogle();
      if (!signed) {
        setFormError('Please sign in with Google to save and track your order securely.');
        return;
      }
    }

    setSubmitting(true);
    try {
      let gatewayOrderId: string | undefined;
      let gatewayPaymentId: string | undefined;

      if (paymentMethod === 'razorpay') {
        const result = await startRazorpayCheckout({
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            giftWrap: item.giftWrap,
          })),
          state,
          promoCode,
          customerName,
          customerEmail: customerEmail || user?.email || '',
          customerPhone,
        });
        gatewayOrderId = result.razorpayOrderId;
        gatewayPaymentId = result.razorpayPaymentId;
      }

      const order = await createOrder({
        customerName,
        customerEmail: customerEmail || user?.email || '',
        customerPhone,
        addressLine,
        city,
        state,
        pinCode,
        paymentMethod,
        items: items.map((item) => ({
          productId: item.productId,
          name: item.name,
          image: item.image,
          variantLabel: item.variantLabel,
          unitPrice: item.unitPrice + (item.giftWrap ? BRAND_INFO.giftWrapFee : 0),
          quantity: item.quantity,
          inscription: item.inscription,
          giftWrap: item.giftWrap,
        })),
        subtotal,
        discountAmount,
        shippingFee,
        totalAmount,
        weddingDate,
        specialNotes,
        promoCode,
        upiReference: paymentMethod === 'upi' ? upiReference : undefined,
        gatewayOrderId,
        gatewayPaymentId,
      });

      trackOrderPlaced();
      clearCart();
      setConfirmedOrder(order);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Could not place your order right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const waText = `Namaskar Ranga Alta! I placed order ${confirmedOrder.orderNumber} for ${formatINR(
      confirmedOrder.totalAmount
    )} (${confirmedOrder.paymentMethod.toUpperCase()}).\nItems: ${confirmedOrder.items
      .map((i) => `${i.name} x${i.quantity}`)
      .join(', ')}\nDeliver to: ${confirmedOrder.customerName}, ${confirmedOrder.city} (${confirmedOrder.pinCode})`;

    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
        <div className="bg-white border border-[#E6DDD0] p-5 sm:p-10 space-y-5 sm:space-y-6">
          <div className="flex items-start gap-4 border-b border-[#E6DDD0] pb-6">
            <CheckCircle2 className="w-8 h-8 text-[#2D6A4F] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#2D6A4F]">Order Confirmed</p>
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">
                Thank you, {confirmedOrder.customerName.split(' ')[0]}
              </h1>
              <p className="text-sm text-[#66594F]">
                Order{' '}
                <span className="font-semibold text-[#1F1916] tabular-nums">
                  {confirmedOrder.orderNumber}
                </span>{' '}
                has been sent to our Nabadwip studio.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <p className="text-xs font-medium text-[#66594F] mb-1">Shipping To</p>
              <p className="font-medium text-[#1F1916]">{confirmedOrder.customerName}</p>
              <p className="text-[#66594F]">{confirmedOrder.addressLine}</p>
              <p className="text-[#66594F]">
                {confirmedOrder.city}, {confirmedOrder.state} — {confirmedOrder.pinCode}
              </p>
              <p className="text-[#66594F] tabular-nums mt-1">{confirmedOrder.customerPhone}</p>
            </div>

            <div>
              <p className="text-xs font-medium text-[#66594F] mb-1">Payment Summary</p>
              <p className="font-medium text-[#1F1916] uppercase">
                {confirmedOrder.paymentMethod === 'razorpay'
                  ? 'Paid Online (Razorpay)'
                  : confirmedOrder.paymentMethod === 'cod'
                  ? 'Cash on Delivery'
                  : confirmedOrder.paymentMethod === 'upi'
                  ? 'UPI Transfer'
                  : 'WhatsApp Confirmation'}
              </p>
              {confirmedOrder.gatewayPaymentId && (
                <p className="text-xs text-[#2D6A4F] mt-0.5 tabular-nums">
                  Payment ID: {confirmedOrder.gatewayPaymentId}
                </p>
              )}
              {confirmedOrder.upiReference && (
                <p className="text-xs text-[#66594F] mt-0.5 tabular-nums">
                  UTR Ref: {confirmedOrder.upiReference}
                </p>
              )}
              <p className="text-lg font-semibold text-[#8F1D21] tabular-nums mt-2">
                Total: {formatINR(confirmedOrder.totalAmount)}
              </p>
            </div>
          </div>

          <div className="border-t border-[#E6DDD0] pt-5 space-y-3">
            {confirmedOrder.items.map((item, idx) => (
              <div key={`${item.productId}-${idx}`} className="flex items-center justify-between text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-[#1F1916]">
                    {item.name} × {item.quantity}
                  </p>
                  <p className="text-xs text-[#66594F]">
                    {item.variantLabel}
                    {item.inscription ? ` · "${item.inscription}"` : ''}
                  </p>
                </div>
                <span className="tabular-nums font-medium text-[#1F1916]">
                  {formatINR(item.unitPrice * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                onNavigate({
                  page: 'orders',
                  orderId: confirmedOrder.id,
                  tab: 'my-orders',
                })
              }
              className="px-6 py-3 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm cursor-pointer"
            >
              Track Order Status
            </button>

            <a
              href={buildWhatsAppLink(waText)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-6 py-3 text-sm font-medium border border-[#1F1916] text-[#1F1916] hover:bg-[#1F1916] hover:text-white transition-colors rounded-sm"
            >
              Share Order on WhatsApp
            </a>

            <button
              type="button"
              onClick={() => onNavigate({ page: 'home' })}
              className="px-5 py-3 text-sm font-medium text-[#66594F] hover:text-[#1F1916] cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="max-w-2xl mx-auto px-6 py-24 text-center space-y-4">
        <p className="font-bengali text-xl text-[#8F1D21]">রাঙা আলতা</p>
        <h1 className="font-display text-4xl font-semibold text-[#1F1916]">
          Your checkout bag is empty
        </h1>
        <p className="text-sm text-[#66594F]">
          Select a hand-painted Sindur Pearl or Halud Alta Gachkouto before checking out.
        </p>
        <button
          type="button"
          onClick={() => onNavigate({ page: 'shop' })}
          className="mt-2 inline-flex px-6 py-3 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm cursor-pointer"
        >
          Browse Shop
        </button>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-10">
      <button
        type="button"
        onClick={() => onNavigate({ page: 'shop' })}
        className="inline-flex items-center gap-2 text-xs font-medium text-[#66594F] hover:text-[#1F1916] mb-5 sm:mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
        Back to Shop
      </button>

      <div className="mb-6 sm:mb-8">
        <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">Checkout</h1>
        <p className="text-xs sm:text-sm text-[#66594F] mt-1">
          Orders are hand-painted in Nabadwip and shipped insured across India.
        </p>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
        {/* Left: Shipping & Payment */}
        <div className="lg:col-span-7 space-y-6 sm:space-y-8">
          {/* Contact & Auth notice */}
          <section className="bg-white border border-[#E6DDD0] p-4 sm:p-6 space-y-4 sm:space-y-5">
            <div className="flex items-center justify-between gap-4 border-b border-[#E6DDD0] pb-3">
              <h2 className="font-display text-2xl font-semibold text-[#1F1916]">
                1. Delivery Details
              </h2>
              {user ? (
                <span className="text-xs text-[#2D6A4F] font-medium truncate max-w-[180px]">
                  Signed in as {user.displayName || user.email}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  disabled={signingIn}
                  className="text-xs font-medium text-[#8F1D21] underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {signingIn ? 'Signing in…' : 'Sign in with Google'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Full Name *
                </label>
                <input
                  required
                  type="text"
                  maxLength={120}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Bride / Buyer name"
                  className="w-full px-3.5 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Phone / WhatsApp *
                </label>
                <input
                  required
                  type="tel"
                  maxLength={20}
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full px-3.5 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Email Address *
                </label>
                <input
                  required
                  type="email"
                  maxLength={200}
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Wedding / Ceremony Date (optional)
                </label>
                <input
                  type="date"
                  value={weddingDate}
                  onChange={(e) => setWeddingDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F1916] mb-1">
                Full Street Address & Landmark *
              </label>
              <textarea
                required
                rows={2}
                maxLength={300}
                value={addressLine}
                onChange={(e) => setAddressLine(e.target.value)}
                placeholder="House/Flat no., Street, Para, Nearby landmark"
                className="w-full px-3.5 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  City / Town *
                </label>
                <input
                  required
                  type="text"
                  maxLength={80}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Nabadwip / Kolkata"
                  className="w-full px-3.5 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  State *
                </label>
                <select
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  PIN Code *
                </label>
                <input
                  required
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="741302"
                  className="w-full px-3.5 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F1916] mb-1">
                Calligraphy or Packaging Note (optional)
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={specialNotes}
                onChange={(e) => setSpecialNotes(e.target.value)}
                placeholder="Any colour matching request, gift card message, or delivery timing..."
                className="w-full px-3.5 py-2.5 border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] text-base sm:text-sm"
              />
            </div>
          </section>

          {/* Payment Method */}
          <section className="bg-white border border-[#E6DDD0] p-4 sm:p-6 space-y-3.5 sm:space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
              2. Payment Method
            </h2>

            <div className="space-y-3">
              <label
                className={`block p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'razorpay'
                    ? 'border-[#8F1D21] bg-[#FAF7F2]'
                    : 'border-[#E6DDD0] hover:border-[#C7B8A5]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                    className="mt-1 accent-[#8F1D21]"
                  />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-[#1F1916]">
                        Pay Online — Cards, UPI, Netbanking
                      </p>
                      <span className="text-[11px] font-medium text-[#66594F]">
                        {gatewayConfig?.configured ? 'Razorpay Ready' : 'Requires API Keys'}
                      </span>
                    </div>
                    <p className="text-xs text-[#66594F] mt-0.5">
                      {gatewayConfig?.configured
                        ? `Pay ${formatINR(totalAmount)} securely via GPay, PhonePe, cards, or netbanking with instant verification.`
                        : 'Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in AI Studio Settings → Secrets to activate live Razorpay checkout.'}
                    </p>
                  </div>
                </div>
              </label>

              <label
                className={`block p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'cod'
                    ? 'border-[#8F1D21] bg-[#FAF7F2]'
                    : 'border-[#E6DDD0] hover:border-[#C7B8A5]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 accent-[#8F1D21]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#1F1916]">
                      Cash on Delivery (COD)
                    </p>
                    <p className="text-xs text-[#66594F] mt-0.5">
                      Pay {formatINR(totalAmount)} in cash or UPI when your parcel arrives at your doorstep.
                    </p>
                  </div>
                </div>
              </label>

              <label
                className={`block p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'upi'
                    ? 'border-[#8F1D21] bg-[#FAF7F2]'
                    : 'border-[#E6DDD0] hover:border-[#C7B8A5]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'upi'}
                    onChange={() => setPaymentMethod('upi')}
                    className="mt-1 accent-[#8F1D21]"
                  />
                  <div className="flex-1 space-y-3">
                    <div>
                      <p className="text-sm font-semibold text-[#1F1916]">
                        UPI Transfer (GPay / PhonePe / Paytm)
                      </p>
                      <p className="text-xs text-[#66594F] mt-0.5">
                        Pay directly to our studio UPI ID and enter your UTR/reference number below.
                      </p>
                    </div>

                    {paymentMethod === 'upi' && (
                      <div className="p-3 bg-white border border-[#E6DDD0] space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="text-[#66594F]">Studio UPI ID: </span>
                            <span className="font-semibold text-[#1F1916] tabular-nums">
                              {BRAND_INFO.upiId}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleCopyUpi}
                            className="inline-flex items-center gap-1 text-[#8F1D21] font-medium cursor-pointer"
                          >
                            <Copy className="w-3 h-3" />
                            {copiedUpi ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                        <input
                          type="text"
                          maxLength={64}
                          value={upiReference}
                          onChange={(e) => setUpiReference(e.target.value)}
                          placeholder="Enter 12-digit UTR / Ref ID (optional, can add later)"
                          className="w-full px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] tabular-nums"
                        />
                      </div>
                    )}
                  </div>
                </div>
              </label>

              <label
                className={`block p-4 border cursor-pointer transition-colors ${
                  paymentMethod === 'whatsapp'
                    ? 'border-[#8F1D21] bg-[#FAF7F2]'
                    : 'border-[#E6DDD0] hover:border-[#C7B8A5]'
                }`}
              >
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'whatsapp'}
                    onChange={() => setPaymentMethod('whatsapp')}
                    className="mt-1 accent-[#8F1D21]"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#1F1916]">
                      Confirm & Pay on WhatsApp
                    </p>
                    <p className="text-xs text-[#66594F] mt-0.5">
                      We save your order now and share final photos & payment link on WhatsApp ({BRAND_INFO.phone}).
                    </p>
                  </div>
                </div>
              </label>
            </div>
          </section>
        </div>

        {/* Right: Sticky Order Summary */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 bg-white border border-[#E6DDD0] p-4 sm:p-6 space-y-4 sm:space-y-5">
          <h2 className="font-display text-2xl font-semibold text-[#1F1916] border-b border-[#E6DDD0] pb-3">
            Order Summary
          </h2>

          <ul className="divide-y divide-[#E6DDD0] max-h-80 overflow-y-auto">
            {items.map((item) => {
              const lineUnit = item.unitPrice + (item.giftWrap ? BRAND_INFO.giftWrapFee : 0);
              return (
                <li key={item.cartKey} className="py-3 flex gap-3">
                  <BrandImage
                    src={item.image}
                    alt={item.name}
                    className="w-16 h-20 object-cover bg-[#F4EFE6] border border-[#E6DDD0] shrink-0"
                    fallbackTitle={item.name}
                  />
                  <div className="flex-1 min-w-0 text-xs">
                    <p className="font-semibold text-[#1F1916] truncate">{item.name}</p>
                    <p className="text-[#66594F]">{item.variantLabel}</p>
                    {item.inscription && (
                      <p className="text-[#8F1D21] font-bengali mt-0.5">“{item.inscription}”</p>
                    )}
                    <p className="text-[#66594F] mt-1 tabular-nums">
                      Qty {item.quantity} {item.giftWrap ? '· Gift Box' : ''}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-[#1F1916] tabular-nums shrink-0">
                    {formatINR(lineUnit * item.quantity)}
                  </p>
                </li>
              );
            })}
          </ul>

          {/* Promo code */}
          <div className="pt-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value)}
                placeholder="Promo code (BIYE10)"
                className="flex-1 min-w-0 px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm"
              />
              {promoCode ? (
                <button
                  type="button"
                  onClick={() => {
                    clearPromoCode();
                    setPromoInput('');
                    setPromoFeedback(null);
                  }}
                  className="px-3 py-2 text-xs border border-[#E6DDD0] text-[#66594F] rounded-sm cursor-pointer"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handlePromo}
                  className="px-4 py-2 text-xs font-medium bg-[#1F1916] text-white hover:bg-[#8F1D21] rounded-sm cursor-pointer"
                >
                  Apply
                </button>
              )}
            </div>
            {promoFeedback && (
              <p
                className={`text-xs mt-1.5 ${
                  promoFeedback.ok ? 'text-[#2D6A4F]' : 'text-[#8F1D21]'
                }`}
              >
                {promoFeedback.text}
              </p>
            )}
          </div>

          <div className="space-y-2 text-sm border-t border-[#E6DDD0] pt-4">
            <div className="flex justify-between text-[#66594F]">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatINR(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#2D6A4F]">
                <span>Promo ({promoCode})</span>
                <span className="tabular-nums">−{formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#66594F]">
              <span>Shipping ({state})</span>
              <span className="tabular-nums">
                {shippingFee === 0 ? 'Free' : formatINR(shippingFee)}
              </span>
            </div>
            <div className="pt-3 border-t border-[#E6DDD0] flex justify-between text-base font-semibold text-[#1F1916]">
              <span>Total Payable</span>
              <span className="tabular-nums text-[#8F1D21]">{formatINR(totalAmount)}</span>
            </div>
          </div>

          {(formError || authError) && (
            <p className="text-xs text-[#8F1D21] bg-[#8F1D21]/5 border border-[#8F1D21]/20 p-3">
              {formError || authError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || signingIn}
            className="w-full py-3.5 px-6 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 transition-colors rounded-sm cursor-pointer"
          >
            {submitting
              ? 'Placing Order…'
              : user
              ? `Place Order · ${formatINR(totalAmount)}`
              : `Sign in & Place Order · ${formatINR(totalAmount)}`}
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-[#66594F]">
            <ShieldCheck className="w-3.5 h-3.5 text-[#2D6A4F]" aria-hidden="true" />
            <span>Orders are encrypted and linked to your private account.</span>
          </p>

          <p className="text-center text-[11px] text-[#66594F] leading-relaxed">
            By placing your order, you agree to our{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'delivery-policy' })}
              className="text-[#8F1D21] underline underline-offset-2 hover:text-[#6E1216] cursor-pointer"
            >
              Delivery Policy
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'terms' })}
              className="text-[#8F1D21] underline underline-offset-2 hover:text-[#6E1216] cursor-pointer"
            >
              Terms & Conditions
            </button>
            .
          </p>
        </aside>
      </form>
    </main>
  );
}
