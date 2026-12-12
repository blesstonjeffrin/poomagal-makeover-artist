import type {
  ComboCartIncludedItem,
  ComboDiscountType,
  ComboOffer,
  ProductItem,
} from '../types';

export function getTodayISTYMD(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export interface ComboCalculatedPricing {
  resolvedItems: ComboCartIncludedItem[];
  missingProductIds: string[];
  allProductsAvailable: boolean;
  totalPieceCount: number;
  individualTotal: number;
  discountAmount: number;
  discountPercentEffective: number;
  discountBadgeLabel: string;
  finalPrice: number;
  isDateActive: boolean;
  isExpired: boolean;
  isScheduled: boolean;
  inStock: boolean;
  isPurchasable: boolean;
  statusLabel: 'Active' | 'Inactive' | 'Scheduled' | 'Expired' | 'Out of Stock';
}

export function computeRawComboNumbers(
  individualTotal: number,
  discountType: ComboDiscountType,
  rawDiscountValue: number
): {
  discountAmount: number;
  finalPrice: number;
  discountPercentEffective: number;
  discountBadgeLabel: string;
} {
  const safeTotal = Math.max(0, Math.round(individualTotal));
  if (safeTotal <= 0) {
    return {
      discountAmount: 0,
      finalPrice: 0,
      discountPercentEffective: 0,
      discountBadgeLabel: '0% OFF',
    };
  }

  let discountAmount = 0;
  if (discountType === 'percentage') {
    const clampedPct = Math.min(90, Math.max(0, Number(rawDiscountValue) || 0));
    discountAmount = Math.round((safeTotal * clampedPct) / 100);
  } else {
    const safeFixed = Math.max(0, Math.round(Number(rawDiscountValue) || 0));
    discountAmount = Math.min(safeTotal - 1, safeFixed);
  }

  discountAmount = Math.max(0, Math.min(safeTotal - 1, discountAmount));
  const finalPrice = Math.max(1, safeTotal - discountAmount);
  const discountPercentEffective =
    safeTotal > 0 ? Math.round((discountAmount / safeTotal) * 100) : 0;

  const discountBadgeLabel =
    discountType === 'percentage'
      ? `${Math.min(90, Math.max(0, Math.round(Number(rawDiscountValue) || 0)))}% OFF`
      : `Save ₹${discountAmount.toLocaleString('en-IN')}`;

  return {
    discountAmount,
    finalPrice,
    discountPercentEffective,
    discountBadgeLabel,
  };
}

export function calculateComboPricing(
  combo: ComboOffer,
  products: ProductItem[],
  referenceDateYMD = getTodayISTYMD()
): ComboCalculatedPricing {
  const byId = new Map(products.map((p) => [p.id, p]));
  const resolvedItems: ComboCartIncludedItem[] = [];
  const missingProductIds: string[] = [];
  let allProductsAvailable = true;
  let totalPieceCount = 0;
  let individualTotal = 0;

  for (const entry of combo.items) {
    const qty = Math.max(1, Math.floor(entry.quantity || 1));
    const product = byId.get(entry.productId);
    if (!product) {
      missingProductIds.push(entry.productId);
      allProductsAvailable = false;
      continue;
    }
    if (product.status === 'inactive' || !product.inStock) {
      allProductsAvailable = false;
    }
    resolvedItems.push({
      productId: product.id,
      name: product.name,
      image: product.image,
      price: product.price,
      quantity: qty,
      slug: product.slug,
    });
    totalPieceCount += qty;
    individualTotal += product.price * qty;
  }

  const {
    discountAmount,
    finalPrice,
    discountPercentEffective,
    discountBadgeLabel,
  } = computeRawComboNumbers(
    individualTotal,
    combo.discountType,
    combo.discountValue
  );

  const isExpired = Boolean(combo.expiryDate && referenceDateYMD > combo.expiryDate);
  const isScheduled = Boolean(
    combo.startDate && referenceDateYMD < combo.startDate
  );
  const isDateActive = !isExpired && !isScheduled;

  const comboStock =
    typeof combo.stockQuantity === 'number' ? combo.stockQuantity : 20;
  const inStock = comboStock > 0 && allProductsAvailable && resolvedItems.length > 0;

  let statusLabel: ComboCalculatedPricing['statusLabel'] = 'Active';
  if (!combo.active) {
    statusLabel = 'Inactive';
  } else if (isExpired) {
    statusLabel = 'Expired';
  } else if (isScheduled) {
    statusLabel = 'Scheduled';
  } else if (!inStock) {
    statusLabel = 'Out of Stock';
  }

  const isPurchasable =
    Boolean(combo.active) &&
    isDateActive &&
    inStock &&
    resolvedItems.length > 0 &&
    finalPrice > 0;

  return {
    resolvedItems,
    missingProductIds,
    allProductsAvailable,
    totalPieceCount,
    individualTotal,
    discountAmount,
    discountPercentEffective,
    discountBadgeLabel,
    finalPrice,
    isDateActive,
    isExpired,
    isScheduled,
    inStock,
    isPurchasable,
    statusLabel,
  };
}
