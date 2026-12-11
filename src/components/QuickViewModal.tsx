import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {AnimatePresence, motion} from 'motion/react';
import {Heart, Minus, Plus, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {formatINR} from '../hooks/usePageMeta';
import {ProductMedia} from './ProductMedia';
import {AddToCartButton} from './AddToCartButton';

export const QuickViewModal: React.FC = () => {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToCart,
    toggleWishlist,
    isWishlisted,
  } = useStore();

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [heartPulse, setHeartPulse] = useState(false);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedVariantId(quickViewProduct.variants[0]?.id ?? '');
      setQuantity(1);
      setHeartPulse(false);
    }
  }, [quickViewProduct]);

  const activeVariant =
    quickViewProduct?.variants.find((v) => v.id === selectedVariantId) ??
    quickViewProduct?.variants[0];

  const activePrice = quickViewProduct
    ? quickViewProduct.price + (activeVariant?.priceDelta ?? 0)
    : 0;

  return (
    <AnimatePresence>
      {quickViewProduct && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.2}}
          className="fixed inset-0 z-50 bg-[#033D2E]/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setQuickViewProduct(null)}
        >
          <motion.div
            initial={{opacity: 0, scale: 0.98, y: 8}}
            animate={{opacity: 1, scale: 1, y: 0}}
            exit={{opacity: 0, scale: 0.98, y: 8}}
            transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl bg-[#FFFFFF] border border-[#D4AF72]/40 grid grid-cols-1 md:grid-cols-2 overflow-hidden max-h-[90vh]"
          >
            <div className="bg-[#FAF8F2] aspect-square md:aspect-auto md:h-full relative overflow-hidden">
              <ProductMedia
                image={quickViewProduct.image}
                name={quickViewProduct.name}
                imageFocus={quickViewProduct.imageFocus}
              />
            </div>

            <div className="p-6 sm:p-8 flex flex-col justify-between overflow-y-auto">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <p className="text-xs text-[#0B6B50] font-medium">
                    {quickViewProduct.category} · {quickViewProduct.craftStyle}
                  </p>
                  <button
                    type="button"
                    onClick={() => setQuickViewProduct(null)}
                    aria-label="Close quick view"
                    className="w-8 h-8 inline-flex items-center justify-center text-[#242424]/70 hover:text-[#064E3B]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <h2 className="font-serif text-2xl sm:text-3xl text-[#242424] mt-2">
                  {quickViewProduct.name}
                </h2>

                <div className="flex items-baseline gap-3 mt-3">
                  <span className="text-lg font-semibold tabular-nums text-[#242424]">
                    {formatINR(activePrice)}
                  </span>
                  {quickViewProduct.originalPrice &&
                    quickViewProduct.originalPrice > quickViewProduct.price && (
                      <span className="text-sm text-[#242424]/60 line-through tabular-nums">
                        {formatINR(
                          quickViewProduct.originalPrice + (activeVariant?.priceDelta ?? 0)
                        )}
                      </span>
                    )}
                </div>

                <p className="text-sm text-[#242424]/75 leading-relaxed mt-4">
                  {quickViewProduct.description}
                </p>

                <div className="mt-6 space-y-2.5">
                  <p className="text-xs font-medium text-[#242424]">
                    Edition / Finish: <span className="text-[#242424]/75">{activeVariant?.name}</span>
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {quickViewProduct.variants.map((variant) => {
                      const selected = variant.id === activeVariant?.id;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedVariantId(variant.id)}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs border transition-colors ${
                            selected
                              ? 'border-[#064E3B] bg-[#FAF8F2] text-[#064E3B] font-medium'
                              : 'border-[#D4AF72]/35 text-[#242424]/75 hover:border-[#064E3B]/50'
                          }`}
                        >
                          <span
                            className="w-3 h-3 rounded-full border border-[#242424]/20"
                            style={{backgroundColor: variant.swatchHex}}
                          />
                          {variant.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="pt-6 mt-6 border-t border-[#D4AF72]/25 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="inline-flex items-center border border-[#D4AF72]/40 bg-[#FAF8F2]">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="w-10 h-11 inline-flex items-center justify-center text-[#242424] hover:bg-[#D4AF72]/20"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-9 text-center text-sm font-medium tabular-nums">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => q + 1)}
                      aria-label="Increase quantity"
                      className="w-10 h-11 inline-flex items-center justify-center text-[#242424] hover:bg-[#D4AF72]/20"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <AddToCartButton
                    disabled={!quickViewProduct.inStock}
                    onAdd={() =>
                      addToCart(quickViewProduct, activeVariant?.id, quantity, false)
                    }
                    outOfStockLabel="Out of Stock"
                    className={`flex-1 h-11 text-xs font-medium tracking-wide transition-colors ${
                      quickViewProduct.inStock
                        ? 'bg-[#064E3B] text-[#FFFFFF] hover:bg-[#0B6B50] disabled:opacity-90'
                        : 'bg-[#FAF8F2] border border-[#D4AF72]/30 text-[#242424]/50 cursor-not-allowed'
                    }`}
                  >
                    Add to Cart
                  </AddToCartButton>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isWishlisted(quickViewProduct.id)) {
                        setHeartPulse(true);
                        window.setTimeout(() => setHeartPulse(false), 360);
                      }
                      toggleWishlist(quickViewProduct.id, quickViewProduct.name);
                    }}
                    aria-label="Toggle wishlist"
                    className={`w-11 h-11 inline-flex items-center justify-center border transition-colors ${
                      isWishlisted(quickViewProduct.id)
                        ? 'border-[#0B6B50] bg-[#FAF8F2] text-[#0B6B50]'
                        : 'border-[#D4AF72]/40 text-[#242424] hover:border-[#064E3B]'
                    }`}
                  >
                    <Heart
                      className={`w-4 h-4 transition-transform duration-200 ${
                        heartPulse ? 'animate-heart-pop' : ''
                      }`}
                      fill={isWishlisted(quickViewProduct.id) ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>

                <Link
                  to={`/shop/${quickViewProduct.slug}`}
                  onClick={() => setQuickViewProduct(null)}
                  className="block text-center text-xs text-[#064E3B] hover:text-[#0B6B50] underline underline-offset-4 pt-1"
                >
                  View Full Piece Details
                </Link>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
