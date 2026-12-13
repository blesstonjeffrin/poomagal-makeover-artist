import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, Layers, Minus, Plus, Tag, Trash2, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {formatINR, usePageMeta} from '../hooks/usePageMeta';
import {ProductMedia} from '../components/ProductMedia';
import {BrandLogo} from '../components/BrandLogo';

export const CartPage: React.FC = () => {
  usePageMeta(
    'Shopping Bag | VILVAH BRIDAL JEWELLERY | SALEM',
    'Review your selected bridal and traditional jewellery, apply coupon codes, and proceed to checkout at VILVAH BRIDAL JEWELLERY, Salem.'
  );

  const {
    cart,
    subtotal,
    comboSavingsTotal,
    discountAmount,
    total,
    couponCode,
    couponLabel,
    updateQuantity,
    removeFromCart,
    applyCoupon,
    removeCoupon,
    validateCartWithServer,
  } = useStore();

  useEffect(() => {
    void validateCartWithServer();
  }, [validateCartWithServer]);

  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    const res = applyCoupon(couponInput);
    setCouponFeedback(res);
    if (res.ok) setCouponInput('');
  };

  return (
    <div className="bg-[#064E3B] text-[#FAF8F2] min-h-screen py-12 lg:py-20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D4AF72]/35 pb-6">
          <div className="flex items-center gap-3.5">
            <BrandLogo size="md" />
            <div>
              <p className="text-xs text-[#D4AF72] font-medium">VILVAH BRIDAL JEWELLERY | SALEM · Shopping Bag</p>
              <h1 className="font-serif text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-1">
                Shopping Bag
              </h1>
            </div>
          </div>
          <Link
            to="/shop"
            className="inline-flex items-center gap-2 text-xs font-medium text-[#D4AF72] hover:text-[#FFFFFF]"
          >
            <ArrowLeft className="w-4 h-4" />
            Continue Shopping
          </Link>
        </div>

        {cart.length === 0 ? (
          <div className="bg-[#FFFFFF] text-[#242424] border border-[#D4AF72]/40 p-12 text-center space-y-4">
            <h2 className="font-serif text-3xl text-[#242424]">
              Your shopping bag is empty
            </h2>
            <p className="text-sm text-[#242424]/70 max-w-md mx-auto">
              Add handcrafted gold bangles, rings, earrings, necklaces, chains, or bridal ornament sets from our storefront to continue.
            </p>
            <Link
              to="/shop"
              className="inline-flex items-center justify-center px-7 py-3 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
            >
              Explore Ornaments
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start text-[#242424]">
            <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#D4AF72]/35 divide-y divide-[#D4AF72]/25">
              {cart.map((item) => {
                const isCombo = item.itemType === 'combo';
                return (
                <div
                  key={`${item.productId}-${item.variantId}`}
                  className="p-5 sm:p-6 flex flex-col sm:flex-row gap-5"
                >
                  {isCombo ? (
                    <div className="w-full sm:w-28 aspect-square bg-[#FAF8F2] border border-[#C6A15B]/55 p-2 flex items-center justify-center shrink-0 overflow-hidden">
                      <ProductMedia
                        image={item.image}
                        name={item.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  ) : (
                    <Link
                      to={`/shop/${item.slug}`}
                      className="w-full sm:w-28 aspect-square bg-[#FAF8F2] border border-[#D4AF72]/30 p-2 flex items-center justify-center shrink-0 overflow-hidden"
                    >
                      <ProductMedia
                        image={item.image}
                        name={item.name}
                        className="w-full h-full object-contain"
                      />
                    </Link>
                  )}

                  <div className="flex-1 flex flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        {isCombo && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-semibold uppercase tracking-wider">
                            <Layers className="w-3 h-3 text-[#D4AF72]" />
                            Combo Offer · {item.comboDiscountLabel}
                          </span>
                        )}
                        {isCombo ? (
                          <h3 className="font-serif text-2xl text-[#242424]">
                            {item.name}
                          </h3>
                        ) : (
                          <Link
                            to={`/shop/${item.slug}`}
                            className="font-serif text-2xl text-[#242424] hover:text-[#064E3B] block"
                          >
                            {item.name}
                          </Link>
                        )}
                        <div className="flex items-center gap-2 text-xs text-[#242424]/70">
                          <span
                            className="w-3 h-3 rounded-full border border-[#242424]/20"
                            style={{backgroundColor: item.swatchHex}}
                          />
                          <span>{item.variantName}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatINR(item.price)} each</span>
                        </div>

                        {isCombo && item.comboItems && item.comboItems.length > 0 && (
                          <div className="mt-2 p-3 rounded-lg bg-[#FAF8F2] border border-[#D4AF72]/35 space-y-1">
                            <p className="text-[11px] font-semibold text-[#064E3B] uppercase tracking-wider">
                              Included Jewellery Pieces
                            </p>
                            <ul className="space-y-1 text-xs text-[#242424]/85">
                              {item.comboItems.map((sub) => (
                                <li
                                  key={sub.productId}
                                  className="flex items-center justify-between gap-3"
                                >
                                  <span>
                                    • {sub.name}{' '}
                                    {sub.quantity > 1 ? `×${sub.quantity}` : ''}
                                  </span>
                                  <span className="tabular-nums text-[#77766F]">
                                    {formatINR(sub.price * sub.quantity)}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.variantId)}
                        aria-label={`Remove ${item.name}`}
                        className="p-2 text-[#242424]/60 hover:text-[#991B1B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <div className="inline-flex items-center border border-[#D4AF72]/35 bg-[#FAF8F2]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              item.productId,
                              item.variantId,
                              item.quantity - 1
                            )
                          }
                          aria-label="Decrease quantity"
                          className="w-9 h-9 inline-flex items-center justify-center text-[#242424] hover:bg-[#D4AF72]/20"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(
                              item.productId,
                              item.variantId,
                              item.quantity + 1
                            )
                          }
                          aria-label="Increase quantity"
                          className="w-9 h-9 inline-flex items-center justify-center text-[#242424] hover:bg-[#D4AF72]/20"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-right">
                        <p className="text-base font-semibold tabular-nums text-[#064E3B]">
                          {formatINR(item.price * item.quantity)}
                        </p>
                        {item.originalPrice && item.originalPrice > item.price && (
                          <p className="text-xs tabular-nums text-[#242424]/55 line-through">
                            {formatINR(item.originalPrice * item.quantity)}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                );
              })}
            </div>

            <aside className="lg:col-span-4 bg-[#FFFFFF] border border-[#D4AF72]/35 p-6 space-y-6 lg:sticky lg:top-24">
              <h2 className="font-serif text-2xl text-[#242424] border-b border-[#D4AF72]/25 pb-4">
                Order Summary
              </h2>

              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <label
                  htmlFor="coupon-input"
                  className="block text-xs font-medium text-[#242424]"
                >
                  Promo Code (Try VILVAH10 or BRIDAL15)
                </label>
                <div className="flex gap-2">
                  <input
                    id="coupon-input"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Enter promo code"
                    className="flex-1 h-10 px-3 bg-[#FAF8F2] border border-[#D4AF72]/35 text-xs text-[#242424] uppercase focus:border-[#064E3B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 h-10 border border-[#064E3B] text-xs font-medium text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FFFFFF] transition-colors"
                  >
                    Apply
                  </button>
                </div>
                {couponFeedback && (
                  <p
                    className={`text-xs ${
                      couponFeedback.ok ? 'text-[#064E3B]' : 'text-[#0B6B50]'
                    }`}
                  >
                    {couponFeedback.message}
                  </p>
                )}
              </form>

              {couponCode && (
                <div className="flex items-center justify-between bg-[#FAF8F2] border border-[#D4AF72]/45 px-3 py-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#064E3B] font-medium">
                    <Tag className="w-3.5 h-3.5 text-[#D4AF72]" />
                    {couponCode} ({couponLabel})
                  </span>
                  <button
                    type="button"
                    onClick={removeCoupon}
                    aria-label="Remove coupon"
                    className="text-[#242424]/70 hover:text-[#064E3B]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="space-y-3 pt-2 border-t border-[#D4AF72]/25 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#242424]/70">Bag Subtotal</span>
                  <span className="tabular-nums text-[#242424]">
                    {formatINR(subtotal)}
                  </span>
                </div>
                {comboSavingsTotal > 0 && (
                  <div className="flex justify-between text-[#064E3B] font-medium">
                    <span>Combo Bundle Savings</span>
                    <span className="tabular-nums">
                      Saved {formatINR(comboSavingsTotal)}
                    </span>
                  </div>
                )}
                {discountAmount > 0 && (
                  <div className="flex justify-between text-[#0B6B50] font-medium">
                    <span>Promo Savings (Eligible Items)</span>
                    <span className="tabular-nums">−{formatINR(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#242424]/70">Insured Delivery</span>
                  <span className="text-[#064E3B] font-medium">Complimentary</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-[#D4AF72]/25 text-base font-semibold">
                  <span className="text-[#242424]">Estimated Total</span>
                  <span className="tabular-nums text-[#242424]">
                    {formatINR(total)}
                  </span>
                </div>
              </div>

              <Link
                to="/checkout"
                className="w-full inline-flex items-center justify-center py-3.5 px-6 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
              >
                Proceed to Checkout
              </Link>
            </aside>
          </div>
        )}
      </div>
    </div>
  );
};
