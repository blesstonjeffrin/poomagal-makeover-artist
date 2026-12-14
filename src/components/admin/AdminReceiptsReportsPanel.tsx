import React, {useCallback, useEffect, useState} from 'react';
import {
  ArrowLeft,
  Calendar,
  CalendarDays,
  CalendarRange,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  Printer,
  Receipt,
  Search,
} from 'lucide-react';
import type {
  OrderRecord,
  ReportType,
  StructuredReportResponse,
} from '../../types';
import {formatINR} from '../../hooks/usePageMeta';
import {
  downloadOrderReceiptPdf,
  downloadStructuredReportCsv,
  downloadStructuredReportPdf,
  printOrderReceipt,
  printStructuredReport,
} from '../../utils/exportReports';
import {isSupabaseConfigured} from '../../lib/supabase';
import {
  adminGetStructuredReportSupabase,
  adminSearchReceiptsSupabase,
} from '../../services/adminService';

const MONTH_OPTIONS = [
  {value: 1, label: 'January'},
  {value: 2, label: 'February'},
  {value: 3, label: 'March'},
  {value: 4, label: 'April'},
  {value: 5, label: 'May'},
  {value: 6, label: 'June'},
  {value: 7, label: 'July'},
  {value: 8, label: 'August'},
  {value: 9, label: 'September'},
  {value: 10, label: 'October'},
  {value: 11, label: 'November'},
  {value: 12, label: 'December'},
];

