import {normalizeSupabaseError, requireSupabaseClient} from '../lib/supabase';
import type {DbProfile} from '../types/database.types';
import type {
  AnalyticsDatePreset,
  BestSellingProductStat,
  OrderRecord,
  PaymentMethodCode,
  SalesAnalyticsBucket,
  SalesAnalyticsResponse,
  SalesTransactionRow,
  StructuredReportResponse,
  StructuredReportTransactionRow,
} from '../types';
import {adminFetchAllOrdersSupabase} from './orderService';

export interface AdminCustomerSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  joinedAt: string;
}

export async function adminFetchCustomersDirectory(
  searchQuery = ''
): Promise<AdminCustomerSummary[]> {
  const client = requireSupabaseClient();

  const [{data: profiles, error: pErr}, {data: orders}] = await Promise.all([
    client
      .from('profiles')
      .select('*')
      .eq('role', 'customer')
      .order('created_at', {ascending: false}),
    client
      .from('orders')
      .select('user_id, total_amount, payment_status, created_at'),
  ]);

  if (pErr) {
    throw new Error(normalizeSupabaseError(pErr, 'Unable to load customer records.'));
  }

  const orderStatsByUser = new Map<
    string,
    {count: number; spent: number; lastAt: string | null}
  >();

  for (const o of (orders as {
    user_id: string | null;
    total_amount: number;
    payment_status: string;
    created_at: string;
  }[]) ?? []) {
    if (!o.user_id) continue;
    const prev = orderStatsByUser.get(o.user_id) ?? {
      count: 0,
      spent: 0,
      lastAt: null,
    };
    const isCollected =
      o.payment_status === 'Paid' || o.payment_status === 'Partially Refunded';
    orderStatsByUser.set(o.user_id, {
      count: prev.count + 1,
      spent: prev.spent + (isCollected ? Number(o.total_amount ?? 0) : 0),
      lastAt:
        !prev.lastAt || o.created_at > prev.lastAt ? o.created_at : prev.lastAt,
    });
  }

  const q = searchQuery.trim().toLowerCase();
  return ((profiles as DbProfile[]) ?? [])
    .map((p) => {
      const st = orderStatsByUser.get(p.id);
      return {
        id: p.id,
        fullName: p.full_name || 'Guest / New Customer',
        email: p.email,
        phone: p.phone ?? '',
        city: p.city ?? 'Salem',
        state: p.state ?? 'Tamil Nadu',
        orderCount: st?.count ?? 0,
        totalSpent: st?.spent ?? 0,
        lastOrderAt: st?.lastAt ?? null,
        joinedAt: p.created_at,
      };
    })
    .filter(
      (c) =>
        !q ||
        c.fullName.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q)
    );
}

