import React from 'react';
import {ImageWithFallback} from './ImageWithFallback';

interface ProductMediaProps {
  image: string;
  name: string;
  imageFocus?: string;
  className?: string;
}

export const ProductMedia: React.FC<ProductMediaProps> = ({
  image,
  name,
  imageFocus,
  className = 'w-full h-full object-cover',
}) => {
  return (
    <ImageWithFallback
      src={image}
      alt={name}
      fallbackTitle={name}
      className={`${className} ${imageFocus ?? 'object-center'}`}
    />
  );
};