function getTodayISTYMD(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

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

interface AdminReceiptsReportsPanelProps {
  initialDemoMode?: boolean;
  onClose?: () => void;
  onError: (msg: string) => void;
  onUnauthorized: () => void;
}

export const AdminReceiptsReportsPanel: React.FC<
  AdminReceiptsReportsPanelProps
> = ({initialDemoMode = false, onClose, onError, onUnauthorized}) => {
  const todayIST = getTodayISTYMD();
  const [curY, curM] = todayIST.split('-').map((n) => Number(n));

  const [demoMode, setDemoMode] = useState(initialDemoMode);
  const [hasDemoData, setHasDemoData] = useState(initialDemoMode);
  const [activeType, setActiveType] = useState<ReportType>('receipt');

  useEffect(() => {
    if (isSupabaseConfigured) {
      return;
    }
    fetch('/api/admin/demo-sales/status', {cache: 'no-store'})
      .then((r) => (r.ok ? r.json() : null))
      .then((d: {hasDemoData?: boolean} | null) => {
        if (d) setHasDemoData(Boolean(d.hasDemoData));
      })
      .catch(() => undefined);
  }, []);

  // Individual Order Receipt state
  const [receiptQuery, setReceiptQuery] = useState('');
  const [matchingOrders, setMatchingOrders] = useState<OrderRecord[]>([]);
  const [searchingReceipts, setSearchingReceipts] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  // Date inputs for Daily / Monthly / Yearly / Custom reports
  const [dailyDate, setDailyDate] = useState(todayIST);
  const [monthNum, setMonthNum] = useState(curM || 12);
  const [monthYear, setMonthYear] = useState(curY || 2026);
  const [yearlyYear, setYearlyYear] = useState(curY || 2026);
  const [customStart, setCustomStart] = useState(`${curY}-01-01`);
  const [customEnd, setCustomEnd] = useState(todayIST);

  const [reportPreview, setReportPreview] =
    useState<StructuredReportResponse | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const runReceiptSearch = useCallback(
    async (queryText: string) => {
      setSearchingReceipts(true);
      try {
        if (isSupabaseConfigured && !demoMode) {
          const list = await adminSearchReceiptsSupabase(queryText);
          setMatchingOrders(list);
          if (list.length > 0) {
            setSelectedOrder((prev) =>
              prev && list.some((o) => o.id === prev.id) ? prev : list[0]
            );
          } else {
            setSelectedOrder(null);
          }
          return;
        }

        const res = await fetch(
          `/api/admin/receipts/search?q=${encodeURIComponent(
            queryText.trim()
          )}&demo=${demoMode ? 'true' : 'false'}`,
          {cache: 'no-store'}
        );
        if (res.status === 401) {
          onUnauthorized();
          return;
        }
        const data = (await res.json()) as {
          ok?: boolean;
          orders?: OrderRecord[];
          error?: string;
        };
        if (!res.ok || !data.ok) {
          throw new Error(data.error ?? 'Unable to search receipts.');
        }
        const list = data.orders ?? [];
        setMatchingOrders(list);
        if (list.length > 0) {
          setSelectedOrder((prev) =>
            prev && list.some((o) => o.id === prev.id) ? prev : list[0]
          );
        } else {
          setSelectedOrder(null);
        }
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Receipt lookup failed.');
      } finally {
        setSearchingReceipts(false);
      }
    },
    [demoMode, onUnauthorized, onError]
  );

  useEffect(() => {
    void runReceiptSearch(receiptQuery);
  }, [receiptQuery, demoMode, runReceiptSearch]);

  const fetchStructuredReport = useCallback(
    async (
      type: 'daily' | 'monthly' | 'yearly' | 'custom',
      action?: 'preview' | 'pdf' | 'csv' | 'print'
    ) => {
      setActiveType(type);
      setLoadingReport(true);
      try {
        if (isSupabaseConfigured && !demoMode) {
          if (type === 'custom') {
            if (!customStart || !customEnd) {
              throw new Error('Please choose both Start Date and End Date.');
            }
            if (customStart > customEnd) {
              throw new Error('Start Date must be on or before End Date.');
            }
          }
          const sbData = await adminGetStructuredReportSupabase({
            type,
            date: dailyDate,
            month: monthNum,
            year: monthYear,
            startDate: customStart,
            endDate: customEnd,
          });
          setReportPreview(sbData);
          if (action === 'pdf') downloadStructuredReportPdf(sbData);
          if (action === 'csv') downloadStructuredReportCsv(sbData);
          if (action === 'print') printStructuredReport(sbData);
          return;
        }

        const params = new URLSearchParams();
        params.set('type', type);
        if (demoMode) params.set('demo', 'true');
        if (type === 'daily') {
          params.set('date', dailyDate);
        } else if (type === 'monthly') {
          params.set('month', String(monthNum));
          params.set('year', String(monthYear));
        } else if (type === 'yearly') {
          params.set('year', String(yearlyYear));
        } else if (type === 'custom') {
          if (!customStart || !customEnd) {
            throw new Error('Please choose both Start Date and End Date.');
          }
          if (customStart > customEnd) {
            throw new Error('Start Date must be on or before End Date.');
          }
          params.set('startDate', customStart);
          params.set('endDate', customEnd);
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
          throw new Error(data.error ?? 'Failed to generate report preview.');
        }
        setReportPreview(data);

        if (action === 'pdf') downloadStructuredReportPdf(data);
        if (action === 'csv') downloadStructuredReportCsv(data);
        if (action === 'print') printStructuredReport(data);
      } catch (err) {
        onError(err instanceof Error ? err.message : 'Report generation failed.');
      } finally {
        setLoadingReport(false);
      }
    },
    [
      demoMode,
      dailyDate,
      monthNum,
      monthYear,
      yearlyYear,
      customStart,
      customEnd,
      onUnauthorized,
      onError,
    ]
  );

  useEffect(() => {
    if (activeType !== 'receipt') {
      void fetchStructuredReport(activeType, 'preview');
    }
  }, [demoMode]);

  const isSelectedPaid = selectedOrder
    ? selectedOrder.payment.status === 'Paid' ||
      selectedOrder.payment.status === 'Partially Refunded' ||
      selectedOrder.payment.status === 'Refunded'
    : false;
  const selectedOutstanding = selectedOrder
    ? Math.max(
        0,
        selectedOrder.summary.finalOrderAmount - selectedOrder.payment.amountPaid
      )
    : 0;

  return (
    <div className="space-y-6 animate-admin-in">
      {/* Header Control Bar */}
      <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#064E3B] uppercase tracking-wider">
              <Receipt className="w-3.5 h-3.5 text-[#C6A15B]" />
              VILVAH BRIDAL JEWELLERY | SALEM
            </span>
            {demoMode && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold uppercase tracking-wider">
                DEMO DATA – NOT REAL SALES
              </span>
            )}
          </div>
          <h2 className="text-xl font-semibold text-[#25251F]">
            Receipts &amp; Date-Wise Reports Center
          </h2>
          <p className="text-xs text-[#77766F]">
            Generate customer receipts, daily audits, monthly summaries, yearly statements, or custom period A4 PDFs &amp; CSVs (Asia/Kolkata).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasDemoData && (
            <div className="inline-flex rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDemoMode(false)}
                className={`px-3 py-1.5 rounded-md font-medium inline-flex items-center gap-1.5 transition-colors ${
                  !demoMode
                    ? 'bg-[#064E3B] text-[#FFFFFF]'
                    : 'text-[#77766F] hover:text-[#25251F]'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                Live Sales
              </button>
              <button
                type="button"
                onClick={() => setDemoMode(true)}
                className={`px-3 py-1.5 rounded-md font-semibold inline-flex items-center gap-1.5 transition-colors ${
                  demoMode
                    ? 'bg-[#D97706] text-[#FFFFFF]'
                    : 'text-[#77766F] hover:text-[#25251F]'
                }`}
              >
                <FlaskConical className="w-3.5 h-3.5" />
                Demo Data
              </button>
            </div>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg bg-[#FAF8F2] hover:bg-[#F1EDE3] border border-[#E6E1D6] text-xs font-medium text-[#25251F] inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#064E3B]" />
              Back to Sales
            </button>
          )}
        </div>
      </div>

      {/* 5 Dedicated Report Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* Card 1: Individual Order Receipt */}
        <div
          className={`bg-[#FFFFFF] rounded-xl border p-5 flex flex-col justify-between gap-4 transition-all ${
            activeType === 'receipt'
              ? 'border-[#064E3B] ring-1 ring-[#064E3B]/20 shadow-sm'
              : 'border-[#E6E1D6] hover:border-[#C6A15B]'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center shrink-0">
                <Receipt className="w-4 h-4" />
              </div>
              {activeType === 'receipt' && (
                <span className="px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-medium">
                  Active
                </span>
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#25251F]">
                Individual Order Receipt
              </h3>
              <p className="text-xs text-[#77766F] mt-0.5">
                Look up any order by ID, customer name, or phone and export its official tax/payment receipt.
              </p>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#77766F] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={receiptQuery}
                onChange={(e) => {
                  setReceiptQuery(e.target.value);
                  setActiveType('receipt');
                }}
                placeholder="Order ID, Customer or Phone..."
                className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs focus:border-[#064E3B] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F1EDE3]">
            <button
              type="button"
              onClick={() => setActiveType('receipt')}
              className="flex-1 px-3 py-2 rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] text-xs font-medium text-[#25251F] hover:border-[#C6A15B] inline-flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#064E3B]" />
              Preview
            </button>
            <button
              type="button"
              disabled={!selectedOrder}
              onClick={() => selectedOrder && downloadOrderReceiptPdf(selectedOrder)}
              className="flex-1 px-3 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
              PDF
            </button>
            <button
              type="button"
              disabled={!selectedOrder}
              onClick={() => selectedOrder && printOrderReceipt(selectedOrder)}
              className="px-3 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] inline-flex items-center justify-center gap-1.5 disabled:opacity-45"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Card 2: Daily Sales Report */}
        <div
          className={`bg-[#FFFFFF] rounded-xl border p-5 flex flex-col justify-between gap-4 transition-all ${
            activeType === 'daily'
              ? 'border-[#064E3B] ring-1 ring-[#064E3B]/20 shadow-sm'
              : 'border-[#E6E1D6] hover:border-[#C6A15B]'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              {activeType === 'daily' && (
                <span className="px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-medium">
                  Active
                </span>
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#25251F]">
                Daily Sales Report
              </h3>
              <p className="text-xs text-[#77766F] mt-0.5">
                Day-level orders, discounts, refunds, payment breakdown, and net revenue audit.
              </p>
            </div>
            <input
              type="date"
              aria-label="Daily Report Date"
              value={dailyDate}
              onChange={(e) => setDailyDate(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F1EDE3]">
            <button
              type="button"
              onClick={() => void fetchStructuredReport('daily', 'preview')}
              className="flex-1 px-3 py-2 rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] text-xs font-medium text-[#25251F] hover:border-[#C6A15B] inline-flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#064E3B]" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => void fetchStructuredReport('daily', 'pdf')}
              className="px-3 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void fetchStructuredReport('daily', 'csv')}
              className="px-3 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] inline-flex items-center justify-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#064E3B]" />
              CSV
            </button>
          </div>
        </div>

        {/* Card 3: Monthly Sales Report */}
        <div
          className={`bg-[#FFFFFF] rounded-xl border p-5 flex flex-col justify-between gap-4 transition-all ${
            activeType === 'monthly'
              ? 'border-[#064E3B] ring-1 ring-[#064E3B]/20 shadow-sm'
              : 'border-[#E6E1D6] hover:border-[#C6A15B]'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center shrink-0">
                <CalendarDays className="w-4 h-4" />
              </div>
              {activeType === 'monthly' && (
                <span className="px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-medium">
                  Active
                </span>
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#25251F]">
                Monthly Sales Report
              </h3>
              <p className="text-xs text-[#77766F] mt-0.5">
                Complete date-by-date revenue ledger, top products, and payment channels for any month.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <select
                aria-label="Select Month"
                value={monthNum}
                onChange={(e) => setMonthNum(Number(e.target.value))}
                className="col-span-2 h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs"
              >
                {MONTH_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                aria-label="Select Month Year"
                min={2020}
                max={2099}
                value={monthYear}
                onChange={(e) => setMonthYear(Number(e.target.value) || curY)}
                className="h-9 px-2.5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F1EDE3]">
            <button
              type="button"
              onClick={() => void fetchStructuredReport('monthly', 'preview')}
              className="flex-1 px-3 py-2 rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] text-xs font-medium text-[#25251F] hover:border-[#C6A15B] inline-flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#064E3B]" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => void fetchStructuredReport('monthly', 'pdf')}
              className="px-3 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void fetchStructuredReport('monthly', 'csv')}
              className="px-3 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] inline-flex items-center justify-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#064E3B]" />
              CSV
            </button>
          </div>
        </div>

        {/* Card 4: Yearly Sales Report */}
        <div
          className={`bg-[#FFFFFF] rounded-xl border p-5 flex flex-col justify-between gap-4 transition-all ${
            activeType === 'yearly'
              ? 'border-[#064E3B] ring-1 ring-[#064E3B]/20 shadow-sm'
              : 'border-[#E6E1D6] hover:border-[#C6A15B]'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              {activeType === 'yearly' && (
                <span className="px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-medium">
                  Active
                </span>
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#25251F]">
                Yearly Sales Report
              </h3>
              <p className="text-xs text-[#77766F] mt-0.5">
                Annual showroom performance across all 12 months with peak month and best-sellers.
              </p>
            </div>
            <input
              type="number"
              aria-label="Yearly Report Year"
              min={2020}
              max={2099}
              value={yearlyYear}
              onChange={(e) => setYearlyYear(Number(e.target.value) || curY)}
              className="w-full h-9 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs tabular-nums"
            />
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F1EDE3]">
            <button
              type="button"
              onClick={() => void fetchStructuredReport('yearly', 'preview')}
              className="flex-1 px-3 py-2 rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] text-xs font-medium text-[#25251F] hover:border-[#C6A15B] inline-flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#064E3B]" />
              Preview
            </button>
            <button
              type="button"
              onClick={() => void fetchStructuredReport('yearly', 'pdf')}
              className="px-3 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => void fetchStructuredReport('yearly', 'csv')}
              className="px-3 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] inline-flex items-center justify-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#064E3B]" />
              CSV
            </button>
          </div>
        </div>

        {/* Card 5: Custom Date Range Report */}
        <div
          className={`bg-[#FFFFFF] rounded-xl border p-5 flex flex-col justify-between gap-4 transition-all md:col-span-2 ${
            activeType === 'custom'
              ? 'border-[#064E3B] ring-1 ring-[#064E3B]/20 shadow-sm'
              : 'border-[#E6E1D6] hover:border-[#C6A15B]'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="w-9 h-9 rounded-lg bg-[#F1EDE3] text-[#064E3B] inline-flex items-center justify-center shrink-0">
                <CalendarRange className="w-4 h-4" />
              </div>
              {activeType === 'custom' && (
                <span className="px-2 py-0.5 rounded-full bg-[#064E3B] text-[#FFFFFF] text-[10px] font-medium">
                  Active
                </span>
              )}
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#25251F]">
                Custom Date Range Report
              </h3>
              <p className="text-xs text-[#77766F] mt-0.5">
                Audit any festival season, bridal quarter, or custom date window with itemized transaction records.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="text-[11px] text-[#77766F] space-y-1 block">
                <span>Start Date</span>
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F]"
                />
              </label>
              <label className="text-[11px] text-[#77766F] space-y-1 block">
                <span>End Date</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-xs text-[#25251F]"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-[#F1EDE3]">
            <button
              type="button"
              onClick={() => void fetchStructuredReport('custom', 'preview')}
              className="px-4 py-2 rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] text-xs font-medium text-[#25251F] hover:border-[#C6A15B] inline-flex items-center justify-center gap-1.5"
            >
              <Eye className="w-3.5 h-3.5 text-[#064E3B]" />
              Preview Custom Period
            </button>
            <button
              type="button"
              onClick={() => void fetchStructuredReport('custom', 'pdf')}
              className="px-4 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => void fetchStructuredReport('custom', 'csv')}
              className="px-4 py-2 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] inline-flex items-center justify-center gap-1.5"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#064E3B]" />
              Download CSV
            </button>
          </div>
        </div>
      </div>

      {/* SECTION A: INDIVIDUAL ORDER RECEIPT PREVIEW */}
      {activeType === 'receipt' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Matching Orders List */}
          <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 shadow-[0_1px_3px_rgba(2,44,34,0.04)] space-y-4">
            <h3 className="text-sm font-semibold text-[#25251F] border-b border-[#F1EDE3] pb-2.5">
              Matching Orders ({matchingOrders.length})
            </h3>
            {searchingReceipts ? (
              <p className="text-xs text-[#77766F] py-6 text-center">
                Searching orders...
              </p>
            ) : matchingOrders.length === 0 ? (
              <div className="p-5 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-center space-y-1">
                <p className="text-xs font-medium text-[#064E3B]">
                  No sales records found matching your search.
                </p>
                <p className="text-[11px] text-[#77766F]">
                  Customer orders or demo records appear here when available.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#F1EDE3] max-h-[460px] overflow-y-auto">
                {matchingOrders.map((ord) => {
                  const active = selectedOrder?.id === ord.id;
                  return (
                    <li key={ord.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className={`w-full text-left py-3 px-3 rounded-lg transition-colors space-y-1 ${
                          active
                            ? 'bg-[#064E3B] text-[#FFFFFF]'
                            : 'hover:bg-[#FAF8F2] text-[#25251F]'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="tabular-nums">{ord.id}</span>
                          <span className="tabular-nums">
                            {formatINR(ord.summary.finalOrderAmount)}
                          </span>
                        </div>
                        <div
                          className={`flex items-center justify-between text-[11px] ${
                            active ? 'text-[#FAF8F2]/80' : 'text-[#77766F]'
                          }`}
                        >
                          <span className="truncate">{ord.customer.fullName}</span>
                          <span>{ord.payment.status}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Receipt Preview Canvas */}
          <div className="lg:col-span-8">
            {!selectedOrder ? (
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-12 text-center space-y-2">
                <FileText className="w-8 h-8 text-[#C6A15B] mx-auto" />
                <p className="text-base font-semibold text-[#25251F]">
                  Select an order to preview its receipt
                </p>
                <p className="text-xs text-[#77766F]">
                  Only verified store orders or active demo orders appear here.
                </p>
              </div>
            ) : (
              <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F1EDE3] pb-4">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-[#064E3B]">
                      Official Receipt Preview
                    </span>
                    {selectedOrder.isDemo && (
                      <span className="px-2 py-0.5 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold">
                        DEMO DATA – NOT REAL SALES
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => printOrderReceipt(selectedOrder)}
                      className="px-3.5 py-2 rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] text-[#25251F] font-medium hover:border-[#C6A15B] inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#064E3B]" />
                      Print Receipt
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadOrderReceiptPdf(selectedOrder)}
                      className="px-4 py-2 rounded-lg bg-[#064E3B] hover:bg-[#022C22] text-[#FFFFFF] font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
                      Download Receipt PDF
                    </button>
                  </div>
                </div>

                {/* Business & Receipt Header */}
                <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-[#F1EDE3] pb-5">
                  <div className="space-y-1">
                    <h3 className="text-lg font-semibold text-[#064E3B]">
                      VILVAH BRIDAL JEWELLERY | SALEM
                    </h3>
                    <p className="text-[#77766F]">Salem, Tamil Nadu, India</p>
                    <p className="text-[#77766F] tabular-nums">Phone: 9629958833</p>
                  </div>

                  <div className="sm:text-right space-y-1">
                    <p className="font-semibold text-[#064E3B]">
                      Receipt No: RCPT-{selectedOrder.id}
                    </p>
                    <p className="tabular-nums">Order ID: {selectedOrder.id}</p>
                    <p>Order Date: {formatISTDateTime(selectedOrder.createdAt)}</p>
                    <p>
                      Payment Date:{' '}
                      {selectedOrder.payment.verifiedAt
                        ? formatISTDateTime(selectedOrder.payment.verifiedAt)
                        : 'Pending / Not Paid'}
                    </p>
                    <p>
                      Payment Status:{' '}
                      <strong className={isSelectedPaid ? 'text-[#064E3B]' : 'text-[#991B1B]'}>
                        {isSelectedPaid
                          ? selectedOrder.payment.status
                          : `${selectedOrder.payment.status} (Unpaid)`}
                      </strong>
                    </p>
                  </div>
                </div>

                {/* Customer Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] p-4">
                  <div className="space-y-1">
                    <p className="font-semibold text-[#064E3B]">Customer Details</p>
                    <p>Name: {selectedOrder.customer.fullName}</p>
                    <p className="tabular-nums">Phone: {selectedOrder.customer.phone}</p>
                    <p>Email: {selectedOrder.customer.email}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold text-[#064E3B]">
                      Shipping &amp; Payment Info
                    </p>
                    <p>
                      Address: {selectedOrder.delivery.address},{' '}
                      {selectedOrder.delivery.city}, {selectedOrder.delivery.state} -{' '}
                      {selectedOrder.delivery.postalCode}
                    </p>
                    <p>Method: {selectedOrder.payment.methodLabel}</p>
                    <p className="font-mono text-[11px]">
                      Txn ID: {selectedOrder.payment.transactionId ?? 'N/A'}
                    </p>
                  </div>
                </div>

                {/* Product Table */}
                <div className="overflow-x-auto rounded-lg border border-[#E6E1D6]">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                        <th className="py-2.5 px-3">Product</th>
                        <th className="py-2.5 px-3 text-right">Qty</th>
                        <th className="py-2.5 px-3 text-right">Unit Price</th>
                        <th className="py-2.5 px-3 text-right">Discount</th>
                        <th className="py-2.5 px-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1EDE3]">
                      {selectedOrder.items.map((item, idx) => (
                        <tr key={`${item.productId}-${idx}`}>
                          <td className="py-2.5 px-3 font-medium">
                            {item.productName}
                            {item.variantName ? ` (${item.variantName})` : ''}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums">{item.quantity}</td>
                          <td className="py-2.5 px-3 text-right tabular-nums">
                            {formatINR(item.originalUnitPrice)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums text-[#064E3B]">
                            -{formatINR(item.discountAppliedPerUnit * item.quantity)}
                          </td>
                          <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                            {formatINR(item.subtotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Payment Summary */}
                <div className="max-w-sm ml-auto rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] p-4 space-y-2">
                  <div className="flex justify-between">
                    <span className="text-[#77766F]">Subtotal (Original)</span>
                    <span className="tabular-nums">
                      {formatINR(selectedOrder.summary.totalOriginalAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#064E3B]">
                    <span>Total Discount</span>
                    <span className="tabular-nums">
                      -{formatINR(selectedOrder.summary.totalDiscount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#77766F]">Shipping Charges</span>
                    <span>
                      {selectedOrder.summary.shippingCharges > 0
                        ? formatINR(selectedOrder.summary.shippingCharges)
                        : 'Complimentary'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#77766F]">Taxes</span>
                    <span className="tabular-nums">
                      {formatINR(selectedOrder.summary.taxAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E6E1D6] font-semibold text-sm text-[#064E3B]">
                    <span>Final Amount</span>
                    <span className="tabular-nums">
                      {formatINR(selectedOrder.summary.finalOrderAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#77766F]">Amount Paid</span>
                    <span className="tabular-nums font-semibold">
                      {formatINR(selectedOrder.payment.amountPaid)}
                    </span>
                  </div>
                  {selectedOrder.payment.refundAmount > 0 && (
                    <div className="flex justify-between text-[#991B1B]">
                      <span>Refund Amount</span>
                      <span className="tabular-nums">
                        -{formatINR(selectedOrder.payment.refundAmount)}
                      </span>
                    </div>
                  )}
                  {selectedOutstanding > 0 && (
                    <div className="flex justify-between text-[#991B1B] font-semibold">
                      <span>Outstanding Amount</span>
                      <span className="tabular-nums">
                        {formatINR(selectedOutstanding)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTIONS B–E: STRUCTURED REPORT PREVIEW */}
      {activeType !== 'receipt' && (
        <div>
          {loadingReport ? (
            <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-12 text-center text-xs text-[#77766F]">
              Generating structured report preview...
            </div>
          ) : reportPreview ? (
            <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-6 sm:p-8 space-y-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] text-xs">
              <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-[#F1EDE3] pb-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] uppercase tracking-wider text-[#064E3B] font-semibold">
                      Report Preview Before Download
                    </span>
                    {reportPreview.isDemo && (
                      <span className="px-2 py-0.5 rounded-full bg-[#D97706] text-[#FFFFFF] text-[10px] font-bold">
                        DEMO REPORT – NOT REAL SALES
                      </span>
                    )}
                  </div>
                  <h3 className="text-lg font-semibold text-[#25251F]">
                    VILVAH BRIDAL JEWELLERY | SALEM
                  </h3>
                  <p className="text-[#77766F]">
                    Salem, Tamil Nadu, India · Phone: 9629958833
                  </p>
                </div>

                <div className="sm:text-right space-y-2">
                  <div>
                    <p className="font-semibold text-[#064E3B] uppercase">
                      {reportPreview.reportType} Sales Report
                    </p>
                    <p className="font-medium text-[#25251F]">
                      {reportPreview.periodTitle} ({reportPreview.startDate} to{' '}
                      {reportPreview.endDate})
                    </p>
                    <p className="text-[11px] text-[#77766F]">
                      Generated: {formatISTDateTime(reportPreview.generatedAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap sm:justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => downloadStructuredReportCsv(reportPreview)}
                      className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] bg-[#FAF8F2] text-xs font-medium text-[#25251F] hover:border-[#C6A15B] inline-flex items-center gap-1.5"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-[#064E3B]" />
                      CSV
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadStructuredReportPdf(reportPreview)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#064E3B] text-[#FFFFFF] text-xs font-semibold hover:bg-[#022C22] inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#C6A15B]" />
                      Download PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => printStructuredReport(reportPreview)}
                      className="px-3 py-1.5 rounded-lg border border-[#E6E1D6] text-xs font-medium text-[#25251F] hover:bg-[#FAF8F2] inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Print
                    </button>
                  </div>
                </div>
              </div>

              {/* KPI Summary Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
                <div className="p-3.5 rounded-xl bg-[#064E3B] text-[#FFFFFF] border border-[#C6A15B]/60">
                  <p className="text-[10px] text-[#C6A15B]">Net Revenue</p>
                  <p className="text-lg font-semibold tabular-nums mt-0.5">
                    {formatINR(reportPreview.overview.netRevenue)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6]">
                  <p className="text-[10px] text-[#77766F]">Gross Sales</p>
                  <p className="text-lg font-semibold text-[#064E3B] tabular-nums mt-0.5">
                    {formatINR(reportPreview.overview.grossSales)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6]">
                  <p className="text-[10px] text-[#77766F]">Total Discounts</p>
                  <p className="text-lg font-semibold text-[#064E3B] tabular-nums mt-0.5">
                    {formatINR(reportPreview.overview.totalDiscountsGiven)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6]">
                  <p className="text-[10px] text-[#77766F]">Total Refunds</p>
                  <p className="text-lg font-semibold text-[#991B1B] tabular-nums mt-0.5">
                    {formatINR(reportPreview.overview.totalRefunds)}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6]">
                  <p className="text-[10px] text-[#77766F]">Total Orders</p>
                  <p className="text-lg font-semibold text-[#25251F] tabular-nums mt-0.5">
                    {reportPreview.overview.totalOrders}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6]">
                  <p className="text-[10px] text-[#77766F]">Products Sold</p>
                  <p className="text-lg font-semibold text-[#25251F] tabular-nums mt-0.5">
                    {reportPreview.overview.totalProductsSold}
                  </p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6]">
                  <p className="text-[10px] text-[#77766F]">
                    {reportPreview.reportType === 'yearly'
                      ? 'Avg Monthly Rev.'
                      : 'Average Order'}
                  </p>
                  <p className="text-lg font-semibold text-[#064E3B] tabular-nums mt-0.5">
                    {formatINR(
                      reportPreview.reportType === 'yearly'
                        ? reportPreview.overview.averageMonthlyRevenue
                        : reportPreview.overview.averageOrderValue
                    )}
                  </p>
                </div>
              </div>

              {reportPreview.reportType === 'yearly' && (
                <div className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] flex flex-wrap justify-between gap-2">
                  <span>
                    <strong>Highest Revenue Month:</strong>{' '}
                    {reportPreview.overview.highestRevenueMonth
                      ? `${reportPreview.overview.highestRevenueMonth.label} (${formatINR(
                          reportPreview.overview.highestRevenueMonth.netRevenue
                        )})`
                      : 'None recorded'}
                  </span>
                  <span>
                    <strong>Verified Paid Orders:</strong>{' '}
                    {reportPreview.overview.paidOrders}
                  </span>
                </div>
              )}

              {/* Payment Method Breakdown */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-[#25251F]">
                  Payment Method Breakdown
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {reportPreview.paymentMethodBreakdown.map((pm) => (
                    <div
                      key={pm.method}
                      className="p-3.5 rounded-xl bg-[#FAF8F2] border border-[#E6E1D6] space-y-1"
                    >
                      <p className="font-medium text-[#25251F]">{pm.label}</p>
                      <p className="text-[#064E3B] font-semibold tabular-nums">
                        {formatINR(pm.netAmount)} net ({pm.orderCount} paid)
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Monthly Report Daily Breakdown */}
              {reportPreview.reportType === 'monthly' &&
                reportPreview.dailyBreakdown.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-[#25251F]">
                      Daily Revenue Breakdown ({reportPreview.periodTitle})
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-[#E6E1D6] max-h-72 overflow-y-auto">
                      <table className="w-full text-left border-collapse">
                        <thead className="sticky top-0 bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                          <tr>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3 text-right">Orders</th>
                            <th className="py-2.5 px-3 text-right">Gross Sales</th>
                            <th className="py-2.5 px-3 text-right">Net Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1EDE3]">
                          {reportPreview.dailyBreakdown.map((d) => (
                            <tr key={d.key} className="hover:bg-[#FAF8F2]/75">
                              <td className="py-2 px-3">{d.label}</td>
                              <td className="py-2 px-3 text-right tabular-nums">{d.orders}</td>
                              <td className="py-2 px-3 text-right tabular-nums">
                                {formatINR(d.grossSales)}
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#064E3B]">
                                {formatINR(d.netRevenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

              {/* Yearly or Custom Monthly Breakdown */}
              {(reportPreview.reportType === 'yearly' ||
                reportPreview.reportType === 'custom') &&
                reportPreview.monthlyBreakdown.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-sm font-semibold text-[#25251F]">
                      Monthly Breakdown ({reportPreview.periodTitle})
                    </h4>
                    <div className="overflow-x-auto rounded-lg border border-[#E6E1D6]">
                      <table className="w-full text-left border-collapse">
                        <thead className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                          <tr>
                            <th className="py-2.5 px-3">Month</th>
                            <th className="py-2.5 px-3 text-right">Orders</th>
                            <th className="py-2.5 px-3 text-right">Gross Sales</th>
                            <th className="py-2.5 px-3 text-right">Discounts</th>
                            <th className="py-2.5 px-3 text-right">Refunds</th>
                            <th className="py-2.5 px-3 text-right">Net Revenue</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1EDE3]">
                          {reportPreview.monthlyBreakdown.map((m) => (
                            <tr key={m.key} className="hover:bg-[#FAF8F2]/75">
                              <td className="py-2 px-3 font-medium">{m.label}</td>
                              <td className="py-2 px-3 text-right tabular-nums">{m.orders}</td>
                              <td className="py-2 px-3 text-right tabular-nums">
                                {formatINR(m.grossSales)}
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums text-[#064E3B]">
                                {formatINR(m.discounts)}
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums text-[#991B1B]">
                                {formatINR(m.refunds)}
                              </td>
                              <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#064E3B]">
                                {formatINR(m.netRevenue)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

              {/* Transactions Table */}
              <div className="space-y-2.5">
                <h4 className="text-sm font-semibold text-[#25251F]">
                  Transaction Details ({reportPreview.transactions.length})
                </h4>
                {reportPreview.transactions.length === 0 ? (
                  <div className="p-8 rounded-lg bg-[#FAF8F2] border border-[#E6E1D6] text-center">
                    <p className="text-sm font-semibold text-[#064E3B]">
                      No sales records found for the selected period.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-lg border border-[#E6E1D6]">
                    <table className="w-full text-left border-collapse">
                      <thead className="bg-[#FAF8F2] border-b border-[#E6E1D6] text-[11px] font-semibold uppercase tracking-wider text-[#77766F]">
                        <tr>
                          <th className="py-2.5 px-3">Order ID</th>
                          <th className="py-2.5 px-3">Customer</th>
                          <th className="py-2.5 px-3">Method</th>
                          <th className="py-2.5 px-3 text-right">Order Amount</th>
                          <th className="py-2.5 px-3 text-right">Collected Net</th>
                          <th className="py-2.5 px-3">Payment Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1EDE3]">
                        {reportPreview.transactions.map((t) => (
                          <tr key={t.orderId} className="hover:bg-[#FAF8F2]/75">
                            <td className="py-2 px-3 font-semibold text-[#064E3B] tabular-nums">
                              {t.orderId}
                            </td>
                            <td className="py-2 px-3">{t.customerName}</td>
                            <td className="py-2 px-3">{t.paymentMethodLabel}</td>
                            <td className="py-2 px-3 text-right tabular-nums">
                              {formatINR(t.orderAmount)}
                            </td>
                            <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#064E3B]">
                              {formatINR(t.netAmount)}
                            </td>
                            <td className="py-2 px-3">{t.paymentStatus}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
