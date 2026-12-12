import crypto from 'node:crypto';
import type {
  OrderOverviewCounts,
  OrderRecord,
  OrderStatus,
  PaymentMethodCode,
  PaymentStatus,
} from '../src/types';
import {getDb, recordUpdate, saveDb} from './store';
import {
  getDemoDb,
  saveDemoDb,
  searchDemoOrdersForReceipt,
} from './demoData';

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'New Order',
  'Confirmed',
  'Processing',
  'Packed',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Return Requested',
  'Returned',
  'Refunded',
];

function toISTDateKey(isoTimestamp: string): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(isoTimestamp));
  } catch {
    return isoTimestamp.slice(0, 10);
  }
}

export function computeOrderOverview(orders: OrderRecord[]): OrderOverviewCounts {
  let newOrders = 0;
  let pendingOrders = 0;
  let confirmedOrders = 0;
  let shippedOrders = 0;
  let deliveredOrders = 0;
  let cancelledOrders = 0;
  let returnedOrders = 0;

  for (const order of orders) {
    switch (order.orderStatus) {
      case 'New Order':
        newOrders += 1;
        break;
      case 'Confirmed':
        confirmedOrders += 1;
        break;
      case 'Processing':
      case 'Packed':
      case 'Out for Delivery':
        pendingOrders += 1;
        break;
      case 'Shipped':
        shippedOrders += 1;
        break;
      case 'Delivered':
        deliveredOrders += 1;
        break;
      case 'Cancelled':
        cancelledOrders += 1;
        break;
      case 'Return Requested':
      case 'Returned':
      case 'Refunded':
        returnedOrders += 1;
        break;
    }
  }

  return {
    totalOrders: orders.length,
    newOrders,
    pendingOrders,
    confirmedOrders,
    shippedOrders,
    deliveredOrders,
    cancelledOrders,
    returnedOrders,
  };
}

export interface OrderFilterQuery {
  search?: string;
  orderStatus?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
  demo?: boolean;
}

export function getAdminOrdersList(query: OrderFilterQuery) {
  const isDemo = Boolean(query.demo);
  const db = isDemo ? getDemoDb() : getDb();
  const overview = computeOrderOverview(db.orders);

  const search = (query.search ?? '').trim().toLowerCase();
  const orderStatus = (query.orderStatus ?? '').trim();
  const paymentStatus = (query.paymentStatus ?? '').trim();
  const paymentMethod = (query.paymentMethod ?? '').trim();
  const startDate = (query.startDate ?? '').trim();
  const endDate = (query.endDate ?? '').trim();

  const filtered = db.orders.filter((order) => {
    if (search) {
      const matches =
        order.id.toLowerCase().includes(search) ||
        order.customer.fullName.toLowerCase().includes(search) ||
        order.customer.phone.toLowerCase().includes(search) ||
        order.customer.email.toLowerCase().includes(search);
      if (!matches) return false;
    }

    if (orderStatus && orderStatus !== 'all' && order.orderStatus !== orderStatus) {
      return false;
    }

    if (
      paymentStatus &&
      paymentStatus !== 'all' &&
      order.payment.status !== paymentStatus
    ) {
      return false;
    }

    if (
      paymentMethod &&
      paymentMethod !== 'all' &&
      order.payment.method !== (paymentMethod as PaymentMethodCode)
    ) {
      return false;
    }

    if (startDate || endDate) {
      const dayKey = toISTDateKey(order.createdAt);
      if (startDate && dayKey < startDate) return false;
      if (endDate && dayKey > endDate) return false;
    }

    return true;
  });

  const sorted = [...filtered].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const limit = Math.min(50, Math.max(1, Number(query.limit) || 10));
  const totalFiltered = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / limit));
  const page = Math.min(totalPages, Math.max(1, Number(query.page) || 1));
  const offset = (page - 1) * limit;

  return {
    overview,
    orders: sorted.slice(offset, offset + limit),
    pagination: {
      page,
      limit,
      totalFiltered,
      totalPages,
    },
  };
}

export function getAdminOrderDetail(orderId: string, demo = false) {
  const db = demo ? getDemoDb() : getDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    throw new Error('Order not found.');
  }

  const statusHistory = db.orderStatusHistory
    .filter((h) => h.orderId === orderId)
    .sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

  const transactions = db.paymentTransactions.filter(
    (t) => t.orderId === orderId
  );

  const refunds = db.refundRecords
    .filter((r) => r.orderId === orderId)
    .sort(
      (a, b) =>
        new Date(b.processedAt).getTime() - new Date(a.processedAt).getTime()
    );

  return {
    order,
    statusHistory,
    transactions,
    refunds,
  };
}

