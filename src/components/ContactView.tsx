import { useState } from 'react';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BRAND_INFO, buildWhatsAppLink } from '../data/catalog';
import { submitInquiry } from '../firebase/orders';
import { AppRoute } from '../types';
import { BrandImage } from './BrandImage';

interface ContactViewProps {
  onNavigate: (next: AppRoute) => void;
}

const FAQS = [
  {
    q: 'How long does it take to hand-paint and dispatch an order?',
    a: 'Standard Sindur Pearl and Halud Alta Gachkouto pieces take 3–4 days to paint, varnish, and cure. Custom name inscriptions and couple plates take 4–6 days before dispatch.',
  },
  {
    q: 'Do you ship outside West Bengal?',
    a: 'Yes — we ship insured across India. Shipping is ₹60 within West Bengal, ₹90 for the rest of India, and free on all orders of ₹999 or above.',
  },
  {
    q: 'Can I request Cash on Delivery (COD) or UPI payment?',
    a: 'Yes. At checkout you can choose Cash on Delivery, direct UPI transfer, or WhatsApp confirmation once your custom piece is photographed.',
  },
  {
    q: 'Do you take bulk orders for Tatta or wedding return gifts?',
    a: 'Yes! Use the custom inquiry form on this page or message us on WhatsApp with your event date and required quantity for studio pricing.',
  },
];

export function ContactView({ onNavigate }: ContactViewProps) {
  const { user, signInWithGoogle } = useAuth();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!user) {
      const signed = await signInWithGoogle();
      if (!signed) {
        setFeedback({
          ok: false,
          text: 'Please sign in with Google so we can keep your studio inquiry private.',
        });
        return;
      }
    }
    setBusy(true);
    try {
      await submitInquiry({
        name,
        phone,
        email: email || user?.email || '',
        eventDate,
        quantity: Number(quantity) || 1,
        message,
      });
      setName('');
      setPhone('');
      setEventDate('');
      setQuantity('1');
      setMessage('');
      setFeedback({
        ok: true,
        text: 'Inquiry saved! Gouranga D will reach out shortly via phone or WhatsApp.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Unable to send your inquiry right now.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="max-w-6xl mx-auto px-6 py-12 space-y-16">
      {/* Header */}
      <div className="space-y-3 border-b border-[#E6DDD0] pb-8">
        <p className="text-xs text-[#8F1D21] font-medium">Contact & Custom Orders</p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#1F1916]">
          Speak with our Nabadwip Studio
        </h1>
        <p className="text-sm sm:text-base text-[#66594F] max-w-xl">
          Planning a custom Bengali wedding Gachkouto, couple portrait plate, or bulk Tatta
          order? Send us your ideas directly or reach us on WhatsApp.
        </p>
      </div>

      {/* Contact Info + Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-5 space-y-8">
          <div className="flex items-center gap-4">
            <BrandImage
              src="/assets/brand/logo_round.png"
              alt="Ranga Alta crest"
              className="w-16 h-16 rounded-full border border-[#E6DDD0] shrink-0"
              fallbackTitle="Ranga Alta"
            />
            <div>
              <p className="font-display text-2xl font-semibold text-[#1F1916]">
                {BRAND_INFO.name}
              </p>
              <p className="font-bengali text-sm text-[#8F1D21]">
                {BRAND_INFO.bengaliName} · Managed by {BRAND_INFO.managerName}
              </p>
            </div>
          </div>

          <div className="space-y-4 text-sm text-[#66594F]">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#8F1D21] mt-1 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium text-[#1F1916]">Studio Address</p>
                <p>{BRAND_INFO.location}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-[#8F1D21] mt-1 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium text-[#1F1916]">Phone & WhatsApp</p>
                <a
                  href={`tel:${BRAND_INFO.phone.replace(/\s+/g, '')}`}
                  className="hover:text-[#8F1D21] tabular-nums"
                >
                  {BRAND_INFO.phone}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="w-4 h-4 text-[#8F1D21] mt-1 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium text-[#1F1916]">Email</p>
                <a href={`mailto:${BRAND_INFO.email}`} className="hover:text-[#8F1D21]">
                  {BRAND_INFO.email}
                </a>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MessageCircle className="w-4 h-4 text-[#8F1D21] mt-1 shrink-0" aria-hidden="true" />
              <div>
                <p className="font-medium text-[#1F1916]">Direct Chat</p>
                <a
                  href={buildWhatsAppLink(
                    'Namaskar Ranga Alta! I would like to ask about custom Bengali wedding Gachkouto pieces.'
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#8F1D21] underline underline-offset-4 hover:text-[#6E1216]"
                >
                  Open WhatsApp Chat
                </a>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6DDD0]">
            <p className="text-xs text-[#66594F] mb-3">Looking for an existing order?</p>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'orders', tab: 'my-orders' })}
              className="px-5 py-2.5 text-xs font-medium border border-[#1F1916] text-[#1F1916] hover:bg-[#1F1916] hover:text-white transition-colors rounded-sm cursor-pointer"
            >
              Go to Orders & Tracking
            </button>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-[#E6DDD0] p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-[#1F1916] mb-1">
            Custom Order Inquiry
          </h2>
          <p className="text-sm text-[#66594F] mb-6">
            Share your wedding date, quantity, colours, or inscription text and we will respond
            with a quote and painting timeline.
          </p>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Full Name *
                </label>
                <input
                  required
                  type="text"
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Ananya Roy"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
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
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Wedding / Event Date
                </label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#1F1916] mb-1">
                  Pieces Needed *
                </label>
                <input
                  required
                  type="number"
                  min={1}
                  max={500}
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21] tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F1916] mb-1">
                Email (optional)
              </label>
              <input
                type="email"
                maxLength={200}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={user?.email || 'you@example.com'}
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#1F1916] mb-1">
                Design & Inscription Details *
              </label>
              <textarea
                required
                rows={4}
                minLength={5}
                maxLength={800}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Preferred colours, pearl accents, couple's names in Bangla or English..."
                className="w-full px-3.5 py-2.5 text-sm border border-[#E6DDD0] bg-[#FAF7F2] rounded-sm focus:border-[#8F1D21]"
              />
            </div>

            {feedback && (
              <p className={`text-xs ${feedback.ok ? 'text-[#2D6A4F]' : 'text-[#8F1D21]'}`}>
                {feedback.text}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 px-6 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] disabled:opacity-60 transition-colors rounded-sm cursor-pointer"
            >
              {busy ? 'Sending Inquiry…' : 'Send Studio Inquiry'}
            </button>
          </form>
        </div>
      </div>

      {/* Shipping & Ordering FAQs */}
      <section className="border-t border-[#E6DDD0] pt-14 space-y-8">
        <h2 className="font-display text-3xl font-semibold text-[#1F1916]">
          Shipping & Order Questions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {FAQS.map((item) => (
            <div key={item.q} className="bg-white border border-[#E6DDD0] p-6 space-y-2">
              <h3 className="text-sm font-semibold text-[#1F1916]">{item.q}</h3>
              <p className="text-sm text-[#66594F] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
