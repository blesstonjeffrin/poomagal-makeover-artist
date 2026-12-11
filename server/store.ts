import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  ASSETS,
  CATEGORY_RIBBON,
  PRODUCTS,
  SAMPLE_COUPONS,
  SHOP_CATEGORY_TABS,
} from '../src/data/siteData';
import type {
  CategoryRecord,
  OrderItemSnapshot,
  OrderRecord,
  OrderStatusHistoryRecord,
  PaymentMethodCode,
  PaymentTransactionRecord,
  ProductItem,
  ProductUpdateLog,
  ProductVariant,
  RefundRecord,
} from '../src/types';
import {deleteUploadedProductImage} from './uploads';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'store.json');

fs.mkdirSync(DATA_DIR, {recursive: true});

export interface StoreDatabase {
  products: ProductItem[];
  categories: CategoryRecord[];
  recentUpdates: ProductUpdateLog[];
  orders: OrderRecord[];
  orderStatusHistory: OrderStatusHistoryRecord[];
  paymentTransactions: PaymentTransactionRecord[];
  refundRecords: RefundRecord[];
}

export interface VerifiedCartLine {
  productId: string;
  slug: string;
  name: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  image: string;
  variantId: string;
  variantName: string;
  swatchHex: string;
  quantity: number;
  stockQuantity: number;
}

function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return base || 'ornament';
}

function makeUniqueSlug(baseName: string, existingSlugs: Set<string>): string {
  const base = slugify(baseName);
  if (!existingSlugs.has(base)) return base;
  let i = 2;
  while (existingSlugs.has(`${base}-${i}`)) {
    i += 1;
  }
  return `${base}-${i}`;
}

function normalizeProductSeed(p: ProductItem, nowIso: string): ProductItem {
  const orig =
    typeof p.originalPrice === 'number' && p.originalPrice > p.price
      ? Math.round(p.originalPrice)
      : Math.round(p.price);
  const discountPercent =
    typeof p.discountPercent === 'number'
      ? p.discountPercent
      : orig > p.price
      ? Math.round(((orig - p.price) / orig) * 100)
      : 0;
  const images = Array.from(
    new Set([...(p.images ?? []), p.image, p.secondaryImage].filter(Boolean))
  );
  const stockQuantity =
    typeof p.stockQuantity === 'number'
      ? Math.max(0, Math.floor(p.stockQuantity))
      : p.inStock
      ? 18
      : 0;

  return {
    ...p,
    price: Math.round(p.price),
    originalPrice: orig,
    discountPercent,
    image: images[0] ?? ASSETS.jewelleryTrousseauSuite,
    secondaryImage: images[1] ?? images[0] ?? ASSETS.jewelleryTrousseauSuite,
    images,
    stockQuantity,
    inStock: stockQuantity > 0,
    status: p.status ?? 'active',
    isNewArrival: Boolean(p.isNewArrival),
    featured: Boolean(p.featured),
    updatedAt: p.updatedAt ?? nowIso,
  };
}

function createInitialStore(): StoreDatabase {
  const nowIso = new Date().toISOString();
  const baseCategoryNames = SHOP_CATEGORY_TABS.filter(
    (tab) => tab !== 'All Ornaments' && tab !== 'Latest Arrivals'
  );

  const ribbonByLabel = new Map(
    CATEGORY_RIBBON.map((item) => [
      item.label.toLowerCase() === 'traditional'
        ? 'traditional collection'
        : item.label.toLowerCase(),
      item.image,
    ])
  );

  const categories: CategoryRecord[] = baseCategoryNames.map((name) => ({
    id: `cat-${slugify(name)}`,
    name,
    slug: slugify(name),
    description: `Curated ${name} handcrafted for Indian weddings and celebrations.`,
    image:
      ribbonByLabel.get(name.toLowerCase()) ?? ASSETS.jewelleryTrousseauSuite,
    createdAt: nowIso,
  }));

  const products = PRODUCTS.map((p) => normalizeProductSeed(p, nowIso));

  const recentUpdates: ProductUpdateLog[] = [
    {
      id: `log-seed`,
      action: 'updated',
      title: 'Store Catalog Initialized',
      details: `${products.length} Poomagal ornaments synchronized with live inventory.`,
      timestamp: nowIso,
    },
  ];

  return {
    products,
    categories,
    recentUpdates,
    orders: [],
    orderStatusHistory: [],
    paymentTransactions: [],
    refundRecords: [],
  };
}

