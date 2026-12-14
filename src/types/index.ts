export type ProductCategory = string;

export type ShopCategoryTab = string;

export type ProductCraftStyle = string;

export interface ProductVariant {
  id: string;
  name: string;
  swatchHex: string;
  priceDelta?: number;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductItem {
  id: string;
  slug: string;
  sku?: string;
  name: string;
  category: ProductCategory;
  craftStyle: ProductCraftStyle;
  subtitle: string;
  description: string;
  ritualNote: string;
  price: number;
  originalPrice?: number;
  discountPercent?: number;
  discountLabel?: string;
  tag?: string;
  image: string;
  secondaryImage: string;
  images?: string[];
  imageFocus?: string;
  variants: ProductVariant[];
  specs?: ProductSpec[];
  rating?: number;
  reviewCount?: number;
  stockQuantity?: number;
  inStock: boolean;
  status?: 'active' | 'inactive';
  isNewArrival?: boolean;
  featured?: boolean;
  updatedAt?: string;
}

export interface CategoryRecord {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  createdAt?: string;
}

export interface ProductUpdateLog {
  id: string;
  action: 'created' | 'updated' | 'deleted' | 'stock' | 'category';
  title: string;
  details: string;
  timestamp: string;
}

export interface ComboCartIncludedItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  slug: string;
}

export interface CartItem {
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
  itemType?: 'product' | 'combo';
  comboId?: string;
  comboItems?: ComboCartIncludedItem[];
  comboDiscountLabel?: string;
  comboSavingsPerUnit?: number;
}

export type ComboDiscountType = 'percentage' | 'fixed';

export interface ComboProductEntry {
  productId: string;
  quantity: number;
}

