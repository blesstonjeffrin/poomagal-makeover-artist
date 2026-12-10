import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {Eye, Heart, ShoppingBag} from 'lucide-react';
import {ProductItem} from '../types';
import {useStore} from '../context/StoreContext';
import {formatINR} from '../hooks/usePageMeta';
import {ProductMedia} from './ProductMedia';
import {AddToCartButton} from './AddToCartButton';

interface ProductCardProps {
  product: ProductItem;
}

export const ProductCard: React.FC<ProductCardProps> = ({product}) => {
  const {addToCart, setQuickViewProduct, toggleWishlist, isWishlisted} = useStore();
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

  return (
    <article className="group flex flex-col bg-[#FFFFFF] border border-[#D4AF72]/30 transition-all duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-[#D4AF72] hover:shadow-[0_20px_42px_-16px_rgba(3,61,46,0.22)]">
      <div className="relative aspect-square bg-[#FAF8F2] overflow-hidden">
        <Link to={`/shop/${product.slug}`} className="block w-full h-full relative">
          <ProductMedia
            image={product.image}
            name={`${product.name} — ${product.subtitle}`}
            imageFocus={product.imageFocus}
            className="w-full h-full object-cover transition-transform duration-[350ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
          />
        </Link>

        {/* Quiet Single Text Tag */}
        {(!product.inStock || product.discountLabel || product.tag) && (
          <span
            className={`absolute top-3 left-3 px-2.5 py-1 text-[10px] font-medium tracking-wider uppercase border ${
              !product.inStock
                ? 'bg-[#033D2E] text-[#FFFFFF] border-[#033D2E]'
                : 'bg-[#FFFFFF]/95 text-[#064E3B] border-[#D4AF72]/55'
            }`}
          >
            {!product.inStock
              ? 'Out of Stock'
              : product.discountLabel ?? product.tag}
          </span>
        )}

        {/* Top-Right Wishlist & Quick View */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={handleWishlistClick}
            aria-label={
              wishlisted
                ? `Remove ${product.name} from wishlist`
                : `Save ${product.name} to wishlist`
            }
            className={`w-9 h-9 inline-flex items-center justify-center bg-[#FFFFFF]/95 border transition-colors duration-200 ${
              wishlisted
                ? 'text-[#0B6B50] border-[#0B6B50]/45'
                : 'text-[#242424] border-[#D4AF72]/35 hover:text-[#064E3B] hover:bg-[#FFFFFF]'
            }`}
          >
            <Heart
              className={`w-4 h-4 transition-transform duration-200 ${
                heartPulse ? 'animate-heart-pop' : ''
              }`}
              fill={wishlisted ? 'currentColor' : 'none'}
            />
          </button>

          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-9 h-9 inline-flex items-center justify-center bg-[#FFFFFF]/95 border border-[#D4AF72]/35 text-[#242424] hover:text-[#064E3B] hover:bg-[#FFFFFF] transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>

        {/* Desktop Slide-Up Quick Add Bar */}
        {product.inStock && (
          <div className="hidden md:block absolute inset-x-3 bottom-3 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-200">
            <AddToCartButton
              onAdd={() => addToCart(product, activeVariant?.id, 1, false)}
              className="w-full py-2.5 px-4 bg-[#064E3B]/95 backdrop-blur-xs text-[#FFFFFF] text-xs font-medium tracking-wide inline-flex items-center justify-center gap-2 hover:bg-[#0B6B50] transition-colors disabled:opacity-90"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF72]" />
              + Add to Cart · {activeVariant?.name}
            </AddToCartButton>
          </div>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-[#242424]/70">
            <span>{product.category}</span>
            <span className="truncate text-[#0B6B50] font-medium">{product.craftStyle}</span>
          </div>

          <Link
            to={`/shop/${product.slug}`}
            className="block mt-1.5 font-serif text-xl font-medium leading-snug text-[#242424] hover:text-[#064E3B] transition-colors"
          >
            {product.name}
          </Link>

          <div className="flex items-center justify-between gap-3 mt-3 pt-3 border-t border-[#D4AF72]/25">
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold tabular-nums text-[#242424]">
                {formatINR(displayPrice)}
              </span>
              {product.originalPrice && (
                <span className="text-xs text-[#242424]/60 line-through tabular-nums">
                  {formatINR(product.originalPrice)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5" role="group" aria-label="Select edition">
              {product.variants.map((variant) => {
                const selected = variant.id === activeVariant?.id;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    onClick={() => setSelectedVariantId(variant.id)}
                    title={variant.name}
                    aria-label={`Select ${variant.name}`}
                    className={`w-4 h-4 rounded-full border transition-transform ${
                      selected
                        ? 'scale-115 ring-1 ring-[#064E3B] ring-offset-1 border-[#064E3B]'
                        : 'border-[#242424]/25 hover:scale-105'
                    }`}
                    style={{backgroundColor: variant.swatchHex}}
                  />
                );
              })}
            </div>
          </div>
        </div>

        <AddToCartButton
          disabled={!product.inStock}
          onAdd={() => addToCart(product, activeVariant?.id, 1, false)}
          outOfStockLabel="Out of Stock"
          className={`md:hidden w-full py-2.5 px-4 text-xs font-medium tracking-wide transition-colors whitespace-nowrap ${
            product.inStock
              ? 'bg-[#064E3B] text-[#FFFFFF] hover:bg-[#0B6B50] disabled:opacity-90'
              : 'bg-[#FAF8F2] border border-[#D4AF72]/30 text-[#242424]/50 cursor-not-allowed'
          }`}
        >
          Add to Cart
        </AddToCartButton>
      </div>
    </article>
  );
};
