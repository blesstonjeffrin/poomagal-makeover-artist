import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {Eye, Heart, ShoppingBag} from 'lucide-react';
import {ProductItem} from '../types';
import {useStore} from '../context/StoreContext';
import {formatINR} from '../hooks/usePageMeta';
import {ProductMedia} from './ProductMedia';
import {AddToCartButton} from './AddToCartButton';
import {useInViewOnce} from '../hooks/useScrollReveal';

interface ProductCardProps {
  product: ProductItem;
  staggerIndex?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  staggerIndex = 0,
}) => {
  const {addToCart, setQuickViewProduct, toggleWishlist, isWishlisted} = useStore();
  const {ref, visible} = useInViewOnce<HTMLDivElement>({
    threshold: 0.06,
    rootMargin: '0px 0px -24px 0px',
  });
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0]?.id ?? ''
  );
  const [heartPulse, setHeartPulse] = useState(false);
  const wishlisted = isWishlisted(product.id);

  const handleWishlistClick = () => {
    if (!wishlisted) {
      setHeartPulse(true);
      window.setTimeout(() => setHeartPulse(false), 360);
    }
    toggleWishlist(product.id, product.name);
  };

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];
  const displayPrice = product.price + (activeVariant?.priceDelta ?? 0);
  const hasDiscount =
    typeof product.originalPrice === 'number' &&
    product.originalPrice > product.price;
  const displayOriginalPrice = hasDiscount
    ? (product.originalPrice as number) + (activeVariant?.priceDelta ?? 0)
    : undefined;

  const staggerDelay = (staggerIndex % 4) * 55;

  return (
    <div
      ref={ref}
      style={staggerDelay > 0 ? {transitionDelay: `${staggerDelay}ms`} : undefined}
      className={`h-full transition-[opacity,transform] duration-[500ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
      }`}
    >
      <article className="group h-full flex flex-col rounded-xl overflow-hidden bg-[#FFFFFF] border border-[#D4AF72]/35 transition-all duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-[#D4AF72] hover:shadow-[0_16px_36px_-16px_rgba(3,61,46,0.22)]">
        {/* Consistent 1:1 Square Centered Image Container */}
        <div className="relative w-full aspect-square max-h-[175px] sm:max-h-[210px] lg:max-h-[225px] bg-[#FAF8F2] border-b border-[#D4AF72]/20 overflow-hidden p-3 sm:p-4 flex items-center justify-center shrink-0">
          <Link
            to={`/shop/${product.slug}`}
            className="w-full h-full flex items-center justify-center overflow-hidden"
          >
            <ProductMedia
              image={product.image}
              name={`${product.name} — ${product.subtitle}`}
              imageFocus="object-center"
              className="w-full h-full max-h-full object-contain transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]"
            />
          </Link>

          {/* Offer / Tag Badge */}
          {(product.discountLabel || product.tag) && (
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-semibold tracking-wide uppercase bg-[#FFFFFF]/95 text-[#064E3B] border border-[#D4AF72]/60 shadow-2xs">
              {product.discountLabel ?? product.tag}
            </span>
          )}

          {/* Top-Right Wishlist & Quick View */}
          <div className="absolute top-2.5 right-2.5 flex flex-col gap-1.5">
            <button
              type="button"
              onClick={handleWishlistClick}
              aria-label={
                wishlisted
                  ? `Remove ${product.name} from wishlist`
                  : `Save ${product.name} to wishlist`
              }
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center bg-[#FFFFFF]/95 border shadow-2xs transition-colors duration-200 ${
                wishlisted
                  ? 'text-[#0B6B50] border-[#0B6B50]/50'
                  : 'text-[#242424] border-[#D4AF72]/40 hover:text-[#064E3B] hover:border-[#064E3B]'
              }`}
            >
              <Heart
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  heartPulse ? 'animate-heart-pop' : ''
                }`}
                fill={wishlisted ? 'currentColor' : 'none'}
              />
            </button>

            <button
              type="button"
              onClick={() => setQuickViewProduct(product)}
              aria-label={`Quick view ${product.name}`}
              className="hidden sm:inline-flex w-8 h-8 rounded-full items-center justify-center bg-[#FFFFFF]/95 border border-[#D4AF72]/40 text-[#242424] hover:text-[#064E3B] hover:border-[#064E3B] shadow-2xs transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Equal-Height Balanced Details & Actions */}
        <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[10px] sm:text-[11px]">
              <span className="text-[#242424]/70 truncate">{product.category}</span>
              <span
                className={`shrink-0 px-1.5 py-0.5 rounded-sm font-medium ${
                  product.inStock
                    ? 'bg-[#ECFDF5] text-[#065F46]'
                    : 'bg-[#FEF2F2] text-[#991B1B]'
                }`}
              >
                {product.inStock ? 'In Stock' : 'Out of Stock'}
              </span>
            </div>

            <Link
              to={`/shop/${product.slug}`}
              className="block font-serif text-[15px] sm:text-lg font-medium leading-snug text-[#242424] hover:text-[#064E3B] transition-colors line-clamp-2 min-h-[2.4rem] sm:min-h-[2.75rem]"
            >
              {product.name}
            </Link>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#D4AF72]/25">
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="text-sm sm:text-[15px] font-semibold tabular-nums text-[#064E3B]">
                  {formatINR(displayPrice)}
                </span>
                {displayOriginalPrice && (
                  <span className="text-[11px] text-[#242424]/55 line-through tabular-nums">
                    {formatINR(displayOriginalPrice)}
                  </span>
                )}
              </div>

              {product.variants.length > 0 && (
                <div
                  className="flex items-center gap-1"
                  role="group"
                  aria-label="Select finish"
                >
                  {product.variants.map((variant) => {
                    const selected = variant.id === activeVariant?.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        title={variant.name}
                        aria-label={`Select ${variant.name}`}
                        className={`w-3.5 h-3.5 rounded-full border transition-transform ${
                          selected
                            ? 'scale-110 ring-1 ring-[#064E3B] ring-offset-1 border-[#064E3B]'
                            : 'border-[#242424]/25 hover:scale-105'
                        }`}
                        style={{backgroundColor: variant.swatchHex}}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <AddToCartButton
            disabled={!product.inStock}
            onAdd={() => addToCart(product, activeVariant?.id, 1, false)}
            outOfStockLabel="Out of Stock"
            className={`w-full py-2 sm:py-2.5 px-3 rounded-lg text-[11px] sm:text-xs font-medium tracking-wide inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
              product.inStock
                ? 'bg-[#064E3B] text-[#FFFFFF] hover:bg-[#0B6B50] disabled:opacity-90'
                : 'bg-[#FAF8F2] border border-[#D4AF72]/35 text-[#242424]/50 cursor-not-allowed'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF72]" />
            <span>Add to Cart</span>
          </AddToCartButton>
        </div>
      </article>
    </div>
  );
};