function writeStoreAtomically(db: StoreDatabase): void {
  const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

function loadStore(): StoreDatabase {
  if (!fs.existsSync(STORE_FILE)) {
    const initial = createInitialStore();
    writeStoreAtomically(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoreDatabase;
    if (
      !Array.isArray(parsed.products) ||
      !Array.isArray(parsed.categories)
    ) {
      throw new Error('Malformed store database');
    }
    return {
      products: parsed.products,
      categories: parsed.categories,
      recentUpdates: Array.isArray(parsed.recentUpdates)
        ? parsed.recentUpdates
        : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      orderStatusHistory: Array.isArray(parsed.orderStatusHistory)
        ? parsed.orderStatusHistory
        : [],
      paymentTransactions: Array.isArray(parsed.paymentTransactions)
        ? parsed.paymentTransactions
        : [],
      refundRecords: Array.isArray(parsed.refundRecords)
        ? parsed.refundRecords
        : [],
    };
  } catch {
    const fallback = createInitialStore();
    writeStoreAtomically(fallback);
    return fallback;
  }
}

let dbCache: StoreDatabase | null = null;

export function getDb(): StoreDatabase {
  if (!dbCache) {
    dbCache = loadStore();
  }
  return dbCache;
}

export function saveDb(db: StoreDatabase): void {
  dbCache = db;
  writeStoreAtomically(db);
}

export function recordUpdate(
  db: StoreDatabase,
  action: ProductUpdateLog['action'],
  title: string,
  details: string
): void {
  const entry: ProductUpdateLog = {
    id: `log-${crypto.randomUUID().slice(0, 8)}`,
    action,
    title,
    details,
    timestamp: new Date().toISOString(),
  };
  db.recentUpdates = [entry, ...db.recentUpdates].slice(0, 25);
}

export function computeAuthoritativePricing(
  rawOriginalPrice: unknown,
  rawDiscountPercent: unknown
): {
  originalPrice: number;
  discountPercent: number;
  price: number;
  discountLabel?: string;
} {
  const originalNum = Number(rawOriginalPrice);
  if (!Number.isFinite(originalNum) || originalNum < 1) {
    throw new Error('Original price must be a valid positive amount (at least ₹1).');
  }
  if (originalNum > 10_000_000) {
    throw new Error('Original price exceeds maximum allowed catalog limit.');
  }

  const discountNum =
    rawDiscountPercent === undefined ||
    rawDiscountPercent === null ||
    rawDiscountPercent === ''
      ? 0
      : Number(rawDiscountPercent);
  if (!Number.isFinite(discountNum) || discountNum < 0 || discountNum >= 100) {
    throw new Error('Discount percentage must be between 0% and 95%.');
  }
  if (discountNum > 95) {
    throw new Error('Discount percentage cannot exceed 95%.');
  }

  const originalPrice = Math.round(originalNum);
  const discountPercent = Math.round(discountNum * 100) / 100;
  const price =
    discountPercent > 0
      ? Math.max(1, Math.round(originalPrice * (1 - discountPercent / 100)))
      : originalPrice;

  const discountLabel =
    discountPercent > 0
      ? `${Number.isInteger(discountPercent) ? discountPercent : discountPercent.toFixed(1)}% Off`
      : undefined;

  return {originalPrice, discountPercent, price, discountLabel};
}

export function getPublicCatalog() {
  const db = getDb();
  const activeProducts = db.products.filter((p) => p.status !== 'inactive');
  const categoryTabs = [
    'All Ornaments',
    ...db.categories.map((c) => c.name),
    'Latest Arrivals',
  ];
  return {
    products: activeProducts,
    categories: db.categories,
    categoryTabs,
  };
}

export function getPublicProductBySlug(slug: string): ProductItem | null {
  const db = getDb();
  return (
    db.products.find((p) => p.slug === slug && p.status !== 'inactive') ?? null
  );
}

export function getAdminDashboardData() {
  const db = getDb();
  const totalProducts = db.products.length;
  const activeProducts = db.products.filter((p) => p.status !== 'inactive').length;
  const inactiveProducts = totalProducts - activeProducts;
  const outOfStockProducts = db.products.filter(
    (p) => (p.stockQuantity ?? (p.inStock ? 1 : 0)) <= 0 || !p.inStock
  ).length;
  const discountedProducts = db.products.filter(
    (p) =>
      (p.discountPercent ?? 0) > 0 ||
      (typeof p.originalPrice === 'number' && p.originalPrice > p.price)
  ).length;

  return {
    stats: {
      totalProducts,
      activeProducts,
      inactiveProducts,
      outOfStockProducts,
      discountedProducts,
      totalCategories: db.categories.length,
    },
    products: db.products,
    categories: db.categories,
    recentUpdates: db.recentUpdates,
  };
}

export interface ProductMutationInput {
  name?: unknown;
  subtitle?: unknown;
  description?: unknown;
  ritualNote?: unknown;
  category?: unknown;
  craftStyle?: unknown;
  images?: unknown;
  originalPrice?: unknown;
  discountPercent?: unknown;
  stockQuantity?: unknown;
  status?: unknown;
  featured?: unknown;
  isNewArrival?: unknown;
  tag?: unknown;
  sku?: unknown;
}

function sanitizeImageList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
    .map((u) => u.trim())
    .filter(
      (u) =>
        u.startsWith('/uploads/') ||
        u.startsWith('/src/assets/') ||
        u.startsWith('https://') ||
        u.startsWith('http://')
    );
}

export function createAdminProduct(input: ProductMutationInput): ProductItem {
  const db = getDb();

  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2) {
    throw new Error('Product name must be at least 2 characters.');
  }

  const description =
    typeof input.description === 'string' ? input.description.trim() : '';
  if (description.length < 5) {
    throw new Error('Product description must be at least 5 characters.');
  }

  const category =
    typeof input.category === 'string' ? input.category.trim() : '';
  if (!category) {
    throw new Error('Please choose a jewellery category.');
  }

  const images = sanitizeImageList(input.images);
  if (images.length === 0) {
    throw new Error('Please upload or attach at least one product image.');
  }

  const pricing = computeAuthoritativePricing(
    input.originalPrice,
    input.discountPercent
  );

  const stockRaw = Number(input.stockQuantity ?? 0);
  if (!Number.isFinite(stockRaw) || stockRaw < 0 || !Number.isInteger(stockRaw)) {
    throw new Error('Stock quantity must be a whole number (0 or greater).');
  }
  const stockQuantity = stockRaw;

  const status: 'active' | 'inactive' =
    input.status === 'inactive' ? 'inactive' : 'active';
  const featured = Boolean(input.featured);
  const isNewArrival = Boolean(input.isNewArrival);
  const craftStyle =
    typeof input.craftStyle === 'string' && input.craftStyle.trim()
      ? input.craftStyle.trim()
      : 'Temple Gold';
  const subtitle =
    typeof input.subtitle === 'string' && input.subtitle.trim()
      ? input.subtitle.trim()
      : `${craftStyle} · ${category}`;
  const ritualNote =
    typeof input.ritualNote === 'string' && input.ritualNote.trim()
      ? input.ritualNote.trim()
      : 'Delivered in a cushioned Poomagal velvet keepsake box.';

  const existingSlugs = new Set(db.products.map((p) => p.slug));
  const slug = makeUniqueSlug(name, existingSlugs);
  const id = `jwl-${crypto.randomUUID().slice(0, 8)}`;
  const sku =
    typeof input.sku === 'string' && input.sku.trim()
      ? input.sku.trim().toUpperCase()
      : `PM-${slug.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`;

  const nowIso = new Date().toISOString();

  // Ensure selected category exists in category registry
  if (!db.categories.some((c) => c.name.toLowerCase() === category.toLowerCase())) {
    db.categories.push({
      id: `cat-${slugify(category)}`,
      name: category,
      slug: slugify(category),
      description: `${category} ornaments collection`,
      image: images[0],
      createdAt: nowIso,
    });
  }

  const variants: ProductVariant[] = [
    {id: `v-${id}-gold`, name: '22K Antique Gold Finish', swatchHex: '#C6A15B'},
  ];

  const newProduct: ProductItem = {
    id,
    slug,
    sku,
    name,
    category,
    craftStyle,
    subtitle,
    description,
    ritualNote,
    price: pricing.price,
    originalPrice: pricing.originalPrice,
    discountPercent: pricing.discountPercent,
    discountLabel: pricing.discountLabel,
    tag:
      typeof input.tag === 'string' && input.tag.trim()
        ? input.tag.trim()
        : isNewArrival
        ? 'New Arrival'
        : undefined,
    image: images[0],
    secondaryImage: images[1] ?? images[0],
    images,
    imageFocus: 'object-center',
    variants,
    specs: [
      {label: 'Category', value: category},
      {label: 'Craftsmanship', value: craftStyle},
      {label: 'Packaging', value: 'Velvet Keepsake Box Included'},
    ],
    rating: 5.0,
    reviewCount: 1,
    stockQuantity,
    inStock: stockQuantity > 0,
    status,
    isNewArrival,
    featured,
    updatedAt: nowIso,
  };

  db.products = [newProduct, ...db.products];
  recordUpdate(
    db,
    'created',
    `Added ${newProduct.name}`,
    `₹${newProduct.price.toLocaleString('en-IN')} · Stock ${stockQuantity} · ${category}`
  );
  saveDb(db);
  return newProduct;
}

