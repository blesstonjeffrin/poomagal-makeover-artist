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
import {isSupabaseConfigured} from '../lib/supabase';
import {useAuth} from '../hooks/useAuth';
import {fetchProducts} from '../services/productService';
import {fetchCategories} from '../services/categoryService';
import {
  adminDeleteCombo,
  adminSaveCombo,
  adminToggleComboStatus,
  fetchCombos,
} from '../services/comboService';
import {
  clearUserCartInDb,
  mergeGuestCartWithDb,
  removeCartLineInDb,
  upsertCartLineInDb,
} from '../services/cartService';
import {
  addWishlistItemInDb,
  mergeGuestWishlistWithDb,
  removeWishlistItemInDb,
} from '../services/wishlistService';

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
  saveComboOffer: (combo: ComboOffer) => Promise<ComboOffer>;
  toggleComboStatus: (comboId: string) => Promise<void>;
  deleteComboOffer: (comboId: string) => Promise<void>;
  refreshCombos: (includeInactive?: boolean) => Promise<void>;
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
  moveWishlistToCart: (product: ProductItem) => Promise<void>;
  isWishlisted: (productId: string) => boolean;
  showToast: (message: string) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const CART_STORAGE_KEY = 'vilvah_cart_v1';
const WISHLIST_STORAGE_KEY = 'vilvah_wishlist_v1';

