import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  CartItem,
  CategoryRecord,
  ProductItem,
  ShopCategoryTab,
} from '../types';
import {
  PRODUCTS as INITIAL_PRODUCTS,
  SAMPLE_COUPONS,
  SHOP_CATEGORY_TABS as INITIAL_TABS,
} from '../data/siteData';

const INITIAL_CATEGORIES: CategoryRecord[] = INITIAL_TABS.filter(
  (t) => t !== 'All Ornaments' && t !== 'Latest Arrivals'
).map((name) => ({
  id: `cat-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
}));

interface StoreContextValue {
  products: ProductItem[];
  categories: CategoryRecord[];
  categoryTabs: ShopCategoryTab[];
  refreshCatalog: () => Promise<void>;
  validateCartWithServer: () => Promise<boolean>;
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
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<CategoryRecord[]>(INITIAL_CATEGORIES);
  const [categoryTabs, setCategoryTabs] = useState<ShopCategoryTab[]>(INITIAL_TABS);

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

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  const syncCartWithProducts = useCallback((latestProducts: ProductItem[]) => {
    setCart((prevCart) => {
      if (prevCart.length === 0) return prevCart;
      const byId = new Map(latestProducts.map((p) => [p.id, p]));
      const nextCart: CartItem[] = [];
      let changed = false;

      for (const line of prevCart) {
        const fresh = byId.get(line.productId);
        if (!fresh || fresh.status === 'inactive') {
          changed = true;
          continue;
        }
        const variant =
          fresh.variants.find((v) => v.id === line.variantId) ??
          fresh.variants[0];
        const freshPrice = Math.max(
          1,
          Math.round(fresh.price + (variant?.priceDelta ?? 0))
        );
        const freshOrig =
          typeof fresh.originalPrice === 'number' &&
          fresh.originalPrice > fresh.price
            ? Math.round(fresh.originalPrice + (variant?.priceDelta ?? 0))
            : undefined;
        const maxQty =
          typeof fresh.stockQuantity === 'number'
            ? Math.max(0, fresh.stockQuantity)
            : fresh.inStock
            ? line.quantity
            : 0;

        if (!fresh.inStock || maxQty <= 0) {
          changed = true;
          continue;
        }

        const clampedQty = Math.min(line.quantity, maxQty);
        if (
          clampedQty !== line.quantity ||
          freshPrice !== line.price ||
          freshOrig !== line.originalPrice ||
          fresh.name !== line.name ||
          fresh.image !== line.image
        ) {
          changed = true;
        }

        nextCart.push({
          ...line,
          slug: fresh.slug,
          name: fresh.name,
          price: freshPrice,
          originalPrice: freshOrig,
          discountPercent: fresh.discountPercent ?? 0,
          image: fresh.image,
          quantity: clampedQty,
        });
      }

      return changed ? nextCart : prevCart;
    });
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const res = await fetch('/api/store', {cache: 'no-store'});
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        products?: ProductItem[];
        categories?: CategoryRecord[];
        categoryTabs?: ShopCategoryTab[];
      };
      if (data.ok && Array.isArray(data.products)) {
        setProducts(data.products);
        syncCartWithProducts(data.products);
      }
      if (data.ok && Array.isArray(data.categories)) {
        setCategories(data.categories);
      }
      if (data.ok && Array.isArray(data.categoryTabs)) {
        setCategoryTabs(data.categoryTabs);
      }
    } catch {
      // Preserve loaded catalog when offline
    }
  }, [syncCartWithProducts]);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  const validateCartWithServer = useCallback(async (): Promise<boolean> => {
    if (cart.length === 0) return true;
    try {
      const res = await fetch('/api/cart/validate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          items: cart.map((c) => ({
            productId: c.productId,
            variantId: c.variantId,
            quantity: c.quantity,
          })),
          couponCode,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        items?: CartItem[];
      };
      if (!res.ok || !data.ok) {
        if (data.error) showToast(data.error);
        void refreshCatalog();
        return false;
      }
      if (Array.isArray(data.items)) {
        setCart(data.items);
      }
      return true;
    } catch {
      return false;
    }
  }, [cart, couponCode, refreshCatalog, showToast]);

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
      await new Promise((resolve) => window.setTimeout(resolve, 300));

      // Always prefer live backend product snapshot
      const liveProduct =
        products.find((p) => p.id === product.id) ?? product;

      if (!liveProduct || liveProduct.status === 'inactive' || !liveProduct.inStock) {
        const msg = `${liveProduct?.name ?? 'Item'} is currently out of stock`;
        showToast(msg);
        return {ok: false, message: msg};
      }

      if (!Number.isFinite(quantity) || quantity < 1) {
        const msg = 'Please select a valid quantity.';
        showToast(msg);
        return {ok: false, message: msg};
      }

      const selectedVariant =
        liveProduct.variants.find((v) => v.id === variantId) ??
        liveProduct.variants[0];
      if (!selectedVariant) {
        const msg = 'Please select an available variant before adding to cart.';
        showToast(msg);
        return {ok: false, message: msg};
      }

      const unitPrice = Math.max(
        1,
        Math.round(liveProduct.price + (selectedVariant.priceDelta ?? 0))
      );
      const unitOriginal =
        typeof liveProduct.originalPrice === 'number' &&
        liveProduct.originalPrice > liveProduct.price
          ? Math.round(
              liveProduct.originalPrice + (selectedVariant.priceDelta ?? 0)
            )
          : undefined;

      const availableStock = liveProduct.stockQuantity ?? 99;
      const existingQty =
        cart.find(
          (i) =>
            i.productId === liveProduct.id && i.variantId === selectedVariant.id
        )?.quantity ?? 0;

      if (existingQty + quantity > availableStock) {
        const msg = `Only ${availableStock} unit(s) currently available for ${liveProduct.name}.`;
        showToast(msg);
        return {ok: false, message: msg};
      }

      setCart((prev) => {
        const existingIndex = prev.findIndex(
          (item) =>
            item.productId === liveProduct.id &&
            item.variantId === selectedVariant.id
        );
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            price: unitPrice,
            originalPrice: unitOriginal,
            discountPercent: liveProduct.discountPercent ?? 0,
            name: liveProduct.name,
            image: liveProduct.image,
            quantity: updated[existingIndex].quantity + quantity,
          };
          return updated;
        }
        return [
          ...prev,
          {
            productId: liveProduct.id,
            slug: liveProduct.slug,
            name: liveProduct.name,
            price: unitPrice,
            originalPrice: unitOriginal,
            discountPercent: liveProduct.discountPercent ?? 0,
            image: liveProduct.image,
            variantId: selectedVariant.id,
            variantName: selectedVariant.name,
            swatchHex: selectedVariant.swatchHex,
            quantity,
          },
        ];
      });

      showToast(`Added ${liveProduct.name} to your bag`);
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
    const liveProduct = products.find((p) => p.id === productId);
    const maxQty = liveProduct?.stockQuantity ?? 99;
    const bounded = Math.min(quantity, maxQty);
    if (quantity > maxQty) {
      showToast(`Only ${maxQty} unit(s) available in stock.`);
    }
    setCart((prev) =>
      prev.map((item) =>
        item.productId === productId && item.variantId === variantId
          ? {...item, quantity: bounded}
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
        message: 'Invalid promo code. Try VILVAH10 or BRIDAL15.',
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
        products,
        categories,
        categoryTabs,
        refreshCatalog,
        validateCartWithServer,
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
