import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {ASSETS} from '../src/data/siteData';
import type {
  OrderItemSnapshot,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentMethodCode,
  PaymentStatus,
  PaymentTransactionRecord,
  RefundRecord,
} from '../src/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DEMO_STORE_FILE = path.join(DATA_DIR, 'demo_store.json');

fs.mkdirSync(DATA_DIR, {recursive: true});

export interface DemoStoreDatabase {
  orders: OrderRecord[];
  orderStatusHistory: OrderStatusHistoryRecord[];
  paymentTransactions: PaymentTransactionRecord[];
  refundRecords: RefundRecord[];
  generatedAt: string | null;
}

const SAMPLE_CUSTOMERS = [
  {fullName: 'Arun Kumar', phone: '9800100001', email: 'arun.kumar.sample@example.com', city: 'Salem', postalCode: '636001'},
  {fullName: 'Priya Sharma', phone: '9800100002', email: 'priya.sharma.sample@example.com', city: 'Salem', postalCode: '636004'},
  {fullName: 'Karthik Raj', phone: '9800100003', email: 'karthik.raj.sample@example.com', city: 'Erode', postalCode: '638001'},
  {fullName: 'Divya S', phone: '9800100004', email: 'divya.s.sample@example.com', city: 'Salem', postalCode: '636007'},
  {fullName: 'Meena Devi', phone: '9800100005', email: 'meena.devi.sample@example.com', city: 'Namakkal', postalCode: '637001'},
  {fullName: 'Sanjay Kumar', phone: '9800100006', email: 'sanjay.kumar.sample@example.com', city: 'Salem', postalCode: '636016'},
  {fullName: 'Kavitha R', phone: '9800100007', email: 'kavitha.r.sample@example.com', city: 'Attur', postalCode: '636102'},
  {fullName: 'Nithya', phone: '9800100008', email: 'nithya.sample@example.com', city: 'Salem', postalCode: '636002'},
  {fullName: 'Ramesh', phone: '9800100009', email: 'ramesh.sample@example.com', city: 'Mettur', postalCode: '636401'},
  {fullName: 'Anitha', phone: '9800100010', email: 'anitha.sample@example.com', city: 'Salem', postalCode: '636005'},
];

const SAMPLE_PRODUCTS = [
  {id: 'demo-p1', name: 'Bridal Antique Necklace', price: 5000, category: 'Necklaces', image: ASSETS.jewelleryKundanNecklace},
  {id: 'demo-p2', name: 'Traditional Gold Jhumka', price: 2000, category: 'Earrings', image: ASSETS.jewelleryTempleJhumkas},
  {id: 'demo-p3', name: 'Ruby Stone Bangles', price: 3500, category: 'Bangles', image: ASSETS.jewelleryKundanBangles},
  {id: 'demo-p4', name: 'Bridal Choker Set', price: 7500, category: 'Bridal Collection', image: ASSETS.jewelleryBridalChoker},
  {id: 'demo-p5', name: 'Pearl Drop Earrings', price: 1800, category: 'Earrings', image: ASSETS.jewelleryChandbali},
  {id: 'demo-p6', name: 'Traditional Gold Ring', price: 1200, category: 'Rings', image: ASSETS.jewelleryTraditionalRings},
  {id: 'demo-p7', name: 'Bridal Maang Tikka', price: 2500, category: 'Traditional Collection', image: ASSETS.jewelleryPolkiMaangtikka},
  {id: 'demo-p8', name: 'Emerald Stone Necklace', price: 4500, category: 'Necklaces', image: ASSETS.jewelleryVictorianPolki},
  {id: 'demo-p9', name: 'Gold Finish Bracelet', price: 1500, category: 'Bracelets', image: ASSETS.jewelleryGoldBracelets},
  {id: 'demo-p10', name: 'Bridal Long Haram', price: 8000, category: 'Bridal Collection', image: ASSETS.jewelleryTrousseauSuite},
];

function emptyDemoDb(): DemoStoreDatabase {
  return {
    orders: [],
    orderStatusHistory: [],
    paymentTransactions: [],
    refundRecords: [],
    generatedAt: null,
  };
}

