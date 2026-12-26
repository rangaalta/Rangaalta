import { ArrowRight } from 'lucide-react';
import { BRAND_INFO, buildWhatsAppLink, formatINR } from '../data/catalog';
import { AppRoute } from '../types';

interface TermsConditionsViewProps {
  onNavigate: (next: AppRoute, sectionId?: string) => void;
}

export function TermsConditionsView({ onNavigate }: TermsConditionsViewProps) {
  const waHref = buildWhatsAppLink(
    'Namaskar Ranga Alta, I have a question about your Terms & Conditions.'
  );

  return (
    <main className="max-w-4xl mx-auto px-6 py-12 md:py-16 space-y-12">
      {/* Header */}
      <header className="space-y-4 border-b border-[#E6DDD0] pb-8">
        <p className="font-bengali text-sm text-[#8F1D21]">
          শর্তাবলী · {BRAND_INFO.bengaliName}
        </p>
        <h1 className="font-display text-4xl md:text-5xl font-semibold text-[#1F1916] leading-tight">
          Terms & Conditions
        </h1>
        <p className="text-sm md:text-base text-[#66594F] max-w-2xl leading-relaxed">
          Please read these terms carefully before ordering handcrafted wedding Gachkouto,
          bridal plates, or personalised keepsakes from {BRAND_INFO.name}. By placing an order
          on our storefront, you agree to the terms outlined below.
        </p>
        <p className="text-xs text-[#66594F]">
          Effective Date: December 2026 · Operated by {BRAND_INFO.managerName},{' '}
          {BRAND_INFO.shortLocation}
        </p>
      </header>

      <div className="space-y-9 text-sm text-[#3F352E] leading-relaxed">
        <section className="space-y-3">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            1. About Ranga Alta
          </h2>
          <p>
            This storefront is owned and managed by{' '}
            <strong className="text-[#1F1916]">{BRAND_INFO.managerName}</strong> under the brand
            name <strong className="text-[#1F1916]">{BRAND_INFO.name} ({BRAND_INFO.bengaliName})</strong>,
            located at {BRAND_INFO.location}. We craft Bengali bridal vessels, sindur keepsakes,
            and hand-painted wedding art pieces on a made-to-order basis.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            2. Handcrafted Nature & Variations
          </h2>
          <p>
            Every Gachkouto and ceremonial plate is painted freehand with traditional kolka
            brushwork, pearls, and gloss sealant. Because no piece is mass-printed:
          </p>
          <ul className="list-disc pl-5 space-y-1.5 text-[#52463E]">
            <li>
              Minor variations in brushwork, dot spacing, pearl alignment, or wood grain are
              natural signatures of authentic handmade craft and not considered defects.
            </li>
            <li>
              Actual crimson, halud yellow, and maroon tones may appear slightly different in
              person compared to phone or computer screens due to lighting and display settings.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            3. Custom Inscriptions & Personalisation
          </h2>
          <p>
            When adding couple names, Bengali calligraphy, or wedding dates to an order, please
            carefully check the spelling and script before submitting checkout. We paint
            inscriptions strictly as provided by you. Errors caused by typos in the submitted
            order text cannot be refunded or replaced free of charge once painting begins.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            4. Pricing, Promo Codes & Payments
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-[#52463E]">
            <li>
              All prices are listed in Indian Rupees (INR / ₹). Shipping fees are calculated at
              checkout based on your destination state and subtotal after discounts.
            </li>
            <li>
              Promotional codes (such as{' '}
              <strong className="text-[#1F1916]">BIYE10</strong> for 10% off orders above ₹500)
              cannot be combined with other offers and may be updated or paused at any time.
            </li>
            <li>
              We accept <strong className="text-[#1F1916]">Online Payment (Razorpay)</strong>{' '}
              when enabled, <strong className="text-[#1F1916]">UPI / QR Transfer</strong>,{' '}
              <strong className="text-[#1F1916]">Cash on Delivery (COD)</strong>, and{' '}
              <strong className="text-[#1F1916]">WhatsApp order confirmation</strong>.
            </li>
            <li>
              For online Razorpay payments, final order totals are verified securely on our
              server before payment capture. For direct UPI transfers, please submit your valid
              12-digit UTR/reference number so we can verify receipt before dispatch.
            </li>
            <li>
              We reserve the right to cancel or hold an order if pricing displays an obvious
              technical error, an item is unexpectedly out of stock, or payment verification
              fails—with a full refund issued for any prepaid amount.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            5. Shipping & Delivery
          </h2>
          <p>
            Crafting lead times, shipping charges ({formatINR(BRAND_INFO.westBengalShipping)} in
            West Bengal, {formatINR(BRAND_INFO.indiaShipping)} across the rest of India, free on
            orders {formatINR(BRAND_INFO.freeShippingThreshold)} and above), packaging standards,
            and estimated courier timelines are governed by our{' '}
            <button
              type="button"
              onClick={() => onNavigate({ page: 'delivery-policy' })}
              className="text-[#8F1D21] underline underline-offset-4 hover:text-[#6E1216] cursor-pointer"
            >
              Delivery & Shipping Policy
            </button>
            . Courier delays caused by weather, festivals, strikes, or remote serviceability are
            outside our direct control, though we will actively assist in tracking every parcel.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            6. Cancellations, Returns & Refunds
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-[#52463E]">
            <li>
              <strong className="text-[#1F1916]">Cancellations:</strong> You may request
              cancellation while your order status is{' '}
              <strong className="text-[#1F1916]">Order Placed</strong> and before hand-painting
              starts. Once your piece moves to{' '}
              <strong className="text-[#1F1916]">Hand-Painting</strong>,{' '}
              <strong className="text-[#1F1916]">Packed</strong>, or{' '}
              <strong className="text-[#1F1916]">Dispatched</strong>, custom orders cannot be
              cancelled.
            </li>
            <li>
              <strong className="text-[#1F1916]">Returns:</strong> Because ceremonial items and
              custom-inscribed wedding keepsakes are made to order, we do not accept general
              change-of-mind returns after delivery.
            </li>
            <li>
              <strong className="text-[#1F1916]">Damaged or Wrong Item:</strong> If you receive
              a damaged or incorrect piece, share an unedited unboxing video within{' '}
              <strong className="text-[#1F1916]">48 hours of delivery</strong> along with your
              order number. Verified claims qualify for a free replacement or full refund.
            </li>
            <li>
              <strong className="text-[#1F1916]">Refund Timelines:</strong> Approved refunds are
              initiated to your original payment method (UPI/bank/Razorpay) within 5–7 business
              days.
            </li>
          </ul>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            7. Care Instructions
          </h2>
          <p>
            To preserve the lacquer finish and pearls on your Gachkouto, wipe gently with a dry,
            soft cloth. Avoid soaking in water, scrubbing with chemicals, or prolonged direct
            sunlight. Keep out of reach of young children if beads or pearls are attached.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            8. Intellectual Property & Privacy
          </h2>
          <p>
            All product photography, painted artwork designs, logos, Bengali lettering, and brand
            copy displayed on this site belong to {BRAND_INFO.name}. Please do not reproduce or
            resell our photos or brand identity without written permission.
          </p>
          <p>
            Your name, phone number, email address, and shipping address are collected solely to
            craft your order, coordinate delivery, and maintain your private order history. We do
            not sell customer data to third parties.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            9. Updates to Terms & Governing Law
          </h2>
          <p>
            We may update these Terms & Conditions from time to time to reflect new payment
            options, studio workflows, or legal requirements. Changes take effect upon posting on
            this page. These terms are governed by the laws of India, and any disputes shall be
            subject to the jurisdiction of the courts in Nadia district, West Bengal.
          </p>
        </section>

        <section className="space-y-3 border-t border-[#E6DDD0] pt-8">
          <h2 className="font-display text-2xl md:text-3xl font-semibold text-[#1F1916]">
            10. Contact Us
          </h2>
          <p>
            Questions about an order, refund, or policy? Please reach out directly:
          </p>
          <div className="bg-white border border-[#E6DDD0] p-5 space-y-1.5 text-sm">
            <p className="font-semibold text-[#1F1916]">
              {BRAND_INFO.name} — {BRAND_INFO.managerName}
            </p>
            <p className="text-[#66594F]">{BRAND_INFO.location}</p>
            <p className="text-[#66594F]">
              Phone / WhatsApp:{' '}
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8F1D21] underline underline-offset-4 hover:text-[#6E1216] tabular-nums"
              >
                {BRAND_INFO.phone}
              </a>
            </p>
            <p className="text-[#66594F]">
              Email:{' '}
              <a
                href={`mailto:${BRAND_INFO.email}`}
                className="text-[#8F1D21] underline underline-offset-4 hover:text-[#6E1216]"
              >
                {BRAND_INFO.email}
              </a>
            </p>
          </div>
        </section>
      </div>

      {/* Bottom CTA */}
      <section className="bg-[#F4EFE6] border border-[#E6DDD0] p-6 md:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <h3 className="font-display text-2xl font-semibold text-[#1F1916]">
            Looking for shipping fees & timelines?
          </h3>
          <p className="text-sm text-[#66594F]">
            Review our complete crafting and pan-India courier schedule.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'delivery-policy' })}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm cursor-pointer"
          >
            Delivery Policy
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ page: 'shop' })}
            className="px-5 py-2.5 text-sm font-medium border border-[#1F1916] text-[#1F1916] hover:bg-[#1F1916] hover:text-white transition-colors rounded-sm cursor-pointer"
          >
            Browse Collection
          </button>
        </div>
      </section>
    </main>
  );
}