export function updateAdminProduct(
  id: string,
  input: ProductMutationInput
): ProductItem {
  const db = getDb();
  const idx = db.products.findIndex((p) => p.id === id);
  if (idx === -1) {
    throw new Error('Product not found.');
  }

  const current = db.products[idx];

  const name =
    typeof input.name === 'string' ? input.name.trim() : current.name;
  if (name.length < 2) {
    throw new Error('Product name must be at least 2 characters.');
  }

  const description =
    typeof input.description === 'string'
      ? input.description.trim()
      : current.description;
  if (description.length < 5) {
    throw new Error('Product description must be at least 5 characters.');
  }

  const category =
    typeof input.category === 'string' && input.category.trim()
      ? input.category.trim()
      : current.category;

  const images =
    input.images !== undefined
      ? sanitizeImageList(input.images)
      : current.images ?? [current.image, current.secondaryImage].filter(Boolean);
  if (images.length === 0) {
    throw new Error('Product must have at least one image.');
  }

  const pricing = computeAuthoritativePricing(
    input.originalPrice !== undefined
      ? input.originalPrice
      : current.originalPrice ?? current.price,
    input.discountPercent !== undefined
      ? input.discountPercent
      : current.discountPercent ?? 0
  );

  const stockRaw =
    input.stockQuantity !== undefined
      ? Number(input.stockQuantity)
      : current.stockQuantity ?? (current.inStock ? 10 : 0);
  if (!Number.isFinite(stockRaw) || stockRaw < 0 || !Number.isInteger(stockRaw)) {
    throw new Error('Stock quantity must be a whole number (0 or greater).');
  }

  const status: 'active' | 'inactive' =
    input.status === 'inactive' || input.status === 'active'
      ? input.status
      : current.status ?? 'active';

  const updated: ProductItem = {
    ...current,
    name,
    subtitle:
      typeof input.subtitle === 'string' && input.subtitle.trim()
        ? input.subtitle.trim()
        : current.subtitle,
    description,
    ritualNote:
      typeof input.ritualNote === 'string' && input.ritualNote.trim()
        ? input.ritualNote.trim()
        : current.ritualNote,
    category,
    craftStyle:
      typeof input.craftStyle === 'string' && input.craftStyle.trim()
        ? input.craftStyle.trim()
        : current.craftStyle,
    price: pricing.price,
    originalPrice: pricing.originalPrice,
    discountPercent: pricing.discountPercent,
    discountLabel: pricing.discountLabel,
    image: images[0],
    secondaryImage: images[1] ?? images[0],
    images,
    stockQuantity: stockRaw,
    inStock: stockRaw > 0,
    status,
    featured:
      input.featured !== undefined ? Boolean(input.featured) : current.featured,
    isNewArrival:
      input.isNewArrival !== undefined
        ? Boolean(input.isNewArrival)
        : current.isNewArrival,
    updatedAt: new Date().toISOString(),
  };

  db.products[idx] = updated;
  recordUpdate(
    db,
    'updated',
    `Updated ${updated.name}`,
    `₹${updated.price.toLocaleString('en-IN')}${
      pricing.discountPercent > 0 ? ` (${pricing.discountPercent}% off)` : ''
    } · Stock ${stockRaw} · ${status}`
  );
  saveDb(db);
  return updated;
}