let demoCache: DemoStoreDatabase | null = null;

export function getDemoDb(): DemoStoreDatabase {
  if (demoCache) return demoCache;
  if (!fs.existsSync(DEMO_STORE_FILE)) {
    demoCache = emptyDemoDb();
    return demoCache;
  }
  try {
    const raw = fs.readFileSync(DEMO_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as DemoStoreDatabase;
    demoCache = {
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
      generatedAt: parsed.generatedAt ?? null,
    };
    return demoCache;
  } catch {
    demoCache = emptyDemoDb();
    return demoCache;
  }
}

export function saveDemoDb(db: DemoStoreDatabase): void {
  demoCache = db;
  const tmp = `${DEMO_STORE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmp, DEMO_STORE_FILE);
}

function toISTIso(year: number, month: number, day: number, hour: number): string {
  // IST is UTC+05:30; offset in ms is 5.5 hours
  const utcMs =
    Date.UTC(year, month - 1, day, hour, 15, 0) - 5.5 * 60 * 60 * 1000;
  return new Date(utcMs).toISOString();
}

function getTodayISTParts(): {year: number; month: number; day: number} {
  const ymd = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [y, m, d] = ymd.split('-').map((n) => Number(n));
  return {year: y, month: m, day: d};
}

function paymentMethodDisplay(method: PaymentMethodCode): string {
  switch (method) {
    case 'upi':
      return 'UPI';
    case 'cash':
      return 'Cash';
    case 'card':
      return 'Card';
    case 'online':
      return 'Online Payment';
    default:
      return 'Pay on Delivery / Counter';
  }
}

interface OrderBlueprint {
  month: number;
  day: number;
  hour: number;
  custIdx: number;
  items: {prodIdx: number; qty: number; discountPct: number}[];
  method: PaymentMethodCode;
  payStatus: PaymentStatus;
  orderStatus: OrderStatus;
  shipping: number;
  refundRatio?: number;
}

export function generateDemoSalesDataset(): {
  orderCount: number;
  generatedAt: string;
} {
  const today = getTodayISTParts();
  const y = today.year; // 2026 in current runtime
  const decDayCap = today.month === 12 ? Math.max(1, today.day) : 28;
  const clampDec = (d: number) => Math.min(d, decDayCap);

  // 32 realistic sample orders across all 12 months of the year + multi-day December orders
  const blueprints: OrderBlueprint[] = [
    // Q1 (Jan–Mar) — tests custom range 2026-01-01 to 2026-03-31 & yearly breakdown
    {month: 1, day: 6, hour: 11, custIdx: 0, items: [{prodIdx: 0, qty: 1, discountPct: 10}, {prodIdx: 1, qty: 2, discountPct: 0}], method: 'upi', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 1, day: 18, hour: 15, custIdx: 1, items: [{prodIdx: 3, qty: 1, discountPct: 5}], method: 'card', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 1, day: 25, hour: 17, custIdx: 2, items: [{prodIdx: 5, qty: 2, discountPct: 0}, {prodIdx: 8, qty: 1, discountPct: 10}], method: 'cash', payStatus: 'Pending', orderStatus: 'Cancelled', shipping: 0},

    {month: 2, day: 4, hour: 12, custIdx: 3, items: [{prodIdx: 9, qty: 1, discountPct: 10}], method: 'online', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 2, day: 14, hour: 16, custIdx: 4, items: [{prodIdx: 2, qty: 2, discountPct: 10}, {prodIdx: 6, qty: 1, discountPct: 0}], method: 'upi', payStatus: 'Refunded', orderStatus: 'Returned', shipping: 0, refundRatio: 1},
    {month: 2, day: 23, hour: 14, custIdx: 5, items: [{prodIdx: 7, qty: 1, discountPct: 0}], method: 'card', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 150},

    {month: 3, day: 8, hour: 11, custIdx: 6, items: [{prodIdx: 4, qty: 2, discountPct: 10}, {prodIdx: 1, qty: 1, discountPct: 0}], method: 'upi', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 3, day: 19, hour: 18, custIdx: 7, items: [{prodIdx: 0, qty: 1, discountPct: 0}, {prodIdx: 9, qty: 1, discountPct: 10}], method: 'online', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 3, day: 28, hour: 13, custIdx: 8, items: [{prodIdx: 3, qty: 1, discountPct: 0}], method: 'card', payStatus: 'Failed', orderStatus: 'Cancelled', shipping: 0},

    // Q2 (Apr–Jun)
    {month: 4, day: 10, hour: 12, custIdx: 9, items: [{prodIdx: 2, qty: 1, discountPct: 10}, {prodIdx: 5, qty: 2, discountPct: 0}], method: 'cash', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 4, day: 22, hour: 16, custIdx: 0, items: [{prodIdx: 7, qty: 2, discountPct: 15}], method: 'upi', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},

    {month: 5, day: 9, hour: 11, custIdx: 1, items: [{prodIdx: 9, qty: 1, discountPct: 5}, {prodIdx: 6, qty: 1, discountPct: 10}], method: 'card', payStatus: 'Partially Refunded', orderStatus: 'Delivered', shipping: 0, refundRatio: 0.25},
    {month: 5, day: 21, hour: 15, custIdx: 2, items: [{prodIdx: 1, qty: 3, discountPct: 10}], method: 'online', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 100},

    {month: 6, day: 5, hour: 14, custIdx: 3, items: [{prodIdx: 3, qty: 1, discountPct: 10}, {prodIdx: 8, qty: 2, discountPct: 0}], method: 'upi', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 6, day: 20, hour: 17, custIdx: 4, items: [{prodIdx: 0, qty: 1, discountPct: 0}], method: 'cash', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},

    // Q3 (Jul–Sep)
    {month: 7, day: 7, hour: 12, custIdx: 5, items: [{prodIdx: 7, qty: 1, discountPct: 10}, {prodIdx: 4, qty: 2, discountPct: 5}], method: 'card', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 7, day: 19, hour: 16, custIdx: 6, items: [{prodIdx: 6, qty: 2, discountPct: 0}], method: 'upi', payStatus: 'Pending', orderStatus: 'Processing', shipping: 0},

    {month: 8, day: 11, hour: 13, custIdx: 7, items: [{prodIdx: 9, qty: 1, discountPct: 10}, {prodIdx: 2, qty: 1, discountPct: 10}], method: 'online', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 8, day: 26, hour: 18, custIdx: 8, items: [{prodIdx: 5, qty: 3, discountPct: 0}], method: 'upi', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 100},

    {month: 9, day: 9, hour: 11, custIdx: 9, items: [{prodIdx: 3, qty: 1, discountPct: 15}, {prodIdx: 1, qty: 1, discountPct: 0}], method: 'card', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 9, day: 24, hour: 15, custIdx: 0, items: [{prodIdx: 8, qty: 2, discountPct: 10}], method: 'cash', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},

    // Q4 (Oct–Nov)
    {month: 10, day: 8, hour: 14, custIdx: 1, items: [{prodIdx: 0, qty: 1, discountPct: 10}, {prodIdx: 2, qty: 2, discountPct: 5}], method: 'upi', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 10, day: 25, hour: 17, custIdx: 2, items: [{prodIdx: 9, qty: 2, discountPct: 10}], method: 'online', payStatus: 'Refunded', orderStatus: 'Returned', shipping: 0, refundRatio: 1},

    {month: 11, day: 6, hour: 12, custIdx: 3, items: [{prodIdx: 7, qty: 1, discountPct: 5}, {prodIdx: 4, qty: 2, discountPct: 10}], method: 'card', payStatus: 'Paid', orderStatus: 'Shipped', shipping: 0},
    {month: 11, day: 19, hour: 16, custIdx: 4, items: [{prodIdx: 3, qty: 1, discountPct: 0}, {prodIdx: 6, qty: 1, discountPct: 10}], method: 'upi', payStatus: 'Paid', orderStatus: 'Shipped', shipping: 0},

    // December multi-day spread (tests Daily, Monthly December 2026, Today & Yesterday!)
    {month: 12, day: clampDec(1), hour: 11, custIdx: 5, items: [{prodIdx: 0, qty: 1, discountPct: 10}, {prodIdx: 1, qty: 1, discountPct: 0}], method: 'upi', payStatus: 'Paid', orderStatus: 'Delivered', shipping: 0},
    {month: 12, day: clampDec(3), hour: 15, custIdx: 6, items: [{prodIdx: 2, qty: 2, discountPct: 10}], method: 'card', payStatus: 'Paid', orderStatus: 'Shipped', shipping: 0},
    {month: 12, day: clampDec(6), hour: 13, custIdx: 7, items: [{prodIdx: 4, qty: 2, discountPct: 0}, {prodIdx: 8, qty: 1, discountPct: 10}], method: 'online', payStatus: 'Failed', orderStatus: 'Cancelled', shipping: 0},
    {month: 12, day: clampDec(9), hour: 16, custIdx: 8, items: [{prodIdx: 7, qty: 1, discountPct: 10}], method: 'cash', payStatus: 'Pending', orderStatus: 'Packed', shipping: 0},
    {month: 12, day: clampDec(10), hour: 11, custIdx: 9, items: [{prodIdx: 0, qty: 1, discountPct: 10}, {prodIdx: 1, qty: 2, discountPct: 10}], method: 'upi', payStatus: 'Paid', orderStatus: 'Confirmed', shipping: 0},
    {month: 12, day: clampDec(10), hour: 17, custIdx: 0, items: [{prodIdx: 3, qty: 1, discountPct: 0}], method: 'card', payStatus: 'Paid', orderStatus: 'Shipped', shipping: 0},
    {month: 12, day: clampDec(decDayCap), hour: 10, custIdx: 1, items: [{prodIdx: 9, qty: 1, discountPct: 10}, {prodIdx: 6, qty: 1, discountPct: 0}], method: 'online', payStatus: 'Paid', orderStatus: 'New Order', shipping: 0},
  ];

  const orders: OrderRecord[] = [];
  const orderStatusHistory: OrderStatusHistoryRecord[] = [];
  const paymentTransactions: PaymentTransactionRecord[] = [];
  const refundRecords: RefundRecord[] = [];

  blueprints.forEach((bp, idx) => {
    const orderId = `DEMO-ORD-${1001 + idx}`;
    const cust = SAMPLE_CUSTOMERS[bp.custIdx % SAMPLE_CUSTOMERS.length];
    const createdAt = toISTIso(y, bp.month, bp.day, bp.hour);
    const updatedAt = createdAt;

    const itemSnapshots: OrderItemSnapshot[] = bp.items.map((spec) => {
      const prod = SAMPLE_PRODUCTS[spec.prodIdx];
      const discPerUnit = Math.round((prod.price * spec.discountPct) / 100);
      const finalUnit = Math.max(1, prod.price - discPerUnit);
      return {
        productId: prod.id,
        productName: prod.name,
        productImage: prod.image,
        category: prod.category,
        variantName: '22K Bridal Finish',
        quantity: spec.qty,
        originalUnitPrice: prod.price,
        discountAppliedPerUnit: discPerUnit,
        finalUnitPrice: finalUnit,
        subtotal: finalUnit * spec.qty,
      };
    });

    const totalOriginalAmount = itemSnapshots.reduce(
      (sum, i) => sum + i.originalUnitPrice * i.quantity,
      0
    );
    const productDiscountAmount = itemSnapshots.reduce(
      (sum, i) => sum + i.discountAppliedPerUnit * i.quantity,
      0
    );
    const totalProductAmount = itemSnapshots.reduce(
      (sum, i) => sum + i.subtotal,
      0
    );
    const finalOrderAmount = totalProductAmount + bp.shipping;

    const isCollected =
      bp.payStatus === 'Paid' ||
      bp.payStatus === 'Refunded' ||
      bp.payStatus === 'Partially Refunded';
    const amountPaid = isCollected ? finalOrderAmount : 0;
    const refundAmount = bp.refundRatio
      ? Math.round(amountPaid * bp.refundRatio)
      : 0;
    const txnRef =
      bp.payStatus === 'Pending'
        ? null
        : `DEMO-TXN-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;

    const methodLabel = paymentMethodDisplay(bp.method);

    orders.push({
      id: orderId,
      isDemo: true,
      createdAt,
      updatedAt,
      orderStatus: bp.orderStatus,
      customer: {
        fullName: cust.fullName,
        phone: cust.phone,
        email: cust.email,
      },
      delivery: {
        address: 'Sample Showroom Delivery Lane',
        city: cust.city,
        state: 'Tamil Nadu',
        postalCode: cust.postalCode,
        method: bp.method === 'cash' ? 'pickup' : 'courier',
      },
      items: itemSnapshots,
      payment: {
        method: bp.method,
        methodLabel,
        status: bp.payStatus,
        transactionId: txnRef,
        amountPaid,
        refundAmount,
        verifiedAt: isCollected ? createdAt : null,
      },
      summary: {
        totalOriginalAmount,
        totalProductAmount,
        productDiscountAmount,
        couponCode: null,
        couponDiscountAmount: 0,
        totalDiscount: productDiscountAmount,
        shippingCharges: bp.shipping,
        taxAmount: 0,
        finalOrderAmount,
      },
    });

    orderStatusHistory.push({
      id: `demo-osh-${idx + 1}`,
      orderId,
      previousStatus: bp.orderStatus === 'New Order' ? null : 'New Order',
      newStatus: bp.orderStatus,
      updatedAt,
      note: 'DEMO RECORD — Generated for admin testing mode.',
    });

    paymentTransactions.push({
      id: `demo-pay-${idx + 1}`,
      isDemo: true,
      orderId,
      transactionRef: txnRef ?? `DEMO-CASH-${orderId}`,
      method: bp.method,
      status: isCollected
        ? 'Paid'
        : bp.payStatus === 'Failed'
        ? 'Failed'
        : 'Pending',
      amount: finalOrderAmount,
      createdAt,
    });

    if (refundAmount > 0) {
      refundRecords.push({
        id: `demo-rfd-${idx + 1}`,
        isDemo: true,
        orderId,
        transactionRef: `DEMO-RFD-${100 + idx}`,
        amount: refundAmount,
        reason:
          refundAmount >= amountPaid
            ? 'Sample full return refund'
            : 'Sample partial refund adjustment',
        processedAt: updatedAt,
      });
    }
  });

  const generatedAt = new Date().toISOString();
  saveDemoDb({
    orders,
    orderStatusHistory,
    paymentTransactions,
    refundRecords,
    generatedAt,
  });

  return {
    orderCount: orders.length,
    generatedAt,
  };
}

export function clearDemoSalesDataset(): void {
  saveDemoDb(emptyDemoDb());
  if (fs.existsSync(DEMO_STORE_FILE)) {
    fs.unlinkSync(DEMO_STORE_FILE);
  }
}

export function getDemoSalesStatus(): {
  hasDemoData: boolean;
  orderCount: number;
  generatedAt: string | null;
  availableDates: string[];
} {
  const db = getDemoDb();
  const dateSet = new Set<string>();
  for (const o of db.orders) {
    dateSet.add(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date(o.createdAt))
    );
  }
  const availableDates = Array.from(dateSet).sort().reverse();
  return {
    hasDemoData: db.orders.length > 0,
    orderCount: db.orders.length,
    generatedAt: db.generatedAt,
    availableDates,
  };
}

export function searchDemoOrdersForReceipt(rawQuery?: string): OrderRecord[] {
  const db = getDemoDb();
  const q = (rawQuery ?? '').trim().toLowerCase();
  const sorted = [...db.orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  if (!q) return sorted;
  return sorted.filter(
    (o) =>
      o.id.toLowerCase().includes(q) ||
      o.customer.fullName.toLowerCase().includes(q) ||
      o.customer.phone.toLowerCase().includes(q)
  );
}
