import { Star } from 'lucide-react';

interface StarDisplayProps {
  rating: number;
  size?: 'sm' | 'md';
  label?: string;
}

export function StarDisplay({ rating, size = 'sm', label }: StarDisplayProps) {
  const clamped = Math.min(5, Math.max(0, Math.round(rating)));
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <span
      className="inline-flex items-center gap-0.5 shrink-0"
      aria-label={label || `${clamped} out of 5 stars`}
      role="img"
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${iconClass} ${
            star <= clamped
              ? 'fill-[#8F1D21] text-[#8F1D21]'
              : 'fill-transparent text-[#C7B8A5]'
          }`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

interface StarPickerProps {
  value: number;
  onChange: (rating: number) => void;
  id?: string;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Loved It',
};

export function StarPicker({ value, onChange, id }: StarPickerProps) {
  return (
    <div id={id} role="radiogroup" aria-label="Select rating" className="inline-flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((star) => {
        const active = star <= value;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} star${star > 1 ? 's' : ''} — ${RATING_LABELS[star]}`}
            onClick={() => onChange(star)}
            className="p-1 rounded-sm hover:bg-[#F4EFE6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8F1D21] transition-colors cursor-pointer"
          >
            <Star
              className={`w-6 h-6 transition-colors ${
                active
                  ? 'fill-[#8F1D21] text-[#8F1D21]'
                  : 'fill-transparent text-[#C7B8A5] hover:text-[#8F1D21]'
              }`}
              aria-hidden="true"
            />
          </button>
        );
      })}
      <span className="ml-2 text-xs text-[#66594F] font-medium">
        {RATING_LABELS[value] || 'Select rating'}
      </span>
    </div>
  );
}
