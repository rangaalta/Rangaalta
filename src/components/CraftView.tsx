import { ArrowRight } from 'lucide-react';
import { BRAND_INFO } from '../data/catalog';
import { AppRoute } from '../types';
import { BrandImage } from './BrandImage';

interface CraftViewProps {
  onNavigate: (next: AppRoute) => void;
}

const PROCESS_STEPS = [
  {
    step: '01. Seasoned Wood Selection',
    text: 'Every Gachkouto starts from turned, well-seasoned hardwood shaped with the classic stepped spire finial and flared pedestal base used in traditional Bengali weddings.',
  },
  {
    step: '02. Auspicious Base Lacquering',
    text: 'Hand-sanded surfaces receive multiple smooth coats of either deep alta crimson for Sindoor Daan or warm turmeric halud yellow for Gaye Holud rituals.',
  },
  {
    step: '03. Freehand Kolka & Script',
    text: 'Using fine squirrel-hair brushes, Gouranga D paints delicate lotus vines, dotted alpana rings, and optional Bengali couple names directly onto the vessel body.',
  },
  {
    step: '04. Pearl Trim & Protective Seal',
    text: 'Ivory pearls are set along the neck and rim before a clear protective varnish seals the artwork, keeping each piece radiant as a family keepsake for decades.',
  },
];

export function CraftView({ onNavigate }: CraftViewProps) {
  return (
    <main className="max-w-6xl mx-auto px-6 py-12 space-y-20">
      {/* Intro Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs text-[#8F1D21] font-medium">
            Our Craft · {BRAND_INFO.shortLocation}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-[1.08] text-[#1F1916] text-balance">
            Keeping Bengali bridal artistry alive, stroke by stroke.
          </h1>
          <p className="text-sm sm:text-base text-[#66594F] leading-relaxed">
            In Bengali weddings, the Gachkouto is far more than a container for vermilion — it is
            carried from Gaye Holud to Shubho Drishti and treasured inside the couple’s home for
            years. At <strong className="font-medium text-[#1F1916]">{BRAND_INFO.name}</strong>{' '}
            (<span className="font-bengali text-[#8F1D21]">{BRAND_INFO.bengaliName}</span>), we
            hand-paint every vessel in small batches from our studio in{' '}
            <strong className="font-medium text-[#1F1916]">Chakipara Dakshin, Nabadwip</strong>.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              type="button"
              onClick={() => onNavigate({ page: 'shop' })}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm cursor-pointer"
            >
              Explore the Shop
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'contact' })}
              className="text-sm font-medium text-[#1F1916] underline underline-offset-8 decoration-[#C7B8A5] hover:text-[#8F1D21] hover:decoration-[#8F1D21] cursor-pointer"
            >
              Commission a Custom Piece
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 grid grid-cols-2 gap-4">
          <div className="aspect-[4/5] bg-[#F4EFE6] border border-[#E6DDD0] overflow-hidden">
            <BrandImage
              src="/assets/brand/sindur_pearl_detail.jpg"
              alt="Macro brushwork on Ranga Alta crimson pearl Gachkouto"
              className="w-full h-full object-cover"
              fallbackTitle="Crimson Kolka Detail"
            />
          </div>
          <div className="aspect-[4/5] bg-[#F4EFE6] border border-[#E6DDD0] overflow-hidden mt-6">
            <BrandImage
              src="/assets/brand/halud_detail.jpg"
              alt="Macro brushwork on Halud Alta yellow and maroon Gachkouto"
              className="w-full h-full object-cover"
              fallbackTitle="Halud Brushwork Detail"
            />
          </div>
        </div>
      </section>

      {/* Four-step studio process */}
      <section className="border-t border-[#E6DDD0] pt-14 space-y-10">
        <div className="max-w-xl space-y-2">
          <p className="text-xs text-[#8F1D21] font-medium">How Each Piece Is Made</p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1916]">
            From bare wood to wedding keepsake
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {PROCESS_STEPS.map((item) => (
            <div key={item.step} className="bg-white border border-[#E6DDD0] p-6 space-y-2.5">
              <h3 className="font-display text-2xl font-semibold text-[#1F1916]">{item.step}</h3>
              <p className="text-sm text-[#66594F] leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Heritage Seal + Care Guide */}
      <section className="border-t border-[#E6DDD0] pt-14 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-5 grid grid-cols-2 gap-4">
          <div className="aspect-square bg-[#F4EFE6] border border-[#E6DDD0] overflow-hidden">
            <BrandImage
              src="/assets/brand/wedding_plate.jpg"
              alt="Hand-painted Bengali bride and groom ceremonial plate"
              className="w-full h-full object-cover"
              fallbackTitle="Wedding Plate"
            />
          </div>
          <div className="aspect-square bg-[#F4EFE6] border border-[#E6DDD0] overflow-hidden">
            <BrandImage
              src="/assets/brand/badge_bengal.jpg"
              alt="Handcrafted with Love, Inspired by Bengal seal"
              className="w-full h-full object-cover"
              fallbackTitle="Inspired by Bengal"
            />
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <h2 className="font-display text-3xl font-semibold text-[#1F1916]">
            Caring for Your Gachkouto
          </h2>
          <ul className="space-y-3 text-sm text-[#66594F] leading-relaxed list-disc pl-5">
            <li>Wipe gently with a soft, dry cotton cloth — avoid soaking or harsh detergents.</li>
            <li>Keep away from prolonged direct afternoon sunlight to preserve rich alta hues.</li>
            <li>When storing vermilion inside long term, line the interior with a clean paper cup.</li>
            <li>Store wrapped in soft muslin or the studio keepsake box between ceremonies.</li>
          </ul>
          <p className="text-xs text-[#66594F] pt-2">
            Crafted and managed by <strong className="font-medium text-[#1F1916]">{BRAND_INFO.managerName}</strong> ·{' '}
            {BRAND_INFO.location}
          </p>
        </div>
      </section>
    </main>
  );
}
