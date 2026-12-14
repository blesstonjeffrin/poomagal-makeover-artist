import {normalizeSupabaseError, requireSupabaseClient} from '../lib/supabase';
import type {
  FulfillmentStageKey,
  OrderOverviewCounts,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentMethodCode,
  PaymentStatus,
  PaymentTransactionRecord,
  RefundRecord,
  StageNotificationRecord,
} from '../types';

interface DbOrderRow {
  id: string;
  order_number: string;
  user_id: string | null;
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  delivery_method: 'courier' | 'pickup';
  subtotal: number;
  discount: number;
  coupon_code: string | null;
  shipping_charge: number;
  tax_amount: number;
  total_amount: number;
  payment_status: PaymentStatus;
  order_status: OrderStatus;
  shipping_address: {
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    postalCode?: string;
  };
  customer_notes: string | null;
  payment_received_at: string | null;
  packed_at: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  tracking_number: string | null;
  courier_name: string | null;
  receipt_number: string | null;
  receipt_generated_at: string | null;
  notification_tracking_information: Partial<
    Record<FulfillmentStageKey, StageNotificationRecord>
  > | null;
  created_at: string;
  updated_at: string;
  order_items?: {
    id: string;
    product_id: string | null;
    product_name: string;
    product_image: string;
    category: string;
    variant_name: string | null;
    quantity: number;
    original_unit_price: number;
    discount_per_unit: number;
    unit_price: number;
    subtotal: number;
  }[];
  payments?: {
    id: string;
    payment_method: PaymentMethodCode;
    payment_status: PaymentStatus;
    gateway_payment_id: string | null;
    gateway_order_id: string | null;
    amount: number;
    refund_amount: number;
    verified_at: string | null;
    created_at: string;
  }[];
}

const STAGE_LABELS: Record<FulfillmentStageKey, string> = {
  payment_received: 'Payment Received',
  order_packed: 'Order Packed',
  order_dispatched: 'Order Dispatched',
  order_delivered: 'Order Delivered',
};