export function updateAdminOrderStatus(
  orderId: string,
  rawStatus: unknown,
  note?: unknown,
  demo = false
) {
  const liveDb = demo ? null : getDb();
  const demoDb = demo ? getDemoDb() : null;
  const db = demoDb ?? liveDb!;
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) {
    throw new Error('Order not found.');
  }

  const nextStatus =
    typeof rawStatus === 'string' ? (rawStatus.trim() as OrderStatus) : null;
  if (!nextStatus || !ALL_ORDER_STATUSES.includes(nextStatus)) {
    throw new Error('Please choose a valid order status.');
  }

  const current = db.orders[idx];
  const previousStatus = current.orderStatus;
  if (previousStatus === nextStatus) {
    return getAdminOrderDetail(orderId, demo);
  }

  const nowIso = new Date().toISOString();
  // IMPORTANT: Updating order status MUST NOT mark payment as Paid.
  db.orders[idx] = {
    ...current,
    orderStatus: nextStatus,
    updatedAt: nowIso,
  };

  db.orderStatusHistory = [
    {
      id: `osh-${crypto.randomUUID().slice(0, 8)}`,
      orderId,
      previousStatus,
      newStatus: nextStatus,
      updatedAt: nowIso,
      note:
        typeof note === 'string' && note.trim()
          ? note.trim()
          : `Status updated from ${previousStatus} to ${nextStatus}.`,
    },
    ...db.orderStatusHistory,
  ];

  if (demoDb) {
    saveDemoDb(demoDb);
  } else if (liveDb) {
    recordUpdate(
      liveDb,
      'updated',
      `Order ${orderId}: ${nextStatus}`,
      `Moved from ${previousStatus} to ${nextStatus}.`
    );
    saveDb(liveDb);
  }
  return getAdminOrderDetail(orderId, demo);
}

export function verifyAdminOrderPayment(
  orderId: string,
  transactionRefInput?: unknown,
  demo = false
) {
  const liveDb = demo ? null : getDb();
  const demoDb = demo ? getDemoDb() : null;
  const db = demoDb ?? liveDb!;
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) {
    throw new Error('Order not found.');
  }

  const order = db.orders[idx];
  if (order.payment.status === 'Paid') {
    throw new Error('Payment for this order is already verified as Paid.');
  }
  if (
    order.payment.status === 'Refunded' ||
    order.payment.status === 'Partially Refunded'
  ) {
    throw new Error('Refunded orders cannot be re-marked as Paid.');
  }

  const nowIso = new Date().toISOString();
  const cleanedRef =
    typeof transactionRefInput === 'string' && transactionRefInput.trim()
      ? transactionRefInput.trim().slice(0, 64)
      : `VER-${crypto.randomUUID().slice(0, 10).toUpperCase()}`;

  const collectedAmount = order.summary.finalOrderAmount;

  db.orders[idx] = {
    ...order,
    updatedAt: nowIso,
    payment: {
      ...order.payment,
      status: 'Paid',
      transactionId: cleanedRef,
      amountPaid: collectedAmount,
      verifiedAt: nowIso,
    },
  };

  // Deduplicate payment transaction record per orderId so revenue never double counts
  const existingTxnIdx = db.paymentTransactions.findIndex(
    (t) => t.orderId === orderId
  );
  if (existingTxnIdx >= 0) {
    db.paymentTransactions[existingTxnIdx] = {
      ...db.paymentTransactions[existingTxnIdx],
      transactionRef: cleanedRef,
      status: 'Paid',
      amount: collectedAmount,
      createdAt: nowIso,
    };
  } else {
    db.paymentTransactions = [
      {
        id: `pay-${crypto.randomUUID().slice(0, 8)}`,
        ...(demo ? {isDemo: true} : {}),
        orderId,
        transactionRef: cleanedRef,
        method: order.payment.method,
        status: 'Paid',
        amount: collectedAmount,
        createdAt: nowIso,
      },
      ...db.paymentTransactions,
    ];
  }

  if (demoDb) {
    saveDemoDb(demoDb);
  } else if (liveDb) {
    recordUpdate(
      liveDb,
      'updated',
      `Verified Payment for ${orderId}`,
      `₹${collectedAmount.toLocaleString('en-IN')} (${order.payment.methodLabel}) · Ref ${cleanedRef}`
    );
    saveDb(liveDb);
  }
  return getAdminOrderDetail(orderId, demo);
}

