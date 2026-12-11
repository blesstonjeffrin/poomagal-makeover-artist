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
} from '../src/types';
import {getDb} from './store';
import {getDemoDb} from './demoData';

function buildPaymentMethodBreakdown(
  collectedOrders: OrderRecord[],
  isDemo: boolean
) {
  const methodMeta: {code: PaymentMethodCode; label: string}[] = isDemo
    ? [
        {code: 'upi', label: 'UPI'},
        {code: 'card', label: 'Card'},
        {code: 'cash', label: 'Cash'},
        {code: 'online', label: 'Online Payment'},
      ]
    : [
        {code: 'upi', label: 'UPI / QR Payment'},
        {code: 'card', label: 'Credit / Debit Card'},
        {code: 'cod', label: 'Pay on Delivery / Counter'},
      ];

  return methodMeta.map((m) => {
    const matching = collectedOrders.filter((o) => o.payment.method === m.code);
    const collectedAmount = matching.reduce(
      (sum, o) => sum + o.payment.amountPaid,
      0
    );
    const refundAmount = matching.reduce(
      (sum, o) => sum + o.payment.refundAmount,
      0
    );
    return {
      method: m.code,
      label: m.label,
      orderCount: matching.length,
      collectedAmount,
      refundAmount,
      netAmount: collectedAmount - refundAmount,
    };
  });
}

const TIMEZONE = 'Asia/Kolkata';