export function deleteAdminProduct(id: string): {deletedName: string} {
  const db = getDb();
  const target = db.products.find((p) => p.id === id);
  if (!target) {
    throw new Error('Product not found.');
  }

  const removedImages = target.images ?? [target.image, target.secondaryImage];
  db.products = db.products.filter((p) => p.id !== id);

  // Clean up orphaned local upload files
  const stillReferenced = new Set(
    db.products.flatMap((p) => p.images ?? [p.image, p.secondaryImage])
  );
  for (const img of removedImages) {
    if (img && !stillReferenced.has(img)) {
      deleteUploadedProductImage(img);
    }
  }

  recordUpdate(
    db,
    'deleted',
    `Deleted ${target.name}`,
    `Removed from ${target.category} catalog.`
  );
  saveDb(db);
  return {deletedName: target.name};
}

export function createCategory(input: {
  name?: unknown;
  description?: unknown;
  image?: unknown;
}): CategoryRecord {
  const db = getDb();
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length < 2) {
    throw new Error('Category name must be at least 2 characters.');
  }
  if (
    name.toLowerCase() === 'all ornaments' ||
    name.toLowerCase() === 'latest arrivals'
  ) {
    throw new Error('That category name is reserved.');
  }
  if (db.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
    throw new Error(`Category "${name}" already exists.`);
  }

  const category: CategoryRecord = {
    id: `cat-${slugify(name)}-${crypto.randomUUID().slice(0, 4)}`,
    name,
    slug: slugify(name),
    description:
      typeof input.description === 'string' && input.description.trim()
        ? input.description.trim()
        : `Curated ${name} ornaments.`,
    image:
      typeof input.image === 'string' && input.image.trim()
        ? input.image.trim()
        : ASSETS.jewelleryTrousseauSuite,
    createdAt: new Date().toISOString(),
  };

  db.categories.push(category);
  recordUpdate(db, 'category', `Added Category: ${name}`, 'New ornament category created.');
  saveDb(db);
  return category;
}