function makeEmptyNotif(
  stage: FulfillmentStageKey,
  completedAt: string | null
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

function methodLabelFor(code: PaymentMethodCode | string): string {
  switch (code) {
    case 'upi':
      return 'UPI / QR Payment';
    case 'card':
      return 'Credit / Debit Card';
    case 'cod':
      return 'Pay on Delivery / Showroom Counter';
    case 'cash':
      return 'Cash';
    default:
      return 'Online Payment (Razorpay)';
  }
}

export function mapDbOrderToRecord(row: DbOrderRow): OrderRecord {
  const pay = row.payments?.[0];
  const method = (pay?.payment_method ?? 'upi') as PaymentMethodCode;
  const amountPaid =
    row.payment_status === 'Paid' ||
    row.payment_status === 'Partially Refunded' ||
    row.payment_status === 'Refunded'
      ? Number(pay?.amount ?? row.total_amount)
      : 0;
  const refundAmount = Number(pay?.refund_amount ?? 0);

  const items = (row.order_items ?? []).map((it) => ({
    productId: it.product_id ?? it.id,
    productName: it.product_name,
    productImage: it.product_image,
    category: it.category || 'Jewellery',
    variantName: it.variant_name ?? 'Standard',
    quantity: it.quantity,
    originalUnitPrice: Number(it.original_unit_price),
    discountAppliedPerUnit: Number(it.discount_per_unit),
    finalUnitPrice: Number(it.unit_price),
    subtotal: Number(it.subtotal),
  }));

  const origTotal = items.reduce(
    (s, i) => s + i.originalUnitPrice * i.quantity,
    0
  );
  const productDiscount = items.reduce(
    (s, i) => s + i.discountAppliedPerUnit * i.quantity,
    0
  );
  const couponDisc = Number(row.discount ?? 0);
  const notifs = row.notification_tracking_information ?? {};

  return {
    id: row.order_number,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    orderStatus: row.order_status,
    customer: {
      fullName: row.customer_name,
      phone: row.customer_phone,
      email: row.customer_email,
    },
    delivery: {
      address: row.shipping_address?.address ?? '',
      city: row.shipping_address?.city ?? 'Salem',
      state: row.shipping_address?.state ?? 'Tamil Nadu',
      postalCode:
        row.shipping_address?.pincode ??
        row.shipping_address?.postalCode ??
        '636001',
      instructions: row.customer_notes ?? undefined,
      method: row.delivery_method,
    },
    items,
    payment: {
      method,
      methodLabel: methodLabelFor(method),
      status: row.payment_status,
      transactionId: pay?.gateway_payment_id ?? pay?.gateway_order_id ?? null,
      amountPaid,
      refundAmount,
      verifiedAt: pay?.verified_at ?? row.payment_received_at ?? null,
    },
    summary: {
      totalOriginalAmount: origTotal || Number(row.subtotal),
      totalProductAmount: Number(row.subtotal),
      productDiscountAmount: productDiscount,
      couponCode: row.coupon_code,
      couponDiscountAmount: couponDisc,
      totalDiscount: productDiscount + couponDisc,
      shippingCharges: Number(row.shipping_charge ?? 0),
      taxAmount: Number(row.tax_amount ?? 0),
      finalOrderAmount: Number(row.total_amount),
    },
    fulfillment: {
      paymentReceivedAt: row.payment_received_at,
      packedAt: row.packed_at,
      dispatchedAt: row.dispatched_at,
      deliveredAt: row.delivered_at,
      trackingNumber: row.tracking_number,
      courierName: row.courier_name,
      receiptNumber: row.receipt_number,
      receiptGeneratedAt: row.receipt_generated_at,
      notifications: {
        payment_received: {
          ...makeEmptyNotif('payment_received', row.payment_received_at),
          ...(notifs.payment_received ?? {}),
          completedAt: row.payment_received_at,
        },
        order_packed: {
          ...makeEmptyNotif('order_packed', row.packed_at),
          ...(notifs.order_packed ?? {}),
          completedAt: row.packed_at,
        },
        order_dispatched: {
          ...makeEmptyNotif('order_dispatched', row.dispatched_at),
          ...(notifs.order_dispatched ?? {}),
          completedAt: row.dispatched_at,
        },
        order_delivered: {
          ...makeEmptyNotif('order_delivered', row.delivered_at),
          ...(notifs.order_delivered ?? {}),
          completedAt: row.delivered_at,
        },
      },
    },
  };
}

export interface VerifiedCreatedOrderResult {
  order_id: string;
  order_number: string;
  subtotal: number;
  discount: number;
  shipping_charge: number;
  total_amount: number;
  payment_status: string;
  order_status: string;
}

export async function createVerifiedOrderInSupabase(input: {
  items: {
    itemType: 'product' | 'combo';
    productId?: string;
    comboId?: string;
    variantId?: string;
    quantity: number;
  }[];
  shippingAddress: {
    address: string;
    city: string;
    state: string;
    pincode: string;
  };
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  deliveryMethod: 'courier' | 'pickup';
  paymentMethod: 'upi' | 'card' | 'cod';
  couponCode: string | null;
  customerNotes?: string;
}): Promise<VerifiedCreatedOrderResult> {
  const client = requireSupabaseClient();
  const {data, error} = await client.rpc('create_verified_order', {
    p_items: input.items,
    p_shipping_address: input.shippingAddress,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_customer_email: input.customerEmail,
    p_delivery_method: input.deliveryMethod,
    p_payment_method: input.paymentMethod,
    p_coupon_code: input.couponCode,
    p_customer_notes: input.customerNotes ?? '',
  });

  if (error || !data) {
    throw new Error(
      normalizeSupabaseError(error, 'Unable to place order. Please review your bag.')
    );
  }
  return data as VerifiedCreatedOrderResult;
}

export async function listCustomerOrders(
  userId: string
): Promise<OrderRecord[]> {
  const client = requireSupabaseClient();
  const {data, error} = await client
    .from('orders')
    .select('*, order_items(*), payments(*)')
    .eq('user_id', userId)
    .order('created_at', {ascending: false});

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Unable to load your order history.'));
  }
  return ((data as DbOrderRow[]) ?? []).map(mapDbOrderToRecord);
}

