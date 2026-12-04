import { useEffect, useState } from 'react';
import { Utensils } from 'lucide-react';

interface FoodFrameImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  containerRatio?: 'card' | 'square' | 'hero';
  fallbackLabel?: string;
}

/**
 * Displays every food & stall photograph in full ("fix screen") without slicing
 * portrait (9:16) or square (1:1) photos in half. Landscape 4:3 / 16:9 photos
 * fill edge-to-edge cleanly, while portrait or mismatched-ratio photos use a
 * full-frame `object-contain` foreground over an ambient blurred backdrop.
 */
export function FoodFrameImage({
  src,
  alt,
  className = '',
  imgClassName = '',
  containerRatio = 'card',
  fallbackLabel,
}: FoodFrameImageProps) {
  const [failed, setFailed] = useState(false);
  const [ratio, setRatio] = useState<number | null>(null);

  useEffect(() => {
    setFailed(false);
    setRatio(null);
  }, [src]);

  const cleanSrc = typeof src === 'string' ? src.trim() : '';

  if (!cleanSrc || failed) {
    return (
      <div
        className={`relative w-full h-full bg-gradient-to-br from-[#3A1C0F] to-[#180B05] flex flex-col items-center justify-center gap-1.5 text-[#F5E0C2]/75 p-3 text-center ${className}`}
      >
        <Utensils className="w-7 h-7 opacity-80" />
        {fallbackLabel && (
          <span className="text-[11px] font-medium line-clamp-1 opacity-80">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  let useContain = false;
  if (ratio !== null) {
    if (containerRatio === 'hero') {
      useContain = ratio < 1.35 || ratio > 2.2;
    } else if (containerRatio === 'square') {
      useContain = ratio < 0.85 || ratio > 1.35;
    } else {
      // 4:3 card container (~1.33): keep 4:3 & 16:9 edge-to-edge, contain portraits & 1:1 squares
      useContain = ratio < 1.12 || ratio > 1.9;
    }
  }

  return (
    <div className={`relative w-full h-full overflow-hidden bg-[#180B05] ${className}`}>
      {useContain && (
        <img
          src={cleanSrc}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover scale-110 blur-xl opacity-45 brightness-75 pointer-events-none select-none"
        />
      )}
      <img
        src={cleanSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          const { naturalWidth, naturalHeight } = e.currentTarget;
          if (naturalWidth > 0 && naturalHeight > 0) {
            setRatio(naturalWidth / naturalHeight);
          }
        }}
        onError={() => setFailed(true)}
        className={`relative z-[1] w-full h-full ${
          useContain ? 'object-contain p-1' : 'object-cover object-center'
        } ${imgClassName}`}
      />
    </div>
  );
}
