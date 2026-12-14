import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  Calendar,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FlaskConical,
  IndianRupee,
  PackageCheck,
  Percent,
  Printer,
  Receipt,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import type {
  AnalyticsDatePreset,
  OrderRecord,
  SalesAnalyticsResponse,
  StructuredReportResponse,
} from '../../types';
import {formatINR} from '../../hooks/usePageMeta';
import {
  downloadOrderReceiptPdf,
  downloadSalesReportCsv,
  downloadSalesReportPdf,
  downloadStructuredReportPdf,
  printSalesReport,
} from '../../utils/exportReports';
import {
  InteractiveBarChart,
  PaymentMethodChart,
  ProductPerformanceChart,
} from './AdminCharts';
import {AdminReceiptsReportsPanel} from './AdminReceiptsReportsPanel';
import {isSupabaseConfigured} from '../../lib/supabase';
import {adminGetAnalyticsSupabase} from '../../services/adminService';

const DATE_PRESETS: {id: AnalyticsDatePreset; label: string}[] = [
  {id: 'today', label: 'Today'},
  {id: 'yesterday', label: 'Yesterday'},
  {id: 'last7', label: '7 Days'},
  {id: 'last30', label: '30 Days'},
  {id: 'thisMonth', label: 'This Month'},
  {id: 'prevMonth', label: 'Prev Month'},
  {id: 'last3Months', label: '3 Months'},
  {id: 'last6Months', label: '6 Months'},
  {id: 'last12Months', label: 'Last 12 Months'},
  {id: 'thisYear', label: 'This Year'},
  {id: 'prevYear', label: 'Prev Year'},
  {id: 'custom', label: 'Custom Range'},
];

interface AdminSalesSectionProps {
  onError: (msg: string) => void;
  onSuccess?: (msg: string) => void;
  onUnauthorized: () => void;
  onOpenReports?: (demoMode: boolean) => void;
}

interface DemoStatus {
  hasDemoData: boolean;
  orderCount: number;
  generatedAt: string | null;
  availableDates: string[];
}

