import crypto from 'node:crypto';
import type {
  FulfillmentStageKey,
  OrderFulfillmentInfo,
  OrderOverviewCounts,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentMethodCode,
  PaymentStatus,
  StageNotificationRecord,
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

const STAGE_LABELS: Record<FulfillmentStageKey, string> = {
  payment_received: 'Payment Received',
  order_packed: 'Order Packed',
  order_dispatched: 'Order Dispatched',
  order_delivered: 'Order Delivered',
};

function makeEmptyStageNotification(
  stage: FulfillmentStageKey,
  completedAt: string | null = null
): StageNotificationRecord {
  return {
    statusName: STAGE_LABELS[stage],
    completedAt,
    whatsappClickedAt: null,
    whatsappClickCount: 0,
    adminConfirmedSentAt: null,
    lastPhoneUsed: null,
  };
}

function findStatusTimestamp(
  history: OrderStatusHistoryRecord[],
  orderId: string,
  statuses: OrderStatus[]
): string | null {
  const matches = history.filter(
    (h) => h.orderId === orderId && statuses.includes(h.newStatus)
  );
  if (matches.length === 0) return null;
  matches.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  return matches[0].updatedAt;
}

export function hydrateOrderFulfillment(
  order: OrderRecord,
  history: OrderStatusHistoryRecord[] = []
): OrderRecord {
  const existing = order.fulfillment;
  const isPaid =
    order.payment.status === 'Paid' ||
    order.payment.status === 'Partially Refunded' ||
    order.payment.status === 'Refunded';

  const derivedPaymentAt = existing
    ? existing.paymentReceivedAt ?? (isPaid ? order.payment.verifiedAt ?? order.createdAt : null)
    : isPaid
    ? order.payment.verifiedAt ?? order.createdAt
    : null;

  const stageRank: Record<OrderStatus, number> = {
    'New Order': 0,
    Confirmed: 1,
    Processing: 1,
    Packed: 2,
    Shipped: 3,
    'Out for Delivery': 3,
    Delivered: 4,
    Cancelled: 0,
    'Return Requested': 4,
    Returned: 4,
    Refunded: 0,
  };
  const rank = stageRank[order.orderStatus] ?? 0;

  const derivedPackedAt = existing
    ? existing.packedAt ?? null
    : isPaid && rank >= 2
    ? findStatusTimestamp(history, order.id, ['Packed']) ?? order.updatedAt
    : null;

  const derivedDispatchedAt = existing
    ? existing.dispatchedAt ?? null
    : isPaid && rank >= 3
    ? findStatusTimestamp(history, order.id, ['Shipped', 'Out for Delivery']) ??
      order.updatedAt
    : null;

  const derivedDeliveredAt = existing
    ? existing.deliveredAt ?? null
    : isPaid && rank >= 4
    ? findStatusTimestamp(history, order.id, ['Delivered']) ?? order.updatedAt
    : null;

  const timestamps: Record<FulfillmentStageKey, string | null> = {
    payment_received: derivedPaymentAt,
    order_packed: derivedPackedAt,
    order_dispatched: derivedDispatchedAt,
    order_delivered: derivedDeliveredAt,
  };

  const baseNotifs = existing?.notifications;
  const notifications: Record<FulfillmentStageKey, StageNotificationRecord> = {
    payment_received: {
      ...makeEmptyStageNotification('payment_received', timestamps.payment_received),
      ...(baseNotifs?.payment_received ?? {}),
      statusName: STAGE_LABELS.payment_received,
      completedAt: timestamps.payment_received,
    },
    order_packed: {
      ...makeEmptyStageNotification('order_packed', timestamps.order_packed),
      ...(baseNotifs?.order_packed ?? {}),
      statusName: STAGE_LABELS.order_packed,
      completedAt: timestamps.order_packed,
    },
    order_dispatched: {
      ...makeEmptyStageNotification('order_dispatched', timestamps.order_dispatched),
      ...(baseNotifs?.order_dispatched ?? {}),
      statusName: STAGE_LABELS.order_dispatched,
      completedAt: timestamps.order_dispatched,
    },
    order_delivered: {
      ...makeEmptyStageNotification('order_delivered', timestamps.order_delivered),
      ...(baseNotifs?.order_delivered ?? {}),
      statusName: STAGE_LABELS.order_delivered,
      completedAt: timestamps.order_delivered,
    },
  };

  const canonicalReceiptNumber =
    existing?.receiptNumber ?? (isPaid ? `RCPT-${order.id}` : null);
  const canonicalReceiptAt =
    existing?.receiptGeneratedAt ??
    (isPaid ? order.payment.verifiedAt ?? order.createdAt : null);

  const fulfillment: OrderFulfillmentInfo = {
    paymentReceivedAt: derivedPaymentAt,
    packedAt: derivedPackedAt,
    dispatchedAt: derivedDispatchedAt,
    deliveredAt: derivedDeliveredAt,
    trackingNumber: existing?.trackingNumber ?? null,
    courierName: existing?.courierName ?? null,
    receiptNumber: canonicalReceiptNumber,
    receiptGeneratedAt: canonicalReceiptAt,
    notifications,
  };

  return {
    ...order,
    fulfillment,
  };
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
    orders: sorted
      .slice(offset, offset + limit)
      .map((order) => hydrateOrderFulfillment(order, db.orderStatusHistory)),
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
  const rawOrder = db.orders.find((o) => o.id === orderId);
  if (!rawOrder) {
    throw new Error('Order not found.');
  }
  const order = hydrateOrderFulfillment(rawOrder, db.orderStatusHistory);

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
  const hydrated = hydrateOrderFulfillment(order, db.orderStatusHistory);
  const canonicalReceiptNumber =
    hydrated.fulfillment?.receiptNumber ?? `RCPT-${order.id}`;
  const canonicalReceiptGeneratedAt =
    hydrated.fulfillment?.receiptGeneratedAt ?? nowIso;

  db.orders[idx] = {
    ...order,
    orderStatus:
      order.orderStatus === 'New Order' ? 'Confirmed' : order.orderStatus,
    updatedAt: nowIso,
    payment: {
      ...order.payment,
      status: 'Paid',
      transactionId: cleanedRef,
      amountPaid: collectedAmount,
      verifiedAt: nowIso,
    },
    fulfillment: {
      ...hydrated.fulfillment!,
      paymentReceivedAt: nowIso,
      receiptNumber: canonicalReceiptNumber,
      receiptGeneratedAt: canonicalReceiptGeneratedAt,
      notifications: {
        ...hydrated.fulfillment!.notifications,
        payment_received: {
          ...hydrated.fulfillment!.notifications.payment_received,
          completedAt: nowIso,
        },
      },
    },
  };

  if (order.orderStatus === 'New Order') {
    db.orderStatusHistory = [
      {
        id: `osh-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        previousStatus: 'New Order',
        newStatus: 'Confirmed',
        updatedAt: nowIso,
        note: `Payment verified (${cleanedRef}); canonical receipt ${canonicalReceiptNumber} prepared.`,
      },
      ...db.orderStatusHistory,
    ];
  }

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

export const FULFILLMENT_STAGES: FulfillmentStageKey[] = [
  'payment_received',
  'order_packed',
  'order_dispatched',
  'order_delivered',
];

export function updateOrderFulfillmentStage(
  orderId: string,
  input: {
    stage?: unknown;
    completed?: unknown;
    confirmManualPayment?: unknown;
    transactionRef?: unknown;
    trackingNumber?: unknown;
    courierName?: unknown;
    allowOverride?: unknown;
    note?: unknown;
  },
  demo = false
) {
  const stage =
    typeof input.stage === 'string' &&
    FULFILLMENT_STAGES.includes(input.stage as FulfillmentStageKey)
      ? (input.stage as FulfillmentStageKey)
      : null;

  if (!stage) {
    throw new Error('Invalid order fulfillment stage specified.');
  }

  const completed = input.completed !== false;
  const liveDb = demo ? null : getDb();
  const demoDb = demo ? getDemoDb() : null;
  const db = demoDb ?? liveDb!;
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) {
    throw new Error('Order not found.');
  }

  const rawOrder = db.orders[idx];
  const order = hydrateOrderFulfillment(rawOrder, db.orderStatusHistory);
  const f = order.fulfillment!;
  const nowIso = new Date().toISOString();

  if (
    order.orderStatus === 'Cancelled' ||
    order.orderStatus === 'Refunded' ||
    order.orderStatus === 'Returned'
  ) {
    throw new Error(
      `Cannot update fulfillment stages for an order currently marked "${order.orderStatus}".`
    );
  }

  if (completed) {
    if (stage === 'payment_received') {
      if (
        order.payment.status === 'Refunded' ||
        order.payment.status === 'Partially Refunded'
      ) {
        throw new Error('Refunded orders cannot be confirmed as Payment Received.');
      }

      const alreadyPaid = order.payment.status === 'Paid';
      if (!alreadyPaid && input.confirmManualPayment !== true) {
        throw new Error(
          'Payment is still Pending/Failed. Please confirm manual payment verification first.'
        );
      }

      if (alreadyPaid && f.paymentReceivedAt && f.receiptNumber) {
        throw new Error('Payment Received is already completed for this order.');
      }

      const paymentRef =
        typeof input.transactionRef === 'string' && input.transactionRef.trim()
          ? input.transactionRef.trim().slice(0, 64)
          : order.payment.transactionId ??
            `VER-${crypto.randomUUID().slice(0, 10).toUpperCase()}`;

      const collectedAmount = order.summary.finalOrderAmount;
      const verifiedAt = order.payment.verifiedAt ?? nowIso;
      const canonicalReceiptNumber = f.receiptNumber ?? `RCPT-${order.id}`;
      const canonicalReceiptAt = f.receiptGeneratedAt ?? nowIso;
      const previousStatus = order.orderStatus;
      const nextStatus: OrderStatus =
        previousStatus === 'New Order' ? 'Confirmed' : previousStatus;

      db.orders[idx] = {
        ...order,
        orderStatus: nextStatus,
        updatedAt: nowIso,
        payment: {
          ...order.payment,
          status: 'Paid',
          transactionId: paymentRef,
          amountPaid: collectedAmount,
          verifiedAt,
        },
        fulfillment: {
          ...f,
          paymentReceivedAt: f.paymentReceivedAt ?? verifiedAt,
          receiptNumber: canonicalReceiptNumber,
          receiptGeneratedAt: canonicalReceiptAt,
          notifications: {
            ...f.notifications,
            payment_received: {
              ...f.notifications.payment_received,
              completedAt: f.paymentReceivedAt ?? verifiedAt,
            },
          },
        },
      };

      if (!alreadyPaid) {
        const existingTxnIdx = db.paymentTransactions.findIndex(
          (t) => t.orderId === orderId
        );
        if (existingTxnIdx >= 0) {
          db.paymentTransactions[existingTxnIdx] = {
            ...db.paymentTransactions[existingTxnIdx],
            transactionRef: paymentRef,
            status: 'Paid',
            amount: collectedAmount,
            createdAt: verifiedAt,
          };
        } else {
          db.paymentTransactions = [
            {
              id: `pay-${crypto.randomUUID().slice(0, 8)}`,
              ...(demo ? {isDemo: true} : {}),
              orderId,
              transactionRef: paymentRef,
              method: order.payment.method,
              status: 'Paid',
              amount: collectedAmount,
              createdAt: verifiedAt,
            },
            ...db.paymentTransactions,
          ];
        }
      }

      if (nextStatus !== previousStatus || !alreadyPaid) {
        db.orderStatusHistory = [
          {
            id: `osh-${crypto.randomUUID().slice(0, 8)}`,
            orderId,
            previousStatus,
            newStatus: nextStatus,
            updatedAt: nowIso,
            note: `Payment Received confirmed (${paymentRef}) · Receipt ${canonicalReceiptNumber}`,
          },
          ...db.orderStatusHistory,
        ];
      }
    } else if (stage === 'order_packed') {
      if (order.payment.status !== 'Paid' || !f.paymentReceivedAt) {
        throw new Error(
          'Complete "Payment Received" verification before marking Order Packed.'
        );
      }
      if (f.packedAt) {
        throw new Error('Order Packed is already completed for this order.');
      }

      const previousStatus = order.orderStatus;
      db.orders[idx] = {
        ...order,
        orderStatus: 'Packed',
        updatedAt: nowIso,
        fulfillment: {
          ...f,
          packedAt: nowIso,
          notifications: {
            ...f.notifications,
            order_packed: {
              ...f.notifications.order_packed,
              completedAt: nowIso,
            },
          },
        },
      };

      db.orderStatusHistory = [
        {
          id: `osh-${crypto.randomUUID().slice(0, 8)}`,
          orderId,
          previousStatus,
          newStatus: 'Packed',
          updatedAt: nowIso,
          note:
            typeof input.note === 'string' && input.note.trim()
              ? input.note.trim()
              : 'Stage 2 completed: Order Packed and quality-checked.',
        },
        ...db.orderStatusHistory,
      ];
    } else if (stage === 'order_dispatched') {
      if (order.payment.status !== 'Paid' || !f.paymentReceivedAt) {
        throw new Error(
          'Payment must be verified before dispatching the order.'
        );
      }
      if (!f.packedAt) {
        throw new Error('Mark "Order Packed" before marking Order Dispatched.');
      }
      if (f.dispatchedAt) {
        throw new Error('Order Dispatched is already completed for this order.');
      }

      const trackingNumber =
        typeof input.trackingNumber === 'string' && input.trackingNumber.trim()
          ? input.trackingNumber.trim().slice(0, 80)
          : f.trackingNumber ?? null;
      const courierName =
        typeof input.courierName === 'string' && input.courierName.trim()
          ? input.courierName.trim().slice(0, 60)
          : f.courierName ?? null;

      const previousStatus = order.orderStatus;
      db.orders[idx] = {
        ...order,
        orderStatus: 'Shipped',
        updatedAt: nowIso,
        fulfillment: {
          ...f,
          dispatchedAt: nowIso,
          trackingNumber,
          courierName,
          notifications: {
            ...f.notifications,
            order_dispatched: {
              ...f.notifications.order_dispatched,
              completedAt: nowIso,
            },
          },
        },
      };

      const trackingSummary = trackingNumber
        ? `Tracking: ${trackingNumber}${courierName ? ` (${courierName})` : ''}`
        : 'Dispatched via showroom courier';

      db.orderStatusHistory = [
        {
          id: `osh-${crypto.randomUUID().slice(0, 8)}`,
          orderId,
          previousStatus,
          newStatus: 'Shipped',
          updatedAt: nowIso,
          note: `Stage 3 completed: Order Dispatched · ${trackingSummary}`,
        },
        ...db.orderStatusHistory,
      ];
    } else if (stage === 'order_delivered') {
      if (order.payment.status !== 'Paid' || !f.paymentReceivedAt) {
        throw new Error(
          'Cannot mark an order Delivered when payment has not been verified.'
        );
      }
      if (!f.dispatchedAt) {
        throw new Error(
          'Complete "Order Dispatched" before marking Order Delivered.'
        );
      }
      if (f.deliveredAt) {
        throw new Error('Order Delivered is already completed for this order.');
      }

      const previousStatus = order.orderStatus;
      db.orders[idx] = {
        ...order,
        orderStatus: 'Delivered',
        updatedAt: nowIso,
        fulfillment: {
          ...f,
          deliveredAt: nowIso,
          notifications: {
            ...f.notifications,
            order_delivered: {
              ...f.notifications.order_delivered,
              completedAt: nowIso,
            },
          },
        },
      };

      db.orderStatusHistory = [
        {
          id: `osh-${crypto.randomUUID().slice(0, 8)}`,
          orderId,
          previousStatus,
          newStatus: 'Delivered',
          updatedAt: nowIso,
          note: 'Stage 4 completed: Order Delivered to customer.',
        },
        ...db.orderStatusHistory,
      ];
    }
  } else {
    if (input.allowOverride !== true) {
      throw new Error(
        'Admin confirmation is required to reverse a completed fulfillment stage.'
      );
    }

    if (stage === 'payment_received') {
      throw new Error(
        'Verified payment status cannot be unchecked via stage checkbox. Use Process Cancellation / Refund to reverse a paid transaction.'
      );
    }

    const reason =
      typeof input.note === 'string' && input.note.trim()
        ? input.note.trim()
        : `Admin reversed ${STAGE_LABELS[stage]} stage`;
    const previousStatus = order.orderStatus;

    let nextPackedAt = f.packedAt;
    let nextDispatchedAt = f.dispatchedAt;
    let nextDeliveredAt = f.deliveredAt;
    let fallbackOrderStatus: OrderStatus = order.orderStatus;

    if (stage === 'order_packed') {
      nextPackedAt = null;
      nextDispatchedAt = null;
      nextDeliveredAt = null;
      fallbackOrderStatus = 'Confirmed';
    } else if (stage === 'order_dispatched') {
      nextDispatchedAt = null;
      nextDeliveredAt = null;
      fallbackOrderStatus = nextPackedAt ? 'Packed' : 'Confirmed';
    } else if (stage === 'order_delivered') {
      nextDeliveredAt = null;
      fallbackOrderStatus = nextDispatchedAt ? 'Shipped' : 'Packed';
    }

    db.orders[idx] = {
      ...order,
      orderStatus: fallbackOrderStatus,
      updatedAt: nowIso,
      fulfillment: {
        ...f,
        packedAt: nextPackedAt,
        dispatchedAt: nextDispatchedAt,
        deliveredAt: nextDeliveredAt,
        notifications: {
          ...f.notifications,
          order_packed: {
            ...f.notifications.order_packed,
            completedAt: nextPackedAt,
          },
          order_dispatched: {
            ...f.notifications.order_dispatched,
            completedAt: nextDispatchedAt,
          },
          order_delivered: {
            ...f.notifications.order_delivered,
            completedAt: nextDeliveredAt,
          },
        },
      },
    };

    db.orderStatusHistory = [
      {
        id: `osh-${crypto.randomUUID().slice(0, 8)}`,
        orderId,
        previousStatus,
        newStatus: fallbackOrderStatus,
        updatedAt: nowIso,
        note: `Stage Reversed (${STAGE_LABELS[stage]}): ${reason}`,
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
      `Order ${orderId}: ${STAGE_LABELS[stage]}`,
      completed
        ? `Marked "${STAGE_LABELS[stage]}" completed.`
        : `Reversed "${STAGE_LABELS[stage]}" stage.`
    );
    saveDb(liveDb);
  }

  return getAdminOrderDetail(orderId, demo);
}

export function issueCanonicalOrderReceipt(orderId: string, demo = false) {
  const liveDb = demo ? null : getDb();
  const demoDb = demo ? getDemoDb() : null;
  const db = demoDb ?? liveDb!;
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) {
    throw new Error('Order not found.');
  }

  const order = hydrateOrderFulfillment(db.orders[idx], db.orderStatusHistory);
  const isPaid =
    order.payment.status === 'Paid' ||
    order.payment.status === 'Partially Refunded' ||
    order.payment.status === 'Refunded';
  if (!isPaid) {
    throw new Error(
      'Payment receipt cannot be generated for an unverified or unpaid transaction.'
    );
  }

  const f = order.fulfillment!;
  if (f.receiptNumber && f.receiptGeneratedAt) {
    return getAdminOrderDetail(orderId, demo);
  }

  const nowIso = new Date().toISOString();
  const receiptNumber = f.receiptNumber ?? `RCPT-${order.id}`;
  db.orders[idx] = {
    ...order,
    updatedAt: nowIso,
    fulfillment: {
      ...f,
      receiptNumber,
      receiptGeneratedAt: f.receiptGeneratedAt ?? nowIso,
    },
  };

  if (demoDb) {
    saveDemoDb(demoDb);
  } else if (liveDb) {
    saveDb(liveDb);
  }

  return getAdminOrderDetail(orderId, demo);
}

export function recordOrderWhatsAppNotification(
  orderId: string,
  input: {
    stage?: unknown;
    action?: unknown;
    phoneUsed?: unknown;
  },
  demo = false
) {
  const stage =
    typeof input.stage === 'string' &&
    FULFILLMENT_STAGES.includes(input.stage as FulfillmentStageKey)
      ? (input.stage as FulfillmentStageKey)
      : null;
  if (!stage) {
    throw new Error('Invalid notification stage specified.');
  }

  const action =
    input.action === 'admin_confirmed_sent'
      ? 'admin_confirmed_sent'
      : 'whatsapp_opened';

  const liveDb = demo ? null : getDb();
  const demoDb = demo ? getDemoDb() : null;
  const db = demoDb ?? liveDb!;
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) {
    throw new Error('Order not found.');
  }

  const order = hydrateOrderFulfillment(db.orders[idx], db.orderStatusHistory);
  const f = order.fulfillment!;
  const currentNotif = f.notifications[stage];
  if (!currentNotif.completedAt) {
    throw new Error(
      `Complete "${STAGE_LABELS[stage]}" before recording WhatsApp notification activity.`
    );
  }

  const nowIso = new Date().toISOString();
  const phoneUsed =
    typeof input.phoneUsed === 'string' && input.phoneUsed.trim()
      ? input.phoneUsed.trim().slice(0, 32)
      : currentNotif.lastPhoneUsed ?? order.customer.phone;

  const updatedNotif: StageNotificationRecord =
    action === 'whatsapp_opened'
      ? {
          ...currentNotif,
          whatsappClickedAt: nowIso,
          whatsappClickCount: (currentNotif.whatsappClickCount || 0) + 1,
          lastPhoneUsed: phoneUsed,
        }
      : {
          ...currentNotif,
          adminConfirmedSentAt: nowIso,
          lastPhoneUsed: phoneUsed,
        };

  db.orders[idx] = {
    ...order,
    fulfillment: {
      ...f,
      notifications: {
        ...f.notifications,
        [stage]: updatedNotif,
      },
    },
  };

  if (demoDb) {
    saveDemoDb(demoDb);
  } else if (liveDb) {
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
