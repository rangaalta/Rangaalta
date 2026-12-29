import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Clock, Truck } from 'lucide-react';
import { BRAND_INFO, buildWhatsAppLink, formatINR } from '../data/catalog';
import { Product } from '../types';

type DeliveryRegion = 'wb' | 'india';

const TRANSIT_DAYS: Record<DeliveryRegion, { label: string; range: [number, number]; fee: number }> = {
  wb: {
    label: 'West Bengal',
    range: [2, 4],
    fee: BRAND_INFO.westBengalShipping,
  },
  india: {
    label: 'Rest of India',
    range: [4, 7],
    fee: BRAND_INFO.indiaShipping,
  },
};

function parseLeadTimeRange(leadTime: string): [number, number] {
  const matches = leadTime.match(/(\d+)\s*[–-]\s*(\d+)/);
  if (matches) {
    const min = Math.max(1, Number(matches[1]));
    const max = Math.max(min, Number(matches[2]));
    return [min, max];
  }
  const single = leadTime.match(/(\d+)/);
  if (single) {
    const days = Math.max(1, Number(single[1]));
    return [days, days + 1];
  }
  return [3, 4];
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function toInputDateValue(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function parseInputDate(raw: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null;
  const [y, m, d] = raw.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  parsed.setHours(0, 0, 0, 0);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function addBusinessDays(base: Date, days: number): Date {
  const result = new Date(base);
  let remaining = Math.max(0, days);
  while (remaining > 0) {
    result.setDate(result.getDate() + 1);
    if (result.getDay() !== 0) {
      remaining -= 1;
    }
  }
  return result;
}

function addCalendarDays(base: Date, days: number): Date {
  const result = new Date(base);
  result.setDate(result.getDate() + Math.max(0, days));
  return result;
}

function formatShortDate(d: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
  }).format(d);
}

function formatFullDate(d: Date): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

function diffDays(later: Date, earlier: Date): number {
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((later.getTime() - earlier.getTime()) / msPerDay);
}

interface WeddingDeliveryEstimatorProps {
  product: Product;
  subtotal: number;
}

export function WeddingDeliveryEstimator({ product, subtotal }: WeddingDeliveryEstimatorProps) {
  const [region, setRegion] = useState<DeliveryRegion>('wb');
  const [ceremonyDate, setCeremonyDate] = useState('');

  useEffect(() => {
    setCeremonyDate('');
  }, [product.id]);

  const estimate = useMemo(() => {
    const today = startOfToday();
    const [craftMin, craftMax] = parseLeadTimeRange(product.leadTime);
    const transit = TRANSIT_DAYS[region];

    const dispatchMin = addCalendarDays(today, craftMin);
    const dispatchMax = addCalendarDays(today, craftMax);
    const arrivalMin = addBusinessDays(dispatchMin, transit.range[0]);
    const arrivalMax = addBusinessDays(dispatchMax, transit.range[1]);

    const selectedDate = parseInputDate(ceremonyDate);
    let bufferDays: number | null = null;
    if (selectedDate) {
      bufferDays = diffDays(selectedDate, arrivalMax);
    }

    return {
      todayStr: toInputDateValue(today),
      craftMin,
      craftMax,
      transitRange: transit.range,
      shippingFee: subtotal >= BRAND_INFO.freeShippingThreshold ? 0 : transit.fee,
      dispatchLabel: `${formatShortDate(dispatchMin)} – ${formatShortDate(dispatchMax)}`,
      arrivalLabel: `${formatShortDate(arrivalMin)} – ${formatShortDate(arrivalMax)}`,
      selectedDate,
      bufferDays,
    };
  }, [product.leadTime, region, ceremonyDate, subtotal]);

  const rushWaHref = useMemo(() => {
    const datePart = estimate.selectedDate ? formatFullDate(estimate.selectedDate) : 'soon';
    return buildWhatsAppLink(
      `Namaskar Ranga Alta! I need "${product.name}" for my ceremony on ${datePart} (${TRANSIT_DAYS[region].label}). Can your Nabadwip studio confirm rush availability?`
    );
  }, [product.name, estimate.selectedDate, region]);

  return (
    <div className="bg-[#F4EFE6] border border-[#E6DDD0] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Truck className="w-4 h-4 text-[#8F1D21] shrink-0" aria-hidden="true" />
          <h2 className="text-xs font-semibold text-[#1F1916]">
            Estimate Delivery for Your Wedding
          </h2>
        </div>
        <span className="text-[11px] text-[#66594F] tabular-nums shrink-0">
          {estimate.shippingFee === 0 ? 'Free shipping' : `+${formatINR(estimate.shippingFee)}`}
        </span>
      </div>

      {/* Region toggle */}
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Delivery region">
        {(['wb', 'india'] as DeliveryRegion[]).map((key) => {
          const active = region === key;
          const info = TRANSIT_DAYS[key];
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setRegion(key)}
              className={`px-3 py-2 text-left border transition-colors rounded-sm cursor-pointer ${
                active
                  ? 'bg-white border-[#8F1D21] text-[#1F1916]'
                  : 'bg-[#FAF7F2] border-[#E6DDD0] text-[#66594F] hover:border-[#C7B8A5]'
              }`}
            >
              <span className="block text-xs font-medium">{info.label}</span>
              <span className="block text-[11px] text-[#66594F] tabular-nums">
                {info.range[0]}–{info.range[1]} business days
              </span>
            </button>
          );
        })}
      </div>

      {/* Dispatch & Arrival windows */}
      <div className="grid grid-cols-2 gap-3 pt-1 text-xs">
        <div className="space-y-0.5">
          <p className="text-[11px] text-[#66594F] flex items-center gap-1">
            <Clock className="w-3 h-3" aria-hidden="true" />
            <span>Est. Studio Dispatch</span>
          </p>
          <p className="font-semibold text-[#1F1916] tabular-nums">{estimate.dispatchLabel}</p>
        </div>
        <div className="space-y-0.5">
          <p className="text-[11px] text-[#66594F] flex items-center gap-1">
            <Truck className="w-3 h-3" aria-hidden="true" />
            <span>Est. Doorstep Arrival</span>
          </p>
          <p className="font-semibold text-[#1F1916] tabular-nums">{estimate.arrivalLabel}</p>
        </div>
      </div>

      {/* Optional wedding date input */}
      <div className="pt-3 border-t border-[#E6DDD0] space-y-2.5">
        <label
          htmlFor="wedding-date-check"
          className="flex items-center gap-1.5 text-[11px] font-medium text-[#1F1916]"
        >
          <Calendar className="w-3.5 h-3.5 text-[#8F1D21]" aria-hidden="true" />
          <span>Optional: Check against your ceremony date</span>
        </label>
        <input
          id="wedding-date-check"
          type="date"
          min={estimate.todayStr}
          value={ceremonyDate}
          onChange={(e) => setCeremonyDate(e.target.value)}
          className="w-full px-3 py-2 text-base sm:text-xs border border-[#E6DDD0] bg-white rounded-sm focus:border-[#8F1D21]"
        />

        {estimate.bufferDays !== null && (
          <div
            className={`text-xs p-3 border flex items-start gap-2 leading-relaxed ${
              estimate.bufferDays >= 3
                ? 'bg-[#2D6A4F]/5 border-[#2D6A4F]/25 text-[#2D6A4F]'
                : estimate.bufferDays >= 0
                  ? 'bg-[#B8860B]/10 border-[#B8860B]/30 text-[#7A5908]'
                  : 'bg-[#8F1D21]/5 border-[#8F1D21]/25 text-[#8F1D21]'
            }`}
          >
            {estimate.bufferDays >= 3 ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-1">
              {estimate.bufferDays >= 3 ? (
                <p>
                  Arrives comfortably before your wedding (about{' '}
                  <strong className="tabular-nums">{estimate.bufferDays} days</strong> early).
                </p>
              ) : estimate.bufferDays >= 0 ? (
                <p>
                  Tight window ({estimate.bufferDays === 0 ? 'arrives right on the day' : `${estimate.bufferDays} day${estimate.bufferDays === 1 ? '' : 's'} early`}). Order today, or confirm timing on{' '}
                  <a
                    href={rushWaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 font-medium"
                  >
                    WhatsApp
                  </a>
                  .
                </p>
              ) : (
                <p>
                  Estimated delivery falls after your chosen date.{' '}
                  <a
                    href={rushWaHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4 font-medium"
                  >
                    Message us on WhatsApp
                  </a>{' '}
                  to check rush availability before ordering.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-[#66594F] leading-relaxed">
        Peak Bengali wedding months: order 12–14 days ahead. Sundays excluded from courier transit.
      </p>
    </div>
  );
}
