import React from 'react';

export type BrandLogoSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface BrandLogoProps {
  size?: BrandLogoSize;
  className?: string;
  alt?: string;
  eager?: boolean;
}

const SIZE_CLASSES: Record<BrandLogoSize, string> = {
  xs: 'w-7 h-7 rounded-md',
  sm: 'w-9 h-9 rounded-lg',
  md: 'w-11 h-11 rounded-lg',
  lg: 'w-14 h-14 rounded-xl',
  xl: 'w-16 h-16 sm:w-20 sm:h-20 rounded-xl',
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'sm',
  className = '',
  alt = 'VILVAH BRIDAL JEWELLERY',
  eager = true,
}) => {
  return (
    <span
      className={`inline-flex items-center justify-center aspect-square shrink-0 overflow-hidden select-none ${SIZE_CLASSES[size]} ${className}`}
    >
      <img
        src="/vilvah-logo.jpg"
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="w-full h-full object-contain"
      />
    </span>
  );
};
