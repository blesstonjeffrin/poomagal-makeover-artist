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
  ComboOffer,
  ProductItem,
  ShopCategoryTab,
} from '../types';
import {
  PRODUCTS as INITIAL_PRODUCTS,
  SAMPLE_COUPONS,
  SHOP_CATEGORY_TABS as INITIAL_TABS,
} from '../data/siteData';
import {
  loadComboOffersFromStorage,
  saveComboOffersToStorage,
} from '../data/comboData';
import {calculateComboPricing} from '../utils/comboPricing';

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
  combos: ComboOffer[];
  activeCombos: ComboOffer[];
  saveComboOffer: (combo: ComboOffer) => void;
  toggleComboStatus: (comboId: string) => void;
  deleteComboOffer: (comboId: string) => void;
  refreshCatalog: () => Promise<void>;
  validateCartWithServer: () => Promise<boolean>;
  cart: CartItem[];
  cartCount: number;
  subtotal: number;
  comboSavingsTotal: number;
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
  addComboToCart: (
    combo: ComboOffer,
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
  const [combos, setCombos] = useState<ComboOffer[]>(() =>
    loadComboOffersFromStorage()
  );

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

  useEffect(() => {
    saveComboOffersToStorage(combos);
  }, [combos]);

  const activeCombos = useMemo(() => {
    return combos.filter(
      (combo) => calculateComboPricing(combo, products).isPurchasable
    );
  }, [combos, products]);

  const reconcileCartItems = useCallback(
    (
      prevCart: CartItem[],
      latestProducts: ProductItem[],
      latestCombos: ComboOffer[]
    ): {nextCart: CartItem[]; changed: boolean} => {
      if (prevCart.length === 0) return {nextCart: prevCart, changed: false};
      const prodById = new Map(latestProducts.map((p) => [p.id, p]));
      const comboById = new Map(latestCombos.map((c) => [c.id, c]));
      const nextCart: CartItem[] = [];
      let changed = false;

      for (const line of prevCart) {
        if (line.itemType === 'combo' || line.variantId === 'combo-bundle') {
          const comboId = line.comboId ?? line.productId;
          const freshCombo = comboById.get(comboId);
          if (!freshCombo) {
            changed = true;
            continue;
          }
          const pricing = calculateComboPricing(freshCombo, latestProducts);
          if (!pricing.isPurchasable) {
            changed = true;
            continue;
          }
          const maxComboStock =
            typeof freshCombo.stockQuantity === 'number'
              ? Math.max(0, freshCombo.stockQuantity)
              : 20;
          const clampedQty = Math.min(line.quantity, maxComboStock);
          if (clampedQty <= 0) {
            changed = true;
            continue;
          }
          if (
            clampedQty !== line.quantity ||
            pricing.finalPrice !== line.price ||
            pricing.individualTotal !== line.originalPrice ||
            freshCombo.name !== line.name ||
            freshCombo.image !== line.image
          ) {
            changed = true;
          }
          nextCart.push({
            ...line,
            productId: freshCombo.id,
            comboId: freshCombo.id,
            itemType: 'combo',
            slug: '',
            name: freshCombo.name,
            price: pricing.finalPrice,
            originalPrice: pricing.individualTotal,
            discountPercent: pricing.discountPercentEffective,
            image: freshCombo.image,
            variantId: 'combo-bundle',
            variantName: `${pricing.totalPieceCount} Pieces Combo · ${pricing.discountBadgeLabel}`,
            swatchHex: '#C6A15B',
            quantity: clampedQty,
            comboItems: pricing.resolvedItems,
            comboDiscountLabel: pricing.discountBadgeLabel,
            comboSavingsPerUnit: pricing.discountAmount,
          });
          continue;
        }

        const fresh = prodById.get(line.productId);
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
          itemType: 'product',
          slug: fresh.slug,
          name: fresh.name,
          price: freshPrice,
          originalPrice: freshOrig,
          discountPercent: fresh.discountPercent ?? 0,
          image: fresh.image,
          quantity: clampedQty,
        });
      }

      return {nextCart, changed};
    },
    []
  );

  const syncCartWithProducts = useCallback(
    (latestProducts: ProductItem[]) => {
      setCart((prevCart) => {
        const {nextCart, changed} = reconcileCartItems(
          prevCart,
          latestProducts,
          combos
        );
        return changed ? nextCart : prevCart;
      });
    },
    [combos, reconcileCartItems]
  );

  useEffect(() => {
    setCart((prevCart) => {
      const {nextCart, changed} = reconcileCartItems(prevCart, products, combos);
      return changed ? nextCart : prevCart;
    });
  }, [combos, products, reconcileCartItems]);

  const saveComboOffer = useCallback((combo: ComboOffer) => {
    setCombos((prev) => {
      const exists = prev.some((c) => c.id === combo.id);
      if (exists) {
        return prev.map((c) => (c.id === combo.id ? combo : c));
      }
      return [combo, ...prev];
    });
  }, []);

  const toggleComboStatus = useCallback((comboId: string) => {
    setCombos((prev) =>
      prev.map((c) =>
        c.id === comboId
          ? {...c, active: !c.active, updatedAt: new Date().toISOString()}
          : c
      )
    );
  }, []);

  const deleteComboOffer = useCallback((comboId: string) => {
    setCombos((prev) => prev.filter((c) => c.id !== comboId));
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
    const productLines = cart.filter((c) => c.itemType !== 'combo');
    const comboLines = cart.filter((c) => c.itemType === 'combo');

    if (productLines.length === 0) {
      return true;
    }

    try {
      const res = await fetch('/api/cart/validate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          items: productLines.map((c) => ({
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
        const validatedProducts = data.items.map((item) => ({
          ...item,
          itemType: 'product' as const,
        }));
        setCart([...validatedProducts, ...comboLines]);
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
      await new Promise((resolve) => window.setTimeout(resolve, 260));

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
            i.itemType !== 'combo' &&
            i.productId === liveProduct.id &&
            i.variantId === selectedVariant.id
        )?.quantity ?? 0;

      if (existingQty + quantity > availableStock) {
        const msg = `Only ${availableStock} unit(s) currently available for ${liveProduct.name}.`;
        showToast(msg);
        return {ok: false, message: msg};
      }

      setCart((prev) => {
        const existingIndex = prev.findIndex(
          (item) =>
            item.itemType !== 'combo' &&
            item.productId === liveProduct.id &&
            item.variantId === selectedVariant.id
        );
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            itemType: 'product',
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
            itemType: 'product',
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

  const addComboToCart = async (
    combo: ComboOffer,
    quantity = 1,
    openDrawer = false
  ): Promise<{ok: boolean; message?: string}> => {
    try {
      await new Promise((resolve) => window.setTimeout(resolve, 260));
      const freshCombo = combos.find((c) => c.id === combo.id) ?? combo;
      const pricing = calculateComboPricing(freshCombo, products);

      if (!freshCombo.active) {
        const msg = `"${freshCombo.name}" is currently inactive.`;
        showToast(msg);
        return {ok: false, message: msg};
      }
      if (!pricing.isDateActive) {
        const msg = pricing.isExpired
          ? `"${freshCombo.name}" offer has expired.`
          : `"${freshCombo.name}" offer starts on ${freshCombo.startDate}.`;
        showToast(msg);
        return {ok: false, message: msg};
      }
      if (!pricing.isPurchasable) {
        const msg = `"${freshCombo.name}" has out-of-stock ornaments or insufficient stock.`;
        showToast(msg);
        return {ok: false, message: msg};
      }

      const maxComboStock =
        typeof freshCombo.stockQuantity === 'number'
          ? freshCombo.stockQuantity
          : 20;
      const existingQty =
        cart.find(
          (i) => i.itemType === 'combo' && i.productId === freshCombo.id
        )?.quantity ?? 0;

      if (existingQty + quantity > maxComboStock) {
        const msg = `Only ${maxComboStock} combo set(s) available for ${freshCombo.name}.`;
        showToast(msg);
        return {ok: false, message: msg};
      }

      setCart((prev) => {
        const existingIndex = prev.findIndex(
          (item) =>
            item.itemType === 'combo' && item.productId === freshCombo.id
        );
        const comboEntry: CartItem = {
          productId: freshCombo.id,
          comboId: freshCombo.id,
          itemType: 'combo',
          slug: '',
          name: freshCombo.name,
          price: pricing.finalPrice,
          originalPrice: pricing.individualTotal,
          discountPercent: pricing.discountPercentEffective,
          image: freshCombo.image || pricing.resolvedItems[0]?.image || '',
          variantId: 'combo-bundle',
          variantName: `${pricing.totalPieceCount} Pieces Combo · ${pricing.discountBadgeLabel}`,
          swatchHex: '#C6A15B',
          quantity:
            existingIndex >= 0
              ? prev[existingIndex].quantity + quantity
              : quantity,
          comboItems: pricing.resolvedItems,
          comboDiscountLabel: pricing.discountBadgeLabel,
          comboSavingsPerUnit: pricing.discountAmount,
        };

        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = comboEntry;
          return updated;
        }
        return [...prev, comboEntry];
      });

      showToast(
        `Added "${freshCombo.name}" combo (saved ₹${pricing.discountAmount.toLocaleString(
          'en-IN'
        )})`
      );
      if (openDrawer) {
        setCartOpen(true);
      }
      return {ok: true};
    } catch {
      const msg = 'Unable to add combo offer to bag.';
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

    if (variantId === 'combo-bundle') {
      const targetCombo = combos.find((c) => c.id === productId);
      const maxQty = targetCombo?.stockQuantity ?? 20;
      const bounded = Math.min(quantity, maxQty);
      if (quantity > maxQty) {
        showToast(`Only ${maxQty} combo set(s) currently available.`);
      }
      setCart((prev) =>
        prev.map((item) =>
          item.productId === productId && item.variantId === variantId
            ? {...item, quantity: bounded}
            : item
        )
      );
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
    const individualEligible = cart.some((item) => item.itemType !== 'combo');
    if (!individualEligible && cart.length > 0) {
      return {
        ok: false,
        message:
          'Combo offers already include an exclusive bundle discount and cannot be combined with promo coupons.',
      };
    }
    setCouponCode(match.code);
    showToast(`Applied ${match.code} (${match.percent}% off individual ornaments)`);
    return {ok: true, message: `${match.label} applied to eligible individual items.`};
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

  const {
    cartCount,
    subtotal,
    comboSavingsTotal,
    discountAmount,
    total,
    couponLabel,
  } = useMemo(() => {
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    const sub = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const comboSavings = cart.reduce(
      (sum, item) =>
        item.itemType === 'combo'
          ? sum + (item.comboSavingsPerUnit ?? 0) * item.quantity
          : sum,
      0
    );
    // Prevent duplicate discounts: apply promo code ONLY on non-combo individual items
    const eligibleIndividualSub = cart.reduce(
      (sum, item) =>
        item.itemType !== 'combo' ? sum + item.price * item.quantity : sum,
      0
    );
    const activeCoupon = couponCode ? SAMPLE_COUPONS[couponCode] : null;
    const discount = activeCoupon
      ? Math.round((eligibleIndividualSub * activeCoupon.percent) / 100)
      : 0;
    return {
      cartCount: count,
      subtotal: sub,
      comboSavingsTotal: comboSavings,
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
        combos,
        activeCombos,
        saveComboOffer,
        toggleComboStatus,
        deleteComboOffer,
        refreshCatalog,
        validateCartWithServer,
        cart,
        cartCount,
        subtotal,
        comboSavingsTotal,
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
        addComboToCart,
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