export function updateCategory(
  id: string,
  input: {name?: unknown; description?: unknown; image?: unknown}
): CategoryRecord {
  const db = getDb();
  const idx = db.categories.findIndex((c) => c.id === id);
  if (idx === -1) {
    throw new Error('Category not found.');
  }
  const prev = db.categories[idx];
  const nextName =
    typeof input.name === 'string' && input.name.trim()
      ? input.name.trim()
      : prev.name;

  if (
    nextName.toLowerCase() !== prev.name.toLowerCase() &&
    db.categories.some((c) => c.id !== id && c.name.toLowerCase() === nextName.toLowerCase())
  ) {
    throw new Error(`Category "${nextName}" already exists.`);
  }

  const updated: CategoryRecord = {
    ...prev,
    name: nextName,
    slug: slugify(nextName),
    description:
      typeof input.description === 'string'
        ? input.description.trim()
        : prev.description,
    image:
      typeof input.image === 'string' && input.image.trim()
        ? input.image.trim()
        : prev.image,
  };

  db.categories[idx] = updated;
  if (nextName !== prev.name) {
    db.products = db.products.map((p) =>
      p.category === prev.name ? {...p, category: nextName} : p
    );
  }

  recordUpdate(
    db,
    'category',
    `Updated Category: ${nextName}`,
    nextName !== prev.name ? `Renamed from ${prev.name}.` : 'Updated category details.'
  );
  saveDb(db);
  return updated;
}