const MONTH_SHORT_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTH_FULL_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatDateKeyIST(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function parseYMD(ymd: string): {year: number; month: number; day: number} {
  const [y, m, d] = ymd.split('-').map((n) => Number(n));
  return {year: y, month: m, day: d};
}

function formatYMD(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(
    2,
    '0'
  )}-${String(day).padStart(2, '0')}`;
}

function addDaysYMD(ymd: string, deltaDays: number): string {
  const {year, month, day} = parseYMD(ymd);
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return formatYMD(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addMonthsYM(
  year: number,
  month: number,
  deltaMonths: number
): {year: number; month: number} {
  const dt = new Date(Date.UTC(year, month - 1 + deltaMonths, 1));
  return {year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1};
}

export function resolveDateRange(
  preset: AnalyticsDatePreset,
  customStart?: string,
  customEnd?: string
): {preset: AnalyticsDatePreset; startDate: string; endDate: string} {
  const todayYmd = formatDateKeyIST(new Date());
  const {year: curYear, month: curMonth} = parseYMD(todayYmd);

  switch (preset) {
    case 'today':
      return {preset, startDate: todayYmd, endDate: todayYmd};
    case 'yesterday': {
      const yest = addDaysYMD(todayYmd, -1);
      return {preset, startDate: yest, endDate: yest};
    }
    case 'last7':
      return {
        preset,
        startDate: addDaysYMD(todayYmd, -6),
        endDate: todayYmd,
      };
    case 'last30':
      return {
        preset,
        startDate: addDaysYMD(todayYmd, -29),
        endDate: todayYmd,
      };
    case 'thisMonth':
      return {
        preset,
        startDate: formatYMD(curYear, curMonth, 1),
        endDate: todayYmd,
      };
    case 'prevMonth': {
      const prev = addMonthsYM(curYear, curMonth, -1);
      return {
        preset,
        startDate: formatYMD(prev.year, prev.month, 1),
        endDate: formatYMD(prev.year, prev.month, daysInMonth(prev.year, prev.month)),
      };
    }
    case 'last3Months': {
      const startYM = addMonthsYM(curYear, curMonth, -2);
      return {
        preset,
        startDate: formatYMD(startYM.year, startYM.month, 1),
        endDate: todayYmd,
      };
    }
    case 'last6Months': {
      const startYM = addMonthsYM(curYear, curMonth, -5);
      return {
        preset,
        startDate: formatYMD(startYM.year, startYM.month, 1),
        endDate: todayYmd,
      };
    }
    case 'last12Months': {
      const startYM = addMonthsYM(curYear, curMonth, -11);
      return {
        preset,
        startDate: formatYMD(startYM.year, startYM.month, 1),
        endDate: todayYmd,
      };
    }
    case 'thisYear':
      return {
        preset,
        startDate: formatYMD(curYear, 1, 1),
        endDate: todayYmd,
      };
    case 'prevYear':
      return {
        preset,
        startDate: formatYMD(curYear - 1, 1, 1),
        endDate: formatYMD(curYear - 1, 12, 31),
      };
    case 'custom': {
      const isValidYMD = (s?: string) =>
        Boolean(s && /^\d{4}-\d{2}-\d{2}$/.test(s));
      const start = isValidYMD(customStart) ? (customStart as string) : addDaysYMD(todayYmd, -29);
      const end = isValidYMD(customEnd) ? (customEnd as string) : todayYmd;
      return start <= end
        ? {preset: 'custom', startDate: start, endDate: end}
        : {preset: 'custom', startDate: end, endDate: start};
    }
    default:
      return {
        preset: 'last30',
        startDate: addDaysYMD(todayYmd, -29),
        endDate: todayYmd,
      };
  }
}

function isOrderCollected(order: OrderRecord, paidOrderIds: Set<string>): boolean {
  if (order.payment.status === 'Pending' || order.payment.status === 'Failed') {
    return false;
  }
  if (order.payment.amountPaid <= 0) {
    return false;
  }
  // Ensure transaction exists in verified paymentTransactions (no duplicate/unverified count)
  return paidOrderIds.has(order.id);
}

function createEmptyBucket(key: string, label: string): SalesAnalyticsBucket {
  return {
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
}

function addOrderToBucket(bucket: SalesAnalyticsBucket, order: OrderRecord): void {
  const qty = order.items.reduce((sum, i) => sum + i.quantity, 0);
  bucket.orders += 1;
  bucket.productsSold += qty;
  bucket.grossSales += order.summary.totalOriginalAmount;
  bucket.discounts += order.summary.totalDiscount;
  bucket.collectedSales += order.payment.amountPaid;
  bucket.refunds += order.payment.refundAmount;
  bucket.netRevenue = bucket.collectedSales - bucket.refunds;
}

export function getSalesAnalytics(input: {
  preset?: string;
  startDate?: string;
  endDate?: string;
  demo?: boolean;
}): SalesAnalyticsResponse {
  const isDemo = Boolean(input.demo);
  const db = isDemo ? getDemoDb() : getDb();

  const validPresets: AnalyticsDatePreset[] = [
    'today',
    'yesterday',
    'last7',
    'last30',
    'thisMonth',
    'prevMonth',
    'last3Months',
    'last6Months',
    'last12Months',
    'thisYear',
    'prevYear',
    'custom',
  ];

  const chosenPreset: AnalyticsDatePreset = validPresets.includes(
    input.preset as AnalyticsDatePreset
  )
    ? (input.preset as AnalyticsDatePreset)
    : 'last12Months';

  const range = resolveDateRange(chosenPreset, input.startDate, input.endDate);

  // Deduplicated set of order IDs with verified Paid payment transactions
  const paidOrderIds = new Set<string>();
  for (const txn of db.paymentTransactions) {
    if (txn.status === 'Paid' && txn.amount > 0) {
      paidOrderIds.add(txn.orderId);
    }
  }

  // Orders falling in the selected IST date range
  const ordersInRange = db.orders.filter((order) => {
    const dayKey = formatDateKeyIST(new Date(order.createdAt));
    return dayKey >= range.startDate && dayKey <= range.endDate;
  });

  const collectedOrdersInRange = ordersInRange.filter((order) =>
    isOrderCollected(order, paidOrderIds)
  );

  // Overview aggregates (strictly from verified collected payments)
  let grossSales = 0;
  let totalDiscountsGiven = 0;
  let totalRevenue = 0;
  let totalRefunds = 0;
  let totalProductsSold = 0;

  for (const order of collectedOrdersInRange) {
    grossSales += order.summary.totalOriginalAmount;
    totalDiscountsGiven += order.summary.totalDiscount;
    totalRevenue += order.payment.amountPaid;
    totalRefunds += order.payment.refundAmount;
    totalProductsSold += order.items.reduce((sum, i) => sum + i.quantity, 0);
  }

  const netRevenue = totalRevenue - totalRefunds;
  const averageOrderValue =
    collectedOrdersInRange.length > 0
      ? Math.round(totalRevenue / collectedOrdersInRange.length)
      : 0;

  // 1. Daily Series (capped to at most 45 days ending at range.endDate for crisp visualization)
  const startDayDiffCheck = addDaysYMD(range.endDate, -30);
  const dailyWindowStart =
    range.startDate > startDayDiffCheck ? range.startDate : startDayDiffCheck;

  const dailyBucketsMap = new Map<string, SalesAnalyticsBucket>();
  let cursorDay = dailyWindowStart;
  let guard = 0;
  while (cursorDay <= range.endDate && guard < 62) {
    const {month, day} = parseYMD(cursorDay);
    dailyBucketsMap.set(
      cursorDay,
      createEmptyBucket(cursorDay, `${day} ${MONTH_SHORT_NAMES[month - 1]}`)
    );
    cursorDay = addDaysYMD(cursorDay, 1);
    guard += 1;
  }

  for (const order of collectedOrdersInRange) {
    const dayKey = formatDateKeyIST(new Date(order.createdAt));
    const bucket = dailyBucketsMap.get(dayKey);
    if (bucket) {
      addOrderToBucket(bucket, order);
    }
  }
  const dailySeries = Array.from(dailyBucketsMap.values());

  // 2. Monthly Series within selected range
  const startYM = parseYMD(range.startDate);
  const endYM = parseYMD(range.endDate);
  const monthlyBucketsMap = new Map<string, SalesAnalyticsBucket>();

  let curMonthCursor = {year: startYM.year, month: startYM.month};
  let mGuard = 0;
  while (
    (curMonthCursor.year < endYM.year ||
      (curMonthCursor.year === endYM.year && curMonthCursor.month <= endYM.month)) &&
    mGuard < 36
  ) {
    const key = `${curMonthCursor.year}-${String(curMonthCursor.month).padStart(
      2,
      '0'
    )}`;
    const label = `${MONTH_SHORT_NAMES[curMonthCursor.month - 1]} ${
      curMonthCursor.year
    }`;
    monthlyBucketsMap.set(key, createEmptyBucket(key, label));
    curMonthCursor = addMonthsYM(curMonthCursor.year, curMonthCursor.month, 1);
    mGuard += 1;
  }

  for (const order of collectedOrdersInRange) {
    const dayKey = formatDateKeyIST(new Date(order.createdAt));
    const ymKey = dayKey.slice(0, 7);
    const bucket = monthlyBucketsMap.get(ymKey);
    if (bucket) {
      addOrderToBucket(bucket, order);
    }
  }
  const monthlySeries = Array.from(monthlyBucketsMap.values());

  // 3. Past 12 Months Complete Report (adapts cleanly to selected endDate's 12-month window)
  const past12Map = new Map<string, SalesAnalyticsBucket>();
  const endMonthAnchor = parseYMD(range.endDate);
  for (let i = 11; i >= 0; i -= 1) {
    const ym = addMonthsYM(endMonthAnchor.year, endMonthAnchor.month, -i);
    const key = `${ym.year}-${String(ym.month).padStart(2, '0')}`;
    const label = `${MONTH_FULL_NAMES[ym.month - 1]} ${ym.year}`;
    past12Map.set(key, createEmptyBucket(key, label));
  }

  // Evaluate ALL verified orders falling within that 12-month window
  const window12StartYM = addMonthsYM(endMonthAnchor.year, endMonthAnchor.month, -11);
  const window12Start = formatYMD(window12StartYM.year, window12StartYM.month, 1);
  const window12End = formatYMD(
    endMonthAnchor.year,
    endMonthAnchor.month,
    daysInMonth(endMonthAnchor.year, endMonthAnchor.month)
  );

  for (const order of db.orders) {
    if (!isOrderCollected(order, paidOrderIds)) continue;
    const dayKey = formatDateKeyIST(new Date(order.createdAt));
    if (dayKey < window12Start || dayKey > window12End) continue;
    const ymKey = dayKey.slice(0, 7);
    const bucket = past12Map.get(ymKey);
    if (bucket) {
      addOrderToBucket(bucket, order);
    }
  }
  const past12Months = Array.from(past12Map.values());

  // 4. Yearly Series (using verified collected orders across all database years or range)
  const yearBucketsMap = new Map<string, SalesAnalyticsBucket>();
  const currentYearNum = parseYMD(formatDateKeyIST(new Date())).year;
  for (let y = currentYearNum - 2; y <= currentYearNum; y += 1) {
    const key = String(y);
    yearBucketsMap.set(key, createEmptyBucket(key, key));
  }
  for (const order of db.orders) {
    if (!isOrderCollected(order, paidOrderIds)) continue;
    const yKey = formatDateKeyIST(new Date(order.createdAt)).slice(0, 4);
    if (!yearBucketsMap.has(yKey)) {
      yearBucketsMap.set(yKey, createEmptyBucket(yKey, yKey));
    }
    addOrderToBucket(yearBucketsMap.get(yKey)!, order);
  }
  const yearlySeries = Array.from(yearBucketsMap.values()).sort((a, b) =>
    a.key.localeCompare(b.key)
  );

  // 5. Payment Method Breakdown (in selected range, collected orders)
  const paymentMethodBreakdown = buildPaymentMethodBreakdown(
    collectedOrdersInRange,
    isDemo
  );

  // 6. Best-Selling Products (from paid order snapshots in selected range)
  const productPerfMap = new Map<string, BestSellingProductStat>();
  for (const order of collectedOrdersInRange) {
    for (const item of order.items) {
      const existing = productPerfMap.get(item.productId) ?? {
        productId: item.productId,
        productName: item.productName,
        productImage: item.productImage,
        category: item.category,
        quantitySold: 0,
        totalSalesAmount: 0,
        totalDiscounts: 0,
      };
      existing.quantitySold += item.quantity;
      existing.totalSalesAmount += item.subtotal;
      existing.totalDiscounts += item.discountAppliedPerUnit * item.quantity;
      productPerfMap.set(item.productId, existing);
    }
  }
  const bestSellingProducts = Array.from(productPerfMap.values()).sort(
    (a, b) =>
      b.quantitySold - a.quantitySold || b.totalSalesAmount - a.totalSalesAmount
  );

  // 7. Detailed Transactions Table (all orders in selected range, newest first)
  const transactions: SalesTransactionRow[] = [...ordersInRange]
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .map((order) => {
      const collected = isOrderCollected(order, paidOrderIds)
        ? order.payment.amountPaid
        : 0;
      const refund = order.payment.refundAmount;
      return {
        orderId: order.id,
        orderDate: order.createdAt,
        customerName: order.customer.fullName,
        paymentMethod: order.payment.method,
        paymentMethodLabel: order.payment.methodLabel,
        paymentStatus: order.payment.status,
        grossAmount: order.summary.totalOriginalAmount,
        discount: order.summary.totalDiscount,
        refund,
        netAmount: Math.max(0, collected - refund),
      };
    });

  // Previous period comparison (computed only when preceding period actually has orders/revenue)
  const startDt = parseYMD(range.startDate);
  const endDt = parseYMD(range.endDate);
  const startUtcMs = Date.UTC(startDt.year, startDt.month - 1, startDt.day);
  const endUtcMs = Date.UTC(endDt.year, endDt.month - 1, endDt.day);
  const spanDays = Math.max(1, Math.round((endUtcMs - startUtcMs) / 86400000) + 1);
  const prevEndDate = addDaysYMD(range.startDate, -1);
  const prevStartDate = addDaysYMD(prevEndDate, -(spanDays - 1));
  const prevOrdersInRange = db.orders.filter((order) => {
    const dayKey = formatDateKeyIST(new Date(order.createdAt));
    return dayKey >= prevStartDate && dayKey <= prevEndDate;
  });
  const prevCollected = prevOrdersInRange.filter((order) =>
    isOrderCollected(order, paidOrderIds)
  );
  const previousNetRevenue = prevCollected.reduce(
    (sum, o) => sum + (o.payment.amountPaid - o.payment.refundAmount),
    0
  );
  const previousOrders = prevOrdersInRange.length;
  const comparison =
    previousOrders > 0 || previousNetRevenue > 0
      ? {
          previousStartDate: prevStartDate,
          previousEndDate: prevEndDate,
          previousNetRevenue,
          previousOrders,
          netRevenueChangePct:
            previousNetRevenue > 0
              ? Math.round(
                  ((netRevenue - previousNetRevenue) / previousNetRevenue) * 1000
                ) / 10
              : null,
          ordersChangePct:
            previousOrders > 0
              ? Math.round(
                  ((ordersInRange.length - previousOrders) / previousOrders) * 1000
                ) / 10
              : null,
        }
      : null;

  return {
    isDemo,
    timezone: TIMEZONE,
    preset: range.preset,
    startDate: range.startDate,
    endDate: range.endDate,
    overview: {
      totalRevenue,
      grossSales,
      totalOrders: ordersInRange.length,
      paidOrders: collectedOrdersInRange.length,
      totalProductsSold,
      averageOrderValue,
      totalDiscountsGiven,
      totalRefunds,
      netRevenue,
    },
    comparison,
    dailySeries,
    monthlySeries,
    yearlySeries,
    past12Months,
    paymentMethodBreakdown,
    bestSellingProducts,
    transactions,
  };
}

function isValidYMDString(s?: string): s is string {
  return Boolean(s && /^\d{4}-\d{2}-\d{2}$/.test(s));
}

export function getStructuredSalesReport(input: {
  type?: string;
  date?: string;
  month?: number | string;
  year?: number | string;
  startDate?: string;
  endDate?: string;
  demo?: boolean;
}): StructuredReportResponse {
  const isDemo = Boolean(input.demo);
  const db = isDemo ? getDemoDb() : getDb();
  const todayYmd = formatDateKeyIST(new Date());
  const todayParts = parseYMD(todayYmd);

  const reportType: 'daily' | 'monthly' | 'yearly' | 'custom' =
    input.type === 'daily' ||
    input.type === 'monthly' ||
    input.type === 'yearly' ||
    input.type === 'custom'
      ? input.type
      : 'daily';

  let startDate = todayYmd;
  let endDate = todayYmd;
  let periodTitle = '';
  let fileKey = '';

  if (reportType === 'daily') {
    const selected = isValidYMDString(input.date) ? input.date : todayYmd;
    startDate = selected;
    endDate = selected;
    const {year, month, day} = parseYMD(selected);
    periodTitle = `${String(day).padStart(2, '0')} ${MONTH_FULL_NAMES[month - 1]} ${year}`;
    fileKey = selected;
  } else if (reportType === 'monthly') {
    const rawYear = Number(input.year ?? todayParts.year);
    const rawMonth = Number(input.month ?? todayParts.month);
    const year =
      Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2100
        ? rawYear
        : todayParts.year;
    const month =
      Number.isInteger(rawMonth) && rawMonth >= 1 && rawMonth <= 12
        ? rawMonth
        : todayParts.month;
    const lastDay = daysInMonth(year, month);
    startDate = formatYMD(year, month, 1);
    endDate = formatYMD(year, month, lastDay);
    const monthName = MONTH_FULL_NAMES[month - 1];
    periodTitle = `${monthName} ${year}`;
    fileKey = `${monthName}_${year}`;
  } else if (reportType === 'yearly') {
    const rawYear = Number(input.year ?? todayParts.year);
    const year =
      Number.isInteger(rawYear) && rawYear >= 2000 && rawYear <= 2100
        ? rawYear
        : todayParts.year;
    startDate = formatYMD(year, 1, 1);
    endDate = formatYMD(year, 12, 31);
    periodTitle = `Year ${year}`;
    fileKey = String(year);
  } else {
    if (!isValidYMDString(input.startDate) || !isValidYMDString(input.endDate)) {
      throw new Error('Please choose valid Start Date and End Date.');
    }
    if (input.startDate > input.endDate) {
      throw new Error('Start Date must be on or before End Date.');
    }
    startDate = input.startDate;
    endDate = input.endDate;
    periodTitle = `${startDate} to ${endDate}`;
    fileKey = `${startDate}_to_${endDate}`;
  }

  // Deduplicated set of order IDs with verified Paid payment transactions
  const paidOrderIds = new Set<string>();
  for (const txn of db.paymentTransactions) {
    if (txn.status === 'Paid' && txn.amount > 0) {
      paidOrderIds.add(txn.orderId);
    }
  }

  const ordersInRange = db.orders.filter((order) => {
    const dayKey = formatDateKeyIST(new Date(order.createdAt));
    return dayKey >= startDate && dayKey <= endDate;
  });

  const collectedOrdersInRange = ordersInRange.filter((order) =>
    isOrderCollected(order, paidOrderIds)
  );

  let grossSales = 0;
  let totalDiscountsGiven = 0;
  let totalRevenue = 0;
  let totalRefunds = 0;
  let totalProductsSold = 0;

  for (const order of collectedOrdersInRange) {
    grossSales += order.summary.totalOriginalAmount;
    totalDiscountsGiven += order.summary.totalDiscount;
    totalRevenue += order.payment.amountPaid;
    totalRefunds += order.payment.refundAmount;
    totalProductsSold += order.items.reduce((sum, i) => sum + i.quantity, 0);
  }

  const netRevenue = totalRevenue - totalRefunds;
  const averageOrderValue =
    collectedOrdersInRange.length > 0
      ? Math.round(totalRevenue / collectedOrdersInRange.length)
      : 0;

  // Daily breakdown: include all dates when range <= 45 days (covers full month 31 days incl 0-sale days)
  const dailyBreakdownMap = new Map<string, SalesAnalyticsBucket>();
  const sParts = parseYMD(startDate);
  const eParts = parseYMD(endDate);
  const spanDays =
    Math.round(
      (Date.UTC(eParts.year, eParts.month - 1, eParts.day) -
        Date.UTC(sParts.year, sParts.month - 1, sParts.day)) /
        86_400_000
    ) + 1;

  if (spanDays <= 45) {
    let cursor = startDate;
    let guard = 0;
    while (cursor <= endDate && guard < 46) {
      const {month, day} = parseYMD(cursor);
      dailyBreakdownMap.set(
        cursor,
        createEmptyBucket(
          cursor,
          `${String(day).padStart(2, '0')} ${MONTH_SHORT_NAMES[month - 1]}`
        )
      );
      cursor = addDaysYMD(cursor, 1);
      guard += 1;
    }
    for (const order of collectedOrdersInRange) {
      const dayKey = formatDateKeyIST(new Date(order.createdAt));
      const b = dailyBreakdownMap.get(dayKey);
      if (b) addOrderToBucket(b, order);
    }
  }
  const dailyBreakdown = Array.from(dailyBreakdownMap.values());

  // Monthly breakdown: cover all months from startDate to endDate (Jan..Dec for Yearly!)
  const monthlyBreakdownMap = new Map<string, SalesAnalyticsBucket>();
  let curYM = {year: sParts.year, month: sParts.month};
  let mGuard = 0;
  while (
    (curYM.year < eParts.year ||
      (curYM.year === eParts.year && curYM.month <= eParts.month)) &&
    mGuard < 60
  ) {
    const ymKey = `${curYM.year}-${String(curYM.month).padStart(2, '0')}`;
    const label =
      reportType === 'yearly'
        ? MONTH_FULL_NAMES[curYM.month - 1]
        : `${MONTH_FULL_NAMES[curYM.month - 1]} ${curYM.year}`;
    monthlyBreakdownMap.set(ymKey, createEmptyBucket(ymKey, label));
    curYM = addMonthsYM(curYM.year, curYM.month, 1);
    mGuard += 1;
  }
  for (const order of collectedOrdersInRange) {
    const ymKey = formatDateKeyIST(new Date(order.createdAt)).slice(0, 7);
    const b = monthlyBreakdownMap.get(ymKey);
    if (b) addOrderToBucket(b, order);
  }
  const monthlyBreakdown = Array.from(monthlyBreakdownMap.values());

  // Yearly statistics: average monthly revenue & highest revenue month
  const monthCount = Math.max(1, monthlyBreakdown.length);
  const averageMonthlyRevenue = Math.round(netRevenue / monthCount);
  let highestRevenueMonth: {
    label: string;
    netRevenue: number;
    orders: number;
  } | null = null;
  for (const m of monthlyBreakdown) {
    if (
      m.netRevenue > 0 &&
      (!highestRevenueMonth || m.netRevenue > highestRevenueMonth.netRevenue)
    ) {
      highestRevenueMonth = {
        label: m.label,
        netRevenue: m.netRevenue,
        orders: m.orders,
      };
    }
  }

  // Payment method breakdown (verified collected orders only)
  const paymentMethodBreakdown = buildPaymentMethodBreakdown(
    collectedOrdersInRange,
    isDemo
  );

  // Best-selling products
  const productPerfMap = new Map<string, BestSellingProductStat>();
  for (const order of collectedOrdersInRange) {
    for (const item of order.items) {
      const existing = productPerfMap.get(item.productId) ?? {
        productId: item.productId,
        productName: item.productName,
        productImage: item.productImage,
        category: item.category,
        quantitySold: 0,
        totalSalesAmount: 0,
        totalDiscounts: 0,
      };
      existing.quantitySold += item.quantity;
      existing.totalSalesAmount += item.subtotal;
      existing.totalDiscounts += item.discountAppliedPerUnit * item.quantity;
      productPerfMap.set(item.productId, existing);
    }
  }
  const bestSellingProducts = Array.from(productPerfMap.values()).sort(
    (a, b) =>
      b.quantitySold - a.quantitySold || b.totalSalesAmount - a.totalSalesAmount
  );

  // Full transactions list (Paid, Pending, Failed, Refunded clearly distinguished)
  const transactions: StructuredReportTransactionRow[] = [...ordersInRange]
    .sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    )
    .map((order) => {
      const isPaid = isOrderCollected(order, paidOrderIds);
      const collectedAmount = isPaid ? order.payment.amountPaid : 0;
      const refund = order.payment.refundAmount;
      const outstandingAmount = isPaid
        ? 0
        : Math.max(0, order.summary.finalOrderAmount - order.payment.amountPaid);

      return {
        orderId: order.id,
        orderDate: order.createdAt,
        customerName: order.customer.fullName,
        paymentMethod: order.payment.method,
        paymentMethodLabel: order.payment.methodLabel,
        paymentStatus: order.payment.status,
        grossAmount: order.summary.totalOriginalAmount,
        discount: order.summary.totalDiscount,
        orderAmount: order.summary.finalOrderAmount,
        collectedAmount,
        refund,
        netAmount: Math.max(0, collectedAmount - refund),
        outstandingAmount,
      };
    });

  return {
    isDemo,
    reportType,
    periodTitle,
    fileKey,
    generatedAt: new Date().toISOString(),
    timezone: TIMEZONE,
    startDate,
    endDate,
    overview: {
      totalRevenue,
      grossSales,
      totalOrders: ordersInRange.length,
      paidOrders: collectedOrdersInRange.length,
      totalProductsSold,
      averageOrderValue,
      totalDiscountsGiven,
      totalRefunds,
      netRevenue,
      averageMonthlyRevenue,
      highestRevenueMonth,
    },
    dailyBreakdown,
    monthlyBreakdown,
    paymentMethodBreakdown,
    bestSellingProducts,
    transactions,
  };
}