export interface PublicTrackedOrder {
  order_number: string;
  order_status: OrderStatus;
  payment_status: PaymentStatus;
  delivery_method: 'courier' | 'pickup';
  total_amount: number;
  tracking_number: string | null;
  courier_name: string | null;
  payment_received_at: string | null;
  packed_at: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  created_at: string;
  items: {
    product_name: string;
    product_image: string;
    variant_name: string | null;
    quantity: number;
    unit_price: number;
    subtotal: number;
  }[];
  history: {new_status: string; note: string; created_at: string}[];
}

export async function trackPublicOrder(
  orderNumber: string,
  phone: string
): Promise<PublicTrackedOrder | null> {
  const client = requireSupabaseClient();
  const {data, error} = await client.rpc('track_order_public', {
    p_order_number: orderNumber.trim(),
    p_phone: phone.trim(),
  });
  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Unable to look up order status.'));
  }
  return (data as PublicTrackedOrder | null) ?? null;
}

export async function adminListOrdersSupabase(params: {
  search?: string;
  orderStatus?: string;
  paymentStatus?: string;
  paymentMethod?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  limit?: number;
}): Promise<{
  overview: OrderOverviewCounts;
  orders: OrderRecord[];
  pagination: {page: number; limit: number; totalFiltered: number; totalPages: number};
}> {
  const client = requireSupabaseClient();
  const {data, error} = await client
    .from('orders')
    .select('*, order_items(*), payments(*)')
    .order('created_at', {ascending: false});

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to load orders.'));
  }

  const allOrders = ((data as DbOrderRow[]) ?? []).map(mapDbOrderToRecord);

  const overview: OrderOverviewCounts = {
    totalOrders: allOrders.length,
    newOrders: allOrders.filter((o) => o.orderStatus === 'New Order').length,
    pendingOrders: allOrders.filter((o) =>
      ['Pending', 'Processing', 'Packed', 'Out for Delivery'].includes(
        o.orderStatus as string
      )
    ).length,
    confirmedOrders: allOrders.filter((o) => o.orderStatus === 'Confirmed').length,
    shippedOrders: allOrders.filter((o) => o.orderStatus === 'Shipped').length,
    deliveredOrders: allOrders.filter((o) => o.orderStatus === 'Delivered').length,
    cancelledOrders: allOrders.filter((o) => o.orderStatus === 'Cancelled').length,
    returnedOrders: allOrders.filter((o) =>
      ['Return Requested', 'Returned', 'Refunded'].includes(o.orderStatus)
    ).length,
  };

  const q = (params.search ?? '').trim().toLowerCase();
  const filtered = allOrders.filter((o) => {
    if (
      q &&
      !o.id.toLowerCase().includes(q) &&
      !o.customer.fullName.toLowerCase().includes(q) &&
      !o.customer.phone.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (params.orderStatus && params.orderStatus !== 'all' && o.orderStatus !== params.orderStatus) {
      return false;
    }
    if (params.paymentStatus && params.paymentStatus !== 'all' && o.payment.status !== params.paymentStatus) {
      return false;
    }
    if (params.paymentMethod && params.paymentMethod !== 'all' && o.payment.method !== params.paymentMethod) {
      return false;
    }
    return true;
  });

  const limit = Math.max(1, params.limit ?? 10);
  const totalPages = Math.max(1, Math.ceil(filtered.length / limit));
  const page = Math.min(totalPages, Math.max(1, params.page ?? 1));
  const offset = (page - 1) * limit;

  return {
    overview,
    orders: filtered.slice(offset, offset + limit),
    pagination: {page, limit, totalFiltered: filtered.length, totalPages},
  };
}