export function deleteCategory(id: string): {deletedName: string} {
  const db = getDb();
  const target = db.categories.find((c) => c.id === id);
  if (!target) {
    throw new Error('Category not found.');
  }
  const assignedCount = db.products.filter(
    (p) => p.category.toLowerCase() === target.name.toLowerCase()
  ).length;
  if (assignedCount > 0) {
    throw new Error(
      `Cannot delete "${target.name}" while ${assignedCount} product(s) use it. Reassign those products first.`
    );
  }
  db.categories = db.categories.filter((c) => c.id !== id);
  recordUpdate(db, 'category', `Deleted Category: ${target.name}`, 'Empty category removed.');
  saveDb(db);
  return {deletedName: target.name};
}

export function validateCartAndComputeTotals(
  rawItems: unknown,
  rawCouponCode?: unknown
): {
  items: VerifiedCartLine[];
  subtotal: number;
  discountAmount: number;
  total: number;
  couponCode: string | null;
  couponLabel: string | null;
} {
  const db = getDb();
  if (!Array.isArray(rawItems)) {
    throw new Error('Cart items payload must be a list.');
  }

  const verifiedItems: VerifiedCartLine[] = [];

  for (const raw of rawItems) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as {productId?: unknown; variantId?: unknown; quantity?: unknown};
    const productId = typeof item.productId === 'string' ? item.productId : '';
    const quantity = Math.floor(Number(item.quantity ?? 0));
    if (!productId || !Number.isFinite(quantity) || quantity < 1) {
      continue;
    }

    const product = db.products.find(
      (p) => p.id === productId && p.status !== 'inactive'
    );
    if (!product) {
      throw new Error('One or more items in your bag are no longer available.');
    }

    const availableStock = product.stockQuantity ?? (product.inStock ? 99 : 0);
    if (!product.inStock || availableStock <= 0) {
      throw new Error(`"${product.name}" is currently out of stock.`);
    }
    if (quantity > availableStock) {
      throw new Error(
        `Only ${availableStock} unit(s) available for "${product.name}".`
      );
    }

    const variantId = typeof item.variantId === 'string' ? item.variantId : '';
    const selectedVariant =
      product.variants.find((v) => v.id === variantId) ?? product.variants[0];
    if (!selectedVariant) {
      throw new Error(`No valid edition found for "${product.name}".`);
    }

    const unitPrice = Math.max(
      1,
      Math.round(product.price + (selectedVariant.priceDelta ?? 0))
    );
    const unitOriginal =
      typeof product.originalPrice === 'number' && product.originalPrice > product.price
        ? Math.round(product.originalPrice + (selectedVariant.priceDelta ?? 0))
        : undefined;

    verifiedItems.push({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: unitPrice,
      originalPrice: unitOriginal,
      discountPercent: product.discountPercent ?? 0,
      image: product.image,
      variantId: selectedVariant.id,
      variantName: selectedVariant.name,
      swatchHex: selectedVariant.swatchHex,
      quantity,
      stockQuantity: availableStock,
    });
  }

  const subtotal = verifiedItems.reduce(
    (sum, line) => sum + line.price * line.quantity,
    0
  );

  let couponCode: string | null = null;
  let couponLabel: string | null = null;
  let discountAmount = 0;

  if (typeof rawCouponCode === 'string' && rawCouponCode.trim()) {
    const normalized = rawCouponCode.trim().toUpperCase();
    const match = SAMPLE_COUPONS[normalized];
    if (match) {
      couponCode = match.code;
      couponLabel = match.label;
      discountAmount = Math.round((subtotal * match.percent) / 100);
    }
  }

  return {
    items: verifiedItems,
    subtotal,
    discountAmount,
    total: Math.max(0, subtotal - discountAmount),
    couponCode,
    couponLabel,
  };
}

