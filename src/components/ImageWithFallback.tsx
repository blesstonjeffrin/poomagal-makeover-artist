import React, {useState} from 'react';
import {Sparkles} from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
}

export const ImageWithFallback: React.FC<ImageWithFallbackProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  loading = 'lazy',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#FAF8F2] via-[#FFFFFF] to-[#D4AF72]/15 text-[#242424] p-6 text-center ${className}`}
      >
        <Sparkles className="w-6 h-6 text-[#D4AF72] mb-2" strokeWidth={1.5} />
        <span className="font-serif text-lg tracking-wide text-[#242424]">
          {fallbackTitle ?? 'VILVAH BRIDAL JEWELLERY'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
};
