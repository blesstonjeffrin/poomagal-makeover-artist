import React, {useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Package,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import type {
  FulfillmentStageKey,
  OrderRecord,
  OrderStatusHistoryRecord,
  PaymentTransactionRecord,
  RefundRecord,
} from '../../types';
import {formatINR} from '../../hooks/usePageMeta';
import {buildOrderStageWhatsAppUrl} from '../../utils/whatsapp';
import {
  downloadOrderPaymentReceiptPdf,
  openOrderPaymentReceiptPdf,
} from '../../utils/paymentReceiptPdf';
import {isSupabaseConfigured} from '../../lib/supabase';
import {
  adminIssueCanonicalReceiptSupabase,
  adminRecordWhatsAppNotificationSupabase,
  adminUpdateFulfillmentStageSupabase,
} from '../../services/orderService';

interface OrderDetailPayload {
  order: OrderRecord;
  statusHistory: OrderStatusHistoryRecord[];
  transactions: PaymentTransactionRecord[];
  refunds: RefundRecord[];
}

interface OrderFulfillmentPanelProps {
  order: OrderRecord;
  demoMode: boolean;
  compact?: boolean;
  onOrderUpdated: (detail: OrderDetailPayload) => void;
  onSuccess: (msg: string) => void;
  onError: (msg: string) => void;
  onUnauthorized: () => void;
  onRequestConfirm: (cfg: {
    title: string;
    description: string;
    confirmLabel: string;
    danger?: boolean;
    onConfirm: () => Promise<void>;
  }) => void;
}

const WhatsAppLogoIcon: React.FC<{className?: string}> = ({className = 'w-4 h-4'}) => (
  <svg
    viewBox="0 0 32 32"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M16.01 3.2C8.94 3.2 3.2 8.94 3.2 16c0 2.26.59 4.46 1.71 6.4L3.1 29l6.77-1.77A12.74 12.74 0 0 0 16 28.8c7.07 0 12.8-5.73 12.8-12.8S23.07 3.2 16.01 3.2Zm0 23.43c-2 0-3.96-.54-5.67-1.56l-.41-.24-4.02 1.05 1.07-3.92-.26-.4A10.63 10.63 0 0 1 5.36 16c0-5.88 4.78-10.66 10.66-10.66 5.87 0 10.65 4.78 10.65 10.66 0 5.87-4.78 10.63-10.66 10.63Zm5.84-7.97c-.32-.16-1.89-.93-2.18-1.04-.29-.11-.5-.16-.72.16-.21.32-.83 1.04-1.01 1.25-.19.22-.37.24-.69.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.49.14-.65.14-.14.32-.37.48-.56.16-.19.21-.32.32-.53.11-.22.05-.4-.03-.56-.08-.16-.72-1.73-.99-2.37-.26-.62-.53-.54-.72-.55h-.61c-.21 0-.56.08-.85.4-.29.32-1.12 1.1-1.12 2.67s1.15 3.1 1.31 3.31c.16.21 2.26 3.45 5.48 4.84.77.33 1.37.53 1.83.68.77.24 1.47.21 2.02.13.62-.09 1.89-.77 2.16-1.52.27-.75.27-1.39.19-1.52-.08-.13-.29-.21-.61-.37Z" />
  </svg>
);

function formatStageTimestamp(iso: string | null | undefined): string {
  if (!iso) return 'Pending';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

const STAGE_META: {
  key: FulfillmentStageKey;
  title: string;
  buttonLabel: string;
  whatsappLabel: string;
  icon: React.ComponentType<{className?: string}>;
}[] = [
  {
    key: 'payment_received',
    title: 'PAYMENT RECEIVED',
    buttonLabel: 'Mark Payment Received',
    whatsappLabel: 'Send Confirmation',
    icon: ShieldCheck,
  },
  {
    key: 'order_packed',
    title: 'ORDER PACKED',
    buttonLabel: 'Mark Packed',
    whatsappLabel: 'Send Packed Update',
    icon: Package,
  },
  {
    key: 'order_dispatched',
    title: 'ORDER DISPATCHED',
    buttonLabel: 'Mark Dispatched',
    whatsappLabel: 'Send Dispatch Update',
    icon: Truck,
  },
  {
    key: 'order_delivered',
    title: 'ORDER DELIVERED',
    buttonLabel: 'Mark Delivered',
    whatsappLabel: 'Send Delivery Update',
    icon: CheckCircle2,
  },
];

export const OrderFulfillmentPanel: React.FC<OrderFulfillmentPanelProps> = ({
  order,
  demoMode,
  compact = false,
  onOrderUpdated,
  onSuccess,
  onError,
  onUnauthorized,
  onRequestConfirm,
}) => {
  const [busyStage, setBusyStage] = useState<string | null>(null);
  const [trackingInput, setTrackingInput] = useState(
    order.fulfillment?.trackingNumber ?? ''
  );
  const [courierInput, setCourierInput] = useState(
    order.fulfillment?.courierName ?? ''
  );
  const [paymentRefInput, setPaymentRefInput] = useState(
    order.payment.transactionId ?? ''
  );
  const [receiptBusy, setReceiptBusy] = useState<'download' | 'open' | null>(null);

  const fulfillment = order.fulfillment;
  const isTerminalClosed =
    order.orderStatus === 'Cancelled' ||
    order.orderStatus === 'Refunded' ||
    order.orderStatus === 'Returned';

  const stageDone: Record<FulfillmentStageKey, boolean> = {
    payment_received: Boolean(fulfillment?.paymentReceivedAt) && order.payment.status === 'Paid',
    order_packed: Boolean(fulfillment?.packedAt),
    order_dispatched: Boolean(fulfillment?.dispatchedAt),
    order_delivered: Boolean(fulfillment?.deliveredAt),
  };

  const stageTimestamp: Record<FulfillmentStageKey, string | null> = {
    payment_received: fulfillment?.paymentReceivedAt ?? null,
    order_packed: fulfillment?.packedAt ?? null,
    order_dispatched: fulfillment?.dispatchedAt ?? null,
    order_delivered: fulfillment?.deliveredAt ?? null,
  };

  const canCompleteStage = (stage: FulfillmentStageKey): {ok: boolean; reason?: string} => {
    if (isTerminalClosed) {
      return {
        ok: false,
        reason: `Order is currently "${order.orderStatus}" and cannot advance fulfillment.`,
      };
    }
    switch (stage) {
      case 'payment_received':
        if (
          order.payment.status === 'Refunded' ||
          order.payment.status === 'Partially Refunded'
        ) {
          return {
            ok: false,
            reason: 'Refunded orders cannot be marked as Payment Received.',
          };
        }
        return {ok: true};
      case 'order_packed':
        if (!stageDone.payment_received) {
          return {ok: false, reason: 'Confirm Payment Received before packing.'};
        }
        return {ok: true};
      case 'order_dispatched':
        if (!stageDone.order_packed) {
          return {ok: false, reason: 'Mark Order Packed before dispatching.'};
        }
        return {ok: true};
      case 'order_delivered':
        if (!stageDone.order_dispatched) {
          return {ok: false, reason: 'Mark Order Dispatched before marking Delivered.'};
        }
        return {ok: true};
    }
  };

  const callStageMutation = async (payload: {
    stage: FulfillmentStageKey;
    completed: boolean;
    confirmManualPayment?: boolean;
    transactionRef?: string;
    trackingNumber?: string;
    courierName?: string;
    allowOverride?: boolean;
    note?: string;
  }) => {
    if (busyStage) return;
    setBusyStage(payload.stage);
    try {
      let detail: OrderDetailPayload;
      if (isSupabaseConfigured && !demoMode) {
        detail = await adminUpdateFulfillmentStageSupabase(order.id, payload);
      } else {
        const res = await fetch(
          `/api/admin/orders/${order.id}/stages${demoMode ? '?demo=true' : ''}`,
          {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload),
          }
        );
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        const data = (await res.json()) as Partial<OrderDetailPayload> & {
          ok?: boolean;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.order) {
          throw new Error(data.error ?? 'Failed to update order stage.');
        }

        detail = {
          order: data.order,
          statusHistory: data.statusHistory ?? [],
          transactions: data.transactions ?? [],
          refunds: data.refunds ?? [],
        };
      }
      onOrderUpdated(detail);

      // Step 2: Automatically generate & download Payment Receipt PDF when Payment Received is confirmed
      if (payload.stage === 'payment_received' && payload.completed) {
        try {
          await downloadOrderPaymentReceiptPdf(detail.order);
          onSuccess(
            `Payment Received confirmed for ${detail.order.id} & Receipt (${
              detail.order.fulfillment?.receiptNumber ?? `RCPT-${detail.order.id}`
            }) downloaded. Click Send Confirmation to open WhatsApp and attach the PDF.`
          );
        } catch (pdfErr) {
          onSuccess(
            `Payment Received confirmed for ${detail.order.id}, but automatic receipt download hit an issue: ${
              pdfErr instanceof Error ? pdfErr.message : 'Download error'
            }. Use Download Receipt to retry.`
          );
        }
      } else {
        onSuccess(
          payload.completed
            ? `Order ${detail.order.id}: "${payload.stage.replace('_', ' ')}" marked completed.`
            : `Order ${detail.order.id}: Stage reverted safely.`
        );
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update order stage.');
    } finally {
      setBusyStage(null);
    }
  };

  const handleToggleStage = (stage: FulfillmentStageKey) => {
    if (busyStage) return;
    const isCompleted = stageDone[stage];

    if (isCompleted) {
      if (stage === 'payment_received') {
        onError(
          'Verified payment records cannot be unchecked here. Use "Process Cancellation / Refund" in Order Details if needed.'
        );
        return;
      }
      onRequestConfirm({
        title: `Reverse "${STAGE_META.find((s) => s.key === stage)?.title}"?`,
        description: `Are you sure you want to revert this stage on order ${order.id}? Any downstream fulfillment stage completed after it will also be cleared in the order history.`,
        confirmLabel: 'Confirm & Revert Stage',
        danger: true,
        onConfirm: async () => {
          await callStageMutation({
            stage,
            completed: false,
            allowOverride: true,
            note: 'Reverted manually by administrator',
          });
        },
      });
      return;
    }

    const prereq = canCompleteStage(stage);
    if (!prereq.ok) {
      onError(prereq.reason ?? 'Previous stage must be completed first.');
      return;
    }

    if (stage === 'payment_received' && order.payment.status !== 'Paid') {
      onRequestConfirm({
        title: 'Confirm Verified Payment Received',
        description: `Confirm that ${formatINR(
          order.summary.finalOrderAmount
        )} has been received for order ${
          order.id
        } (${order.payment.methodLabel}). This verifies payment in the ledger, prepares the canonical Payment Receipt PDF, and marks Stage 1 completed.`,
        confirmLabel: 'Confirm Payment & Generate Receipt',
        onConfirm: async () => {
          await callStageMutation({
            stage: 'payment_received',
            completed: true,
            confirmManualPayment: true,
            transactionRef: paymentRefInput.trim() || undefined,
          });
        },
      });
      return;
    }

    void callStageMutation({
      stage,
      completed: true,
      trackingNumber:
        stage === 'order_dispatched' ? trackingInput.trim() || undefined : undefined,
      courierName:
        stage === 'order_dispatched' ? courierInput.trim() || undefined : undefined,
    });
  };

  const recordNotificationTracking = async (
    stage: FulfillmentStageKey,
    action: 'whatsapp_opened' | 'admin_confirmed_sent',
    phoneUsed?: string
  ) => {
    try {
      if (isSupabaseConfigured && !demoMode) {
        const sbDetail = await adminRecordWhatsAppNotificationSupabase(order.id, {
          stage,
          action,
          phoneUsed,
        });
        onOrderUpdated(sbDetail);
        return;
      }
      const res = await fetch(
        `/api/admin/orders/${order.id}/notifications${demoMode ? '?demo=true' : ''}`,
        {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({stage, action, phoneUsed}),
        }
      );
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as Partial<OrderDetailPayload> & {
        ok?: boolean;
        error?: string;
      };
      if (res.ok && data.ok && data.order) {
        onOrderUpdated({
          order: data.order,
          statusHistory: data.statusHistory ?? [],
          transactions: data.transactions ?? [],
          refunds: data.refunds ?? [],
        });
      }
    } catch {
      // Do not block WhatsApp Click-to-Chat navigation on telemetry failure
    }
  };

  const handleOpenWhatsApp = (stage: FulfillmentStageKey) => {
    const wa = buildOrderStageWhatsAppUrl(order, stage);
    if (!wa.ok || !wa.url) {
      onError(wa.error ?? 'Customer phone number is missing or invalid.');
      return;
    }
    const opened = window.open(wa.url, '_blank', 'noopener,noreferrer');
    if (!opened) {
      onError(
        'Popup blocked while opening WhatsApp. Please allow popups for this admin page or try again.'
      );
      return;
    }
    void recordNotificationTracking(stage, 'whatsapp_opened', wa.phone.displayPhone);
    onSuccess(
      stage === 'payment_received'
        ? `Opened WhatsApp for ${wa.phone.displayPhone}. Please attach the downloaded Payment Receipt PDF and press Send in WhatsApp.`
        : `Opened WhatsApp with the pre-filled message for ${wa.phone.displayPhone}. Please press Send inside WhatsApp.`
    );
  };

  const ensureCanonicalReceiptReady = async (): Promise<OrderRecord> => {
    if (isSupabaseConfigured && !demoMode) {
      const sbDetail = await adminIssueCanonicalReceiptSupabase(order.id);
      onOrderUpdated(sbDetail);
      return sbDetail.order;
    }
    const res = await fetch(
      `/api/admin/orders/${order.id}/receipt${demoMode ? '?demo=true' : ''}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
      }
    );
    if (res.status === 401) {
      onUnauthorized();
      throw new Error('Admin session expired.');
    }
    const data = (await res.json()) as Partial<OrderDetailPayload> & {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.order) {
      throw new Error(data.error ?? 'Unable to validate payment receipt.');
    }
    onOrderUpdated({
      order: data.order,
      statusHistory: data.statusHistory ?? [],
      transactions: data.transactions ?? [],
      refunds: data.refunds ?? [],
    });
    return data.order;
  };

  const handleReceiptAction = async (mode: 'download' | 'open') => {
    if (receiptBusy) return;
    setReceiptBusy(mode);
    try {
      const canonicalOrder = await ensureCanonicalReceiptReady();
      if (mode === 'download') {
        await downloadOrderPaymentReceiptPdf(canonicalOrder);
        onSuccess(
          `Downloaded Payment Receipt (${
            canonicalOrder.fulfillment?.receiptNumber ?? `RCPT-${canonicalOrder.id}`
          }).`
        );
      } else {
        await openOrderPaymentReceiptPdf(canonicalOrder);
      }
    } catch (err) {
      onError(
        err instanceof Error
          ? err.message
          : 'Failed to generate Payment Receipt PDF.'
      );
    } finally {
      setReceiptBusy(null);
    }
  };

  const sampleWaCheck = buildOrderStageWhatsAppUrl(order, 'payment_received');

  return (
    <div className="space-y-2.5">
      {/* Missing / Invalid Phone Warning */}
      {!sampleWaCheck.phone.valid && (
        <div className="p-2.5 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[11px] flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>
            WhatsApp unavailable: {sampleWaCheck.phone.error ?? 'Customer phone invalid.'}
          </span>
        </div>
      )}

      {/* Pending payment manual ref input when Payment Received is not yet done */}
      {!stageDone.payment_received &&
        order.payment.status !== 'Refunded' &&
        order.payment.status !== 'Partially Refunded' &&
        !compact && (
          <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs">
            <span className="text-[11px] font-medium text-[#77766F]">
              UPI / Bank Reference (optional):
            </span>
            <input
              type="text"
              value={paymentRefInput}
              onChange={(e) => setPaymentRefInput(e.target.value)}
              placeholder="e.g. UPI-4321987654"
              className="flex-1 min-w-[160px] h-8 px-2.5 rounded-md bg-[#FFFFFF] border border-[#E6E1D6] text-xs text-[#25251F]"
            />
          </div>
        )}

      {/* 4 Stage Controls */}
      <div className="grid grid-cols-1 gap-2">
        {STAGE_META.map((meta) => {
          const done = stageDone[meta.key];
          const ts = stageTimestamp[meta.key];
          const isBusy = busyStage === meta.key;
          const prereq = canCompleteStage(meta.key);
          const notif = fulfillment?.notifications?.[meta.key];
          const waInfo = buildOrderStageWhatsAppUrl(order, meta.key);
          const StageIcon = meta.icon;

          return (
            <div
              key={meta.key}
              className={`rounded-xl border p-3 transition-colors ${
                done
                  ? 'bg-[#FAF8F2] border-[#C6A15B]/75'
                  : 'bg-[#FFFFFF] border-[#E6E1D6]'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                {/* Left: Checkbox + Stage Title + Completion Timestamp */}
                <div className="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    disabled={
                      Boolean(busyStage) || (!done && !prereq.ok)
                    }
                    onClick={() => handleToggleStage(meta.key)}
                    title={
                      done
                        ? meta.key === 'payment_received'
                          ? 'Payment Verified'
                          : 'Click to revert stage (confirmation required)'
                        : prereq.ok
                        ? meta.buttonLabel
                        : prereq.reason
                    }
                    aria-label={`${meta.title} — ${done ? 'Completed' : 'Pending'}`}
                    className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-all ${
                      done
                        ? 'bg-[#064E3B] border-[#064E3B] text-[#FFFFFF] hover:bg-[#022C22]'
                        : prereq.ok
                        ? 'bg-[#FFFFFF] border-[#C6A15B] hover:border-[#064E3B]'
                        : 'bg-[#F1EDE3] border-[#E6E1D6] opacity-50 cursor-not-allowed'
                    }`}
                  >
                    {isBusy ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : done ? (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : null}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wider uppercase text-[#022C22]">
                        <StageIcon
                          className={`w-3.5 h-3.5 ${
                            done ? 'text-[#064E3B]' : 'text-[#C6A15B]'
                          }`}
                        />
                        {meta.title}
                      </span>

                      {done ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-[10px] font-semibold">
                          ✓ Completed
                        </span>
                      ) : (
                        <span className="inline-flex px-2 py-0.5 rounded-full bg-[#F1EDE3] text-[#77766F] text-[10px] font-medium">
                          Pending
                        </span>
                      )}

                      {meta.key === 'payment_received' &&
                        done &&
                        fulfillment?.receiptNumber && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FFFFFF] border border-[#C6A15B]/60 text-[10px] font-mono text-[#064E3B]">
                            <FileText className="w-3 h-3 text-[#C6A15B]" />
                            {fulfillment.receiptNumber}
                          </span>
                        )}
                    </div>

                    <p className="text-[11px] text-[#77766F] mt-0.5 tabular-nums">
                      {done
                        ? `Completed: ${formatStageTimestamp(ts)}`
                        : prereq.ok
                        ? `Ready — click checkbox to ${meta.buttonLabel.toLowerCase()}`
                        : prereq.reason}
                    </p>

                    {meta.key === 'order_dispatched' && done && fulfillment?.trackingNumber && (
                      <p className="text-[11px] text-[#064E3B] font-medium mt-0.5">
                        Tracking: {fulfillment.trackingNumber}
                        {fulfillment.courierName ? ` (${fulfillment.courierName})` : ''}
                      </p>
                    )}

                    {/* Optional tracking inputs before dispatching */}
                    {meta.key === 'order_dispatched' && !done && prereq.ok && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          value={trackingInput}
                          onChange={(e) => setTrackingInput(e.target.value)}
                          placeholder="Tracking / AWB No. (optional)"
                          className="h-7 px-2 rounded bg-[#FAF8F2] border border-[#E6E1D6] text-[11px] text-[#25251F] w-44"
                        />
                        <input
                          type="text"
                          value={courierInput}
                          onChange={(e) => setCourierInput(e.target.value)}
                          placeholder="Courier (e.g. DTDC)"
                          className="h-7 px-2 rounded bg-[#FAF8F2] border border-[#E6E1D6] text-[11px] text-[#25251F] w-32"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: WhatsApp Notification + Receipt Actions (shown when stage completed) */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 pl-7 lg:pl-0">
                  {!done && prereq.ok && (
                    <button
                      type="button"
                      disabled={Boolean(busyStage)}
                      onClick={() => handleToggleStage(meta.key)}
                      className="px-3 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      {isBusy && <Loader2 className="w-3 h-3 animate-spin" />}
                      {meta.buttonLabel}
                    </button>
                  )}

                  {done && (
                    <>
                      {/* PDF Receipt controls for Payment Received */}
                      {meta.key === 'payment_received' && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={receiptBusy !== null}
                            onClick={() => void handleReceiptAction('download')}
                            className="px-2.5 py-1.5 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                          >
                            {receiptBusy === 'download' ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <Download className="w-3 h-3 text-[#C6A15B]" />
                            )}
                            Download Receipt
                          </button>
                          <button
                            type="button"
                            disabled={receiptBusy !== null}
                            onClick={() => void handleReceiptAction('open')}
                            title="Open Payment Receipt PDF in new tab"
                            className="px-2.5 py-1.5 rounded-lg border border-[#C6A15B]/75 bg-[#FFFFFF] hover:bg-[#FAF8F2] text-[#064E3B] text-[11px] font-medium inline-flex items-center gap-1 disabled:opacity-50 transition-colors"
                          >
                            {receiptBusy === 'open' ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <ExternalLink className="w-3 h-3" />
                            )}
                            Open PDF
                          </button>
                        </div>
                      )}

                      {/* WhatsApp Click-to-Chat button */}
                      {waInfo.ok ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenWhatsApp(meta.key)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#128C7E] hover:bg-[#075E54] text-[#FFFFFF] text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors shadow-xs"
                          >
                            <WhatsAppLogoIcon className="w-3.5 h-3.5 text-[#FFFFFF]" />
                            <span>{meta.whatsappLabel}</span>
                            <span className="opacity-85 font-normal tabular-nums hidden sm:inline">
                              · {waInfo.phone.displayPhone}
                            </span>
                          </button>

                          {!notif?.adminConfirmedSentAt ? (
                            <button
                              type="button"
                              onClick={() =>
                                void recordNotificationTracking(
                                  meta.key,
                                  'admin_confirmed_sent',
                                  waInfo.phone.displayPhone
                                )
                              }
                              title="Record manually after you have pressed Send inside WhatsApp"
                              className="px-2 py-1.5 rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] hover:bg-[#F1EDE3] text-[#77766F] hover:text-[#064E3B] text-[10px] font-medium transition-colors"
                            >
                              {notif?.whatsappClickedAt
                                ? 'Mark as Sent'
                                : 'Confirm Sent'}
                            </button>
                          ) : (
                            <span className="px-2 py-1 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#065F46] text-[10px] font-medium">
                              Admin confirmed sent
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="px-2.5 py-1 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-[10px] font-medium">
                          Phone Missing / Invalid
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Honest Click-to-Chat Tracking Line */}
              {done && notif?.whatsappClickedAt && (
                <div className="mt-2 pt-2 border-t border-[#E6E1D6]/70 pl-7 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#77766F]">
                  <span>
                    WhatsApp opened {notif.whatsappClickCount}× (last:{' '}
                    {formatStageTimestamp(notif.whatsappClickedAt)}) — admin confirms Send inside WhatsApp.
                  </span>
                  {meta.key === 'payment_received' && (
                    <span className="text-[#064E3B] font-medium">
                      Tip: Attach downloaded PDF receipt manually before sending.
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