export const StoreProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {user} = useAuth();
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS);
  const [categories, setCategories] = useState<CategoryRecord[]>(INITIAL_CATEGORIES);
  const [categoryTabs, setCategoryTabs] = useState<ShopCategoryTab[]>(INITIAL_TABS);
  const [combos, setCombos] = useState<ComboOffer[]>(() =>
    isSupabaseConfigured ? [] : loadComboOffersFromStorage()
  );

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved =
        localStorage.getItem(CART_STORAGE_KEY) ??
        sessionStorage.getItem('poomagal_demo_cart_v1');
      const parsed = saved ? (JSON.parse(saved) as CartItem[]) : [];
      if (isSupabaseConfigured) {
        const uuidRx =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
        return parsed.filter((item) => uuidRx.test(item.productId));
      }
      return parsed;
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved =
        localStorage.getItem(WISHLIST_STORAGE_KEY) ??
        sessionStorage.getItem('poomagal_demo_wishlist_v1');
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
    if (!isSupabaseConfigured) {
      saveComboOffersToStorage(combos);
    }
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

  const saveComboOffer = useCallback(async (combo: ComboOffer): Promise<ComboOffer> => {
    if (isSupabaseConfigured) {
      const saved = await adminSaveCombo(combo);
      setCombos((prev) => {
        const exists = prev.some((c) => c.id === saved.id || c.id === combo.id);
        if (exists) {
          return prev.map((c) =>
            c.id === saved.id || c.id === combo.id ? saved : c
          );
        }
        return [saved, ...prev];
      });
      return saved;
    }

    setCombos((prev) => {
      const exists = prev.some((c) => c.id === combo.id);
      if (exists) {
        return prev.map((c) => (c.id === combo.id ? combo : c));
      }
      return [combo, ...prev];
    });
    return combo;
  }, []);

  const toggleComboStatus = useCallback(
    async (comboId: string): Promise<void> => {
      const target = combos.find((c) => c.id === comboId);
      if (!target) {
        throw new Error('Combo offer not found.');
      }
      const nextActive = !target.active;
      if (isSupabaseConfigured) {
        await adminToggleComboStatus(comboId, nextActive);
      }
      setCombos((prev) =>
        prev.map((c) =>
          c.id === comboId
            ? {...c, active: nextActive, updatedAt: new Date().toISOString()}
            : c
        )
      );
    },
    [combos]
  );

  const deleteComboOffer = useCallback(async (comboId: string): Promise<void> => {
    if (isSupabaseConfigured) {
      await adminDeleteCombo(comboId);
    }
    setCombos((prev) => prev.filter((c) => c.id !== comboId));
  }, []);

  const refreshCombos = useCallback(async (includeInactive = false) => {
    if (!isSupabaseConfigured) return;
    const sbCombos = await fetchCombos(includeInactive);
    setCombos(sbCombos);
  }, []);

  const refreshCatalog = useCallback(async () => {
    if (isSupabaseConfigured) {
      try {
        const [sbProducts, sbCategories, sbCombos] = await Promise.all([
          fetchProducts(false),
          fetchCategories(false),
          fetchCombos(false),
        ]);
        setProducts(sbProducts);
        syncCartWithProducts(sbProducts);
        if (sbCategories.length > 0) {
          setCategories(sbCategories);
          setCategoryTabs([
            'All Ornaments',
            ...sbCategories.map((c) => c.name),
            'Latest Arrivals',
          ]);
        }
        // Strictly use DB combos (never fall back to sample non-UUID combos)
        setCombos(sbCombos);
        return;
      } catch {
        // Fall through cleanly only if Supabase is unreachable
      }
    }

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

  // Merge guest localStorage Cart & Wishlist into Supabase Postgres on user login
  useEffect(() => {
    if (!isSupabaseConfigured || !user?.id) return;
    let active = true;
    void (async () => {
      try {
        const [mergedCart, mergedWishlist] = await Promise.all([
          mergeGuestCartWithDb(user.id, cart, products, combos),
          mergeGuestWishlistWithDb(user.id, wishlistIds),
        ]);
        if (!active) return;
        setCart(mergedCart);
        setWishlistIds(mergedWishlist);
      } catch {
        // Preserve local state if sync fails
      }
    })();
    return () => {
      active = false;
    };
    // Sync strictly on authenticated user transition
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const validateCartWithServer = useCallback(async (): Promise<boolean> => {
    if (cart.length === 0) return true;

    if (isSupabaseConfigured) {
      try {
        const [liveProducts, liveCombos] = await Promise.all([
          fetchProducts(false),
          fetchCombos(false),
        ]);
        setProducts(liveProducts);
        setCombos(liveCombos);

        const prodById = new Map(liveProducts.map((p) => [p.id, p]));
        const comboById = new Map(liveCombos.map((c) => [c.id, c]));
        const nextCart: CartItem[] = [];

        for (const item of cart) {
          if (item.itemType === 'combo') {
            const combo = comboById.get(item.comboId ?? item.productId);
            if (!combo || !combo.active) {
              showToast(`Combo offer "${item.name}" is no longer available.`);
              return false;
            }
            const pricing = calculateComboPricing(combo, liveProducts);
            if (!pricing.isPurchasable) {
              showToast(
                `Combo "${combo.name}" has expired or an included ornament is out of stock.`
              );
              return false;
            }
            const maxComboStock =
              typeof combo.stockQuantity === 'number' ? combo.stockQuantity : 15;
            if (item.quantity > maxComboStock) {
              showToast(
                `Only ${maxComboStock} combo set(s) remaining for "${combo.name}".`
              );
              return false;
            }
            nextCart.push({
              ...item,
              productId: combo.id,
              comboId: combo.id,
              name: combo.name,
              price: pricing.finalPrice,
              originalPrice: pricing.individualTotal,
              discountPercent: pricing.discountPercentEffective,
              image: combo.image || pricing.resolvedItems[0]?.image || item.image,
              comboItems: pricing.resolvedItems,
              comboDiscountLabel: pricing.discountBadgeLabel,
              comboSavingsPerUnit: pricing.discountAmount,
            });
          } else {
            const prod = prodById.get(item.productId);
            if (!prod || prod.status === 'inactive') {
              showToast(`"${item.name}" is no longer available.`);
              return false;
            }
            const available = Math.max(0, Math.floor(prod.stockQuantity ?? 0));
            if (available <= 0 || item.quantity > available) {
              showToast(
                available <= 0
                  ? `"${prod.name}" is currently out of stock.`
                  : `Only ${available} unit(s) available for "${prod.name}".`
              );
              return false;
            }
            const variant =
              prod.variants.find((v) => v.id === item.variantId) ?? prod.variants[0];
            const unitPrice = Math.max(
              1,
              Math.round(prod.price + (variant?.priceDelta ?? 0))
            );
            const origPrice =
              typeof prod.originalPrice === 'number' && prod.originalPrice > prod.price
                ? Math.round(prod.originalPrice + (variant?.priceDelta ?? 0))
                : undefined;
            nextCart.push({
              ...item,
              slug: prod.slug,
              name: prod.name,
              price: unitPrice,
              originalPrice: origPrice,
              discountPercent: prod.discountPercent ?? 0,
              image: prod.image,
              variantId: variant?.id ?? item.variantId,
              variantName: variant?.name ?? item.variantName,
              swatchHex: variant?.swatchHex ?? item.swatchHex,
              itemType: 'product',
            });
          }
        }

        setCart(nextCart);
        return true;
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Unable to validate shopping bag against inventory.'
        );
        return false;
      }
    }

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
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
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
      if (isSupabaseConfigured && user?.id) {
        void upsertCartLineInDb(user.id, {
          itemType: 'product',
          productId: liveProduct.id,
          variantId: selectedVariant.id,
          quantity: existingQty + quantity,
        }).catch(() => undefined);
      }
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
      if (isSupabaseConfigured && user?.id) {
        void upsertCartLineInDb(user.id, {
          itemType: 'combo',
          productId: freshCombo.id,
          variantId: 'combo-bundle',
          quantity: existingQty + quantity,
        }).catch(() => undefined);
      }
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
    if (isSupabaseConfigured && user?.id) {
      void removeCartLineInDb(user.id, productId, variantId).catch(() => undefined);
    }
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
      if (isSupabaseConfigured && user?.id) {
        void upsertCartLineInDb(user.id, {
          itemType: 'combo',
          productId,
          variantId,
          quantity: bounded,
        }).catch(() => undefined);
      }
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
    if (isSupabaseConfigured && user?.id) {
      void upsertCartLineInDb(user.id, {
        itemType: 'product',
        productId,
        variantId,
        quantity: bounded,
      }).catch(() => undefined);
    }
  };

  const clearCart = () => {
    setCart([]);
    setCouponCode(null);
    if (isSupabaseConfigured && user?.id) {
      void clearUserCartInDb(user.id).catch(() => undefined);
    }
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
      if (isSupabaseConfigured && user?.id) {
        if (exists) {
          void removeWishlistItemInDb(user.id, productId).catch(() => undefined);
        } else {
          void addWishlistItemInDb(user.id, productId).catch(() => undefined);
        }
      }
      return next;
    });
  };

  const moveWishlistToCart = async (product: ProductItem) => {
    const res = await addToCart(product, product.variants[0]?.id, 1, true);
    if (res.ok && isWishlisted(product.id)) {
      toggleWishlist(product.id, product.name);
    }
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
        refreshCombos,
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
        moveWishlistToCart,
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
