import { useState } from 'react';

interface BrandImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
}

export function BrandImage({ src, alt, className = '', fallbackTitle }: BrandImageProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const failed = failedSrc === src;

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F4EFE6] text-[#8F1D21] px-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <span className="font-bengali text-xl mb-1">রাঙা আলতা</span>
        {fallbackTitle ? (
          <span className="text-xs text-[#66594F]">{fallbackTitle}</span>
        ) : null}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}
