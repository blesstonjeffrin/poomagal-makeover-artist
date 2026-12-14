import React, {useCallback, useEffect, useState} from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Database,
  Download,
  Eye,
  FlaskConical,
  PackageCheck,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  OrderOverviewCounts,
  OrderRecord,
  OrderStatus,
  OrderStatusHistoryRecord,
  PaymentStatus,
  PaymentTransactionRecord,
  RefundRecord,
} from '../../types';
import {formatINR} from '../../hooks/usePageMeta';
import {
  downloadOrderInvoicePdf,
  printOrderInvoice,
} from '../../utils/exportReports';
import {isSupabaseConfigured} from '../../lib/supabase';
import {
  adminGetOrderDetailSupabase,
  adminListOrdersSupabase,
  adminProcessRefundSupabase,
  adminUpdateOrderStatusSupabase,
  adminVerifyPaymentSupabase,
} from '../../services/orderService';
import {normalizePhoneForWhatsApp} from '../../utils/whatsapp';
import {OrderFulfillmentPanel} from './OrderFulfillmentPanel';

const ALL_ORDER_STATUSES: OrderStatus[] = [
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

const PAYMENT_STATUSES: PaymentStatus[] = [
  'Paid',
  'Pending',
  'Failed',
  'Refunded',
  'Partially Refunded',
];

function formatISTDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function statusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'New Order':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]';
    case 'Confirmed':
    case 'Processing':
    case 'Packed':
      return 'bg-[#F1EDE3] text-[#064E3B] border-[#C6A15B]/55';
    case 'Shipped':
    case 'Out for Delivery':
      return 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]';
    case 'Delivered':
      return 'bg-[#064E3B] text-[#FFFFFF] border-[#064E3B]';
    case 'Cancelled':
    case 'Returned':
    case 'Refunded':
    case 'Return Requested':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]';
    default:
      return 'bg-[#FAF8F2] text-[#25251F] border-[#E6E1D6]';
  }
}

function paymentBadgeClass(status: PaymentStatus): string {
  switch (status) {
    case 'Paid':
      return 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]';
    case 'Pending':
      return 'bg-[#FEF3C7] text-[#92400E] border-[#FCD34D]';
    case 'Partially Refunded':
    case 'Refunded':
    case 'Failed':
      return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]';
    default:
      return 'bg-[#FAF8F2] text-[#25251F] border-[#E6E1D6]';
  }
}

interface AdminOrdersSectionProps {
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  onUnauthorized: () => void;
}