function toIstDateKey(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

function resolveAnalyticsRange(
  preset: AnalyticsDatePreset,
  customStart?: string,
  customEnd?: string
): {startDate: string; endDate: string} {
  const todayIst = toIstDateKey(new Date().toISOString());
  const [y, m, d] = todayIst.split('-').map(Number);
  const nowRef = new Date(Date.UTC(y, m - 1, d));

  const shiftDays = (days: number) => {
    const dt = new Date(nowRef.getTime() + days * 86400000);
    return dt.toISOString().slice(0, 10);
  };

  switch (preset) {
    case 'today':
      return {startDate: todayIst, endDate: todayIst};
    case 'yesterday': {
      const yest = shiftDays(-1);
      return {startDate: yest, endDate: yest};
    }
    case 'last7':
      return {startDate: shiftDays(-6), endDate: todayIst};
    case 'last30':
      return {startDate: shiftDays(-29), endDate: todayIst};
    case 'thisMonth':
      return {startDate: `${y}-${String(m).padStart(2, '0')}-01`, endDate: todayIst};
    case 'prevMonth': {
      const pm = m === 1 ? 12 : m - 1;
      const py = m === 1 ? y - 1 : y;
      const lastDay = new Date(Date.UTC(py, pm, 0)).getUTCDate();
      return {
        startDate: `${py}-${String(pm).padStart(2, '0')}-01`,
        endDate: `${py}-${String(pm).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
      };
    }
    case 'last3Months':
      return {startDate: shiftDays(-89), endDate: todayIst};
    case 'last6Months':
      return {startDate: shiftDays(-179), endDate: todayIst};
    case 'last12Months':
      return {startDate: shiftDays(-364), endDate: todayIst};
    case 'thisYear':
      return {startDate: `${y}-01-01`, endDate: `${y}-12-31`};
    case 'prevYear':
      return {startDate: `${y - 1}-01-01`, endDate: `${y - 1}-12-31`};
    case 'custom':
      return {
        startDate: customStart || shiftDays(-29),
        endDate: customEnd || todayIst,
      };
    default:
      return {startDate: shiftDays(-29), endDate: todayIst};
  }
}

function computeOrderFinancialMetrics(orders: OrderRecord[]) {
  let grossSales = 0;
  let collectedSales = 0;
  let totalDiscountsGiven = 0;
  let totalRefunds = 0;
  let totalProductsSold = 0;
  let paidOrders = 0;

  const productMap = new Map<string, BestSellingProductStat>();
  const pmMap = new Map<
    PaymentMethodCode,
    {
      method: PaymentMethodCode;
      label: string;
      orderCount: number;
      collectedAmount: number;
      refundAmount: number;
      netAmount: number;
    }
  >();

  const transactions: SalesTransactionRow[] = [];

  for (const o of orders) {
    const isCollected =
      o.payment.status === 'Paid' ||
      o.payment.status === 'Partially Refunded' ||
      o.payment.status === 'Refunded';
    const amtPaid = isCollected ? o.payment.amountPaid || o.summary.finalOrderAmount : 0;
    const refundAmt = o.payment.refundAmount || 0;
    const netAmt = Math.max(0, amtPaid - refundAmt);

    if (isCollected && o.payment.status !== 'Refunded') {
      paidOrders += 1;
    }

    grossSales += o.summary.finalOrderAmount;
    collectedSales += amtPaid;
    totalDiscountsGiven += o.summary.totalDiscount;
    totalRefunds += refundAmt;

    const pmPrev = pmMap.get(o.payment.method) ?? {
      method: o.payment.method,
      label: o.payment.methodLabel || o.payment.method.toUpperCase(),
      orderCount: 0,
      collectedAmount: 0,
      refundAmount: 0,
      netAmount: 0,
    };
    pmPrev.orderCount += 1;
    pmPrev.collectedAmount += amtPaid;
    pmPrev.refundAmount += refundAmt;
    pmPrev.netAmount += netAmt;
    pmMap.set(o.payment.method, pmPrev);

    for (const item of o.items) {
      totalProductsSold += item.quantity;
      const existing = productMap.get(item.productId) ?? {
        productId: item.productId,
        productName: item.productName,
        productImage: item.productImage,
        category: item.category || 'Bridal Jewellery',
        quantitySold: 0,
        totalSalesAmount: 0,
        totalDiscounts: 0,
      };
      existing.quantitySold += item.quantity;
      existing.totalSalesAmount += item.subtotal;
      existing.totalDiscounts += item.discountAppliedPerUnit * item.quantity;
      productMap.set(item.productId, existing);
    }

    transactions.push({
      orderId: o.id,
      orderDate: o.createdAt,
      customerName: o.customer.fullName,
      paymentMethod: o.payment.method,
      paymentMethodLabel: o.payment.methodLabel,
      paymentStatus: o.payment.status,
      grossAmount: o.summary.finalOrderAmount,
      discount: o.summary.totalDiscount,
      refund: refundAmt,
      netAmount: netAmt,
    });
  }

  const netRevenue = Math.max(0, collectedSales - totalRefunds);
  const averageOrderValue =
    paidOrders > 0 ? Math.round(netRevenue / paidOrders) : 0;

  return {
    overview: {
      totalRevenue: collectedSales,
      grossSales,
      totalOrders: orders.length,
      paidOrders,
      totalProductsSold,
      averageOrderValue,
      totalDiscountsGiven,
      totalRefunds,
      netRevenue,
    },
    paymentMethodBreakdown: Array.from(pmMap.values()),
    bestSellingProducts: Array.from(productMap.values())
      .sort((a, b) => b.totalSalesAmount - a.totalSalesAmount)
      .slice(0, 12),
    transactions,
  };
}

function buildBuckets(
  orders: OrderRecord[],
  keyFn: (o: OrderRecord) => {key: string; label: string}
): SalesAnalyticsBucket[] {
  const map = new Map<string, SalesAnalyticsBucket>();
  for (const o of orders) {
    const {key, label} = keyFn(o);
    const bucket = map.get(key) ?? {
      key,
      label,
      orders: 0,
      productsSold: 0,
      grossSales: 0,
      discounts: 0,
      collectedSales: 0,
      refunds: 0,
      netRevenue: 0,
    };
    const isCollected =
      o.payment.status === 'Paid' ||
      o.payment.status === 'Partially Refunded' ||
      o.payment.status === 'Refunded';
    const paid = isCollected ? o.payment.amountPaid || o.summary.finalOrderAmount : 0;
    const refund = o.payment.refundAmount || 0;

    bucket.orders += 1;
    bucket.productsSold += o.items.reduce((sum, it) => sum + it.quantity, 0);
    bucket.grossSales += o.summary.finalOrderAmount;
    bucket.discounts += o.summary.totalDiscount;
    bucket.collectedSales += paid;
    bucket.refunds += refund;
    bucket.netRevenue += Math.max(0, paid - refund);
    map.set(key, bucket);
  }
  return Array.from(map.values()).sort((a, b) => a.key.localeCompare(b.key));
}

export async function adminGetAnalyticsSupabase(
  preset: AnalyticsDatePreset,
  customStart?: string,
  customEnd?: string
): Promise<SalesAnalyticsResponse> {
  const allOrders = await adminFetchAllOrdersSupabase();
  const {startDate, endDate} = resolveAnalyticsRange(preset, customStart, customEnd);
  const filtered = allOrders.filter((o) => {
    const d = toIstDateKey(o.createdAt);
    return d >= startDate && d <= endDate;
  });

  const computed = computeOrderFinancialMetrics(filtered);
  const dailySeries = buildBuckets(filtered, (o) => {
    const key = toIstDateKey(o.createdAt);
    return {key, label: key};
  });
  const monthlySeries = buildBuckets(filtered, (o) => {
    const d = toIstDateKey(o.createdAt);
    return {key: d.slice(0, 7), label: d.slice(0, 7)};
  });
  const yearlySeries = buildBuckets(filtered, (o) => {
    const d = toIstDateKey(o.createdAt);
    return {key: d.slice(0, 4), label: d.slice(0, 4)};
  });
  const past12Months = buildBuckets(allOrders, (o) => {
    const d = toIstDateKey(o.createdAt);
    return {key: d.slice(0, 7), label: d.slice(0, 7)};
  }).slice(-12);

  return {
    isDemo: false,
    timezone: 'Asia/Kolkata',
    preset,
    startDate,
    endDate,
    overview: computed.overview,
    comparison: null,
    dailySeries,
    monthlySeries,
    yearlySeries,
    past12Months,
    paymentMethodBreakdown: computed.paymentMethodBreakdown,
    bestSellingProducts: computed.bestSellingProducts,
    transactions: computed.transactions,
  };
}

export async function adminSearchReceiptsSupabase(
  queryText: string
): Promise<OrderRecord[]> {
  const allOrders = await adminFetchAllOrdersSupabase();
  const q = queryText.trim().toLowerCase();
  if (!q) return allOrders.slice(0, 25);
  return allOrders
    .filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customer.fullName.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q)
    )
    .slice(0, 25);
}

export async function adminGetStructuredReportSupabase(params: {
  type: 'daily' | 'monthly' | 'yearly' | 'custom';
  date?: string;
  month?: number;
  year?: number;
  startDate?: string;
  endDate?: string;
}): Promise<StructuredReportResponse> {
  const allOrders = await adminFetchAllOrdersSupabase();
  const todayIst = toIstDateKey(new Date().toISOString());

  let startDate = todayIst;
  let endDate = todayIst;
  let periodTitle = todayIst;
  let fileKey = todayIst;

  if (params.type === 'daily') {
    startDate = params.date || todayIst;
    endDate = startDate;
    periodTitle = `Daily Report · ${startDate}`;
    fileKey = `daily-${startDate}`;
  } else if (params.type === 'monthly') {
    const y = params.year || Number(todayIst.slice(0, 4));
    const m = params.month || Number(todayIst.slice(5, 7));
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    startDate = `${y}-${String(m).padStart(2, '0')}-01`;
    endDate = `${y}-${String(m).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    periodTitle = `Monthly Report · ${y}-${String(m).padStart(2, '0')}`;
    fileKey = `monthly-${y}-${String(m).padStart(2, '0')}`;
  } else if (params.type === 'yearly') {
    const y = params.year || Number(todayIst.slice(0, 4));
    startDate = `${y}-01-01`;
    endDate = `${y}-12-31`;
    periodTitle = `Yearly Report · ${y}`;
    fileKey = `yearly-${y}`;
  } else {
    startDate = params.startDate || todayIst;
    endDate = params.endDate || todayIst;
    periodTitle = `Custom Report · ${startDate} to ${endDate}`;
    fileKey = `custom-${startDate}-to-${endDate}`;
  }

  const filtered = allOrders.filter((o) => {
    const d = toIstDateKey(o.createdAt);
    return d >= startDate && d <= endDate;
  });

  const computed = computeOrderFinancialMetrics(filtered);
  const dailyBreakdown = buildBuckets(filtered, (o) => {
    const key = toIstDateKey(o.createdAt);
    return {key, label: key};
  });
  const monthlyBreakdown = buildBuckets(filtered, (o) => {
    const d = toIstDateKey(o.createdAt);
    return {key: d.slice(0, 7), label: d.slice(0, 7)};
  });

  const highest =
    monthlyBreakdown.length > 0
      ? [...monthlyBreakdown].sort((a, b) => b.netRevenue - a.netRevenue)[0]
      : null;

  const transactions: StructuredReportTransactionRow[] = computed.transactions.map(
    (t) => ({
      ...t,
      orderAmount: t.grossAmount,
      collectedAmount:
        t.paymentStatus === 'Paid' || t.paymentStatus === 'Partially Refunded'
          ? t.netAmount + t.refund
          : 0,
      outstandingAmount:
        t.paymentStatus === 'Paid' || t.paymentStatus === 'Refunded'
          ? 0
          : t.grossAmount,
    })
  );

  return {
    isDemo: false,
    reportType: params.type,
    periodTitle,
    fileKey,
    generatedAt: new Date().toISOString(),
    timezone: 'Asia/Kolkata',
    startDate,
    endDate,
    overview: {
      ...computed.overview,
      averageMonthlyRevenue:
        monthlyBreakdown.length > 0
          ? Math.round(computed.overview.netRevenue / monthlyBreakdown.length)
          : computed.overview.netRevenue,
      highestRevenueMonth: highest
        ? {
            label: highest.label,
            netRevenue: highest.netRevenue,
            orders: highest.orders,
          }
        : null,
    },
    dailyBreakdown,
    monthlyBreakdown,
    paymentMethodBreakdown: computed.paymentMethodBreakdown,
    bestSellingProducts: computed.bestSellingProducts,
    transactions,
  };
}