export async function adminGetOrderDetailSupabase(orderNumber: string): Promise<{
  order: OrderRecord;
  statusHistory: OrderStatusHistoryRecord[];
  transactions: PaymentTransactionRecord[];
  refunds: RefundRecord[];
}> {
  const client = requireSupabaseClient();
  const {data: row, error} = await client
    .from('orders')
    .select('*, order_items(*), payments(*)')
    .eq('order_number', orderNumber)
    .single();

  if (error || !row) {
    throw new Error(normalizeSupabaseError(error, 'Order not found.'));
  }

  const dbRow = row as DbOrderRow;
  const {data: histRows} = await client
    .from('order_status_history')
    .select('*')
    .eq('order_id', dbRow.id)
    .order('created_at', {ascending: false});

  const order = mapDbOrderToRecord(dbRow);
  const statusHistory: OrderStatusHistoryRecord[] = (histRows ?? []).map(
    (h: {
      id: string;
      previous_status: OrderStatus | null;
      new_status: OrderStatus;
      note: string | null;
      created_at: string;
    }) => ({
      id: h.id,
      orderId: order.id,
      previousStatus: h.previous_status,
      newStatus: h.new_status,
      updatedAt: h.created_at,
      note: h.note ?? undefined,
    })
  );

  const transactions: PaymentTransactionRecord[] = (dbRow.payments ?? []).map(
    (p) => ({
      id: p.id,
      orderId: order.id,
      transactionRef: p.gateway_payment_id ?? p.gateway_order_id ?? order.id,
      method: p.payment_method,
      status:
        p.payment_status === 'Paid'
          ? 'Paid'
          : p.payment_status === 'Failed'
          ? 'Failed'
          : 'Pending',
      amount: Number(p.amount),
      createdAt: p.created_at,
    })
  );

  return {order, statusHistory, transactions, refunds: []};
}

const SB_STAGE_LABELS: Record<FulfillmentStageKey, string> = {
  payment_received: 'Payment Received',
  order_packed: 'Order Packed',
  order_dispatched: 'Order Dispatched',
  order_delivered: 'Order Delivered',
};