export function processAdminOrderRefund(
  orderId: string,
  input: {
    amount?: unknown;
    reason?: unknown;
    nextOrderStatus?: unknown;
    demo?: boolean;
  }
) {
  const demo = Boolean(input.demo);
  const liveDb = demo ? null : getDb();
  const demoDb = demo ? getDemoDb() : null;
  const db = demoDb ?? liveDb!;
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) {
    throw new Error('Order not found.');
  }

  const order = db.orders[idx];
  const paidAmount = order.payment.amountPaid;
  const alreadyRefunded = order.payment.refundAmount;
  const refundableBalance = Math.max(0, paidAmount - alreadyRefunded);

  if (
    order.payment.status !== 'Paid' &&
    order.payment.status !== 'Partially Refunded'
  ) {
    throw new Error(
      'Refunds are only eligible on orders with verified collected payment.'
    );
  }
  if (refundableBalance <= 0) {
    throw new Error('This order has already been fully refunded.');
  }

  const rawAmt =
    input.amount === undefined || input.amount === '' || input.amount === null
      ? refundableBalance
      : Number(input.amount);
  if (!Number.isFinite(rawAmt) || rawAmt <= 0) {
    throw new Error('Refund amount must be greater than ₹0.');
  }
  const refundAmt = Math.round(rawAmt);
  if (refundAmt > refundableBalance) {
    throw new Error(
      `Refund amount cannot exceed remaining refundable balance (₹${refundableBalance.toLocaleString(
        'en-IN'
      )}).`
    );
  }

  const reason =
    typeof input.reason === 'string' && input.reason.trim()
      ? input.reason.trim()
      : 'Admin processed refund';

  const nowIso = new Date().toISOString();
  const totalRefunded = alreadyRefunded + refundAmt;
  const nextPaymentStatus: PaymentStatus =
    totalRefunded >= paidAmount ? 'Refunded' : 'Partially Refunded';

  const refundTxnRef = `RFD-${crypto.randomUUID().slice(0, 10).toUpperCase()}`;
  const requestedStatus =
    typeof input.nextOrderStatus === 'string'
      ? (input.nextOrderStatus as OrderStatus)
      : totalRefunded >= paidAmount
      ? 'Refunded'
      : order.orderStatus;

  const validNextOrderStatus = ALL_ORDER_STATUSES.includes(requestedStatus)
    ? requestedStatus
    : order.orderStatus;

  const previousStatus = order.orderStatus;

  db.orders[idx] = {
    ...order,
    orderStatus: validNextOrderStatus,
    updatedAt: nowIso,
    payment: {
      ...order.payment,
      status: nextPaymentStatus,
      refundAmount: totalRefunded,
    },
  };

  db.refundRecords = [
    {
      id: `rfd-${crypto.randomUUID().slice(0, 8)}`,
      ...(demo ? {isDemo: true} : {}),
      orderId,
      transactionRef: refundTxnRef,
      amount: refundAmt,
      reason,
      processedAt: nowIso,
    },
    ...db.refundRecords,
  ];

  if (validNextOrderStatus !== previousStatus) {
    db.orderStatusHistory = [
      {
        id: `osh-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        previousStatus,
        newStatus: validNextOrderStatus,
        updatedAt: nowIso,
        note: `Refund processed (₹${refundAmt.toLocaleString('en-IN')}): ${reason}`,
      },
      ...db.orderStatusHistory,
    ];
  }

  if (demoDb) {
    saveDemoDb(demoDb);
  } else if (liveDb) {
    recordUpdate(
      liveDb,
      'updated',
      `Refund Processed for ${orderId}`,
      `₹${refundAmt.toLocaleString('en-IN')} refunded (${nextPaymentStatus})`
    );
    saveDb(liveDb);
  }
  return getAdminOrderDetail(orderId, demo);
}

export function searchOrdersForReceipt(
  rawQuery?: string,
  demo = false
): OrderRecord[] {
  if (demo) {
    return searchDemoOrdersForReceipt(rawQuery);
  }
  const db = getDb();
  const q = (rawQuery ?? '').trim().toLowerCase();
  const sorted = [...db.orders].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  if (!q) {
    return sorted.slice(0, 25);
  }
  return sorted
    .filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customer.fullName.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q)
    )
    .slice(0, 25);
}
