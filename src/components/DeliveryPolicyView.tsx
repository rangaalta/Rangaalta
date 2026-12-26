import { ArrowRight, Clock, Package, ShieldCheck, Truck } from 'lucide-react';
import { BRAND_INFO, buildWhatsAppLink, formatINR } from '../data/catalog';
import { AppRoute } from '../types';

interface DeliveryPolicyViewProps {
  onNavigate: (next: AppRoute, sectionId?: string) => void;
}

export function DeliveryPolicyView({ onNavigate }: DeliveryPolicyViewProps) {
  const waHref = buildWhatsAppLink(
    'Namaskar Ranga Alta, I have a question about delivery timelines for my wedding date.'
  );

  return (
    <main className="max-w-4xl mx-auto px-6 py-12 md:py-16 space-y-12">
      {/* Header */}
      <header className="space-y-4 border-b border-[#E6DDD0] pb-8">
        <p className="font-bengali text-sm text-[#8F1D21]">
          ডেলিভারি নীতি · {BRAND_INFO.bengaliName}
        </p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#1F1916] leading-tight">
          Delivery & Shipping Policy
        </h1>
        <p className="text-sm md:text-base text-[#66594F] max-w-2xl leading-relaxed">
          Every Ranga Alta Gachkouto and ceremonial plate is hand-painted to order in our
          Nabadwip studio. Here is everything to expect from studio crafting to doorstep
          delivery across India.
        </p>
        <p className="text-xs text-[#66594F]">
          Last updated: December 2026 · Dispatched from {BRAND_INFO.location}
        </p>
      </header>

      {/* Quick summary highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E6DDD0] p-5 space-y-2">
          <Clock className="w-5 h-5 text-[#8F1D21]" aria-hidden="true" />
          <p className="font-display text-xl font-semibold text-[#1F1916]">3–6 Days</p>
          <p className="text-xs text-[#66594F] leading-relaxed">
            Hand-painting, lettering & varnish curing before dispatch
          </p>
        </div>
        <div className="bg-white border border-[#E6DDD0] p-5 space-y-2">
          <Truck className="w-5 h-5 text-[#8F1D21]" aria-hidden="true" />
          <p className="font-display text-xl font-semibold text-[#1F1916]">Pan-India</p>
          <p className="text-xs text-[#66594F] leading-relaxed">
            2–4 business days in West Bengal · 4–7 days rest of India
          </p>
        </div>
        <div className="bg-white border border-[#E6DDD0] p-5 space-y-2">
          <Package className="w-5 h-5 text-[#8F1D21]" aria-hidden="true" />
          <p className="font-display text-xl font-semibold text-[#1F1916]">
            Free ≥ {formatINR(BRAND_INFO.freeShippingThreshold)}
          </p>
          <p className="text-xs text-[#66594F] leading-relaxed">
            {formatINR(BRAND_INFO.westBengalShipping)} in West Bengal ·{' '}
            {formatINR(BRAND_INFO.indiaShipping)} outside WB
          </p>
        </div>
        <div className="bg-white border border-[#E6DDD0] p-5 space-y-2">
          <ShieldCheck className="w-5 h-5 text-[#8F1D21]" aria-hidden="true" />
          <p className="font-display text-xl font-semibold text-[#1F1916]">Bridal Care</p>
          <p className="text-xs text-[#66594F] leading-relaxed">
            Multi-layer cushioned studio packing for fragile keepsakes
          </p>
        </div>
      </section>

      {/* Shipping charges table */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
          1. Shipping Charges
        </h2>
        <div className="bg-white border border-[#E6DDD0] overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[#E6DDD0] bg-[#F4EFE6] text-xs uppercase tracking-wider text-[#66594F]">
                <th className="py-3.5 px-5 font-semibold">Destination</th>
                <th className="py-3.5 px-5 font-semibold">Order Subtotal*</th>
                <th className="py-3.5 px-5 font-semibold">Shipping Fee</th>
                <th className="py-3.5 px-5 font-semibold">Est. Courier Transit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DDD0] text-[#1F1916]">
              <tr>
                <td className="py-3.5 px-5 font-medium">West Bengal</td>
                <td className="py-3.5 px-5 text-[#66594F] tabular-nums">
                  Below {formatINR(BRAND_INFO.freeShippingThreshold)}
                </td>
                <td className="py-3.5 px-5 tabular-nums font-medium">
                  {formatINR(BRAND_INFO.westBengalShipping)}
                </td>
                <td className="py-3.5 px-5 text-[#66594F]">2–4 business days</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium">Rest of India</td>
                <td className="py-3.5 px-5 text-[#66594F] tabular-nums">
                  Below {formatINR(BRAND_INFO.freeShippingThreshold)}
                </td>
                <td className="py-3.5 px-5 tabular-nums font-medium">
                  {formatINR(BRAND_INFO.indiaShipping)}
                </td>
                <td className="py-3.5 px-5 text-[#66594F]">4–7 business days</td>
              </tr>
              <tr>
                <td className="py-3.5 px-5 font-medium">All India</td>
                <td className="py-3.5 px-5 text-[#66594F] tabular-nums">
                  {formatINR(BRAND_INFO.freeShippingThreshold)} and above
                </td>
                <td className="py-3.5 px-5 font-semibold text-[#2D6A4F]">Free</td>
                <td className="py-3.5 px-5 text-[#66594F]">2–7 business days</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[#66594F]">
          *Calculated on your order subtotal after applying any eligible promo code (such as{' '}
          <span className="font-semibold text-[#1F1916]">BIYE10</span>). Optional Tatta gift
          wrapping is available at {formatINR(BRAND_INFO.giftWrapFee)} per piece.
        </p>
      </section>

      {/* Detailed sections */}
      <div className="space-y-9 text-sm text-[#3F352E] leading-relaxed">
        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            2. Hand-Crafting & Processing Time
          </h2>
          <p>
            Unlike factory-made items, each piece is turned, primed, hand-painted, pearl-trimmed,
            and sealed with protective gloss varnish after your order is placed:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-[#52463E]">
            <li>
              <strong className="text-[#1F1916]">Standard Gachkouto pieces:</strong> 3–4 days
              crafting before dispatch.
            </li>
            <li>
              <strong className="text-[#1F1916]">Bridal Duo Sets:</strong> 4–5 days crafting
              before dispatch.
            </li>
            <li>
              <strong className="text-[#1F1916]">
                Name-inscribed Gachkouto & Bridal Portrait Plates:
              </strong>{' '}
              4–6 days crafting before dispatch.
            </li>
            <li>
              <strong className="text-[#1F1916]">Bulk Tatta or wedding orders (5+ pieces):</strong>{' '}
              Timelines are confirmed individually over WhatsApp or email before we begin.
            </li>
          </ul>
          <p className="text-[#66594F]">
            During peak Bengali wedding months (Agrahayan, Magh, and Falgun), please order at
            least <strong className="text-[#1F1916]">12–14 days before your ceremony date</strong>{' '}
            so there is generous buffer for both painting and courier delivery.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            3. Urgent Wedding Orders & Studio Pickup
          </h2>
          <p>
            Have an upcoming Gaye Holud or Shubho Bibaho within 7 days? Reach out to us on
            WhatsApp at{' '}
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#8F1D21] underline underline-offset-4 hover:text-[#6E1216]"
            >
              {BRAND_INFO.phone}
            </a>{' '}
            before placing your order so we can check studio queue availability.
          </p>
          <p>
            Customers in or near Nabadwip may also request local pickup from{' '}
            <strong className="text-[#1F1916]">{BRAND_INFO.location}</strong> by coordinating
            a pickup slot with {BRAND_INFO.managerName} after the piece is varnished and ready.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            4. Packaging & Fragile Protection
          </h2>
          <p>
            Each painted vessel and ceremonial plate is allowed to cure completely, wrapped in
            protective tissue and multi-layer bubble cushioning, and packed snugly inside a
            corrugated outer box to prevent pearl dislodging, scratches, or breakage during
            transit.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            5. Order Tracking & Dispatch Updates
          </h2>
          <p>
            Once your order moves through <strong className="text-[#1F1916]">Order Placed</strong>,{' '}
            <strong className="text-[#1F1916]">Hand-Painting</strong>,{' '}
            <strong className="text-[#1F1916]">Packed & Sealed</strong>, and{' '}
            <strong className="text-[#1F1916]">Dispatched</strong>, you can check live status
            updates, courier name, and your tracking number anytime on your{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'orders' })}
              className="text-[#8F1D21] underline underline-offset-4 hover:text-[#6E1216] cursor-pointer"
            >
              Orders & Tracking
            </button>{' '}
            page.
          </p>
          <p>
            For <strong className="text-[#1F1916]">UPI Transfer</strong> or{' '}
            <strong className="text-[#1F1916]">WhatsApp</strong> orders, crafting begins after
            payment confirmation or order approval. For{' '}
            <strong className="text-[#1F1916]">Cash on Delivery</strong>, we may send a quick
            confirmation message to verify your phone number and delivery address prior to
            painting custom inscriptions.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            6. Address Changes & Failed Delivery Attempts
          </h2>
          <p>
            Please double-check your PIN code, landmark, and active mobile number at checkout.
            Address edits can only be made before your parcel is marked{' '}
            <strong className="text-[#1F1916]">Dispatched</strong>.
          </p>
          <p>
            If a parcel is returned to our studio due to an incorrect address, unreachable phone
            number, or repeated missed delivery attempts, we will gladly re-ship it once
            updated details and applicable re-shipping charges are confirmed.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            7. Damaged or Missing Items on Arrival
          </h2>
          <p>
            We take great care when packing bridal keepsakes. If an item arrives damaged or an
            order is incomplete, please keep the original box and record a clear{' '}
            <strong className="text-[#1F1916]">unboxing video</strong> starting from the sealed
            parcel label. Send the video and your order number within{' '}
            <strong className="text-[#1F1916]">48 hours of delivery</strong> via WhatsApp (
            <span className="tabular-nums">{BRAND_INFO.phone}</span>) or email (
            {BRAND_INFO.email}). After review, we will arrange a priority replacement or refund
            in line with our{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'terms' })}
              className="text-[#8F1D21] underline underline-offset-4 hover:text-[#6E1216] cursor-pointer"
            >
              Terms & Conditions
            </button>
            .
          </p>
        </section>
      </div>

      {/* Bottom studio help card */}
      <section className="bg-[#F4EFE6] border border-[#E6DDD0] p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <h3 className="font-display text-2xl font-semibold text-[#1F1916]">
            Need help timing your wedding delivery?
          </h3>
          <p className="text-sm text-[#66594F]">
            Chat directly with {BRAND_INFO.managerName} at our Nabadwip studio before ordering.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'contact' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm cursor-pointer"
          >
            Contact Studio
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'terms' })}
            className="px-5 py-2.5 text-sm font-medium border border-[#1F1916] text-[#1F1916] hover:bg-[#1F1916] hover:text-white transition-colors rounded-sm cursor-pointer"
          >
            Terms & Conditions
          </button>
        </div>
      </section>
    </main>
  );
}
