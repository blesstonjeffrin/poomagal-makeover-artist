import React, {useEffect, useState} from 'react';
import {Link, useNavigate, useParams} from 'react-router-dom';
import {ArrowLeft, Heart, Minus, Plus, Star, ZoomIn} from 'lucide-react';
import {PRODUCTS} from '../data/siteData';
import {formatINR, usePageMeta} from '../hooks/usePageMeta';
import {useStore} from '../context/StoreContext';
import {ProductMedia} from '../components/ProductMedia';
import {ImageWithFallback} from '../components/ImageWithFallback';
import {ProductCard} from '../components/ProductCard';
import {AddToCartButton} from '../components/AddToCartButton';

export const ProductDetailPage: React.FC = () => {
  const {slug} = useParams<{slug: string}>();
  const navigate = useNavigate();
  const {addToCart, toggleWishlist, isWishlisted} = useStore();

  const product = PRODUCTS.find((p) => p.slug === slug) ?? PRODUCTS[0];

  usePageMeta(
    `${product.name} | Poomagal Ornaments`,
    `${product.description} Shop handcrafted ornaments at Poomagal Ornaments, Coimbatore.`
  );

  const [activeView, setActiveView] = useState<'primary' | 'secondary'>('primary');
  const [selectedVariantId, setSelectedVariantId] = useState(
    product.variants[0]?.id ?? ''
  );
  const [quantity, setQuantity] = useState(1);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState({x: 50, y: 50});
  const [cartError, setCartError] = useState<string | null>(null);
  const [heartPulse, setHeartPulse] = useState(false);

  useEffect(() => {
    setActiveView('primary');
    setSelectedVariantId(product.variants[0]?.id ?? '');
    setQuantity(1);
    setIsZoomed(false);
    setCartError(null);
  }, [product]);

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];
  const finalPrice = product.price + (activeVariant?.priceDelta ?? 0);
  const wishlisted = isWishlisted(product.id);

  const relatedProducts = PRODUCTS.filter(
    (p) => p.id !== product.id && (p.category === product.category || p.craftStyle === product.craftStyle)
  ).slice(0, 3);
  const fallbackRelated =
    relatedProducts.length >= 3
      ? relatedProducts
      : PRODUCTS.filter((p) => p.id !== product.id).slice(0, 3);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isZoomed) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    setZoomOrigin({x, y});
  };

  const handleBuyNow = async () => {
    const res = await addToCart(product, activeVariant?.id, quantity, false);
    if (res.ok) {
      navigate('/checkout');
    } else if (res.message) {
      setCartError(res.message);
    }
  };

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-10 lg:py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        <div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#D4AF72] hover:text-[#FFFFFF] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to All Ornaments
          </Link>
        </div>

        {/* Sticky Gallery Left + Sticky Purchase Module Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start text-[#242424]">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-24">
            <div
              onClick={() => setIsZoomed((z) => !z)}
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setIsZoomed(false)}
              className={`relative aspect-square bg-[#FFFFFF] border border-[#D4AF72]/35 overflow-hidden ${
                isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
              }`}
            >
              <div
                style={{
                  transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`,
                  transform: isZoomed ? 'scale(1.75)' : 'scale(1)',
                }}
                className="w-full h-full transition-transform duration-200"
              >
                {activeView === 'primary' ? (
                  <ProductMedia
                    image={product.image}
                    name={product.name}
                    imageFocus={product.imageFocus}
                  />
                ) : (
                  <ImageWithFallback
                    src={product.secondaryImage}
                    alt={`${product.name} alternate ornament view`}
                    className="w-full h-full object-cover object-center"
                  />
                )}
              </div>
              <span className="absolute bottom-3 right-3 bg-[#FFFFFF]/95 border border-[#D4AF72]/40 px-3 py-1.5 text-[11px] font-medium text-[#064E3B] inline-flex items-center gap-1.5 pointer-events-none">
                <ZoomIn className="w-3.5 h-3.5 text-[#D4AF72]" />
                {isZoomed ? 'Click to Reset' : 'Click to Zoom'}
              </span>
            </div>

            <div className="grid grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveView('primary');
                  setIsZoomed(false);
                }}
                className={`aspect-square border overflow-hidden bg-[#FFFFFF] ${
                  activeView === 'primary'
                    ? 'border-[#064E3B]'
                    : 'border-[#D4AF72]/30 opacity-75 hover:opacity-100'
                }`}
              >
                <ProductMedia
                  image={product.image}
                  name={`${product.name} detail view`}
                />
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveView('secondary');
                  setIsZoomed(false);
                }}
                className={`aspect-square border overflow-hidden bg-[#FFFFFF] ${
                  activeView === 'secondary'
                    ? 'border-[#064E3B]'
                    : 'border-[#D4AF72]/30 opacity-75 hover:opacity-100'
                }`}
              >
                <ImageWithFallback
                  src={product.secondaryImage}
                  alt={`${product.name} alternate ornament angle`}
                  className="w-full h-full object-cover object-center"
                />
              </button>
            </div>
          </div>

          {/* Purchase Module */}
          <div className="lg:col-span-6 bg-[#FFFFFF] border border-[#D4AF72]/35 p-6 sm:p-10 space-y-6">
            <div className="space-y-2 border-b border-[#D4AF72]/25 pb-6">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#0B6B50] font-medium">
                <span>
                  {product.category} · {product.craftStyle}
                </span>
                {product.sku && (
                  <span className="text-[#242424]/65 font-normal tabular-nums">
                    SKU: {product.sku}
                  </span>
                )}
              </div>
              <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#242424]">
                {product.name}
              </h1>
              {product.rating && (
                <div className="flex items-center gap-2 text-xs text-[#242424]/70 pt-0.5">
                  <span className="inline-flex items-center gap-1 font-medium text-[#242424] tabular-nums">
                    <Star className="w-3.5 h-3.5 text-[#D4AF72]" fill="#D4AF72" />
                    {product.rating.toFixed(1)}
                  </span>
                  {product.reviewCount && (
                    <span className="tabular-nums">
                      ({product.reviewCount} verified buyer reviews)
                    </span>
                  )}
                </div>
              )}
              <div className="flex items-baseline gap-3 pt-2">
                <span className="text-2xl font-semibold tabular-nums text-[#242424]">
                  {formatINR(finalPrice)}
                </span>
                {product.originalPrice && (
                  <span className="text-sm text-[#242424]/55 line-through tabular-nums">
                    {formatINR(product.originalPrice)}
                  </span>
                )}
                {product.discountLabel && (
                  <span className="text-xs font-medium text-[#0B6B50]">
                    ({product.discountLabel})
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#242424]/75 leading-relaxed">
              {product.description}
            </p>

            {product.specs && product.specs.length > 0 && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-[#FAF8F2] border border-[#D4AF72]/30 text-xs">
                {product.specs.map((spec) => (
                  <div key={spec.label} className="space-y-0.5">
                    <dt className="text-[#242424]/65">{spec.label}</dt>
                    <dd className="font-medium text-[#242424]">{spec.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {/* Variants */}
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#242424]">
                  Selected Finish / Size
                </span>
                <span className="text-[#064E3B] font-medium">{activeVariant?.name}</span>
              </div>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((variant) => {
                  const selected = variant.id === activeVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`inline-flex items-center gap-2.5 px-4 py-2 text-xs border transition-colors ${
                        selected
                          ? 'border-[#064E3B] bg-[#FAF8F2] text-[#064E3B] font-medium'
                          : 'border-[#D4AF72]/35 text-[#242424]/75 hover:border-[#064E3B]/50'
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-[#242424]/25"
                        style={{backgroundColor: variant.swatchHex}}
                      />
                      {variant.name}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Quantity & Action Buttons */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-[#D4AF72]/40 bg-[#FAF8F2]">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-11 h-12 inline-flex items-center justify-center text-[#242424] hover:bg-[#D4AF72]/20"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-medium tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => q + 1)}
                    aria-label="Increase quantity"
                    className="w-11 h-12 inline-flex items-center justify-center text-[#242424] hover:bg-[#D4AF72]/20"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <AddToCartButton
                  disabled={!product.inStock}
                  onAdd={() => addToCart(product, activeVariant?.id, quantity, false)}
                  onError={setCartError}
                  outOfStockLabel="Out of Stock"
                  className={`flex-1 h-12 text-xs font-medium tracking-wide transition-colors ${
                    product.inStock
                      ? 'bg-[#064E3B] text-[#FFFFFF] hover:bg-[#0B6B50] disabled:opacity-90'
                      : 'bg-[#FAF8F2] border border-[#D4AF72]/30 text-[#242424]/50 cursor-not-allowed'
                  }`}
                >
                  Add to Cart
                </AddToCartButton>

                <button
                  type="button"
                  onClick={() => {
                    if (!wishlisted) {
                      setHeartPulse(true);
                      window.setTimeout(() => setHeartPulse(false), 360);
                    }
                    toggleWishlist(product.id, product.name);
                  }}
                  aria-label="Toggle wishlist"
                  className={`w-12 h-12 inline-flex items-center justify-center border transition-colors ${
                    wishlisted
                      ? 'border-[#0B6B50] bg-[#FAF8F2] text-[#0B6B50]'
                      : 'border-[#D4AF72]/40 text-[#242424] hover:border-[#064E3B] hover:text-[#064E3B]'
                  }`}
                >
                  <Heart
                    className={`w-4 h-4 transition-transform duration-200 ${
                      heartPulse ? 'animate-heart-pop' : ''
                    }`}
                    fill={wishlisted ? 'currentColor' : 'none'}
                  />
                </button>
              </div>

              {cartError && (
                <p role="alert" className="text-xs font-medium text-[#0B6B50]">
                  {cartError}
                </p>
              )}

              {product.inStock && (
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="w-full h-12 border border-[#064E3B] text-[#064E3B] text-xs font-medium tracking-wide hover:bg-[#064E3B] hover:text-[#FFFFFF] transition-colors"
                >
                  Buy Now (Checkout)
                </button>
              )}
            </div>

            {/* Styling & Care Note */}
            <div className="p-4 bg-[#FAF8F2] border border-[#D4AF72]/30 space-y-1">
              <p className="text-xs font-medium text-[#064E3B]">
                Jewellery Pairing &amp; Care Note
              </p>
              <p className="text-xs text-[#242424]/75 leading-relaxed">
                {product.ritualNote}
              </p>
            </div>

            <p className="text-[11px] text-[#242424]/65">
              Includes velvet keepsake case and anti-tarnish storage guidance.
            </p>
          </div>
        </div>

        {/* Related Products */}
        <div className="space-y-8 pt-4 border-t border-[#D4AF72]/30">
          <h2 className="font-serif text-3xl text-[#FFFFFF]">
            Complete Your Ornament Collection
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-[#242424]">
            {fallbackRelated.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