export const AdminOrdersSection: React.FC<AdminOrdersSectionProps> = ({
  onSuccess,
  onError,
  onUnauthorized,
}) => {
  const [overview, setOverview] = useState<OrderOverviewCounts>({
    totalOrders: 0,
    newOrders: 0,
    pendingOrders: 0,
    confirmedOrders: 0,
    shippedOrders: 0,
    deliveredOrders: 0,
    cancelledOrders: 0,
    returnedOrders: 0,
  });
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalFiltered, setTotalFiltered] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const [orderStatus, setOrderStatus] = useState('all');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [paymentMethod, setPaymentMethod] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Order detail modal state
  const [selectedDetail, setSelectedDetail] = useState<{
    order: OrderRecord;
    statusHistory: OrderStatusHistoryRecord[];
    transactions: PaymentTransactionRecord[];
    refunds: RefundRecord[];
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Status update controls
  const [nextStatus, setNextStatus] = useState<OrderStatus>('New Order');
  const [statusNote, setStatusNote] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Independent payment verification controls
  const [txnRefInput, setTxnRefInput] = useState('');
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  // Refund & cancellation controls
  const [showRefundBox, setShowRefundBox] = useState(false);
  const [refundAmountInput, setRefundAmountInput] = useState('');
  const [refundReasonInput, setRefundReasonInput] = useState('');
  const [refundNextStatus, setRefundNextStatus] = useState<
    'Refunded' | 'Cancelled'
  >('Refunded');
  const [processingRefund, setProcessingRefund] = useState(false);

  // Confirmation modal state
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  } | null>(null);

  // Order listing layout mode: smart 4-stage cards vs compact table
  const [viewMode, setViewMode] = useState<'fulfillment' | 'table'>('fulfillment');

  // Sample Demo Orders state (strictly isolated from live store.json orders)
  const [demoMode, setDemoMode] = useState(false);
  const [demoCount, setDemoCount] = useState(0);
  const [demoActionLoading, setDemoActionLoading] = useState<string | null>(null);
  const [initializedSource, setInitializedSource] = useState(false);

  const checkDemoAndInitialSource = useCallback(async () => {
    if (isSupabaseConfigured) {
      setDemoMode(false);
      setInitializedSource(true);
      return;
    }
    try {
      const [demoRes, liveRes] = await Promise.all([
        fetch('/api/admin/demo-sales/status', {cache: 'no-store'}),
        fetch('/api/admin/orders?page=1&limit=1', {cache: 'no-store'}),
      ]);
      if (demoRes.status === 401 || liveRes.status === 401) return;
      const demoData = (await demoRes.json()) as {
        ok?: boolean;
        hasDemoData?: boolean;
        orderCount?: number;
      };
      const liveData = (await liveRes.json()) as {
        ok?: boolean;
        overview?: OrderOverviewCounts;
      };
      const count = Number(demoData.orderCount || 0);
      setDemoCount(count);
      const liveTotal = Number(liveData.overview?.totalOrders || 0);
      if (liveTotal === 0 && count > 0) {
        setDemoMode(true);
      }
    } catch {
      // Ignore initialization check failures
    } finally {
      setInitializedSource(true);
    }
  }, []);

  useEffect(() => {
    void checkDemoAndInitialSource();
  }, [checkDemoAndInitialSource]);

  const fetchOrders = useCallback(
    async (targetPage = page) => {
      setLoading(true);
      try {
        if (isSupabaseConfigured && !demoMode) {
          const sbRes = await adminListOrdersSupabase({
            search: search.trim() || undefined,
            orderStatus,
            paymentStatus,
            paymentMethod,
            startDate: startDate || undefined,
            endDate: endDate || undefined,
            page: targetPage,
            limit: 10,
          });
          setOverview(sbRes.overview);
          setOrders(sbRes.orders);
          setPage(sbRes.pagination.page);
          setTotalPages(sbRes.pagination.totalPages);
          setTotalFiltered(sbRes.pagination.totalFiltered);
          return;
        }

        const params = new URLSearchParams();
        if (search.trim()) params.set('search', search.trim());
        if (orderStatus !== 'all') params.set('orderStatus', orderStatus);
        if (paymentStatus !== 'all') params.set('paymentStatus', paymentStatus);
        if (paymentMethod !== 'all') params.set('paymentMethod', paymentMethod);
        if (startDate) params.set('startDate', startDate);
        if (endDate) params.set('endDate', endDate);
        if (demoMode) params.set('demo', 'true');
        params.set('page', String(targetPage));
        params.set('limit', '10');

        const res = await fetch(`/api/admin/orders?${params.toString()}`, {
          cache: 'no-store',
        });
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          overview?: OrderOverviewCounts;
          orders?: OrderRecord[];
          pagination?: {
            page: number;
            totalPages: number;
            totalFiltered: number;
          };
          error?: string;
        };
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Failed to load orders.');
        }

        if (data.overview) setOverview(data.overview);
        if (data.orders) setOrders(data.orders);
        if (data.pagination) {
          setPage(data.pagination.page);
          setTotalPages(data.pagination.totalPages);
          setTotalFiltered(data.pagination.totalFiltered);
        }
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Unable to load orders.');
      } finally {
        setLoading(false);
      }
    },
    [
      page,
      search,
      orderStatus,
      paymentStatus,
      paymentMethod,
      startDate,
      endDate,
      demoMode,
      onUnauthorized,
      onError,
    ]
  );

  useEffect(() => {
    if (!initializedSource) return;
    void fetchOrders(1);
  }, [
    initializedSource,
    search,
    orderStatus,
    paymentStatus,
    paymentMethod,
    startDate,
    endDate,
    demoMode,
  ]);

  const handleGenerateSampleOrders = async () => {
    setDemoActionLoading('generate');
    try {
      const res = await fetch('/api/admin/demo-sales/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        orderCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? 'Failed to generate sample orders.');
      }
      setDemoCount(Number(data.orderCount || 32));
      setDemoMode(true);
      onSuccess(
        `Generated ${data.orderCount ?? 32} sample orders for Order Management testing (live customer records untouched).`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to generate sample orders.');
    } finally {
      setDemoActionLoading(null);
    }
  };

  const handleClearSampleOrders = async () => {
    setDemoActionLoading('clear');
    try {
      const res = await fetch('/api/admin/demo-sales', {method: 'DELETE'});
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as {ok?: boolean; error?: string};
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? 'Unable to clear sample orders.');
      }
      setDemoCount(0);
      setDemoMode(false);
      setSelectedDetail(null);
      onSuccess('Sample test orders cleared cleanly.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to clear sample orders.');
    } finally {
      setDemoActionLoading(null);
    }
  };

  const handleOpenDetail = async (orderId: string) => {
    setLoadingDetail(true);
    setShowRefundBox(false);
    setTxnRefInput('');
    setStatusNote('');
    try {
      if (isSupabaseConfigured && !demoMode) {
        const sbDetail = await adminGetOrderDetailSupabase(orderId);
        setSelectedDetail(sbDetail);
        setNextStatus(sbDetail.order.orderStatus);
        const refundable = Math.max(
          0,
          sbDetail.order.payment.amountPaid - sbDetail.order.payment.refundAmount
        );
        setRefundAmountInput(String(refundable));
        setRefundReasonInput('');
        return;
      }

      const res = await fetch(
        `/api/admin/orders/${orderId}${demoMode ? '?demo=true' : ''}`,
        {
          cache: 'no-store',
        }
      );
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderRecord;
        statusHistory?: OrderStatusHistoryRecord[];
        transactions?: PaymentTransactionRecord[];
        refunds?: RefundRecord[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.order) {
        throw new Error(data.error ?? 'Order details unavailable.');
      }
      setSelectedDetail({
        order: data.order,
        statusHistory: data.statusHistory ?? [],
        transactions: data.transactions ?? [],
        refunds: data.refunds ?? [],
      });
      setNextStatus(data.order.orderStatus);
      const refundable = Math.max(
        0,
        data.order.payment.amountPaid - data.order.payment.refundAmount
      );
      setRefundAmountInput(String(refundable));
      setRefundReasonInput('');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to open order details.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleOrderFulfillmentUpdated = (detail: {
    order: OrderRecord;
    statusHistory: OrderStatusHistoryRecord[];
    transactions: PaymentTransactionRecord[];
    refunds: RefundRecord[];
  }) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === detail.order.id ? detail.order : o))
    );
    setSelectedDetail((prev) =>
      prev && prev.order.id === detail.order.id ? detail : prev
    );
    if (selectedDetail && selectedDetail.order.id === detail.order.id) {
      setNextStatus(detail.order.orderStatus);
    }
    void fetchOrders(page);
  };

  const resetFilters = () => {
    setSearch('');
    setOrderStatus('all');
    setPaymentStatus('all');
    setPaymentMethod('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const executeStatusUpdate = async () => {
    if (!selectedDetail) return;
    setUpdatingStatus(true);
    try {
      if (isSupabaseConfigured && !demoMode) {
        const sbDetail = await adminUpdateOrderStatusSupabase(
          selectedDetail.order.id,
          nextStatus,
          statusNote.trim()
        );
        setSelectedDetail(sbDetail);
        setStatusNote('');
        await fetchOrders(page);
        onSuccess(`Order ${sbDetail.order.id} updated to "${sbDetail.order.orderStatus}".`);
        return;
      }

      const res = await fetch(
        `/api/admin/orders/${selectedDetail.order.id}/status${demoMode ? '?demo=true' : ''}`,
        {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            orderStatus: nextStatus,
            note: statusNote.trim(),
          }),
        }
      );
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderRecord;
        statusHistory?: OrderStatusHistoryRecord[];
        transactions?: PaymentTransactionRecord[];
        refunds?: RefundRecord[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.order) {
        throw new Error(data.error ?? 'Failed to update status.');
      }
      setSelectedDetail({
        order: data.order,
        statusHistory: data.statusHistory ?? [],
        transactions: data.transactions ?? [],
        refunds: data.refunds ?? [],
      });
      setStatusNote('');
      await fetchOrders(page);
      onSuccess(`Order ${data.order.id} updated to "${data.order.orderStatus}".`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setUpdatingStatus(false);
      setConfirmAction(null);
    }
  };

  const executeVerifyPayment = async () => {
    if (!selectedDetail) return;
    setVerifyingPayment(true);
    try {
      if (isSupabaseConfigured && !demoMode) {
        const sbDetail = await adminVerifyPaymentSupabase(
          selectedDetail.order.id,
          txnRefInput.trim()
        );
        setSelectedDetail(sbDetail);
        setTxnRefInput('');
        await fetchOrders(page);
        onSuccess(`Payment verified for order ${sbDetail.order.id}.`);
        return;
      }

      const res = await fetch(
        `/api/admin/orders/${selectedDetail.order.id}/verify-payment${demoMode ? '?demo=true' : ''}`,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({transactionRef: txnRefInput.trim()}),
        }
      );
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderRecord;
        statusHistory?: OrderStatusHistoryRecord[];
        transactions?: PaymentTransactionRecord[];
        refunds?: RefundRecord[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.order) {
        throw new Error(data.error ?? 'Payment verification failed.');
      }
      setSelectedDetail({
        order: data.order,
        statusHistory: data.statusHistory ?? [],
        transactions: data.transactions ?? [],
        refunds: data.refunds ?? [],
      });
      setTxnRefInput('');
      await fetchOrders(page);
      onSuccess(`Payment verified for order ${data.order.id}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Payment verification failed.');
    } finally {
      setVerifyingPayment(false);
      setConfirmAction(null);
    }
  };

  const executeRefund = async () => {
    if (!selectedDetail) return;
    setProcessingRefund(true);
    try {
      if (isSupabaseConfigured && !demoMode) {
        const sbDetail = await adminProcessRefundSupabase(
          selectedDetail.order.id,
          Number(refundAmountInput),
          refundReasonInput.trim() || 'Admin processed refund',
          refundNextStatus
        );
        setSelectedDetail(sbDetail);
        setNextStatus(sbDetail.order.orderStatus);
        setShowRefundBox(false);
        await fetchOrders(page);
        onSuccess(`Refund processed cleanly for ${sbDetail.order.id}.`);
        return;
      }

      const res = await fetch(
        `/api/admin/orders/${selectedDetail.order.id}/refund${demoMode ? '?demo=true' : ''}`,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            amount: Number(refundAmountInput),
            reason: refundReasonInput.trim() || 'Admin processed refund',
            nextOrderStatus: refundNextStatus,
          }),
        }
      );
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        order?: OrderRecord;
        statusHistory?: OrderStatusHistoryRecord[];
        transactions?: PaymentTransactionRecord[];
        refunds?: RefundRecord[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.order) {
        throw new Error(data.error ?? 'Refund failed.');
      }
      setSelectedDetail({
        order: data.order,
        statusHistory: data.statusHistory ?? [],
        transactions: data.transactions ?? [],
        refunds: data.refunds ?? [],
      });
      setNextStatus(data.order.orderStatus);
      setShowRefundBox(false);
      await fetchOrders(page);
      onSuccess(`Refund processed cleanly for ${data.order.id}.`);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Refund processing failed.');
    } finally {
      setProcessingRefund(false);
      setConfirmAction(null);
    }
  };

  const processingCount =
    overview.pendingOrders + overview.confirmedOrders + overview.shippedOrders;

  const primaryKpis = [
    {
      label: 'Total Orders',
      value: overview.totalOrders,
      hint: 'All recorded storefront orders',
      icon: ShoppingBag,
      accent: 'text-[#064E3B]',
    },
    {
      label: 'New Orders',
      value: overview.newOrders,
      hint: 'Awaiting initial confirmation',
      icon: Sparkles,
      accent: 'text-[#064E3B]',
    },
    {
      label: 'Processing Orders',
      value: processingCount,
      hint: `${overview.confirmedOrders} confirmed · ${overview.shippedOrders} shipped`,
      icon: Clock,
      accent: 'text-[#064E3B]',
    },
    {
      label: 'Delivered Orders',
      value: overview.deliveredOrders,
      hint: `${overview.cancelledOrders} cancelled · ${overview.returnedOrders} returned`,
      icon: PackageCheck,
      accent: 'text-[#064E3B]',
    },
  ];

  return (
    <div className="space-y-6 animate-admin-in">
      {/* Sample Orders Testing Bar */}
      <div className="bg-[#FFFDF5] border border-[#C6A15B]/75 rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#022C22]">
              <FlaskConical className="w-4 h-4 text-[#D97706]" />
              Order Testing Dataset
            </span>
            {demoMode && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold uppercase tracking-wider">
                DEMO DATA – NOT REAL ORDERS
              </span>
            )}
          </div>
          <p className="text-xs text-[#77766F]">
            {demoMode
              ? `Viewing ${demoCount} isolated sample orders (paid, pending, failed, refunded across UPI, Card, Cash & Online). Real customer orders remain separate.`
              : 'Viewing live customer orders from the showroom checkout. Switch to Sample Test Orders anytime for QA & invoice testing.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setDemoMode(false);
                setSelectedDetail(null);
              }}
              className={`px-3 py-1.5 rounded-md font-medium inline-flex items-center gap-1.5 transition-colors ${
                !demoMode
                  ? 'bg-[#064E3B] text-[#FFFFFF]'
                  : 'text-[#77766F] hover:text-[#25251F]'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              Live Orders
            </button>
            <button
              type="button"
              disabled={demoCount === 0}
              onClick={() => {
                setDemoMode(true);
                setSelectedDetail(null);
              }}
              className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                demoMode
                  ? 'bg-[#D97706] text-[#FFFFFF]'
                  : 'text-[#77766F] hover:text-[#25251F]'
              }`}
            >
              <FlaskConical className="w-3.5 h-3.5" />
              Sample Orders ({demoCount})
            </button>
          </div>

          <button
            type="button"
            disabled={demoActionLoading !== null}
            onClick={() => void handleGenerateSampleOrders()}
            className="px-3.5 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C6A15B]" />
            {demoActionLoading === 'generate'
              ? 'Generating...'
              : demoCount > 0
              ? 'Reset Sample Orders'
              : 'Generate 32 Sample Orders'}
          </button>

          {demoCount > 0 && (
            <button
              type="button"
              disabled={demoActionLoading !== null}
              onClick={() => void handleClearSampleOrders()}
              className="px-3 py-2 rounded-lg border border-[#FECACA] bg-[#FFFFFF] text-[#991B1B] hover:bg-[#FEF2F2] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Sample
            </button>
          )}
        </div>
      </div>

      {/* Primary Order Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {primaryKpis.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/70 transition-all"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#77766F]">
                  {card.label}
                </span>
                <span className="w-8 h-8 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#064E3B]" />
                </span>
              </div>
              <p className={`text-3xl font-semibold tabular-nums mt-2 ${card.accent}`}>
                {card.value}
              </p>
              <p className="text-[11px] text-[#77766F] mt-1">{card.hint}</p>
            </div>
          );
        })}
      </div>

      {/* Filter & Search Toolbar */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-3.5">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-[#77766F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Order ID, Customer Name or Phone..."
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F] placeholder:text-[#77766F] focus:border-[#064E3B] focus:bg-[#FFFFFF] focus:outline-none transition-colors"
            />
          </div>
          <div className="md:col-span-3">
            <select
              value={orderStatus}
              onChange={(e) => setOrderStatus(e.target.value)}
              aria-label="Filter by Order Status"
              className="w-full h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F] focus:border-[#064E3B] focus:outline-none"
            >
              <option value="all">All Order Statuses</option>
              {ALL_ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              aria-label="Filter by Payment Status"
              className="w-full h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F] focus:border-[#064E3B] focus:outline-none"
            >
              <option value="all">All Payments</option>
              {PAYMENT_STATUSES.map((ps) => (
                <option key={ps} value={ps}>
                  {ps}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              aria-label="Filter by Payment Method"
              className="w-full h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F] focus:border-[#064E3B] focus:outline-none"
            >
              <option value="all">All Payment Methods</option>
              <option value="upi">UPI / QR Payment</option>
              <option value="card">Credit / Debit Card</option>
              <option value="cod">Pay on Delivery / Counter</option>
              <option value="cash">Cash</option>
              <option value="online">Online Payment</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-[#F1EDE3]">
          <div className="flex flex-wrap items-center gap-2 text-xs pt-2">
            <span className="text-[#77766F] font-medium">Date Range:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Filter orders start date"
              className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F]"
            />
            <span className="text-[#77766F]">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="Filter orders end date"
              className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2">
            <div className="inline-flex rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setViewMode('fulfillment')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  viewMode === 'fulfillment'
                    ? 'bg-[#064E3B] text-[#FFFFFF]'
                    : 'text-[#77766F] hover:text-[#25251F]'
                }`}
              >
                Fulfillment &amp; WhatsApp
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  viewMode === 'table'
                    ? 'bg-[#064E3B] text-[#FFFFFF]'
                    : 'text-[#77766F] hover:text-[#25251F]'
                }`}
              >
                Compact Table
              </button>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="px-3.5 py-2 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] inline-flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#77766F]" />
              Reset
            </button>
            <button
              type="button"
              onClick={() => void fetchOrders(page)}
              className="px-4 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#C6A15B]" />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {viewMode === 'fulfillment' ? (
        <div className="space-y-4">
          {loading ? (
            <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-12 text-center text-xs text-[#77766F]">
              Loading customer orders...
            </div>
          ) : orders.length === 0 ? (
            <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-14 text-center space-y-1.5">
              <p className="text-base font-semibold text-[#25251F]">
                No customer orders found
              </p>
              <p className="text-xs text-[#77766F]">
                Orders placed via storefront checkout appear here in real time.
              </p>
            </div>
          ) : (
            orders.map((order) => {
              const phoneNorm = normalizePhoneForWhatsApp(order.customer.phone);
              const itemSummary = order.items
                .map((i) => `${i.productName} ×${i.quantity}`)
                .join(', ');

              return (
                <div
                  key={order.id}
                  className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden"
                >
                  {/* Order Smart Card Header */}
                  <div className="bg-[#FAF8F2] border-b border-[#E6E1D6] px-4 sm:px-5 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold tracking-wide text-[#064E3B] tabular-nums">
                          ORDER #{order.id}
                        </span>
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${paymentBadgeClass(
                            order.payment.status
                          )}`}
                        >
                          {order.payment.status}
                        </span>
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusBadgeClass(
                            order.orderStatus
                          )}`}
                        >
                          {order.orderStatus}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#25251F]">
                        <span>
                          <span className="text-[#77766F]">Customer:</span>{' '}
                          <strong>{order.customer.fullName}</strong>
                        </span>
                        <span className="tabular-nums">
                          <span className="text-[#77766F]">Phone:</span>{' '}
                          {phoneNorm.valid
                            ? phoneNorm.displayPhone
                            : order.customer.phone || 'Missing'}
                        </span>
                        <span className="tabular-nums font-semibold text-[#064E3B]">
                          <span className="text-[#77766F] font-normal">Amount:</span>{' '}
                          {formatINR(order.summary.finalOrderAmount)}
                        </span>
                        <span className="text-[11px] text-[#77766F]">
                          {formatISTDateTime(order.createdAt)} · {order.payment.methodLabel}
                        </span>
                      </div>

                      <p className="text-[11px] text-[#77766F] truncate">
                        Products: <span className="text-[#25251F]">{itemSummary}</span>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleOpenDetail(order.id)}
                        className="px-3.5 py-2 rounded-lg border border-[#C6A15B]/75 bg-[#FFFFFF] text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FFFFFF] hover:border-[#064E3B] transition-colors inline-flex items-center gap-1.5 text-xs font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Details
                      </button>
                    </div>
                  </div>

                  {/* Interactive 4-Stage Fulfillment, Receipt & WhatsApp Controls */}
                  <div className="p-4 sm:p-5">
                    <OrderFulfillmentPanel
                      order={order}
                      demoMode={demoMode}
                      compact
                      onOrderUpdated={handleOrderFulfillmentUpdated}
                      onSuccess={onSuccess}
                      onError={onError}
                      onUnauthorized={onUnauthorized}
                      onRequestConfirm={setConfirmAction}
                    />
                  </div>
                </div>
              );
            })
          )}

          {/* Shared Pagination Footer */}
          <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#77766F]">
            <span className="tabular-nums">
              Showing page <strong className="text-[#25251F]">{page}</strong> of{' '}
              <strong className="text-[#25251F]">{totalPages}</strong> ({totalFiltered}{' '}
              orders)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => void fetchOrders(page - 1)}
                className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] text-[#25251F] hover:bg-[#FAF8F2] disabled:opacity-45 inline-flex items-center gap-1 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => void fetchOrders(page + 1)}
                className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] text-[#25251F] hover:bg-[#FAF8F2] disabled:opacity-45 inline-flex items-center gap-1 transition-colors"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Consistent Enterprise Orders Table */
        <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                <th className="py-3.5 px-4 whitespace-nowrap">Order ID</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Customer</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Order Date</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Method / Items</th>
                <th className="py-3.5 px-4 whitespace-nowrap text-right">Amount</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Payment Status</th>
                <th className="py-3.5 px-4 whitespace-nowrap">Order Status</th>
                <th className="py-3.5 px-4 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EDE3]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-[#77766F]">
                    Loading customer orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-14 text-center space-y-1.5">
                    <p className="text-base font-semibold text-[#25251F]">
                      No customer orders found
                    </p>
                    <p className="text-xs text-[#77766F]">
                      Orders placed via storefront checkout appear here in real time.
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const itemCount = order.items.reduce(
                    (sum, i) => sum + i.quantity,
                    0
                  );
                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-[#FAF8F2]/80 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-semibold text-[#064E3B] tabular-nums whitespace-nowrap">
                        {order.id}
                      </td>
                      <td className="py-3.5 px-4 min-w-[180px]">
                        <p className="font-medium text-[#25251F]">
                          {order.customer.fullName}
                        </p>
                        <p className="text-[11px] text-[#77766F] tabular-nums">
                          {order.customer.phone} · {order.customer.email}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-[#77766F]">
                        {formatISTDateTime(order.createdAt)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <p className="text-[#25251F]">{order.payment.methodLabel}</p>
                        <p className="text-[11px] text-[#77766F] tabular-nums">
                          {itemCount} {itemCount === 1 ? 'item' : 'items'}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-[#25251F] tabular-nums text-right whitespace-nowrap">
                        {formatINR(order.summary.finalOrderAmount)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${paymentBadgeClass(
                            order.payment.status
                          )}`}
                        >
                          {order.payment.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusBadgeClass(
                            order.orderStatus
                          )}`}
                        >
                          {order.orderStatus}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleOpenDetail(order.id)}
                          className="px-3 py-1.5 rounded-lg border border-[#C6A15B]/70 bg-[#FAF8F2] text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FFFFFF] hover:border-[#064E3B] transition-colors inline-flex items-center gap-1.5 font-medium"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-3.5 border-t border-[#F1EDE3] bg-[#FAF8F2]/50 flex flex-wrap items-center justify-between gap-3 text-xs text-[#77766F]">
          <span className="tabular-nums">
            Showing page <strong className="text-[#25251F]">{page}</strong> of{' '}
            <strong className="text-[#25251F]">{totalPages}</strong> ({totalFiltered}{' '}
            orders)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => void fetchOrders(page - 1)}
              className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] text-[#25251F] hover:bg-[#FAF8F2] disabled:opacity-45 inline-flex items-center gap-1 transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" /> Prev
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => void fetchOrders(page + 1)}
              className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] text-[#25251F] hover:bg-[#FAF8F2] disabled:opacity-45 inline-flex items-center gap-1 transition-colors"
            >
              Next <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
      )}

      {/* Loading Indicator for Detail */}
      {loadingDetail && (
        <div className="fixed inset-0 z-50 bg-[#022C22]/45 backdrop-blur-[2px] flex items-center justify-center text-xs text-[#FFFFFF]">
          <div className="px-5 py-3 rounded-xl bg-[#022C22] border border-[#C6A15B]/60 shadow-lg">
            Loading order details...
          </div>
        </div>
      )}

      {/* Individual Order Details Modal */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 bg-[#022C22]/65 backdrop-blur-xs overflow-y-auto p-4 sm:p-6"
          onClick={() => setSelectedDetail(null)}
        >
          <div
            className="max-w-5xl mx-auto bg-[#FAF8F2] rounded-2xl border border-[#C6A15B]/70 shadow-2xl p-5 sm:p-7 space-y-6 text-[#25251F] animate-admin-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header + Print/PDF actions */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#E6E1D6] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-[#064E3B] font-semibold">
                  Order Record · VILVAH BRIDAL JEWELLERY | SALEM
                </p>
                <h2 className="text-2xl font-semibold text-[#25251F] tabular-nums mt-0.5">
                  {selectedDetail.order.id}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => printOrderInvoice(selectedDetail.order)}
                  className="px-3.5 py-2 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:border-[#C6A15B] transition-colors inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5 text-[#064E3B]" />
                  Print Invoice
                </button>
                <button
                  type="button"
                  onClick={() => downloadOrderInvoicePdf(selectedDetail.order)}
                  className="px-4 py-2 rounded-lg bg-[#064E3B] text-[#FFFFFF] text-xs font-medium hover:bg-[#022C22] transition-colors inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
                  Download Invoice PDF
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDetail(null)}
                  aria-label="Close order details"
                  className="w-9 h-9 rounded-lg inline-flex items-center justify-center bg-[#FFFFFF] border border-[#E6E1D6] text-[#77766F] hover:text-[#25251F]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Info Grid: Order, Customer, Delivery */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="bg-[#FFFFFF] rounded-xl border border-[#E6E1D6] p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[#064E3B] border-b border-[#F1EDE3] pb-2">
                  Order Information
                </h3>
                <p><span className="text-[#77766F]">Order ID:</span> <strong>{selectedDetail.order.id}</strong></p>
                <p><span className="text-[#77766F]">Placed:</span> {formatISTDateTime(selectedDetail.order.createdAt)}</p>
                <p><span className="text-[#77766F]">Last Updated:</span> {formatISTDateTime(selectedDetail.order.updatedAt)}</p>
                <p className="flex items-center gap-2">
                  <span className="text-[#77766F]">Status:</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${statusBadgeClass(selectedDetail.order.orderStatus)}`}>
                    {selectedDetail.order.orderStatus}
                  </span>
                </p>
              </div>

              <div className="bg-[#FFFFFF] rounded-xl border border-[#E6E1D6] p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[#064E3B] border-b border-[#F1EDE3] pb-2">
                  Customer Information
                </h3>
                <p><span className="text-[#77766F]">Full Name:</span> <strong>{selectedDetail.order.customer.fullName}</strong></p>
                <p><span className="text-[#77766F]">Phone:</span> <span className="tabular-nums">{selectedDetail.order.customer.phone}</span></p>
                <p className="break-all"><span className="text-[#77766F]">Email:</span> {selectedDetail.order.customer.email}</p>
              </div>

              <div className="bg-[#FFFFFF] rounded-xl border border-[#E6E1D6] p-4 space-y-2">
                <h3 className="text-sm font-semibold text-[#064E3B] border-b border-[#F1EDE3] pb-2">
                  Delivery Information
                </h3>
                <p>{selectedDetail.order.delivery.address}</p>
                <p>
                  {selectedDetail.order.delivery.city}, {selectedDetail.order.delivery.state} -{' '}
                  <span className="tabular-nums">{selectedDetail.order.delivery.postalCode}</span>
                </p>
                <p className="text-[#064E3B] font-medium">
                  {selectedDetail.order.delivery.method === 'pickup' ? 'Showroom Pickup' : 'Insured Courier Delivery'}
                </p>
                {selectedDetail.order.delivery.instructions && (
                  <p className="text-[#77766F] italic">
                    Note: {selectedDetail.order.delivery.instructions}
                  </p>
                )}
              </div>
            </div>

            {/* Interactive 4-Stage Fulfillment, Receipt PDF & WhatsApp Notifications */}
            <div className="bg-[#FFFFFF] rounded-xl border border-[#E6E1D6] p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1EDE3] pb-2.5">
                <h3 className="text-sm font-semibold text-[#064E3B]">
                  Order Progress, WhatsApp Notifications &amp; Payment Receipt
                </h3>
                <span className="text-[11px] text-[#77766F]">
                  Payment Received → Order Packed → Order Dispatched → Order Delivered
                </span>
              </div>
              <OrderFulfillmentPanel
                order={selectedDetail.order}
                demoMode={demoMode}
                onOrderUpdated={handleOrderFulfillmentUpdated}
                onSuccess={onSuccess}
                onError={onError}
                onUnauthorized={onUnauthorized}
                onRequestConfirm={setConfirmAction}
              />
            </div>

            {/* Product Snapshot Table */}
            <div className="bg-[#FFFFFF] rounded-xl border border-[#E6E1D6] overflow-x-auto">
              <div className="px-4 py-3 border-b border-[#F1EDE3]">
                <h3 className="text-sm font-semibold text-[#064E3B]">
                  Ordered Jewellery Items
                </h3>
              </div>
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                    <th className="py-2.5 px-4">Product</th>
                    <th className="py-2.5 px-4">SKU / Variant</th>
                    <th className="py-2.5 px-4">Qty</th>
                    <th className="py-2.5 px-4">Original Unit</th>
                    <th className="py-2.5 px-4">Discount</th>
                    <th className="py-2.5 px-4">Final Unit</th>
                    <th className="py-2.5 px-4 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EDE3]">
                  {selectedDetail.order.items.map((item, idx) => (
                    <tr key={`${item.productId}-${idx}`} className="hover:bg-[#FAF8F2]/60">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3 min-w-[190px]">
                          <img
                            src={item.productImage}
                            alt={item.productName}
                            className="w-10 h-10 rounded-lg object-cover border border-[#E6E1D6] shrink-0"
                          />
                          <span className="font-medium text-[#25251F]">
                            {item.productName}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="block font-mono text-[10px] text-[#77766F]">
                          {item.productId}
                        </span>
                        <span>{item.variantName ?? 'Standard'}</span>
                      </td>
                      <td className="py-3 px-4 tabular-nums">{item.quantity}</td>
                      <td className="py-3 px-4 tabular-nums">
                        {formatINR(item.originalUnitPrice)}
                      </td>
                      <td className="py-3 px-4 tabular-nums text-[#064E3B]">
                        {item.discountAppliedPerUnit > 0
                          ? `-${formatINR(item.discountAppliedPerUnit)}`
                          : '₹0'}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-medium">
                        {formatINR(item.finalUnitPrice)}
                      </td>
                      <td className="py-3 px-4 tabular-nums font-semibold text-right">
                        {formatINR(item.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Payment + Order Summary */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
              <div className="bg-[#FFFFFF] rounded-xl border border-[#E6E1D6] p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-[#F1EDE3] pb-2.5">
                  <h3 className="text-sm font-semibold text-[#064E3B] inline-flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-[#C6A15B]" />
                    Payment Verification &amp; Refunds
                  </h3>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${paymentBadgeClass(
                      selectedDetail.order.payment.status
                    )}`}
                  >
                    {selectedDetail.order.payment.status}
                  </span>
                </div>

                <div className="space-y-1.5">
                  <p><span className="text-[#77766F]">Payment Method:</span> <strong>{selectedDetail.order.payment.methodLabel}</strong></p>
                  <p><span className="text-[#77766F]">Transaction ID:</span> <span className="font-mono">{selectedDetail.order.payment.transactionId ?? 'Not Verified / Pending'}</span></p>
                  <p><span className="text-[#77766F]">Amount Paid:</span> <strong className="text-[#064E3B] tabular-nums">{formatINR(selectedDetail.order.payment.amountPaid)}</strong></p>
                  <p><span className="text-[#77766F]">Refund Amount:</span> <strong className="text-[#991B1B] tabular-nums">{formatINR(selectedDetail.order.payment.refundAmount)}</strong></p>
                </div>

                {(selectedDetail.order.payment.status === 'Pending' ||
                  selectedDetail.order.payment.status === 'Failed') && (
                  <div className="pt-3 border-t border-[#F1EDE3] space-y-2">
                    <p className="font-semibold text-[#064E3B] inline-flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" />
                      Independent Payment Verification
                    </p>
                    <p className="text-[11px] text-[#77766F]">
                      Changing order status never marks an order as Paid. Verify collected payment here once received.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={txnRefInput}
                        onChange={(e) => setTxnRefInput(e.target.value)}
                        placeholder="Optional Bank / UPI Reference ID"
                        className="flex-1 min-w-[160px] h-9 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
                      />
                      <button
                        type="button"
                        disabled={verifyingPayment}
                        onClick={() =>
                          setConfirmAction({
                            title: 'Verify Order Payment',
                            description: `Confirm receipt of ${formatINR(
                              selectedDetail.order.summary.finalOrderAmount
                            )} for order ${selectedDetail.order.id}? This records a verified payment transaction.`,
                            confirmLabel: 'Confirm Payment Received',
                            onConfirm: executeVerifyPayment,
                          })
                        }
                        className="px-4 h-9 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold"
                      >
                        {verifyingPayment ? 'Verifying...' : 'Verify Paid'}
                      </button>
                    </div>
                  </div>
                )}

                {(selectedDetail.order.payment.status === 'Paid' ||
                  selectedDetail.order.payment.status === 'Partially Refunded') &&
                  selectedDetail.order.payment.amountPaid -
                    selectedDetail.order.payment.refundAmount >
                    0 && (
                    <div className="pt-3 border-t border-[#F1EDE3] space-y-2">
                      {!showRefundBox ? (
                        <button
                          type="button"
                          onClick={() => setShowRefundBox(true)}
                          className="px-3.5 py-2 rounded-lg border border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#991B1B] hover:text-[#FFFFFF] transition-colors font-medium"
                        >
                          Process Cancellation / Refund
                        </button>
                      ) : (
                        <div className="p-3.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-[#991B1B]">
                              Process Verified Refund
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowRefundBox(false)}
                              className="text-[11px] underline"
                            >
                              Cancel
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              min={1}
                              max={
                                selectedDetail.order.payment.amountPaid -
                                selectedDetail.order.payment.refundAmount
                              }
                              value={refundAmountInput}
                              onChange={(e) => setRefundAmountInput(e.target.value)}
                              placeholder="Refund Amount (₹)"
                              className="h-9 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#FECACA] tabular-nums"
                            />
                            <select
                              value={refundNextStatus}
                              onChange={(e) =>
                                setRefundNextStatus(
                                  e.target.value === 'Cancelled'
                                    ? 'Cancelled'
                                    : 'Refunded'
                                )
                              }
                              className="h-9 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#FECACA]"
                            >
                              <option value="Refunded">Set Order: Refunded</option>
                              <option value="Cancelled">Set Order: Cancelled</option>
                            </select>
                          </div>
                          <input
                            type="text"
                            value={refundReasonInput}
                            onChange={(e) => setRefundReasonInput(e.target.value)}
                            placeholder="Reason for refund or cancellation"
                            className="w-full h-9 px-2.5 rounded-lg bg-[#FFFFFF] border border-[#FECACA]"
                          />
                          <button
                            type="button"
                            disabled={processingRefund}
                            onClick={() =>
                              setConfirmAction({
                                title: 'Confirm Order Refund',
                                description: `Process refund of ${formatINR(
                                  Number(refundAmountInput) || 0
                                )} for ${selectedDetail.order.id} and set status to "${refundNextStatus}"? Net revenue will be adjusted immediately.`,
                                confirmLabel: 'Confirm & Process Refund',
                                danger: true,
                                onConfirm: executeRefund,
                              })
                            }
                            className="w-full py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-[#FFFFFF] font-semibold"
                          >
                            {processingRefund ? 'Processing...' : 'Submit Refund'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
              </div>

              <div className="bg-[#FFFFFF] rounded-xl border border-[#E6E1D6] p-5 space-y-4">
                <h3 className="text-sm font-semibold text-[#064E3B] border-b border-[#F1EDE3] pb-2.5">
                  Order Summary &amp; Status Control
                </h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#77766F]">Total Product Amount</span>
                    <span className="tabular-nums">{formatINR(selectedDetail.order.summary.totalOriginalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-[#064E3B]">
                    <span>
                      Total Discount{' '}
                      {selectedDetail.order.summary.couponCode
                        ? `(incl. ${selectedDetail.order.summary.couponCode})`
                        : ''}
                    </span>
                    <span className="tabular-nums">-{formatINR(selectedDetail.order.summary.totalDiscount)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#77766F]">Shipping Charges</span>
                    <span>
                      {selectedDetail.order.summary.shippingCharges > 0
                        ? formatINR(selectedDetail.order.summary.shippingCharges)
                        : 'Complimentary'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#77766F]">Tax</span>
                    <span className="tabular-nums">{formatINR(selectedDetail.order.summary.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between pt-2.5 border-t border-[#F1EDE3] text-sm font-semibold text-[#064E3B]">
                    <span>Final Order Amount</span>
                    <span className="tabular-nums">{formatINR(selectedDetail.order.summary.finalOrderAmount)}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F1EDE3] space-y-2.5">
                  <label htmlFor="order-status-select" className="block font-semibold text-[#25251F]">
                    Update Order Status
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <select
                      id="order-status-select"
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                      className="flex-1 min-w-[160px] h-10 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
                    >
                      {ALL_ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={
                        updatingStatus ||
                        nextStatus === selectedDetail.order.orderStatus
                      }
                      onClick={() =>
                        setConfirmAction({
                          title: 'Confirm Order Status Change',
                          description: `Update order ${selectedDetail.order.id} status from "${selectedDetail.order.orderStatus}" to "${nextStatus}"? Payment status remains independent.`,
                          confirmLabel: 'Update Order Status',
                          onConfirm: executeStatusUpdate,
                        })
                      }
                      className="px-4 h-10 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold disabled:opacity-50"
                    >
                      Save Status
                    </button>
                  </div>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Optional tracking note (e.g. Courier AWB / dispatch note)"
                    className="w-full h-9 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Order Status History & Refund Records */}
            <div className="bg-[#FFFFFF] rounded-xl border border-[#E6E1D6] p-5 space-y-3 text-xs">
              <h3 className="text-sm font-semibold text-[#064E3B] border-b border-[#F1EDE3] pb-2">
                Order Tracking &amp; Status History
              </h3>
              {selectedDetail.statusHistory.length === 0 ? (
                <p className="text-[#77766F]">No status transitions recorded.</p>
              ) : (
                <ul className="divide-y divide-[#F1EDE3]">
                  {selectedDetail.statusHistory.map((h) => (
                    <li
                      key={h.id}
                      className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#064E3B] shrink-0" />
                        <span>
                          {h.previousStatus ? (
                            <>
                              <span className="text-[#77766F]">{h.previousStatus}</span>
                              {' -> '}
                              <strong className="text-[#064E3B]">{h.newStatus}</strong>
                            </>
                          ) : (
                            <strong className="text-[#064E3B]">{h.newStatus}</strong>
                          )}
                        </span>
                        {h.note && <span className="text-[#77766F]">· {h.note}</span>}
                      </div>
                      <span className="text-[11px] text-[#77766F] tabular-nums">
                        {formatISTDateTime(h.updatedAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}

              {selectedDetail.refunds.length > 0 && (
                <div className="pt-3 border-t border-[#F1EDE3] space-y-2">
                  <p className="font-semibold text-[#991B1B]">Refund Records</p>
                  {selectedDetail.refunds.map((r) => (
                    <div
                      key={r.id}
                      className="flex justify-between text-[11px] rounded-lg bg-[#FEF2F2] p-2.5 border border-[#FECACA]"
                    >
                      <span>
                        {r.transactionRef} · {r.reason}
                      </span>
                      <span className="font-semibold text-[#991B1B] tabular-nums">
                        -{formatINR(r.amount)} ({formatISTDateTime(r.processedAt)})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[60] bg-[#022C22]/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setConfirmAction(null)}
        >
          <div
            className="max-w-md w-full bg-[#FFFFFF] rounded-2xl border border-[#C6A15B]/60 p-6 space-y-4 shadow-2xl animate-admin-in"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-[#25251F]">
              {confirmAction.title}
            </h3>
            <p className="text-xs text-[#77766F] leading-relaxed">
              {confirmAction.description}
            </p>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const actionFn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await actionFn();
                }}
                className={`px-5 py-2 rounded-lg text-xs font-semibold text-[#FFFFFF] ${
                  confirmAction.danger
                    ? 'bg-[#991B1B] hover:bg-[#7F1D1D]'
                    : 'bg-[#064E3B] hover:bg-[#022C22]'
                }`}
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
