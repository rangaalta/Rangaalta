import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  fetchActiveSlides,
  isSafeSlideHref,
  parseInternalRoute,
  STARTER_SLIDES,
} from '../firebase/slides';
import { AppRoute, Slide } from '../types';
import { BrandImage } from './BrandImage';

interface HeroSlideshowProps {
  onNavigate: (next: AppRoute, sectionId?: string) => void;
}

const AUTOPLAY_MS = 5500;
const SWIPE_THRESHOLD_PX = 45;

export function HeroSlideshow({ onNavigate }: HeroSlideshowProps) {
  const [slides, setSlides] = useState<Slide[]>(STARTER_SLIDES);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const touchStartX = useRef<number | null>(null);
  const touchDeltaX = useRef(0);

  useEffect(() => {
    let active = true;
    fetchActiveSlides().then((remote) => {
      if (!active || remote.length === 0) return;
      setSlides(remote);
      setActiveIndex(0);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPrefersReducedMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const total = slides.length;
  const safeIndex = total > 0 ? activeIndex % total : 0;

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((cur) => (cur + 1) % total);
  }, [total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setActiveIndex((cur) => (cur - 1 + total) % total);
  }, [total]);

  useEffect(() => {
    if (total <= 1 || paused || prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      setActiveIndex((cur) => (cur + 1) % total);
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [total, paused, prefersReducedMotion]);

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (total <= 1) return;
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchDeltaX.current = 0;
    setPaused(true);
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null) return;
    touchDeltaX.current = (e.touches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current !== null) {
      if (touchDeltaX.current <= -SWIPE_THRESHOLD_PX) {
        goNext();
      } else if (touchDeltaX.current >= SWIPE_THRESHOLD_PX) {
        goPrev();
      }
    }
    touchStartX.current = null;
    touchDeltaX.current = 0;
    setPaused(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goPrev();
    }
  };

  if (total === 0) return null;

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label="Featured Ranga Alta highlights"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setPaused(false);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onKeyDown={handleKeyDown}
      className="relative w-full h-[360px] sm:h-[420px] lg:h-[500px] overflow-hidden bg-[#1F1916] select-none"
    >
      {slides.map((slide, idx) => {
        const isActive = idx === safeIndex;
        const internalRoute = parseInternalRoute(slide.ctaHref);
        const safeHref = slide.ctaHref && isSafeSlideHref(slide.ctaHref) ? slide.ctaHref : '';
        const ctaText = slide.ctaLabel?.trim() || (safeHref ? 'Shop Now' : '');

        return (
          <div
            key={slide.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none ${
              isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            <BrandImage
              src={slide.imageUrl}
              alt={slide.title}
              className="w-full h-full object-cover object-center"
              fallbackTitle={slide.title}
            />

            {/* Readable espresso gradient scrim */}
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#1F1916]/85 via-[#1F1916]/50 to-[#1F1916]/15"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#1F1916]/80 via-[#1F1916]/25 to-transparent sm:hidden"
            />

            <div className="absolute inset-0 max-w-6xl mx-auto px-5 sm:px-14 lg:px-16 flex items-end sm:items-center pb-14 sm:pb-0">
              <div className="max-w-xl space-y-2.5 sm:space-y-4">
                {slide.eyebrow && (
                  <p className="font-bengali text-xs sm:text-sm font-medium tracking-wide text-[#F4EFE6]/90">
                    {slide.eyebrow}
                  </p>
                )}

                <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold text-white leading-[1.08] tracking-tight text-balance">
                  {slide.title}
                </h2>

                {slide.subtitle && (
                  <p className="text-sm sm:text-base text-[#F4EFE6]/90 leading-relaxed max-w-lg line-clamp-3">
                    {slide.subtitle}
                  </p>
                )}

                {ctaText && safeHref && (
                  <div className="pt-1 sm:pt-2">
                    {internalRoute ? (
                      <button
                        type="button"
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => onNavigate(internalRoute)}
                        className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm whitespace-nowrap cursor-pointer"
                      >
                        <span>{ctaText}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    ) : (
                      <a
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        tabIndex={isActive ? 0 : -1}
                        className="inline-flex items-center gap-2 px-5 sm:px-6 py-2.5 sm:py-3 text-xs sm:text-sm font-medium bg-[#8F1D21] text-white hover:bg-[#6E1216] transition-colors rounded-sm whitespace-nowrap"
                      >
                        <span>{ctaText}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {/* Desktop side arrows */}
      {total > 1 && (
        <>
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous slide"
            className="hidden sm:inline-flex absolute left-3 lg:left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 items-center justify-center bg-[#1F1916]/45 hover:bg-[#1F1916]/75 border border-white/25 text-white rounded-sm transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={goNext}
            aria-label="Next slide"
            className="hidden sm:inline-flex absolute right-3 lg:right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 items-center justify-center bg-[#1F1916]/45 hover:bg-[#1F1916]/75 border border-white/25 text-white rounded-sm transition-colors cursor-pointer"
          >
            <ChevronRight className="w-5 h-5" aria-hidden="true" />
          </button>
        </>
      )}

      {/* Bottom indicator bar + compact mobile arrows */}
      {total > 1 && (
        <div className="absolute inset-x-0 bottom-4 z-20 max-w-6xl mx-auto px-5 sm:px-14 lg:px-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2" role="tablist" aria-label="Choose slide">
            {slides.map((slide, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Go to slide ${idx + 1}: ${slide.title}`}
                  onClick={() => setActiveIndex(idx)}
                  className={`h-1.5 transition-all duration-300 cursor-pointer ${
                    active
                      ? 'w-7 bg-white'
                      : 'w-2.5 bg-white/45 hover:bg-white/75'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex sm:hidden items-center gap-1.5">
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous slide"
              className="inline-flex w-8 h-8 items-center justify-center bg-[#1F1916]/55 border border-white/25 text-white rounded-sm cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next slide"
              className="inline-flex w-8 h-8 items-center justify-center bg-[#1F1916]/55 border border-white/25 text-white rounded-sm cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