export function processCustomerCheckout(input: {
  items: unknown;
  couponCode?: unknown;
  deliveryMethod?: unknown;
  paymentMethod?: unknown;
  customer?: {
    name?: unknown;
    phone?: unknown;
    email?: unknown;
    address?: unknown;
    city?: unknown;
    state?: unknown;
    pincode?: unknown;
    instructions?: unknown;
  };
}) {
  const customer = input.customer ?? {};
  const name = typeof customer.name === 'string' ? customer.name.trim() : '';
  const phone = typeof customer.phone === 'string' ? customer.phone.trim() : '';
  const email = typeof customer.email === 'string' ? customer.email.trim() : '';
  const address =
    typeof customer.address === 'string' ? customer.address.trim() : '';
  const city =
    typeof customer.city === 'string' && customer.city.trim()
      ? customer.city.trim()
      : 'Salem';
  const state =
    typeof customer.state === 'string' && customer.state.trim()
      ? customer.state.trim()
      : 'Tamil Nadu';
  const postalCode =
    typeof customer.pincode === 'string' && customer.pincode.trim()
      ? customer.pincode.trim()
      : '636001';
  const instructions =
    typeof customer.instructions === 'string' && customer.instructions.trim()
      ? customer.instructions.trim()
      : undefined;

  if (!name || !phone || !email || !address) {
    throw new Error('Please complete all required customer and delivery fields.');
  }

  const deliveryMethod: 'courier' | 'pickup' =
    input.deliveryMethod === 'pickup' ? 'pickup' : 'courier';

  const paymentMethod: PaymentMethodCode =
    input.paymentMethod === 'card' || input.paymentMethod === 'cod'
      ? input.paymentMethod
      : 'upi';

  const paymentMethodLabel =
    paymentMethod === 'upi'
      ? 'UPI / QR Payment'
      : paymentMethod === 'card'
      ? 'Credit / Debit Card'
      : 'Pay on Delivery / Showroom Counter';

  const verified = validateCartAndComputeTotals(input.items, input.couponCode);
  if (verified.items.length === 0) {
    throw new Error('Your shopping bag is empty.');
  }

  const db = getDb();
  const nowIso = new Date().toISOString();

  // Build immutable order item snapshots at purchase time
  const itemSnapshots: OrderItemSnapshot[] = [];
  for (const line of verified.items) {
    const product = db.products.find((p) => p.id === line.productId);
    const originalUnitPrice = line.originalPrice ?? line.price;
    const discountAppliedPerUnit = Math.max(0, originalUnitPrice - line.price);
    itemSnapshots.push({
      productId: line.productId,
      productName: line.name,
      productImage: line.image,
      category: product?.category ?? 'Jewellery',
      variantName: line.variantName,
      quantity: line.quantity,
      originalUnitPrice,
      discountAppliedPerUnit,
      finalUnitPrice: line.price,
      subtotal: line.price * line.quantity,
    });

    if (product) {
      const currentStock = product.stockQuantity ?? (product.inStock ? 10 : 0);
      const nextStock = Math.max(0, currentStock - line.quantity);
      product.stockQuantity = nextStock;
      product.inStock = nextStock > 0;
      product.updatedAt = nowIso;
    }
  }

  const totalOriginalAmount = itemSnapshots.reduce(
    (sum, item) => sum + item.originalUnitPrice * item.quantity,
    0
  );
  const productDiscountAmount = itemSnapshots.reduce(
    (sum, item) => sum + item.discountAppliedPerUnit * item.quantity,
    0
  );
  const totalProductAmount = verified.subtotal;
  const couponDiscountAmount = verified.discountAmount;
  const totalDiscount = productDiscountAmount + couponDiscountAmount;
  const shippingCharges = 0;
  const taxAmount = 0;
  const finalOrderAmount = verified.total;

  let orderRef = `VLV-${Math.floor(100000 + Math.random() * 899999)}`;
  while (db.orders.some((o) => o.id === orderRef)) {
    orderRef = `VLV-${Math.floor(100000 + Math.random() * 899999)}`;
  }

  const isPrepaid = paymentMethod === 'upi' || paymentMethod === 'card';
  const txnRef = isPrepaid
    ? `TXN-${crypto.randomUUID().slice(0, 10).toUpperCase()}`
    : null;

  const newOrder: OrderRecord = {
    id: orderRef,
    createdAt: nowIso,
    updatedAt: nowIso,
    orderStatus: 'New Order',
    customer: {
      fullName: name,
      phone,
      email,
    },
    delivery: {
      address,
      city,
      state,
      postalCode,
      instructions,
      method: deliveryMethod,
    },
    items: itemSnapshots,
    payment: {
      method: paymentMethod,
      methodLabel: paymentMethodLabel,
      status: isPrepaid ? 'Paid' : 'Pending',
      transactionId: txnRef,
      amountPaid: isPrepaid ? finalOrderAmount : 0,
      refundAmount: 0,
      verifiedAt: isPrepaid ? nowIso : null,
    },
    summary: {
      totalOriginalAmount,
      totalProductAmount,
      productDiscountAmount,
      couponCode: verified.couponCode,
      couponDiscountAmount,
      totalDiscount,
      shippingCharges,
      taxAmount,
      finalOrderAmount,
    },
  };

  db.orders = [newOrder, ...db.orders];

  db.orderStatusHistory = [
    {
      id: `osh-${crypto.randomUUID().slice(0, 8)}`,
      orderId: orderRef,
      previousStatus: null,
      newStatus: 'New Order',
      updatedAt: nowIso,
      note: 'Order placed via storefront checkout.',
    },
    ...db.orderStatusHistory,
  ];

  db.paymentTransactions = [
    {
      id: `pay-${crypto.randomUUID().slice(0, 8)}`,
      orderId: orderRef,
      transactionRef: txnRef ?? `COD-${orderRef}`,
      method: paymentMethod,
      status: isPrepaid ? 'Paid' : 'Pending',
      amount: finalOrderAmount,
      createdAt: nowIso,
    },
    ...db.paymentTransactions,
  ];

  const itemCount = verified.items.reduce((sum, i) => sum + i.quantity, 0);

  recordUpdate(
    db,
    'stock',
    `Order ${orderRef} Placed`,
    `${itemCount} piece(s) · ₹${finalOrderAmount.toLocaleString('en-IN')} · ${
      isPrepaid ? 'Paid' : 'Pending Payment'
    }`
  );
  saveDb(db);

  return {
    orderRef,
    subtotal: verified.subtotal,
    discountAmount: verified.discountAmount,
    total: verified.total,
    paymentStatus: newOrder.payment.status,
    transactionId: txnRef,
    itemCount,
    items: verified.items,
  };
}