export async function adminUpdateFulfillmentStageSupabase(
  orderNumber: string,
  input: {
    stage: FulfillmentStageKey;
    completed: boolean;
    confirmManualPayment?: boolean;
    transactionRef?: string;
    trackingNumber?: string;
    courierName?: string;
    allowOverride?: boolean;
    note?: string;
  }
) {
  const client = requireSupabaseClient();
  const {data: row, error} = await client
    .from('orders')
    .select('*, order_items(*), payments(*)')
    .eq('order_number', orderNumber)
    .single();

  if (error || !row) {
    throw new Error(normalizeSupabaseError(error, 'Order not found.'));
  }

  const dbRow = row as DbOrderRow;
  const nowIso = new Date().toISOString();
  const notifs = {...(dbRow.notification_tracking_information ?? {})};

  if (input.completed) {
    if (input.stage === 'payment_received') {
      if (
        dbRow.payment_status === 'Refunded' ||
        dbRow.payment_status === 'Partially Refunded'
      ) {
        throw new Error('Refunded orders cannot be confirmed as Payment Received.');
      }
      const alreadyPaid = dbRow.payment_status === 'Paid';
      if (!alreadyPaid && input.confirmManualPayment !== true) {
        throw new Error(
          'Payment is still Pending/Failed. Confirm manual payment verification first.'
        );
      }
      const receiptNumber = dbRow.receipt_number ?? `RCPT-${dbRow.order_number}`;
      const payRef =
        input.transactionRef?.trim() ||
        `VER-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;

      await client
        .from('payments')
        .update({
          payment_status: 'Paid',
          gateway_payment_id: payRef,
          verified_at: nowIso,
        })
        .eq('order_id', dbRow.id);

      const nextStatus: OrderStatus =
        dbRow.order_status === 'New Order' ? 'Confirmed' : dbRow.order_status;

      notifs.payment_received = {
        ...(notifs.payment_received ?? makeEmptyNotif('payment_received', nowIso)),
        completedAt: dbRow.payment_received_at ?? nowIso,
      };

      await client
        .from('orders')
        .update({
          payment_status: 'Paid',
          order_status: nextStatus,
          payment_received_at: dbRow.payment_received_at ?? nowIso,
          receipt_number: receiptNumber,
          receipt_generated_at: dbRow.receipt_generated_at ?? nowIso,
          notification_tracking_information: notifs,
        })
        .eq('id', dbRow.id);

      await client.from('order_status_history').insert({
        order_id: dbRow.id,
        previous_status: dbRow.order_status,
        new_status: nextStatus,
        note: `Payment Received confirmed (${payRef}) · Receipt ${receiptNumber}`,
      });
    } else if (input.stage === 'order_packed') {
      if (dbRow.payment_status !== 'Paid' || !dbRow.payment_received_at) {
        throw new Error('Complete Payment Received before marking Order Packed.');
      }
      if (dbRow.packed_at) {
        throw new Error('Order Packed is already completed for this order.');
      }
      notifs.order_packed = {
        ...(notifs.order_packed ?? makeEmptyNotif('order_packed', nowIso)),
        completedAt: nowIso,
      };
      await client
        .from('orders')
        .update({
          order_status: 'Packed',
          packed_at: nowIso,
          notification_tracking_information: notifs,
        })
        .eq('id', dbRow.id);

      await client.from('order_status_history').insert({
        order_id: dbRow.id,
        previous_status: dbRow.order_status,
        new_status: 'Packed',
        note: 'Stage 2 completed: Order Packed.',
      });
    } else if (input.stage === 'order_dispatched') {
      if (dbRow.payment_status !== 'Paid' || !dbRow.packed_at) {
        throw new Error('Mark Order Packed before dispatching.');
      }
      if (dbRow.dispatched_at) {
        throw new Error('Order Dispatched is already completed for this order.');
      }
      notifs.order_dispatched = {
        ...(notifs.order_dispatched ?? makeEmptyNotif('order_dispatched', nowIso)),
        completedAt: nowIso,
      };
      const tn = input.trackingNumber?.trim() || dbRow.tracking_number;
      const courier = input.courierName?.trim() || dbRow.courier_name;
      await client
        .from('orders')
        .update({
          order_status: 'Shipped',
          dispatched_at: nowIso,
          tracking_number: tn,
          courier_name: courier,
          notification_tracking_information: notifs,
        })
        .eq('id', dbRow.id);

      await client.from('order_status_history').insert({
        order_id: dbRow.id,
        previous_status: dbRow.order_status,
        new_status: 'Shipped',
        note: `Stage 3 completed: Order Dispatched${tn ? ` (${tn})` : ''}.`,
      });
    } else if (input.stage === 'order_delivered') {
      if (dbRow.payment_status !== 'Paid' || !dbRow.dispatched_at) {
        throw new Error('Mark Order Dispatched before marking Order Delivered.');
      }
      if (dbRow.delivered_at) {
        throw new Error('Order Delivered is already completed for this order.');
      }
      notifs.order_delivered = {
        ...(notifs.order_delivered ?? makeEmptyNotif('order_delivered', nowIso)),
        completedAt: nowIso,
      };
      await client
        .from('orders')
        .update({
          order_status: 'Delivered',
          delivered_at: nowIso,
          notification_tracking_information: notifs,
        })
        .eq('id', dbRow.id);

      await client.from('order_status_history').insert({
        order_id: dbRow.id,
        previous_status: dbRow.order_status,
        new_status: 'Delivered',
        note: 'Stage 4 completed: Order Delivered.',
      });
    }
  } else {
    if (!input.allowOverride) {
      throw new Error('Confirmation required to revert a completed stage.');
    }
    if (input.stage === 'payment_received') {
      throw new Error(
        'Verified payment cannot be unchecked via stage checkbox. Process a refund instead.'
      );
    }

    let packedAt = dbRow.packed_at;
    let dispatchedAt = dbRow.dispatched_at;
    let deliveredAt = dbRow.delivered_at;
    let fallbackStatus: OrderStatus = dbRow.order_status;

    if (input.stage === 'order_packed') {
      packedAt = null;
      dispatchedAt = null;
      deliveredAt = null;
      fallbackStatus = 'Confirmed';
    } else if (input.stage === 'order_dispatched') {
      dispatchedAt = null;
      deliveredAt = null;
      fallbackStatus = packedAt ? 'Packed' : 'Confirmed';
    } else if (input.stage === 'order_delivered') {
      deliveredAt = null;
      fallbackStatus = dispatchedAt ? 'Shipped' : 'Packed';
    }

    await client
      .from('orders')
      .update({
        order_status: fallbackStatus,
        packed_at: packedAt,
        dispatched_at: dispatchedAt,
        delivered_at: deliveredAt,
      })
      .eq('id', dbRow.id);

    await client.from('order_status_history').insert({
      order_id: dbRow.id,
      previous_status: dbRow.order_status,
      new_status: fallbackStatus,
      note: `Stage Reversed (${SB_STAGE_LABELS[input.stage]}): ${input.note || 'Admin correction'}`,
    });
  }

  return adminGetOrderDetailSupabase(orderNumber);
}

export async function adminIssueCanonicalReceiptSupabase(orderNumber: string) {
  const client = requireSupabaseClient();
  const {data: row, error} = await client
    .from('orders')
    .select('id, order_number, payment_status, receipt_number, receipt_generated_at')
    .eq('order_number', orderNumber)
    .single();

  if (error || !row) {
    throw new Error('Order not found.');
  }
  if (!['Paid', 'Partially Refunded', 'Refunded'].includes(row.payment_status)) {
    throw new Error('Receipt cannot be generated for an unverified or unpaid order.');
  }
  if (!row.receipt_number) {
    await client
      .from('orders')
      .update({
        receipt_number: `RCPT-${row.order_number}`,
        receipt_generated_at: row.receipt_generated_at ?? new Date().toISOString(),
      })
      .eq('id', row.id);
  }
  return adminGetOrderDetailSupabase(orderNumber);
}

export async function adminRecordWhatsAppNotificationSupabase(
  orderNumber: string,
  input: {
    stage: FulfillmentStageKey;
    action: 'whatsapp_opened' | 'admin_confirmed_sent';
    phoneUsed?: string;
  }
) {
  const client = requireSupabaseClient();
  const {data: row} = await client
    .from('orders')
    .select('id, customer_phone, notification_tracking_information, payment_received_at, packed_at, dispatched_at, delivered_at')
    .eq('order_number', orderNumber)
    .single();
  if (!row) throw new Error('Order not found.');

  const nowIso = new Date().toISOString();
  const currentMap = (row.notification_tracking_information ?? {}) as Partial<
    Record<FulfillmentStageKey, StageNotificationRecord>
  >;
  const existing =
    currentMap[input.stage] ?? makeEmptyNotif(input.stage, nowIso);

  const nextEntry: StageNotificationRecord =
    input.action === 'whatsapp_opened'
      ? {
          ...existing,
          whatsappClickedAt: nowIso,
          whatsappClickCount: (existing.whatsappClickCount || 0) + 1,
          lastPhoneUsed: input.phoneUsed ?? row.customer_phone,
        }
      : {
          ...existing,
          adminConfirmedSentAt: nowIso,
          lastPhoneUsed: input.phoneUsed ?? row.customer_phone,
        };

  await client
    .from('orders')
    .update({
      notification_tracking_information: {
        ...currentMap,
        [input.stage]: nextEntry,
      },
    })
    .eq('id', row.id);

  return adminGetOrderDetailSupabase(orderNumber);
}

export async function adminFetchAllOrdersSupabase(): Promise<OrderRecord[]> {
  const client = requireSupabaseClient();
  const {data, error} = await client
    .from('orders')
    .select('*, order_items(*), payments(*)')
    .order('created_at', {ascending: false});

  if (error) {
    throw new Error(normalizeSupabaseError(error, 'Failed to load orders.'));
  }

  return ((data as DbOrderRow[]) ?? []).map(mapDbOrderToRecord);
}

export async function adminUpdateOrderStatusSupabase(
  orderNumber: string,
  nextStatus: OrderStatus,
  note?: string
) {
  const client = requireSupabaseClient();
  const {data: row, error} = await client
    .from('orders')
    .select('id, order_number, order_status')
    .eq('order_number', orderNumber)
    .single();

  if (error || !row) {
    throw new Error(normalizeSupabaseError(error, 'Order not found.'));
  }

  const nowIso = new Date().toISOString();
  const patch: Record<string, unknown> = {order_status: nextStatus};
  if (nextStatus === 'Packed') patch.packed_at = nowIso;
  if (nextStatus === 'Shipped' || nextStatus === 'Out for Delivery') {
    patch.dispatched_at = nowIso;
  }
  if (nextStatus === 'Delivered') patch.delivered_at = nowIso;

  const {error: updErr} = await client
    .from('orders')
    .update(patch)
    .eq('id', row.id);
  if (updErr) {
    throw new Error(normalizeSupabaseError(updErr, 'Failed to update status.'));
  }

  await client.from('order_status_history').insert({
    order_id: row.id,
    previous_status: row.order_status,
    new_status: nextStatus,
    note: note?.trim() || `Status updated to ${nextStatus}`,
  });

  return adminGetOrderDetailSupabase(orderNumber);
}

export async function adminVerifyPaymentSupabase(
  orderNumber: string,
  transactionRef?: string
) {
  const client = requireSupabaseClient();
  const {data: row, error} = await client
    .from('orders')
    .select('id, order_number, order_status, payment_status, receipt_number, receipt_generated_at')
    .eq('order_number', orderNumber)
    .single();

  if (error || !row) {
    throw new Error(normalizeSupabaseError(error, 'Order not found.'));
  }
  if (row.payment_status === 'Refunded') {
    throw new Error('Refunded orders cannot be verified as Paid.');
  }

  const nowIso = new Date().toISOString();
  const payRef =
    transactionRef?.trim() ||
    `VER-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  const receiptNumber = row.receipt_number ?? `RCPT-${row.order_number}`;
  const nextStatus: OrderStatus =
    row.order_status === 'New Order'
      ? 'Confirmed'
      : (row.order_status as OrderStatus);

  await client
    .from('payments')
    .update({
      payment_status: 'Paid',
      gateway_payment_id: payRef,
      verified_at: nowIso,
    })
    .eq('order_id', row.id);

  const {error: ordErr} = await client
    .from('orders')
    .update({
      payment_status: 'Paid',
      order_status: nextStatus,
      payment_received_at: nowIso,
      receipt_number: receiptNumber,
      receipt_generated_at: row.receipt_generated_at ?? nowIso,
    })
    .eq('id', row.id);
  if (ordErr) {
    throw new Error(normalizeSupabaseError(ordErr, 'Payment verification failed.'));
  }

  await client.from('order_status_history').insert({
    order_id: row.id,
    previous_status: row.order_status,
    new_status: nextStatus,
    note: `Manual payment verified (${payRef})`,
  });

  return adminGetOrderDetailSupabase(orderNumber);
}

export async function adminProcessRefundSupabase(
  orderNumber: string,
  amount: number,
  reason: string,
  nextOrderStatus: OrderStatus
) {
  const client = requireSupabaseClient();
  const {data: row, error} = await client
    .from('orders')
    .select('id, order_number, order_status, total_amount, payment_status')
    .eq('order_number', orderNumber)
    .single();

  if (error || !row) {
    throw new Error(normalizeSupabaseError(error, 'Order not found.'));
  }

  const totalAmount = Number(row.total_amount ?? 0);
  if (!Number.isFinite(amount) || amount <= 0 || amount > totalAmount) {
    throw new Error(`Refund amount must be between ₹1 and ₹${totalAmount}.`);
  }

  const nextPayStatus: PaymentStatus =
    amount >= totalAmount ? 'Refunded' : 'Partially Refunded';

  await client
    .from('payments')
    .update({
      payment_status: nextPayStatus,
      gateway_response: {
        refunded_amount: amount,
        refund_reason: reason,
        refunded_at: new Date().toISOString(),
      },
    })
    .eq('order_id', row.id);

  const {error: ordErr} = await client
    .from('orders')
    .update({
      payment_status: nextPayStatus,
      order_status: nextOrderStatus,
    })
    .eq('id', row.id);
  if (ordErr) {
    throw new Error(normalizeSupabaseError(ordErr, 'Failed to process refund.'));
  }

  await client.from('order_status_history').insert({
    order_id: row.id,
    previous_status: row.order_status,
    new_status: nextOrderStatus,
    note: `Refund ₹${amount} processed (${reason})`,
  });

  return adminGetOrderDetailSupabase(orderNumber);
}