export const AdminSalesSection: React.FC<AdminSalesSectionProps> = ({
  onError,
  onSuccess,
  onUnauthorized,
  onOpenReports,
}) => {
  const [preset, setPreset] = useState<AnalyticsDatePreset>('last12Months');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [appliedCustom, setAppliedCustom] = useState<{
    startDate: string;
    endDate: string;
  } | null>(null);

  const [report, setReport] = useState<SalesAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [chartGranularity, setChartGranularity] = useState<
    'daily' | 'monthly' | 'yearly'
  >('monthly');
  const [showReceiptsReports, setShowReceiptsReports] = useState(false);

  // Isolated Demo Testing Mode state
  const [demoStatus, setDemoStatus] = useState<DemoStatus>({
    hasDemoData: false,
    orderCount: 0,
    generatedAt: null,
    availableDates: [],
  });
  const [demoMode, setDemoMode] = useState(false);
  const [demoActionLoading, setDemoActionLoading] = useState<string | null>(null);
  const [sampleDailyDate, setSampleDailyDate] = useState('2026-12-10');
  const [showSampleOrdersModal, setShowSampleOrdersModal] = useState(false);
  const [sampleOrders, setSampleOrders] = useState<OrderRecord[]>([]);
  const [sampleOrdersSearch, setSampleOrdersSearch] = useState('');
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);

  // Detailed Transactions filters & sort
  const [txnSearch, setTxnSearch] = useState('');
  const [txnStatusFilter, setTxnStatusFilter] = useState('all');
  const [txnMethodFilter, setTxnMethodFilter] = useState('all');
  const [txnSort, setTxnSort] = useState<
    'date-desc' | 'net-desc' | 'gross-desc' | 'refund-desc'
  >('date-desc');

  const fetchDemoStatus = useCallback(async () => {
    if (isSupabaseConfigured) {
      setDemoMode(false);
      return;
    }
    try {
      const res = await fetch('/api/admin/demo-sales/status', {
        cache: 'no-store',
      });
      if (res.status === 401) return;
      const data = await res.json();
      if (res.ok && data.ok) {
        setDemoStatus({
          hasDemoData: Boolean(data.hasDemoData),
          orderCount: Number(data.orderCount || 0),
          generatedAt: data.generatedAt ?? null,
          availableDates: Array.isArray(data.availableDates)
            ? data.availableDates
            : [],
        });
        if (!data.hasDemoData) {
          setDemoMode(false);
        } else if (
          Array.isArray(data.availableDates) &&
          data.availableDates.length > 0 &&
          !data.availableDates.includes('2026-12-10')
        ) {
          setSampleDailyDate(data.availableDates[0]);
        }
      }
    } catch {
      // Non-fatal status check
    }
  }, []);

  useEffect(() => {
    void fetchDemoStatus();
  }, [fetchDemoStatus]);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      if (isSupabaseConfigured && !demoMode) {
        const sbAnalytics = await adminGetAnalyticsSupabase(
          preset,
          preset === 'custom' && appliedCustom ? appliedCustom.startDate : undefined,
          preset === 'custom' && appliedCustom ? appliedCustom.endDate : undefined
        );
        setReport(sbAnalytics);
        return;
      }

      const params = new URLSearchParams();
      params.set('preset', preset);
      if (preset === 'custom' && appliedCustom) {
        params.set('startDate', appliedCustom.startDate);
        params.set('endDate', appliedCustom.endDate);
      }
      if (demoMode) {
        params.set('demo', 'true');
      }

      const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
        cache: 'no-store',
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as SalesAnalyticsResponse & {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? 'Unable to load sales analytics.');
      }
      setReport(data);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Analytics failed to load.');
    } finally {
      setLoading(false);
    }
  }, [preset, appliedCustom, demoMode, onUnauthorized, onError]);

  const handleGenerateDemoData = async () => {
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
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? 'Unable to generate sample sales data.');
      }
      await fetchDemoStatus();
      setDemoMode(true);
      onSuccess?.(
        `Generated ${data.orderCount} isolated sample orders across 12 months (real showroom sales & inventory untouched).`
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to generate sample data.');
    } finally {
      setDemoActionLoading(null);
    }
  };

  const handleViewSampleOrders = async () => {
    if (!demoStatus.hasDemoData) {
      onError('Generate sample sales data first to inspect sample orders.');
      return;
    }
    setDemoActionLoading('view');
    try {
      const res = await fetch('/api/admin/demo-sales/orders', {
        cache: 'no-store',
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? 'Unable to load sample orders.');
      }
      setSampleOrders(Array.isArray(data.orders) ? data.orders : []);
      setShowSampleOrdersModal(true);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to load sample orders.');
    } finally {
      setDemoActionLoading(null);
    }
  };

  const handleDownloadSampleReport = async (
    kind: 'daily' | 'monthly' | 'yearly' | 'custom'
  ) => {
    if (!demoStatus.hasDemoData) {
      onError('Generate sample sales data first before downloading sample PDFs.');
      return;
    }
    setDemoActionLoading(kind);
    try {
      const params = new URLSearchParams();
      params.set('type', kind);
      params.set('demo', 'true');
      if (kind === 'daily') {
        params.set('date', sampleDailyDate || '2026-12-10');
      } else if (kind === 'monthly') {
        params.set('month', '12');
        params.set('year', '2026');
      } else if (kind === 'yearly') {
        params.set('year', '2026');
      } else {
        params.set('startDate', '2026-01-01');
        params.set('endDate', '2026-03-31');
      }

      const res = await fetch(`/api/admin/reports?${params.toString()}`, {
        cache: 'no-store',
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as StructuredReportResponse & {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? 'Unable to generate sample report PDF.');
      }
      downloadStructuredReportPdf(data);
      onSuccess?.(
        `Downloaded Sample ${kind.charAt(0).toUpperCase() + kind.slice(1)} Report PDF (${data.periodTitle}).`
      );
    } catch (err) {
      onError(
        err instanceof Error ? err.message : 'Failed to download sample report.'
      );
    } finally {
      setDemoActionLoading(null);
    }
  };

  const handleConfirmClearDemo = async () => {
    setDemoActionLoading('clear');
    try {
      const res = await fetch('/api/admin/demo-sales', {method: 'DELETE'});
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error ?? 'Unable to clear sample data.');
      }
      setDemoStatus({
        hasDemoData: false,
        orderCount: 0,
        generatedAt: null,
        availableDates: [],
      });
      setSampleOrders([]);
      setShowSampleOrdersModal(false);
      setConfirmClearDemo(false);
      setDemoMode(false);
      onSuccess?.('All demo testing records removed. Real customer data untouched.');
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to clear sample data.');
    } finally {
      setDemoActionLoading(null);
    }
  };

  const filteredSampleOrders = useMemo(() => {
    const q = sampleOrdersSearch.trim().toLowerCase();
    if (!q) return sampleOrders;
    return sampleOrders.filter(
      (o) =>
        o.id.toLowerCase().includes(q) ||
        o.customer.fullName.toLowerCase().includes(q) ||
        o.customer.phone.toLowerCase().includes(q) ||
        o.payment.methodLabel.toLowerCase().includes(q) ||
        o.payment.status.toLowerCase().includes(q)
    );
  }, [sampleOrders, sampleOrdersSearch]);

  useEffect(() => {
    if (preset === 'custom' && !appliedCustom) return;
    void fetchAnalytics();
  }, [preset, appliedCustom, fetchAnalytics]);

  const handleSelectPreset = (next: AnalyticsDatePreset) => {
    setPreset(next);
    if (next !== 'custom') {
      setAppliedCustom(null);
    } else if (!customStart && report) {
      setCustomStart(report.startDate);
      setCustomEnd(report.endDate);
      setAppliedCustom({startDate: report.startDate, endDate: report.endDate});
    }
  };

  const handleReset = () => {
    setPreset('last12Months');
    setCustomStart('');
    setCustomEnd('');
    setAppliedCustom(null);
  };

  const filteredTransactions = useMemo(() => {
    if (!report) return [];
    const q = txnSearch.trim().toLowerCase();
    const list = report.transactions.filter((t) => {
      if (
        q &&
        !t.orderId.toLowerCase().includes(q) &&
        !t.customerName.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (txnStatusFilter !== 'all' && t.paymentStatus !== txnStatusFilter) {
        return false;
      }
      if (txnMethodFilter !== 'all' && t.paymentMethod !== txnMethodFilter) {
        return false;
      }
      return true;
    });

    const sorted = [...list];
    if (txnSort === 'net-desc') {
      sorted.sort((a, b) => b.netAmount - a.netAmount);
    } else if (txnSort === 'gross-desc') {
      sorted.sort((a, b) => b.grossAmount - a.grossAmount);
    } else if (txnSort === 'refund-desc') {
      sorted.sort((a, b) => b.refund - a.refund);
    } else {
      sorted.sort(
        (a, b) => new Date(b.orderDate).getTime() - new Date(a.orderDate).getTime()
      );
    }
    return sorted;
  }, [report, txnSearch, txnStatusFilter, txnMethodFilter, txnSort]);

  if (showReceiptsReports) {
    return (
      <AdminReceiptsReportsPanel
        initialDemoMode={demoMode}
        onClose={() => setShowReceiptsReports(false)}
        onError={onError}
        onUnauthorized={onUnauthorized}
      />
    );
  }

  if (loading && !report) {
    return (
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-10 text-center text-xs text-[#77766F]">
        Calculating verified revenue analytics...
      </div>
    );
  }

  if (!report) return null;

  const activeSeries =
    chartGranularity === 'daily'
      ? report.dailySeries
      : chartGranularity === 'yearly'
      ? report.yearlySeries
      : report.monthlySeries;

  const revenueMetrics = [
    {
      label: 'Net Revenue',
      value: formatINR(report.overview.netRevenue),
      sub: `Collected ${formatINR(report.overview.totalRevenue)} − Refunds`,
      icon: Wallet,
      featured: true,
      accent: 'text-[#FFFFFF]',
    },
    {
      label: 'Gross Sales',
      value: formatINR(report.overview.grossSales),
      sub: `${report.overview.paidOrders} paid / ${report.overview.totalOrders} total orders`,
      icon: IndianRupee,
      featured: false,
      accent: 'text-[#064E3B]',
    },
    {
      label: 'Discounts',
      value: formatINR(report.overview.totalDiscountsGiven),
      sub: 'Discounts applied on paid orders',
      icon: Percent,
      featured: false,
      accent: 'text-[#064E3B]',
    },
    {
      label: 'Refunds',
      value: formatINR(report.overview.totalRefunds),
      sub: 'Deducted from collected sales',
      icon: TrendingDown,
      featured: false,
      accent: 'text-[#991B1B]',
    },
    {
      label: 'Average Order Value',
      value: formatINR(report.overview.averageOrderValue),
      sub: 'Per verified paid order',
      icon: TrendingUp,
      featured: false,
      accent: 'text-[#064E3B]',
    },
    {
      label: 'Total Products Sold',
      value: String(report.overview.totalProductsSold),
      sub: 'Verified paid ornament units',
      icon: PackageCheck,
      featured: false,
      accent: 'text-[#064E3B]',
    },
  ];

  return (
    <div className="space-y-6 animate-admin-in">
      {/* Demo Sales Data – Testing Mode */}
      <div className="bg-[#FFFDF5] border border-[#C6A15B]/75 rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#022C22]">
                <FlaskConical className="w-4 h-4 text-[#D97706]" />
                Demo Sales Data – Testing Mode
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold tracking-wider uppercase">
                DEMO DATA – NOT REAL SALES
              </span>
              {demoStatus.hasDemoData && (
                <span className="px-2.5 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-medium">
                  {demoStatus.orderCount} Sample Orders Ready
                </span>
              )}
            </div>
            <p className="text-xs text-[#77766F]">
              Isolated sample dataset for testing analytics, order statuses, and A4 PDF/CSV reports. Stored separately from real customer orders and never alters showroom inventory or live revenue.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] p-0.5 text-[11px] shrink-0 self-start">
            <button
              type="button"
              onClick={() => setDemoMode(false)}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 ${
                !demoMode
                  ? 'bg-[#064E3B] text-[#FFFFFF]'
                  : 'text-[#77766F] hover:text-[#25251F]'
              }`}
            >
              <Database className="w-3 h-3" />
              Live Showroom Data
            </button>
            <button
              type="button"
              disabled={!demoStatus.hasDemoData}
              onClick={() => setDemoMode(true)}
              className={`px-3 py-1.5 rounded-md font-medium transition-colors inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed ${
                demoMode
                  ? 'bg-[#D97706] text-[#FFFFFF]'
                  : 'text-[#77766F] hover:text-[#25251F]'
              }`}
            >
              <FlaskConical className="w-3 h-3" />
              View Demo Analytics
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F1EDE3]">
          <button
            type="button"
            disabled={demoActionLoading !== null}
            onClick={() => void handleGenerateDemoData()}
            className="px-3.5 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-semibold transition-colors inline-flex items-center gap-1.5 disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C6A15B]" />
            {demoActionLoading === 'generate'
              ? 'Generating Sample Orders...'
              : 'Generate Sample Sales Data'}
          </button>

          <button
            type="button"
            disabled={!demoStatus.hasDemoData || demoActionLoading !== null}
            onClick={() => void handleViewSampleOrders()}
            className="px-3.5 py-2 rounded-lg bg-[#FFFFFF] border border-[#064E3B] text-[#064E3B] hover:bg-[#064E3B] hover:text-[#FFFFFF] text-xs font-medium transition-colors inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Eye className="w-3.5 h-3.5" />
            {demoActionLoading === 'view' ? 'Loading...' : 'View Sample Orders'}
          </button>

          <div className="inline-flex items-center rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] overflow-hidden">
            <select
              aria-label="Sample Daily Report Date"
              value={sampleDailyDate}
              onChange={(e) => setSampleDailyDate(e.target.value)}
              disabled={!demoStatus.hasDemoData}
              className="h-8 px-2 text-[11px] bg-[#FAF8F2] border-r border-[#E6E1D6] text-[#064E3B] font-medium disabled:opacity-50"
            >
              {(demoStatus.availableDates.length > 0
                ? demoStatus.availableDates
                : ['2026-12-10', '2026-12-08', '2026-12-05', '2026-12-01']
              ).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!demoStatus.hasDemoData || demoActionLoading !== null}
              onClick={() => void handleDownloadSampleReport('daily')}
              className="px-3 py-1.5 text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] transition-colors inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
              {demoActionLoading === 'daily'
                ? 'Preparing PDF...'
                : 'Download Sample Daily Report'}
            </button>
          </div>

          <button
            type="button"
            disabled={!demoStatus.hasDemoData || demoActionLoading !== null}
            onClick={() => void handleDownloadSampleReport('monthly')}
            className="px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-[#25251F] hover:border-[#C6A15B] text-xs font-medium transition-colors inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
            {demoActionLoading === 'monthly'
              ? 'Preparing PDF...'
              : 'Download Sample Monthly Report'}
          </button>

          <button
            type="button"
            disabled={!demoStatus.hasDemoData || demoActionLoading !== null}
            onClick={() => void handleDownloadSampleReport('yearly')}
            className="px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-[#25251F] hover:border-[#C6A15B] text-xs font-medium transition-colors inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
            {demoActionLoading === 'yearly'
              ? 'Preparing PDF...'
              : 'Download Sample Yearly Report'}
          </button>

          <button
            type="button"
            disabled={!demoStatus.hasDemoData || demoActionLoading !== null}
            onClick={() => void handleDownloadSampleReport('custom')}
            className="px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-[#25251F] hover:border-[#C6A15B] text-xs font-medium transition-colors inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
            {demoActionLoading === 'custom'
              ? 'Preparing PDF...'
              : 'Download Sample Custom Date Report'}
          </button>

          <button
            type="button"
            disabled={!demoStatus.hasDemoData || demoActionLoading !== null}
            onClick={() => setConfirmClearDemo(true)}
            className="px-3 py-2 rounded-lg bg-[#FFFFFF] border border-[#FECACA] text-[#991B1B] hover:bg-[#FEF2F2] text-xs font-medium transition-colors inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed ml-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Sample Data
          </button>
        </div>
      </div>

      {demoMode && (
        <div className="rounded-xl bg-[#FEF3C7] border border-[#F59E0B] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#92400E]">
          <div className="flex items-center gap-2 font-medium">
            <span className="px-2 py-0.5 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold uppercase tracking-wider">
              DEMO DATA – NOT REAL SALES
            </span>
            <span>
              Previewing isolated sample testing analytics. Live showroom revenue remains separate.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDemoMode(false)}
            className="underline font-semibold hover:text-[#78350F]"
          >
            Switch back to Live Showroom Data
          </button>
        </div>
      )}

      {/* Date Filter Bar + Quick Export */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-4 sm:p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-[#F1EDE3] pb-3.5">
          <div className="flex items-center gap-2 text-xs text-[#25251F]">
            <Calendar className="w-4 h-4 text-[#C6A15B]" />
            <span>
              Reporting Period:{' '}
              <strong className="tabular-nums text-[#064E3B]">
                {report.startDate} to {report.endDate}
              </strong>{' '}
              <span className="text-[#77766F]">({report.timezone})</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (onOpenReports) {
                  onOpenReports(demoMode);
                } else {
                  setShowReceiptsReports(true);
                }
              }}
              className="px-3.5 py-2 rounded-lg bg-[#022C22] hover:bg-[#064E3B] text-[#FFFFFF] border border-[#C6A15B]/50 text-xs font-medium transition-colors inline-flex items-center gap-1.5"
            >
              <Receipt className="w-3.5 h-3.5 text-[#C6A15B]" />
              Download Reports
            </button>
            <button
              type="button"
              onClick={() => downloadSalesReportCsv(report)}
              className="px-3.5 py-2 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:border-[#C6A15B] transition-colors inline-flex items-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#064E3B]" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => downloadSalesReportPdf(report)}
              className="px-3.5 py-2 rounded-lg bg-[#064E3B] text-[#FFFFFF] text-xs font-medium hover:bg-[#022C22] transition-colors inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => printSalesReport(report)}
              className="px-3.5 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] transition-colors inline-flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5 text-[#77766F]" />
              Print
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DATE_PRESETS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPreset(item.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-medium border transition-colors ${
                preset === item.id
                  ? 'bg-[#064E3B] text-[#FFFFFF] border-[#064E3B]'
                  : 'bg-[#FAF8F2] text-[#25251F] border-[#E6E1D6] hover:border-[#C6A15B]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="pt-3 border-t border-[#F1EDE3] flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-2">
              <span className="text-[#77766F]">Start Date:</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-[#77766F]">End Date:</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6]"
              />
            </label>
            <button
              type="button"
              onClick={() => {
                if (!customStart || !customEnd) {
                  onError('Please select both Start Date and End Date.');
                  return;
                }
                setAppliedCustom({startDate: customStart, endDate: customEnd});
              }}
              className="px-4 h-9 rounded-lg bg-[#064E3B] text-[#FFFFFF] font-medium hover:bg-[#022C22]"
            >
              Apply Filter
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-3.5 h-9 rounded-lg border border-[#E6E1D6] text-[#25251F] hover:bg-[#FAF8F2] inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#77766F]" /> Reset
            </button>
          </div>
        )}
      </div>

      {/* Revenue KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {revenueMetrics.map((m) => {
          const Icon = m.icon;
          return (
            <div
              key={m.label}
              className={`rounded-xl p-4 sm:p-5 border transition-all ${
                m.featured
                  ? 'bg-[#064E3B] text-[#FFFFFF] border-[#C6A15B]/70 shadow-[0_4px_16px_rgba(2,44,34,0.14)]'
                  : 'bg-[#FFFFFF] text-[#25251F] border-[#E6E1D6] shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-medium ${
                    m.featured ? 'text-[#C6A15B]' : 'text-[#77766F]'
                  }`}
                >
                  {m.label}
                </span>
                <span
                  className={`w-7 h-7 rounded-lg inline-flex items-center justify-center ${
                    m.featured
                      ? 'bg-[#022C22] text-[#C6A15B]'
                      : 'bg-[#F1EDE3] text-[#064E3B]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
              </div>
              <p className={`text-2xl font-semibold tabular-nums mt-2.5 ${m.accent}`}>
                {m.value}
              </p>
              <p
                className={`text-[11px] mt-1 ${
                  m.featured ? 'text-[#FAF8F2]/80' : 'text-[#77766F]'
                }`}
              >
                {m.sub}
              </p>
            </div>
          );
        })}
      </div>

      {/* Interactive Revenue Charts */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[#25251F]">
              Revenue &amp; Performance Analytics
            </h2>
            <p className="text-xs text-[#77766F]">
              Switch between daily, monthly, and yearly aggregations
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-[#E6E1D6] bg-[#FFFFFF] p-0.5">
            {(['daily', 'monthly', 'yearly'] as const).map((view) => (
              <button
                key={view}
                type="button"
                onClick={() => setChartGranularity(view)}
                className={`px-3.5 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                  chartGranularity === view
                    ? 'bg-[#064E3B] text-[#FFFFFF]'
                    : 'text-[#77766F] hover:text-[#25251F]'
                }`}
              >
                {view}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <InteractiveBarChart
            buckets={activeSeries}
            loading={loading}
            title={`${
              chartGranularity.charAt(0).toUpperCase() + chartGranularity.slice(1)
            } Revenue Chart`}
            subtitle={`Verified Net Revenue across ${report.startDate} to ${report.endDate}`}
          />
          <InteractiveBarChart
            buckets={activeSeries}
            loading={loading}
            title="Orders vs Revenue Chart"
            subtitle="Order volume compared against Net Revenue (₹)"
            mode="orders-vs-revenue"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PaymentMethodChart breakdown={report.paymentMethodBreakdown} />
          <ProductPerformanceChart products={report.bestSellingProducts} />
        </div>
      </div>

      {/* Past 12 Months Breakdown */}
      <div className="space-y-4">
        <InteractiveBarChart
          buckets={report.past12Months}
          loading={loading}
          title="Past 12 Months Revenue Report"
          subtitle="Monthly Net Revenue across the selected 12-month window"
        />

        <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#F1EDE3] flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-[#25251F]">
              12-Month Financial Breakdown
            </h3>
            <span className="text-[11px] text-[#77766F]">
              Verified paid orders · Asia/Kolkata
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                  <th className="py-3 px-4">Month</th>
                  <th className="py-3 px-4">Orders</th>
                  <th className="py-3 px-4">Units</th>
                  <th className="py-3 px-4">Gross Sales</th>
                  <th className="py-3 px-4">Discounts</th>
                  <th className="py-3 px-4">Refunds</th>
                  <th className="py-3 px-4 text-right">Net Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1EDE3]">
                {report.past12Months.map((m) => (
                  <tr key={m.key} className="hover:bg-[#FAF8F2]/75 transition-colors">
                    <td className="py-3 px-4 font-medium text-[#25251F]">{m.label}</td>
                    <td className="py-3 px-4 tabular-nums">{m.orders}</td>
                    <td className="py-3 px-4 tabular-nums">{m.productsSold}</td>
                    <td className="py-3 px-4 tabular-nums">{formatINR(m.grossSales)}</td>
                    <td className="py-3 px-4 tabular-nums text-[#064E3B]">
                      {formatINR(m.discounts)}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#991B1B]">
                      {formatINR(m.refunds)}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-[#064E3B] text-right">
                      {formatINR(m.netRevenue)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Best-Selling Products Table */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#F1EDE3]">
          <h3 className="text-base font-semibold text-[#25251F]">
            Best-Selling Jewellery Breakdown
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Units Sold</th>
                <th className="py-3 px-4">Total Discounts</th>
                <th className="py-3 px-4 text-right">Total Sales Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EDE3]">
              {report.bestSellingProducts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#77766F]">
                    No verified jewellery sales recorded for the selected period.
                  </td>
                </tr>
              ) : (
                report.bestSellingProducts.map((p) => (
                  <tr key={p.productId} className="hover:bg-[#FAF8F2]/75 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <img
                          src={p.productImage}
                          alt={p.productName}
                          className="w-9 h-9 rounded-lg object-cover border border-[#E6E1D6] shrink-0"
                        />
                        <span className="font-medium text-[#25251F]">
                          {p.productName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-[#77766F]">{p.category}</td>
                    <td className="py-3 px-4 tabular-nums font-semibold">{p.quantitySold}</td>
                    <td className="py-3 px-4 tabular-nums text-[#064E3B]">
                      {formatINR(p.totalDiscounts)}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-[#064E3B] text-right">
                      {formatINR(p.totalSalesAmount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Sales Transactions Table */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl shadow-[0_1px_3px_rgba(2,44,34,0.04)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#F1EDE3] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-[#25251F]">
            Sales Transactions ({filteredTransactions.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={txnSearch}
                onChange={(e) => setTxnSearch(e.target.value)}
                placeholder="Search Order ID or Customer..."
                className="h-9 pl-8 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
              />
            </div>
            <select
              value={txnStatusFilter}
              onChange={(e) => setTxnStatusFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
            >
              <option value="all">All Statuses</option>
              <option value="Paid">Paid</option>
              <option value="Pending">Pending</option>
              <option value="Failed">Failed</option>
              <option value="Partially Refunded">Partially Refunded</option>
              <option value="Refunded">Refunded</option>
            </select>
            <select
              value={txnMethodFilter}
              onChange={(e) => setTxnMethodFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
            >
              <option value="all">All Methods</option>
              <option value="upi">UPI / QR</option>
              <option value="card">Card</option>
              <option value="cod">Pay on Delivery</option>
              <option value="cash">Cash</option>
              <option value="online">Online Payment</option>
            </select>
            <select
              value={txnSort}
              onChange={(e) => setTxnSort(e.target.value as typeof txnSort)}
              className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
            >
              <option value="date-desc">Newest Date</option>
              <option value="net-desc">Highest Net</option>
              <option value="gross-desc">Highest Gross</option>
              <option value="refund-desc">Highest Refund</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-4">Order Date</th>
                <th className="py-3 px-4">Customer Name</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Gross</th>
                <th className="py-3 px-4">Discount</th>
                <th className="py-3 px-4">Refund</th>
                <th className="py-3 px-4">Net Amount</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EDE3]">
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-10 text-center text-[#77766F]">
                    No transactions match the selected filters in this date range.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((t) => (
                  <tr key={t.orderId} className="hover:bg-[#FAF8F2]/75 transition-colors">
                    <td className="py-3 px-4 font-semibold text-[#064E3B] tabular-nums">
                      {t.orderId}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-[#77766F]">
                      {new Date(t.orderDate).toLocaleString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#25251F]">{t.customerName}</td>
                    <td className="py-3 px-4">{t.paymentMethodLabel}</td>
                    <td className="py-3 px-4 tabular-nums">{formatINR(t.grossAmount)}</td>
                    <td className="py-3 px-4 tabular-nums text-[#064E3B]">
                      {formatINR(t.discount)}
                    </td>
                    <td className="py-3 px-4 tabular-nums text-[#991B1B]">
                      {formatINR(t.refund)}
                    </td>
                    <td className="py-3 px-4 tabular-nums font-semibold text-[#064E3B]">
                      {formatINR(t.netAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          t.paymentStatus === 'Paid'
                            ? 'bg-[#ECFDF5] text-[#065F46]'
                            : t.paymentStatus === 'Pending'
                            ? 'bg-[#FEF3C7] text-[#92400E]'
                            : 'bg-[#FEF2F2] text-[#991B1B]'
                        }`}
                      >
                        {t.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* View Sample Orders Modal */}
      {showSampleOrdersModal && (
        <div className="fixed inset-0 z-50 bg-[#022C22]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C6A15B] w-full max-w-5xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden animate-admin-in">
            <div className="px-5 py-4 bg-[#022C22] text-[#FFFFFF] flex items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <FlaskConical className="w-4 h-4 text-[#C6A15B]" />
                <h3 className="text-sm font-semibold">
                  Sample Orders Preview ({sampleOrders.length})
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold uppercase tracking-wider">
                  DEMO DATA – NOT REAL SALES
                </span>
              </div>
              <button
                type="button"
                aria-label="Close Sample Orders"
                onClick={() => setShowSampleOrdersModal(false)}
                className="p-1 rounded-md text-[#FFFFFF]/80 hover:text-[#FFFFFF]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 border-b border-[#E6E1D6] bg-[#FAF8F2] flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-3.5 h-3.5 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={sampleOrdersSearch}
                  onChange={(e) => setSampleOrdersSearch(e.target.value)}
                  placeholder="Search DEMO-ORD ID, customer, phone, method..."
                  className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#FFFFFF] border border-[#E6E1D6] text-xs"
                />
              </div>
              <span className="text-[11px] text-[#77766F]">
                Click any row&apos;s receipt button to download an A4 Sample Receipt PDF.
              </span>
            </div>

            <div className="overflow-auto flex-1">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[10px] uppercase tracking-wider text-[#77766F] sticky top-0">
                  <tr>
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Date (IST)</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Items</th>
                    <th className="py-2.5 px-3">Method</th>
                    <th className="py-2.5 px-3">Payment</th>
                    <th className="py-2.5 px-3">Order Status</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-right">Receipt PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1EDE3]">
                  {filteredSampleOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#FAF8F2]/80">
                      <td className="py-2.5 px-3 font-semibold text-[#064E3B] tabular-nums whitespace-nowrap">
                        {order.id}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-[#77766F]">
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                          timeZone: 'Asia/Kolkata',
                        })}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-[#25251F]">
                          {order.customer.fullName}
                        </div>
                        <div className="text-[10px] text-[#77766F]">
                          {order.customer.phone}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        {order.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                      </td>
                      <td className="py-2.5 px-3">{order.payment.methodLabel}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            order.payment.status === 'Paid'
                              ? 'bg-[#ECFDF5] text-[#065F46]'
                              : order.payment.status === 'Pending'
                              ? 'bg-[#FEF3C7] text-[#92400E]'
                              : 'bg-[#FEF2F2] text-[#991B1B]'
                          }`}
                        >
                          {order.payment.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">{order.orderStatus}</td>
                      <td className="py-2.5 px-3 text-right font-semibold tabular-nums">
                        {formatINR(order.summary.finalOrderAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            downloadOrderReceiptPdf(order);
                            onSuccess?.(`Downloaded sample receipt VILVAH_DEMO_Receipt_${order.id}.pdf`);
                          }}
                          className="px-2.5 py-1 rounded-md bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-[11px] font-medium inline-flex items-center gap-1"
                        >
                          <Download className="w-3 h-3" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredSampleOrders.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-[#77766F]">
                        No sample orders match &ldquo;{sampleOrdersSearch}&rdquo;.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Clear Sample Data */}
      {confirmClearDemo && (
        <div className="fixed inset-0 z-50 bg-[#022C22]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#FFFFFF] rounded-2xl border border-[#C6A15B] w-full max-w-md p-6 space-y-4 shadow-2xl animate-admin-in">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-[#25251F]">
                  Clear All Sample Demo Orders?
                </h3>
                <p className="text-xs text-[#77766F] leading-relaxed">
                  This will permanently remove only the {demoStatus.orderCount} demo test records from <code className="px-1 bg-[#FAF8F2]">data/demo_store.json</code>. Real showroom products, inventory, customer orders, and live revenue are not affected.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmClearDemo(false)}
                className="px-3.5 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={demoActionLoading === 'clear'}
                onClick={() => void handleConfirmClearDemo()}
                className="px-3.5 py-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-[#FFFFFF] text-xs font-semibold disabled:opacity-50"
              >
                {demoActionLoading === 'clear' ? 'Clearing...' : 'Yes, Clear Sample Data'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