export interface ComboOffer {
  id: string;
  name: string;
  description: string;
  image: string;
  items: ComboProductEntry[];
  discountType: ComboDiscountType;
  discountValue: number;
  startDate: string; // YYYY-MM-DD (Asia/Kolkata)
  expiryDate: string; // YYYY-MM-DD (Asia/Kolkata)
  stockQuantity?: number;
  active: boolean;
  isSample?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type OrderStatus =
  | 'New Order'
  | 'Confirmed'
  | 'Processing'
  | 'Packed'
  | 'Shipped'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Return Requested'
  | 'Returned'
  | 'Refunded';

export type PaymentMethodCode = 'upi' | 'card' | 'cod' | 'cash' | 'online';

export type PaymentStatus =
  | 'Paid'
  | 'Pending'
  | 'Failed'
  | 'Refunded'
  | 'Partially Refunded';

export interface OrderItemSnapshot {
  productId: string;
  productName: string;
  productImage: string;
  category: string;
  variantName?: string;
  quantity: number;
  originalUnitPrice: number;
  discountAppliedPerUnit: number;
  finalUnitPrice: number;
  subtotal: number;
}

export interface OrderCustomerInfo {
  fullName: string;
  phone: string;
  email: string;
}

export interface OrderDeliveryInfo {
  address: string;
  city: string;
  state: string;
  postalCode: string;
  instructions?: string;
  method: 'courier' | 'pickup';
}

export interface OrderPaymentInfo {
  method: PaymentMethodCode;
  methodLabel: string;
  status: PaymentStatus;
  transactionId: string | null;
  amountPaid: number;
  refundAmount: number;
  verifiedAt: string | null;
}

export interface OrderSummaryInfo {
  totalOriginalAmount: number;
  totalProductAmount: number;
  productDiscountAmount: number;
  couponCode: string | null;
  couponDiscountAmount: number;
  totalDiscount: number;
  shippingCharges: number;
  taxAmount: number;
  finalOrderAmount: number;
}

export type FulfillmentStageKey =
  | 'payment_received'
  | 'order_packed'
  | 'order_dispatched'
  | 'order_delivered';

export interface StageNotificationRecord {
  statusName: string;
  completedAt: string | null;
  whatsappClickedAt: string | null;
  whatsappClickCount: number;
  adminConfirmedSentAt: string | null;
  lastPhoneUsed: string | null;
}

export interface OrderFulfillmentInfo {
  paymentReceivedAt: string | null;
  packedAt: string | null;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  trackingNumber?: string | null;
  courierName?: string | null;
  receiptNumber?: string | null;
  receiptGeneratedAt?: string | null;
  notifications: Record<FulfillmentStageKey, StageNotificationRecord>;
}

export interface OrderRecord {
  id: string;
  isDemo?: boolean;
  createdAt: string;
  updatedAt: string;
  orderStatus: OrderStatus;
  customer: OrderCustomerInfo;
  delivery: OrderDeliveryInfo;
  items: OrderItemSnapshot[];
  payment: OrderPaymentInfo;
  summary: OrderSummaryInfo;
  fulfillment?: OrderFulfillmentInfo;
}

export interface OrderStatusHistoryRecord {
  id: string;
  orderId: string;
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  updatedAt: string;
  note?: string;
}

export interface PaymentTransactionRecord {
  id: string;
  isDemo?: boolean;
  orderId: string;
  transactionRef: string;
  method: PaymentMethodCode;
  status: 'Paid' | 'Pending' | 'Failed';
  amount: number;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  isDemo?: boolean;
  orderId: string;
  transactionRef: string;
  amount: number;
  reason: string;
  processedAt: string;
}

export interface OrderOverviewCounts {
  totalOrders: number;
  newOrders: number;
  pendingOrders: number;
  confirmedOrders: number;
  shippedOrders: number;
  deliveredOrders: number;
  cancelledOrders: number;
  returnedOrders: number;
}

export type AnalyticsDatePreset =
  | 'today'
  | 'yesterday'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'prevMonth'
  | 'last3Months'
  | 'last6Months'
  | 'last12Months'
  | 'thisYear'
  | 'prevYear'
  | 'custom';

export interface SalesAnalyticsBucket {
  key: string;
  label: string;
  orders: number;
  productsSold: number;
  grossSales: number;
  discounts: number;
  collectedSales: number;
  refunds: number;
  netRevenue: number;
}

export interface BestSellingProductStat {
  productId: string;
  productName: string;
  productImage: string;
  category: string;
  quantitySold: number;
  totalSalesAmount: number;
  totalDiscounts: number;
}

export interface SalesTransactionRow {
  orderId: string;
  orderDate: string;
  customerName: string;
  paymentMethod: PaymentMethodCode;
  paymentMethodLabel: string;
  paymentStatus: PaymentStatus;
  grossAmount: number;
  discount: number;
  refund: number;
  netAmount: number;
}

export interface SalesAnalyticsResponse {
  isDemo?: boolean;
  timezone: string;
  preset: AnalyticsDatePreset;
  startDate: string;
  endDate: string;
  overview: {
    totalRevenue: number;
    grossSales: number;
    totalOrders: number;
    paidOrders: number;
    totalProductsSold: number;
    averageOrderValue: number;
    totalDiscountsGiven: number;
    totalRefunds: number;
    netRevenue: number;
  };
  comparison?: {
    previousStartDate: string;
    previousEndDate: string;
    previousNetRevenue: number;
    previousOrders: number;
    netRevenueChangePct: number | null;
    ordersChangePct: number | null;
  } | null;
  dailySeries: SalesAnalyticsBucket[];
  monthlySeries: SalesAnalyticsBucket[];
  yearlySeries: SalesAnalyticsBucket[];
  past12Months: SalesAnalyticsBucket[];
  paymentMethodBreakdown: {
    method: PaymentMethodCode;
    label: string;
    orderCount: number;
    collectedAmount: number;
    refundAmount: number;
    netAmount: number;
  }[];
  bestSellingProducts: BestSellingProductStat[];
  transactions: SalesTransactionRow[];
}

export type ReportType = 'receipt' | 'daily' | 'monthly' | 'yearly' | 'custom';

export interface StructuredReportTransactionRow extends SalesTransactionRow {
  orderAmount: number;
  collectedAmount: number;
  outstandingAmount: number;
}

export interface StructuredReportResponse {
  isDemo?: boolean;
  reportType: 'daily' | 'monthly' | 'yearly' | 'custom';
  periodTitle: string;
  fileKey: string;
  generatedAt: string;
  timezone: string;
  startDate: string;
  endDate: string;
  overview: SalesAnalyticsResponse['overview'] & {
    averageMonthlyRevenue: number;
    highestRevenueMonth: {
      label: string;
      netRevenue: number;
      orders: number;
    } | null;
  };
  dailyBreakdown: SalesAnalyticsBucket[];
  monthlyBreakdown: SalesAnalyticsBucket[];
  paymentMethodBreakdown: SalesAnalyticsResponse['paymentMethodBreakdown'];
  bestSellingProducts: BestSellingProductStat[];
  transactions: StructuredReportTransactionRow[];
}

export type GalleryCategory =
  | 'Bridal Ornaments'
  | 'Traditional'
  | 'Bangles & Rings'
  | 'Earrings & Necklaces';

export interface GalleryItem {
  id: string;
  title: string;
  category: GalleryCategory;
  caption: string;
  lookNotes: string;
  image: string;
  imageFocus?: string;
  shopTo?: string;
}

export interface SignatureCollectionCard {
  id: string;
  title: string;
  eyebrow: string;
  tagline: string;
  startingPriceLabel: string;
  image: string;
  imageFocus?: string;
  to: string;
}

export interface TestimonialItem {
  id: string;
  clientName: string;
  occasion: string;
  location: string;
  collectionName: string;
  quote: string;
}
