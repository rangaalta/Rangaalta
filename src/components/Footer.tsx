import { useAuth } from '../context/AuthContext';
import { BRAND_INFO, buildWhatsAppLink } from '../data/catalog';
import { AppRoute } from '../types';
import { BrandImage } from './BrandImage';

interface FooterProps {
  onNavigate: (next: AppRoute, sectionId?: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { isAdmin } = useAuth();
  const waHref = buildWhatsAppLink(
    'Namaskar Ranga Alta, I would like to enquire about a Bengali wedding Gachkouto.'
  );

  return (
    <footer className="border-t border-[#E6DDD0] bg-[#F4EFE6] text-[#1F1916] mt-24">
      <div className="max-w-6xl mx-auto px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'home' })}
              aria-label="Ranga Alta home"
              className="inline-flex items-center hover:opacity-90 transition-opacity cursor-pointer"
            >
              <BrandImage
                src="/assets/aistudio/Ranga_Alta_Bengali_Bridal_Logo_dfa00654.png"
                alt="Ranga Alta"
                className="h-16 sm:h-20 w-auto object-contain"
                fallbackTitle="Ranga Alta"
              />
            </button>
            <p className="font-bengali text-sm text-[#8F1D21]">
              {BRAND_INFO.bengaliName} · {BRAND_INFO.tagline}
            </p>
          </div>
          <p className="text-sm text-[#66594F] leading-relaxed max-w-sm">
            Handcrafted Bengali wedding Gachkouto, sindur keepsakes, and bridal plates
            painted with care by {BRAND_INFO.managerName} in Nabadwip.
          </p>
        </div>

        <div className="md:col-span-3 space-y-3 text-sm">
          <p className="font-semibold text-[#1F1916]">Pages</p>
          <ul className="space-y-2 text-[#66594F]">
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'shop' })}
                className="hover:text-[#8F1D21] transition-colors cursor-pointer"
              >
                Shop Collection
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'craft' })}
                className="hover:text-[#8F1D21] transition-colors cursor-pointer"
              >
                Our Craft & Story
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'contact' })}
                className="hover:text-[#8F1D21] transition-colors cursor-pointer"
              >
                Contact & Custom Orders
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'orders' })}
                className="hover:text-[#8F1D21] transition-colors cursor-pointer"
              >
                Orders & Tracking
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'checkout' })}
                className="hover:text-[#8F1D21] transition-colors cursor-pointer"
              >
                Checkout
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'delivery-policy' })}
                className="hover:text-[#8F1D21] transition-colors cursor-pointer"
              >
                Delivery Policy
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'terms' })}
                className="hover:text-[#8F1D21] transition-colors cursor-pointer"
              >
                Terms & Conditions
              </button>
            </li>
            {isAdmin && (
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'admin-products' })}
                  className="text-[#8F1D21] font-medium hover:text-[#6E1216] transition-colors cursor-pointer"
                >
                  Manage Products
                </button>
              </li>
            )}
          </ul>
        </div>

        <div className="md:col-span-4 space-y-3 text-sm">
          <p className="font-semibold text-[#1F1916]">Nabadwip Studio</p>
          <address className="not-italic space-y-1.5 text-[#66594F] leading-relaxed">
            <p>{BRAND_INFO.location}</p>
            <p>
              <a
                href={`tel:${BRAND_INFO.phone.replace(/\s+/g, '')}`}
                className="hover:text-[#8F1D21] transition-colors tabular-nums"
              >
                {BRAND_INFO.phone}
              </a>
            </p>
            <p>
              <a
                href={`mailto:${BRAND_INFO.email}`}
                className="hover:text-[#8F1D21] transition-colors"
              >
                {BRAND_INFO.email}
              </a>
            </p>
            <p className="pt-1 flex items-center gap-3">
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#8F1D21] underline underline-offset-4 hover:text-[#6E1216]"
              >
                Message on WhatsApp
              </a>
              <span aria-hidden="true">·</span>
              <span>{BRAND_INFO.instagramHandle}</span>
            </p>
          </address>
        </div>
      </div>

      <div className="border-t border-[#E6DDD0]">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#66594F]">
          <p>© {new Date().getFullYear()} {BRAND_INFO.name} · Managed by {BRAND_INFO.managerName}</p>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'delivery-policy' })}
              className="hover:text-[#8F1D21] transition-colors cursor-pointer"
            >
              Delivery Policy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'terms' })}
              className="hover:text-[#8F1D21] transition-colors cursor-pointer"
            >
              Terms & Conditions
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
