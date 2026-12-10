import React, {createContext, useContext, useEffect, useMemo, useState} from 'react';
import {CartItem, ProductItem} from '../types';
import {SAMPLE_COUPONS} from '../data/siteData';

interface StoreContextValue {
  cart: CartItem[];
  cartCount: number;
  subtotal: number;
  discountAmount: number;
  total: number;
  couponCode: string | null;
  couponLabel: string | null;
  wishlistIds: string[];
  isCartOpen: boolean;
  isSearchOpen: boolean;
  quickViewProduct: ProductItem | null;
  toastMessage: string | null;
  setCartOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setQuickViewProduct: (product: ProductItem | null) => void;
  addToCart: (
    product: ProductItem,
    variantId?: string,
    quantity?: number,
    openDrawer?: boolean
  ) => Promise<{ok: boolean; message?: string}>;
  removeFromCart: (productId: string, variantId: string) => void;
  updateQuantity: (productId: string, variantId: string, quantity: number) => void;
  clearCart: () => void;
  applyCoupon: (code: string) => {ok: boolean; message: string};
  removeCoupon: () => void;
  toggleWishlist: (productId: string, productName?: string) => void;
  isWishlisted: (productId: string) => boolean;
  showToast: (message: string) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'poomagal_demo_cart_v1';
const WISHLIST_STORAGE_KEY = 'poomagal_demo_wishlist_v1';

export const StoreProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = sessionStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = sessionStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [couponCode, setCouponCode] = useState<string | null>(null);
  const [isCartOpen, setCartOpen] = useState(false);
  const [isSearchOpen, setSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<ProductItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      sessionStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistIds]);

  const showToast = (message: string) => {
    setToastMessage(message);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2800);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const addToCart = async (
    product: ProductItem,
    variantId?: string,
    quantity = 1,
    openDrawer = false
  ): Promise<{ok: boolean; message?: string}> => {
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 360));

      if (!product || !product.inStock) {
        const msg = `${product?.name ?? 'Item'} is currently out of stock`;
        showToast(msg);
        return {ok: false, message: msg};
      }

      if (!Number.isFinite(quantity) || quantity < 1) {
        const msg = 'Please select a valid quantity.';
        showToast(msg);
        return {ok: false, message: msg};
      }

      const selectedVariant =
        product.variants.find((v) => v.id === variantId) ?? product.variants[0];
      if (!selectedVariant) {
        const msg = 'Please select an available variant before adding to cart.';
        showToast(msg);
        return {ok: false, message: msg};
      }

      const unitPrice = product.price + (selectedVariant.priceDelta ?? 0);

      setCart((prev) => {
        const existingIndex = prev.findIndex(
          (item) =>
            item.productId === product.id && item.variantId === selectedVariant.id
        );
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            quantity: updated[existingIndex].quantity + quantity,
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            price: unitPrice,
            image: product.image,
            variantId: selectedVariant.id,
            variantName: selectedVariant.name,
            swatchHex: selectedVariant.swatchHex,
            quantity,
          },
        ];
      });

      showToast(`Added ${product.name} to your bag`);
      if (openDrawer) {
        setCartOpen(true);
      }
      return {ok: true};
    } catch {
      const msg = 'Unable to add item to cart. Please try again.';
      showToast(msg);
      return {ok: false, message: msg};
    }
  };

  const removeFromCart = (productId: string, variantId: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.variantId === variantId)
      )
    );
  };

  const updateQuantity = (
    productId: string,
    variantId: string,
    quantity: number
  ) => {
    if (quantity <= 0) {
      removeFromCart(productId, variantId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantId === variantId
          ? {...item, quantity}
          : item
      )
    );
  };

  const clearCart = () => {
    setCart([]);
    setCouponCode(null);
  };

  const applyCoupon = (rawCode: string): {ok: boolean; message: string} => {
    const normalized = rawCode.trim().toUpperCase();
    const match = SAMPLE_COUPONS[normalized];
    if (!match) {
      return {
        ok: false,
        message: 'Invalid demo code. Try POOMAGAL10 or BRIDAL15.',
      };
    }
    setCouponCode(match.code);
    showToast(`Applied ${match.code} (${match.percent}% off)`);
    return {ok: true, message: `${match.label} applied.`};
  };

  const removeCoupon = () => {
    setCouponCode(null);
  };

  const toggleWishlist = (productId: string, productName?: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists
        ? prev.filter((id) => id !== productId)
        : [...prev, productId];
      showToast(
        exists
          ? `Removed ${productName ?? 'item'} from wishlist`
          : `Saved ${productName ?? 'item'} to wishlist`
      );
      return next;
    });
  };

  const isWishlisted = (productId: string) => wishlistIds.includes(productId);

  const {cartCount, subtotal, discountAmount, total, couponLabel} = useMemo(() => {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const sub = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const activeCoupon = couponCode ? SAMPLE_COUPONS[couponCode] : null;
    const discount = activeCoupon
      ? Math.round((sub * activeCoupon.percent) / 100)
      : 0;
    return {
      cartCount: count,
      subtotal: sub,
      discountAmount: discount,
      total: Math.max(0, sub - discount),
      couponLabel: activeCoupon ? activeCoupon.label : null,
    };
  }, [cart, couponCode]);

  return (
    <StoreContext.Provider
      value={{
        cart,
        cartCount,
        subtotal,
        discountAmount,
        total,
        couponCode,
        couponLabel,
        wishlistIds,
        isCartOpen,
        isSearchOpen,
        quickViewProduct,
        toastMessage,
        setCartOpen,
        setSearchOpen,
        setQuickViewProduct,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        applyCoupon,
        removeCoupon,
        toggleWishlist,
        isWishlisted,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return ctx;
}
