import React, {useState} from 'react';
import type {
  BestSellingProductStat,
  PaymentMethodCode,
  SalesAnalyticsBucket,
} from '../../types';
import {formatINR} from '../../hooks/usePageMeta';

interface InteractiveBarChartProps {
  buckets: SalesAnalyticsBucket[];
  title: string;
  subtitle?: string;
  emptyMessage?: string;
  mode?: 'revenue' | 'orders-vs-revenue';
  loading?: boolean;
  headerRight?: React.ReactNode;
}

export const InteractiveBarChart: React.FC<InteractiveBarChartProps> = ({
  buckets,
  title,
  subtitle,
  emptyMessage = 'No verified paid sales in this period — ₹0 recorded.',
  mode = 'revenue',
  loading = false,
  headerRight,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const maxRevenue = Math.max(
    1,
    ...buckets.map((b) => Math.max(b.netRevenue, b.collectedSales))
  );
  const maxOrders = Math.max(1, ...buckets.map((b) => b.orders));
  const hasAnyActivity = buckets.some(
    (b) => b.netRevenue > 0 || b.collectedSales > 0 || b.orders > 0
  );

  const hovered = hoverIdx !== null ? buckets[hoverIdx] : null;
  const midTick = Math.round(maxRevenue / 2);

  return (
    <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/70 transition-colors space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F1EDE3] pb-3.5">
        <div>
          <h3 className="text-base font-semibold text-[#25251F]">{title}</h3>
          {subtitle && (
            <p className="text-xs text-[#77766F] mt-0.5">{subtitle}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hovered ? (
            <div className="px-3 py-1.5 rounded-lg bg-[#022C22] text-[#FAF8F2] text-[11px] border border-[#C6A15B]/70 flex flex-wrap items-center gap-3 tabular-nums shadow-sm animate-admin-in">
              <span className="font-semibold text-[#C6A15B]">
                {hovered.label}
              </span>
              <span>Net: {formatINR(hovered.netRevenue)}</span>
              <span>Orders: {hovered.orders}</span>
              {hovered.refunds > 0 && (
                <span className="text-[#FCA5A5]">
                  Refunds: {formatINR(hovered.refunds)}
                </span>
              )}
            </div>
          ) : (
            <span className="text-[11px] text-[#77766F]">
              Hover bars to inspect exact values
            </span>
          )}
          {headerRight}
        </div>
      </div>

      {loading ? (
        <div className="h-60 rounded-lg bg-[#FAF8F2] border border-[#F1EDE3] flex items-end gap-2 p-5 animate-pulse">
          {[40, 65, 50, 82, 60, 90, 55, 74, 48, 86, 68, 95].map((h, i) => (
            <div
              key={i}
              style={{height: `${h}%`}}
              className="flex-1 bg-[#F1EDE3] rounded-t-md"
            />
          ))}
        </div>
      ) : !hasAnyActivity ? (
        <div className="h-56 rounded-lg bg-[#FAF8F2] border border-[#F1EDE3] flex flex-col items-center justify-center text-center px-4">
          <p className="text-2xl font-semibold text-[#064E3B] tabular-nums">
            ₹0
          </p>
          <p className="text-xs text-[#77766F] mt-1 max-w-sm">{emptyMessage}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="relative h-60 rounded-lg bg-[#FAF8F2]/65 border border-[#F1EDE3] px-3 pt-6 pb-2 flex gap-2">
            {/* Subtle Y-axis reference scale */}
            <div className="hidden sm:flex flex-col justify-between text-[10px] text-[#77766F] tabular-nums pr-2 border-r border-[#E6E1D6] py-1 shrink-0 select-none">
              <span>{formatINR(maxRevenue)}</span>
              <span>{formatINR(midTick)}</span>
              <span>₹0</span>
            </div>

            {/* Bars area with crisp faint gridlines */}
            <div className="relative flex-1 flex items-end gap-1.5 overflow-x-auto pt-2">
              <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-[#E6E1D6]" />
              <div className="pointer-events-none absolute inset-x-0 top-2 border-t border-dashed border-[#E6E1D6]/70" />

              {buckets.map((bucket, idx) => {
                const revHeight = Math.max(
                  bucket.netRevenue > 0 ? 7 : 2,
                  Math.round((bucket.netRevenue / maxRevenue) * 100)
                );
                const ordHeight = Math.max(
                  bucket.orders > 0 ? 7 : 2,
                  Math.round((bucket.orders / maxOrders) * 100)
                );
                const isHover = hoverIdx === idx;

                return (
                  <div
                    key={bucket.key}
                    onMouseEnter={() => setHoverIdx(idx)}
                    onMouseLeave={() => setHoverIdx(null)}
                    className="relative z-10 flex-1 min-w-[20px] h-full flex flex-col justify-end items-center gap-1 cursor-pointer group"
                  >
                    <div className="w-full h-full flex items-end justify-center gap-0.5">
                      <div
                        style={{height: `${revHeight}%`}}
                        className={`w-full max-w-[26px] rounded-t-md transition-all duration-200 ${
                          isHover
                            ? 'bg-[#022C22] ring-2 ring-[#C6A15B]/80'
                            : 'bg-[#064E3B] group-hover:bg-[#0B6B50]'
                        }`}
                      />
                      {mode === 'orders-vs-revenue' && (
                        <div
                          style={{height: `${ordHeight}%`}}
                          className="w-2.5 rounded-t-sm bg-[#C6A15B] opacity-90 transition-all duration-200"
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-[#77766F] px-1">
            <span>{buckets[0]?.label}</span>
            {buckets.length > 2 && (
              <span>{buckets[Math.floor(buckets.length / 2)]?.label}</span>
            )}
            <span>{buckets[buckets.length - 1]?.label}</span>
          </div>

          {mode === 'orders-vs-revenue' && (
            <div className="flex items-center gap-5 pt-1 text-[11px] text-[#77766F]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#064E3B] inline-block" />
                Net Revenue (₹)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-[#C6A15B] inline-block" />
                Orders Count
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const PaymentMethodChart: React.FC<{
  breakdown: {
    method: PaymentMethodCode;
    label: string;
    orderCount: number;
    collectedAmount: number;
    refundAmount: number;
    netAmount: number;
  }[];
}> = ({breakdown}) => {
  const totalNet = breakdown.reduce(
    (sum, m) => sum + Math.max(0, m.netAmount),
    0
  );

  return (
    <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/70 transition-colors space-y-4">
      <div className="border-b border-[#F1EDE3] pb-3.5">
        <h3 className="text-base font-semibold text-[#25251F]">
          Payment Method Breakdown
        </h3>
        <p className="text-xs text-[#77766F] mt-0.5">
          Verified collected sales &amp; net amount by payment channel
        </p>
      </div>

      {totalNet <= 0 ? (
        <div className="h-44 rounded-lg bg-[#FAF8F2] border border-[#F1EDE3] flex flex-col items-center justify-center text-center px-4">
          <p className="text-xl font-semibold text-[#064E3B] tabular-nums">
            ₹0
          </p>
          <p className="text-xs text-[#77766F] mt-1">
            No verified payments collected in this period.
          </p>
        </div>
      ) : (
        <div className="space-y-4 pt-1">
          {breakdown.map((row) => {
            const pct =
              totalNet > 0
                ? Math.round((Math.max(0, row.netAmount) / totalNet) * 100)
                : 0;
            return (
              <div key={row.method} className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#25251F]">{row.label}</span>
                  <span className="tabular-nums text-[#064E3B] font-semibold">
                    {formatINR(row.netAmount)}{' '}
                    <span className="font-normal text-[#77766F]">
                      ({pct}% · {row.orderCount} orders)
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#F1EDE3] overflow-hidden">
                  <div
                    style={{width: `${pct}%`}}
                    className="h-full rounded-full bg-[#064E3B] transition-all duration-300"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ProductPerformanceChart: React.FC<{
  products: BestSellingProductStat[];
}> = ({products}) => {
  const top = products.slice(0, 6);
  const maxSales = Math.max(1, ...top.map((p) => p.totalSalesAmount));

  return (
    <div className="bg-[#FFFFFF] border border-[#E6E1D6] rounded-xl p-5 sm:p-6 shadow-[0_1px_3px_rgba(2,44,34,0.04)] hover:border-[#C6A15B]/70 transition-colors space-y-4">
      <div className="border-b border-[#F1EDE3] pb-3.5">
        <h3 className="text-base font-semibold text-[#25251F]">
          Best-Selling Jewellery Products
        </h3>
        <p className="text-xs text-[#77766F] mt-0.5">
          Top ornaments ranked by units sold &amp; verified sales value
        </p>
      </div>

      {top.length === 0 ? (
        <div className="h-44 rounded-lg bg-[#FAF8F2] border border-[#F1EDE3] flex flex-col items-center justify-center text-center px-4">
          <p className="text-xl font-semibold text-[#064E3B] tabular-nums">
            ₹0
          </p>
          <p className="text-xs text-[#77766F] mt-1">
            No paid product sales recorded in this period yet.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {top.map((item, index) => {
            const pct = Math.max(
              8,
              Math.round((item.totalSalesAmount / maxSales) * 100)
            );
            return (
              <div key={item.productId} className="space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 h-5 rounded-full bg-[#F1EDE3] text-[#064E3B] text-[10px] font-semibold inline-flex items-center justify-center shrink-0">
                      {index + 1}
                    </span>
                    {item.productImage && (
                      <img
                        src={item.productImage}
                        alt={item.productName}
                        className="w-7 h-7 rounded-md object-cover border border-[#E6E1D6] shrink-0"
                      />
                    )}
                    <span className="truncate font-medium text-[#25251F]">
                      {item.productName}
                    </span>
                  </div>
                  <span className="tabular-nums text-[#064E3B] font-semibold shrink-0">
                    {item.quantitySold} sold · {formatINR(item.totalSalesAmount)}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#F1EDE3] overflow-hidden">
                  <div
                    style={{width: `${pct}%`}}
                    className="h-full rounded-full bg-[#C6A15B] transition-all duration-300"
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
