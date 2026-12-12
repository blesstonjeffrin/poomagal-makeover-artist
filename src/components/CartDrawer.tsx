import React from 'react';
import {Link} from 'react-router-dom';
import {AnimatePresence, motion} from 'motion/react';
import {Gift, Layers, Minus, Plus, ShoppingBag, Trash2, X} from 'lucide-react';
import {useStore} from '../context/StoreContext';
import {formatINR} from '../hooks/usePageMeta';
import {ProductMedia} from './ProductMedia';
import {AddToCartButton} from './AddToCartButton';

const GIFT_THRESHOLD = 3500;

export const CartDrawer: React.FC = () => {
  const {
    products,
    cart,
    cartCount,
    subtotal,
    isCartOpen,
    setCartOpen,
    updateQuantity,
    removeFromCart,
    addToCart,
  } = useStore();

  const remainingForGift = Math.max(0, GIFT_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / GIFT_THRESHOLD) * 100));

  const quickSuggest = products.filter(
    (p) => p.inStock && !cart.some((c) => c.productId === p.id)
  ).slice(0, 2);

  return (
    <AnimatePresence>
      {isCartOpen && (
        <motion.div
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.2}}
          className="fixed inset-0 z-50 bg-[#033D2E]/50 backdrop-blur-xs"
          onClick={() => setCartOpen(false)}
        >
          <motion.aside
            initial={{x: '100%'}}
            animate={{x: 0}}
            exit={{x: '100%'}}
            transition={{duration: 0.26, ease: [0.16, 1, 0.3, 1]}}
            onClick={(e) => e.stopPropagation()}
            aria-label="Shopping Bag"
            className="absolute right-0 top-0 bottom-0 w-full max-w-md bg-[#FFFFFF] border-l border-[#D4AF72]/35 flex flex-col"
          >
            <div className="px-6 py-5 border-b border-[#D4AF72]/25 flex items-center justify-between">
              <div>
                <h2 className="font-serif text-2xl text-[#242424]">
                  Your Shopping Bag
                </h2>
                <p className="text-xs text-[#242424]/70 tabular-nums">
                  {cartCount} {cartCount === 1 ? 'piece' : 'pieces'} · VILVAH BRIDAL JEWELLERY
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
                className="w-10 h-10 inline-flex items-center justify-center text-[#242424] hover:text-[#064E3B] hover:bg-[#FAF8F2] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-6 py-3.5 bg-[#FAF8F2] border-b border-[#D4AF72]/25 space-y-2">
              <div className="flex items-center gap-2 text-xs text-[#242424]">
                <Gift className="w-3.5 h-3.5 text-[#D4AF72] shrink-0" />
                {remainingForGift === 0 ? (
                  <span className="text-[#064E3B] font-medium">Complimentary Velvet Keepsake Box unlocked</span>
                ) : (
                  <span className="tabular-nums">
                    Add {formatINR(remainingForGift)} more for complimentary velvet keepsake box
                  </span>
                )}
              </div>
              <div className="h-1 w-full bg-[#D4AF72]/25 overflow-hidden">
                <div
                  className="h-full bg-[#064E3B] transition-all duration-300"
                  style={{width: `${progressPct}%`}}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center py-10 space-y-4">
                  <div className="w-14 h-14 rounded-full border border-[#D4AF72]/45 bg-[#FAF8F2] flex items-center justify-center">
                    <ShoppingBag className="w-6 h-6 text-[#D4AF72]" strokeWidth={1.5} />
                  </div>
                  <div className="space-y-1 max-w-xs">
                    <p className="font-serif text-2xl text-[#242424]">
                      Your bag is currently empty
                    </p>
                    <p className="text-sm text-[#242424]/70">
                      Explore our handcrafted gold bangles, rings, earrings, necklaces, chains, and bridal ornament sets.
                    </p>
                  </div>
                  <Link
                    to="/shop"
                    onClick={() => setCartOpen(false)}
                    className="inline-flex items-center justify-center px-6 py-2.5 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
                  >
                    Explore Ornaments
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-[#D4AF72]/20">
                  {cart.map((item) => {
                    const isCombo = item.itemType === 'combo';
                    return (
                    <li
                      key={`${item.productId}-${item.variantId}`}
                      className="py-5 first:pt-0 flex gap-4"
                    >
                      {isCombo ? (
                        <div className="w-20 h-20 bg-[#FAF8F2] shrink-0 overflow-hidden border border-[#C6A15B]/60 p-1.5 flex items-center justify-center">
                          <ProductMedia
                            image={item.image}
                            name={item.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                      ) : (
                        <Link
                          to={`/shop/${item.slug}`}
                          onClick={() => setCartOpen(false)}
                          className="w-20 h-20 bg-[#FAF8F2] shrink-0 overflow-hidden border border-[#D4AF72]/30 p-1.5 flex items-center justify-center"
                        >
                          <ProductMedia
                            image={item.image}
                            name={item.name}
                            className="w-full h-full object-contain"
                          />
                        </Link>
                      )}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            {isCombo && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[9px] font-semibold uppercase tracking-wider">
                                <Layers className="w-2.5 h-2.5 text-[#D4AF72]" />
                                Combo · {item.comboDiscountLabel}
                              </span>
                            )}
                            {isCombo ? (
                              <p className="font-serif text-lg leading-snug text-[#242424] truncate">
                                {item.name}
                              </p>
                            ) : (
                              <Link
                                to={`/shop/${item.slug}`}
                                onClick={() => setCartOpen(false)}
                                className="font-serif text-lg leading-snug text-[#242424] hover:text-[#064E3B] block truncate"
                              >
                                {item.name}
                              </Link>
                            )}
                            <div className="flex items-center gap-2 text-xs text-[#242424]/70">
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-[#242424]/20 shrink-0"
                                style={{backgroundColor: item.swatchHex}}
                              />
                              <span className="truncate">{item.variantName}</span>
                            </div>

                            {isCombo && item.comboItems && item.comboItems.length > 0 && (
                              <ul className="mt-1.5 pl-2 border-l-2 border-[#D4AF72]/55 space-y-0.5 text-[11px] text-[#242424]/80">
                                {item.comboItems.map((sub) => (
                                  <li key={sub.productId} className="truncate">
                                    • {sub.name} {sub.quantity > 1 ? `×${sub.quantity}` : ''} (
                                    {formatINR(sub.price)})
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.productId, item.variantId)}
                            aria-label={`Remove ${item.name}`}
                            className="p-1 text-[#242424]/60 hover:text-[#064E3B] transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between pt-3">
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
                              className="w-8 h-8 inline-flex items-center justify-center text-[#242424] hover:bg-[#D4AF72]/20 transition-colors"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-8 text-center text-xs font-medium tabular-nums text-[#242424]">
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
                              className="w-8 h-8 inline-flex items-center justify-center text-[#242424] hover:bg-[#D4AF72]/20 transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="text-right">
                            <span className="text-sm font-semibold tabular-nums text-[#064E3B] block">
                              {formatINR(item.price * item.quantity)}
                            </span>
                            {item.originalPrice && item.originalPrice > item.price && (
                              <span className="text-[11px] tabular-nums text-[#242424]/55 line-through block">
                                {formatINR(item.originalPrice * item.quantity)}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </li>
                    );
                  })}
                </ul>
              )}

              {quickSuggest.length > 0 && (
                <div className="pt-4 border-t border-[#D4AF72]/25 space-y-3">
                  <p className="text-xs font-medium text-[#0B6B50]">
                    Pair With Your Trousseau
                  </p>
                  <div className="space-y-2.5">
                    {quickSuggest.map((prod) => (
                      <div
                        key={prod.id}
                        className="flex items-center justify-between gap-3 p-2.5 bg-[#FAF8F2] border border-[#D4AF72]/30"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-11 h-11 shrink-0 overflow-hidden bg-[#FFFFFF] border border-[#D4AF72]/25">
                            <ProductMedia
                              image={prod.image}
                              name={prod.name}
                            />
                          </div>
                          <div className="min-w-0">
                            <p className="font-serif text-sm text-[#242424] truncate">
                              {prod.name}
                            </p>
                            <p className="text-xs tabular-nums text-[#242424]/70">
                              {formatINR(prod.price)}
                            </p>
                          </div>
                        </div>
                        <AddToCartButton
                          onAdd={() =>
                            addToCart(prod, prod.variants[0]?.id, 1, false)
                          }
                          className="px-3 py-1.5 border border-[#064E3B] text-[11px] font-medium text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FFFFFF] transition-colors shrink-0"
                        >
                          Add
                        </AddToCartButton>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-6 border-t border-[#D4AF72]/30 bg-[#FAF8F2] space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#242424]/75">Subtotal</span>
                  <span className="text-base font-semibold tabular-nums text-[#242424]">
                    {formatINR(subtotal)}
                  </span>
                </div>
                <p className="text-xs text-[#242424]/70">
                  Apply promo codes VILVAH10 or BRIDAL15 inside the full bag view.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/cart"
                    onClick={() => setCartOpen(false)}
                    className="inline-flex items-center justify-center py-3 px-4 border border-[#064E3B] text-[#064E3B] text-xs font-medium tracking-wide hover:bg-[#064E3B]/10 transition-colors"
                  >
                    View Bag
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={() => setCartOpen(false)}
                    className="inline-flex items-center justify-center py-3 px-4 bg-[#064E3B] text-[#FFFFFF] text-xs font-medium tracking-wide hover:bg-[#0B6B50] transition-colors"
                  >
                    Checkout
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
