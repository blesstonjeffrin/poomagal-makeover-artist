import type {
  OrderRecord,
  SalesAnalyticsResponse,
  StructuredReportResponse,
} from '../types';
import {buildMultiPageA4PdfBlob} from './pdfCanvasBuilder';

function formatRupee(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

const SHOWROOM_TITLE = 'VILVAH BRIDAL JEWELLERY | SALEM';
const SHOWROOM_SUBTITLE =
  'The Biggest Bridal Imitation Jewellery Showroom in Salem, Tamil Nadu.';
const SHOWROOM_CONTACT = 'Salem, Tamil Nadu, India | Phone: 9629958833';

function sanitizePdfAscii(text: string): string {
  return text
    .replace(/₹/g, 'Rs. ')
    .replace(/—|–/g, '-')
    .replace(/×/g, 'x')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfLiteral(str: string): string {
  return sanitizePdfAscii(str)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapTextLine(line: string, maxChars = 88): string[] {
  const clean = sanitizePdfAscii(line);
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(' ');
  const chunks: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxChars) {
      if (current) chunks.push(current);
      current = w;
    } else {
      current = (current + ' ' + w).trim();
    }
  }
  if (current) chunks.push(current);
  return chunks.length ? chunks : [''];
}

function buildSimplePdfBlob(rawLines: string[]): Blob {
  const expanded: {text: string; bold?: boolean; size?: number}[] = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const line = rawLines[i];
    const isHeading = i < 2 || line.startsWith('===') || line.startsWith('---');
    for (const part of wrapTextLine(line, 92)) {
      expanded.push({
        text: part,
        bold: i < 2,
        size: i === 0 ? 14 : isHeading ? 10 : 9,
      });
    }
  }

  const linesPerPage = 52;
  const pages: typeof expanded[] = [];
  for (let i = 0; i < expanded.length; i += linesPerPage) {
    pages.push(expanded.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) {
    pages.push([{text: SHOWROOM_TITLE, bold: true, size: 14}]);
  }

  // Object IDs:
  // 1: Catalog
  // 2: Pages
  // 3: Font Courier (monospaced for clean aligned columns!)
  // 4: Font Courier-Bold
  // 5..(5 + 2*pages.length - 1): Page + Content pairs
  const objects: string[] = [];
  const pageObjIds: number[] = [];

  for (let p = 0; p < pages.length; p += 1) {
    const pageId = 5 + p * 2;
    pageObjIds.push(pageId);
  }

  objects[1] = '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n';
  objects[2] = `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds
    .map((id) => `${id} 0 R`)
    .join(' ')}] /Count ${pages.length} >>\nendobj\n`;
  objects[3] =
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n';
  objects[4] =
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>\nendobj\n';

  for (let p = 0; p < pages.length; p += 1) {
    const pageId = 5 + p * 2;
    const contentId = pageId + 1;
    const pageLines = pages[p];

    const streamOps: string[] = ['BT'];
    let y = 805;
    for (const item of pageLines) {
      const fontName = item.bold ? '/F2' : '/F1';
      const fontSize = item.size ?? 9;
      streamOps.push(`${fontName} ${fontSize} Tf`);
      streamOps.push(`1 0 0 1 36 ${y} Tm`);
      streamOps.push(`(${escapePdfLiteral(item.text)}) Tj`);
      y -= fontSize + 5;
    }
    streamOps.push('/F1 8 Tf');
    streamOps.push('1 0 0 1 36 28 Tm');
    streamOps.push(
      `(${escapePdfLiteral(
        `Page ${p + 1} of ${pages.length} | ${SHOWROOM_TITLE}`
      )}) Tj`
    );
    streamOps.push('ET');
    const streamStr = streamOps.join('\n');

    objects[pageId] = `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`;
    objects[contentId] = `${contentId} 0 obj\n<< /Length ${streamStr.length} >>\nstream\n${streamStr}\nendstream\nendobj\n`;
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = pdf.length;
    pdf += objects[id];
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length}\n`;
  pdf += '0000000000 65535 f \n';
  for (let id = 1; id < objects.length; id += 1) {
    pdf += `${String(offsets[id]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], {type: 'application/pdf'});
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatINRText(amount: number): string {
  return `Rs. ${Math.round(amount).toLocaleString('en-IN')}`;
}

function csvCell(val: string | number): string {
  const str = String(val ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadSalesReportCsv(report: SalesAnalyticsResponse): void {
  const generatedAt = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const rows: string[] = [
    ...(report.isDemo
      ? [csvCell('DEMO REPORT - NOT REAL SALES (FOR ADMIN TESTING ONLY)')]
      : []),
    csvCell(SHOWROOM_TITLE),
    csvCell(SHOWROOM_SUBTITLE),
    `${csvCell('Reporting Period')},${csvCell(
      `${report.startDate} to ${report.endDate} (${report.timezone})`
    )}`,
    `${csvCell('Generated Date')},${csvCell(generatedAt)}`,
    '',
    'REVENUE OVERVIEW',
    `Total Orders,${report.overview.totalOrders}`,
    `Paid Orders,${report.overview.paidOrders}`,
    `Total Products Sold,${report.overview.totalProductsSold}`,
    `Gross Sales,${report.overview.grossSales}`,
    `Total Discounts Given,${report.overview.totalDiscountsGiven}`,
    `Collected Revenue,${report.overview.totalRevenue}`,
    `Total Refunds,${report.overview.totalRefunds}`,
    `Net Revenue,${report.overview.netRevenue}`,
    `Average Order Value,${report.overview.averageOrderValue}`,
    '',
    'PAST 12 MONTHS SALES REPORT',
    'Month,Total Orders,Products Sold,Gross Sales,Discounts,Refunds,Net Revenue',
    ...report.past12Months.map((m) =>
      [
        csvCell(m.label),
        m.orders,
        m.productsSold,
        m.grossSales,
        m.discounts,
        m.refunds,
        m.netRevenue,
      ].join(',')
    ),
    '',
    'BEST SELLING PRODUCTS',
    'Product Name,Category,Quantity Sold,Total Sales Amount,Total Discounts',
    ...report.bestSellingProducts.map((p) =>
      [
        csvCell(p.productName),
        csvCell(p.category),
        p.quantitySold,
        p.totalSalesAmount,
        p.totalDiscounts,
      ].join(',')
    ),
    '',
    'DETAILED SALES TRANSACTIONS',
    'Order ID,Order Date (IST),Customer Name,Payment Method,Gross Amount,Discount,Refund,Net Amount,Payment Status',
    ...report.transactions.map((t) =>
      [
        csvCell(t.orderId),
        csvCell(
          new Date(t.orderDate).toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
          })
        ),
        csvCell(t.customerName),
        csvCell(t.paymentMethodLabel),
        t.grossAmount,
        t.discount,
        t.refund,
        t.netAmount,
        csvCell(t.paymentStatus),
      ].join(',')
    ),
  ];

  const bom = '\uFEFF';
  const blob = new Blob([bom + rows.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const prefix = report.isDemo ? 'VILVAH_DEMO_' : 'VILVAH_';
  triggerFileDownload(
    blob,
    `${prefix}Sales_Report_${report.startDate}_to_${report.endDate}.csv`
  );
}

export function downloadSalesReportPdf(report: SalesAnalyticsResponse): void {
  const generatedAt = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const blob = buildMultiPageA4PdfBlob({
    title: 'Sales & Revenue Analytics Report',
    subtitle: 'Sales & Revenue Analytics Report',
    rightMetaLines: [
      `Period: ${report.startDate} to ${report.endDate}`,
      `Generated: ${generatedAt}`,
      `Timezone: ${report.timezone}`,
    ],
    isDemo: Boolean(report.isDemo),
    blocks: [
      {type: 'sectionTitle', text: 'Financial Overview'},
      {
        type: 'kvGrid',
        columns: 4,
        pairs: [
          {
            label: 'Net Collected Revenue',
            value: formatRupee(report.overview.netRevenue),
            highlight: true,
          },
          {label: 'Gross Sales', value: formatRupee(report.overview.grossSales)},
          {
            label: 'Total Discounts',
            value: formatRupee(report.overview.totalDiscountsGiven),
          },
          {
            label: 'Total Refunds',
            value: formatRupee(report.overview.totalRefunds),
          },
          {label: 'Total Orders', value: String(report.overview.totalOrders)},
          {label: 'Paid Orders', value: String(report.overview.paidOrders)},
          {
            label: 'Products Sold',
            value: String(report.overview.totalProductsSold),
          },
          {
            label: 'Avg Order Value',
            value: formatRupee(report.overview.averageOrderValue),
          },
        ],
      },
      {type: 'sectionTitle', text: 'Past 12 Months Sales Summary'},
      {
        type: 'table',
        columns: [
          {label: 'Month', widthPct: 0.24},
          {label: 'Orders', widthPct: 0.1, align: 'right'},
          {label: 'Items', widthPct: 0.1, align: 'right'},
          {label: 'Gross Sales', widthPct: 0.14, align: 'right'},
          {label: 'Discounts', widthPct: 0.14, align: 'right'},
          {label: 'Refunds', widthPct: 0.13, align: 'right'},
          {label: 'Net Revenue', widthPct: 0.15, align: 'right'},
        ],
        rows: report.past12Months.map((m) => [
          m.label,
          String(m.orders),
          String(m.productsSold),
          formatRupee(m.grossSales),
          formatRupee(m.discounts),
          formatRupee(m.refunds),
          formatRupee(m.netRevenue),
        ]),
      },
      ...(report.transactions.length > 0
        ? [
            {type: 'sectionTitle' as const, text: 'Transactions in Selected Period'},
            {
              type: 'table' as const,
              columns: [
                {label: 'Order ID', widthPct: 0.2},
                {label: 'Customer', widthPct: 0.22},
                {label: 'Method', widthPct: 0.17},
                {label: 'Gross', widthPct: 0.13, align: 'right' as const},
                {label: 'Net Collected', widthPct: 0.15, align: 'right' as const},
                {label: 'Status', widthPct: 0.13},
              ],
              rows: report.transactions.map((t) => [
                t.orderId,
                t.customerName,
                t.paymentMethodLabel,
                formatRupee(t.grossAmount),
                formatRupee(t.netAmount),
                t.paymentStatus,
              ]),
            },
          ]
        : []),
    ],
  });
  const prefix = report.isDemo ? 'VILVAH_DEMO_' : 'VILVAH_';
  triggerFileDownload(
    blob,
    `${prefix}Sales_Report_${report.startDate}_to_${report.endDate}.pdf`
  );
}

export function downloadOrderInvoicePdf(order: OrderRecord): void {
  const placedAt = new Date(order.createdAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const lines: string[] = [
    SHOWROOM_TITLE,
    `TAX / ORDER INVOICE - ${order.id}`,
    SHOWROOM_CONTACT,
    '====================================================================================',
    `Order ID        : ${order.id}`,
    `Order Date      : ${placedAt} (Asia/Kolkata)`,
    `Order Status    : ${order.orderStatus}`,
    `Payment Method  : ${order.payment.methodLabel}`,
    `Payment Status  : ${order.payment.status}`,
    `Transaction Ref : ${order.payment.transactionId ?? 'Pending Verification'}`,
    '------------------------------------------------------------------------------------',
    `Customer Name   : ${order.customer.fullName}`,
    `Phone           : ${order.customer.phone}`,
    `Email           : ${order.customer.email}`,
    `Delivery Address: ${order.delivery.address}, ${order.delivery.city}, ${order.delivery.state} - ${order.delivery.postalCode}`,
    ...(order.delivery.instructions
      ? [`Instructions    : ${order.delivery.instructions}`]
      : []),
    '------------------------------------------------------------------------------------',
    'ORDERED ITEMS',
    ...order.items.map(
      (item, idx) =>
        `${idx + 1}. ${item.productName}${
          item.variantName ? ` (${item.variantName})` : ''
        } | Qty: ${item.quantity} | Unit: ${formatINRText(
          item.finalUnitPrice
        )} | Subtotal: ${formatINRText(item.subtotal)}`
    ),
    '------------------------------------------------------------------------------------',
    'ORDER SUMMARY',
    `  Original Product Total : ${formatINRText(order.summary.totalOriginalAmount)}`,
    `  Total Discounts        : -${formatINRText(order.summary.totalDiscount)}`,
    `  Shipping Charges       : ${
      order.summary.shippingCharges > 0
        ? formatINRText(order.summary.shippingCharges)
        : 'Complimentary'
    }`,
    `  Final Order Amount     : ${formatINRText(order.summary.finalOrderAmount)}`,
    `  Amount Paid            : ${formatINRText(order.payment.amountPaid)}`,
    `  Refunded Amount        : ${formatINRText(order.payment.refundAmount)}`,
    '====================================================================================',
    'Thank you for shopping with VILVAH BRIDAL JEWELLERY | SALEM.',
  ];

  const blob = buildSimplePdfBlob(lines);
  triggerFileDownload(blob, `Vilvah-Invoice-${order.id}.pdf`);
}

function openPrintDocument(title: string, htmlBody: string): void {
  const win = window.open('', '_blank', 'width=960,height=720');
  if (!win) return;
  win.document.open();
  win.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    body { font-family: Georgia, serif; color: #242424; margin: 28px; background: #fff; }
    .header { border-bottom: 2px solid #C6A15B; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    h1 { color: #064E3B; margin: 0; font-size: 22px; letter-spacing: 0.04em; }
    .sub { color: #555; font-family: Arial, sans-serif; font-size: 11px; margin-top: 4px; }
    .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; margin-bottom: 18px; font-family: Arial, sans-serif; font-size: 12px; }
    .card { border: 1px solid #C6A15B; padding: 12px; background: #FAF8F2; }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-family: Arial, sans-serif; font-size: 12px; }
    th { background: #064E3B; color: #fff; text-align: left; padding: 8px; }
    td { border-bottom: 1px solid #e5dec9; padding: 8px; }
    .right { text-align: right; }
    .summary { margin-top: 16px; margin-left: auto; width: 320px; font-family: Arial, sans-serif; font-size: 12px; border: 1px solid #C6A15B; padding: 12px; }
    .summary div { display: flex; justify-content: space-between; margin-bottom: 6px; }
    .total { border-top: 1px solid #C6A15B; padding-top: 6px; font-weight: bold; font-size: 14px; color: #064E3B; }
    @media print { @page { size: A4; margin: 12mm; } body { margin: 0; } }
  </style>
</head>
<body>
  ${htmlBody}
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`);
  win.document.close();
}

export function printOrderInvoice(order: OrderRecord): void {
  const placedAt = new Date(order.createdAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const html = `
    <div class="header">
      <div>
        <h1>${SHOWROOM_TITLE}</h1>
        <div class="sub">${SHOWROOM_SUBTITLE}<br/>${SHOWROOM_CONTACT}</div>
      </div>
      <div style="text-align:right; font-family:Arial,sans-serif; font-size:12px;">
        <strong>INVOICE #${order.id}</strong><br/>
        <span>Placed: ${placedAt}</span><br/>
        <span>Status: ${order.orderStatus}</span>
      </div>
    </div>
    <div class="grid">
      <div class="card">
        <strong>Customer Details</strong><br/><br/>
        ${order.customer.fullName}<br/>
        Phone: ${order.customer.phone}<br/>
        Email: ${order.customer.email}
      </div>
      <div class="card">
        <strong>Delivery &amp; Payment</strong><br/><br/>
        ${order.delivery.address}, ${order.delivery.city}, ${order.delivery.state} - ${order.delivery.postalCode}<br/>
        Method: ${order.payment.methodLabel} (${order.payment.status})<br/>
        ${order.payment.transactionId ? `Txn ID: ${order.payment.transactionId}` : ''}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Product</th>
          <th>Variant</th>
          <th class="right">Qty</th>
          <th class="right">Orig. Price</th>
          <th class="right">Final Price</th>
          <th class="right">Subtotal</th>
        </tr>
      </thead>
      <tbody>
        ${order.items
          .map(
            (i) => `<tr>
              <td>${i.productName}</td>
              <td>${i.variantName ?? '-'}</td>
              <td class="right">${i.quantity}</td>
              <td class="right">₹${i.originalUnitPrice.toLocaleString('en-IN')}</td>
              <td class="right">₹${i.finalUnitPrice.toLocaleString('en-IN')}</td>
              <td class="right">₹${i.subtotal.toLocaleString('en-IN')}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
    <div class="summary">
      <div><span>Original Total</span><span>₹${order.summary.totalOriginalAmount.toLocaleString('en-IN')}</span></div>
      <div><span>Total Discounts</span><span>-₹${order.summary.totalDiscount.toLocaleString('en-IN')}</span></div>
      <div><span>Shipping</span><span>${
        order.summary.shippingCharges > 0
          ? `₹${order.summary.shippingCharges.toLocaleString('en-IN')}`
          : 'Complimentary'
      }</span></div>
      <div class="total"><span>Final Order Amount</span><span>₹${order.summary.finalOrderAmount.toLocaleString('en-IN')}</span></div>
      <div><span>Amount Paid</span><span>₹${order.payment.amountPaid.toLocaleString('en-IN')}</span></div>
      ${
        order.payment.refundAmount > 0
          ? `<div><span>Refunded</span><span>-₹${order.payment.refundAmount.toLocaleString('en-IN')}</span></div>`
          : ''
      }
    </div>
  `;
  openPrintDocument(`Invoice ${order.id}`, html);
}

export function printSalesReport(report: SalesAnalyticsResponse): void {
  const generatedAt = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const html = `
    <div class="header">
      <div>
        <h1>${SHOWROOM_TITLE}</h1>
        <div class="sub">Sales &amp; Revenue Report · ${SHOWROOM_CONTACT}</div>
      </div>
      <div style="text-align:right; font-family:Arial,sans-serif; font-size:12px;">
        <strong>Period: ${report.startDate} to ${report.endDate}</strong><br/>
        <span>Generated: ${generatedAt} (${report.timezone})</span>
      </div>
    </div>
    <div class="grid">
      <div class="card">
        <strong>Revenue Summary</strong><br/><br/>
        Gross Sales: ₹${report.overview.grossSales.toLocaleString('en-IN')}<br/>
        Discounts Given: ₹${report.overview.totalDiscountsGiven.toLocaleString('en-IN')}<br/>
        Collected Revenue: ₹${report.overview.totalRevenue.toLocaleString('en-IN')}<br/>
        Refunds: ₹${report.overview.totalRefunds.toLocaleString('en-IN')}<br/>
        <strong>Net Revenue: ₹${report.overview.netRevenue.toLocaleString('en-IN')}</strong>
      </div>
      <div class="card">
        <strong>Order Performance</strong><br/><br/>
        Total Orders: ${report.overview.totalOrders}<br/>
        Paid Orders: ${report.overview.paidOrders}<br/>
        Products Sold: ${report.overview.totalProductsSold}<br/>
        Average Order Value: ₹${report.overview.averageOrderValue.toLocaleString('en-IN')}
      </div>
    </div>
    <h3 style="color:#064E3B; margin-top:20px;">Past 12 Months Sales Summary</h3>
    <table>
      <thead>
        <tr>
          <th>Month</th>
          <th class="right">Orders</th>
          <th class="right">Items Sold</th>
          <th class="right">Gross Sales</th>
          <th class="right">Discounts</th>
          <th class="right">Refunds</th>
          <th class="right">Net Revenue</th>
        </tr>
      </thead>
      <tbody>
        ${report.past12Months
          .map(
            (m) => `<tr>
              <td>${m.label}</td>
              <td class="right">${m.orders}</td>
              <td class="right">${m.productsSold}</td>
              <td class="right">₹${m.grossSales.toLocaleString('en-IN')}</td>
              <td class="right">₹${m.discounts.toLocaleString('en-IN')}</td>
              <td class="right">₹${m.refunds.toLocaleString('en-IN')}</td>
              <td class="right"><strong>₹${m.netRevenue.toLocaleString('en-IN')}</strong></td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
  `;
  openPrintDocument(
    `Sales Report ${report.startDate} to ${report.endDate}`,
    html
  );
}

// ----- Official Receipts & Date-Wise Structured Sales Reports -----

export function getStructuredReportFilename(
  report: StructuredReportResponse,
  ext: 'pdf' | 'csv'
): string {
  const prefix = report.isDemo ? 'VILVAH_DEMO_' : 'VILVAH_';
  switch (report.reportType) {
    case 'daily':
      return `${prefix}Daily_Sales_${report.fileKey}.${ext}`;
    case 'monthly':
      return `${prefix}Monthly_Sales_${report.fileKey}.${ext}`;
    case 'yearly':
      return `${prefix}Yearly_Sales_${report.fileKey}.${ext}`;
    case 'custom':
      return `${prefix}Custom_Report_${report.fileKey}.${ext}`;
  }
}

export function downloadOrderReceiptPdf(order: OrderRecord): void {
  const placedAt = new Date(order.createdAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const paymentDateStr = order.payment.verifiedAt
    ? new Date(order.payment.verifiedAt).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
      })
    : 'Not Paid / Pending Verification';
  const isVerifiedPaid =
    order.payment.status === 'Paid' ||
    order.payment.status === 'Partially Refunded' ||
    order.payment.status === 'Refunded';
  const outstandingAmount = Math.max(
    0,
    order.summary.finalOrderAmount - order.payment.amountPaid
  );
  const generatedAt = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });

  let blob: Blob;
  if (typeof document !== 'undefined') {
    blob = buildMultiPageA4PdfBlob({
      title: `Receipt RCPT-${order.id}`,
      subtitle: `Customer Sales Receipt · RCPT-${order.id}`,
      rightMetaLines: [
        `Order ID: ${order.id}`,
        `Order Date: ${placedAt}`,
        `Payment Status: ${
          isVerifiedPaid
            ? order.payment.status.toUpperCase()
            : `${order.payment.status.toUpperCase()} (UNPAID)`
        }`,
      ],
      isDemo: Boolean(order.isDemo),
      blocks: [
        {type: 'sectionTitle', text: 'Receipt & Customer Details'},
        {
          type: 'kvGrid',
          columns: 3,
          pairs: [
            {label: 'Receipt Number', value: `RCPT-${order.id}`},
            {label: 'Payment Method', value: order.payment.methodLabel},
            {
              label: 'Transaction ID',
              value: order.payment.transactionId ?? 'N/A',
            },
            {label: 'Customer Name', value: order.customer.fullName},
            {label: 'Phone Number', value: order.customer.phone},
            {label: 'Payment Date', value: paymentDateStr},
          ],
        },
        {
          type: 'paragraph',
          text: `Email: ${order.customer.email} | Shipping Address: ${order.delivery.address}, ${order.delivery.city}, ${order.delivery.state} - ${order.delivery.postalCode}`,
        },
        {type: 'sectionTitle', text: 'Product Details'},
        {
          type: 'table',
          columns: [
            {label: 'Product', widthPct: 0.42},
            {label: 'Qty', widthPct: 0.1, align: 'right'},
            {label: 'Unit Price', widthPct: 0.16, align: 'right'},
            {label: 'Discount', widthPct: 0.16, align: 'right'},
            {label: 'Amount', widthPct: 0.16, align: 'right'},
          ],
          rows: order.items.map((item) => [
            `${item.productName}${item.variantName ? ` (${item.variantName})` : ''}`,
            String(item.quantity),
            formatRupee(item.originalUnitPrice),
            `-${formatRupee(item.discountAppliedPerUnit * item.quantity)}`,
            formatRupee(item.subtotal),
          ]),
        },
        {type: 'sectionTitle', text: 'Payment Summary'},
        {
          type: 'kvGrid',
          columns: 4,
          pairs: [
            {
              label: 'Subtotal (Original)',
              value: formatRupee(order.summary.totalOriginalAmount),
            },
            {
              label: 'Total Discount',
              value: `-${formatRupee(order.summary.totalDiscount)}`,
            },
            {
              label: 'Shipping & Taxes',
              value: formatRupee(
                order.summary.shippingCharges + order.summary.taxAmount
              ),
            },
            {
              label: 'Final Order Amount',
              value: formatRupee(order.summary.finalOrderAmount),
              highlight: true,
            },
            {
              label: 'Amount Paid',
              value: formatRupee(order.payment.amountPaid),
            },
            ...(order.payment.refundAmount > 0
              ? [
                  {
                    label: 'Refund Amount',
                    value: `-${formatRupee(order.payment.refundAmount)}`,
                  },
                ]
              : []),
            ...(outstandingAmount > 0
              ? [
                  {
                    label: 'Outstanding Amount',
                    value: `${formatRupee(outstandingAmount)} (UNPAID)`,
                  },
                ]
              : []),
          ],
        },
        {
          type: 'paragraph',
          muted: true,
          text: `Generated on ${generatedAt} (Asia/Kolkata) · ${SHOWROOM_TITLE}`,
        },
      ],
    });
  } else {
    blob = buildSimplePdfBlob([SHOWROOM_TITLE, `Receipt RCPT-${order.id}`]);
  }

  const prefix = order.isDemo ? 'VILVAH_DEMO_' : 'VILVAH_';
  triggerFileDownload(blob, `${prefix}Receipt_${order.id}.pdf`);
}

export function printOrderReceipt(order: OrderRecord): void {
  const placedAt = new Date(order.createdAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const paymentDateStr = order.payment.verifiedAt
    ? new Date(order.payment.verifiedAt).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
      })
    : 'Pending Verification';
  const outstandingAmount = Math.max(
    0,
    order.summary.finalOrderAmount - order.payment.amountPaid
  );
  const isVerifiedPaid =
    order.payment.status === 'Paid' ||
    order.payment.status === 'Partially Refunded' ||
    order.payment.status === 'Refunded';
  const demoBanner = order.isDemo
    ? '<div style="background:#FEF3C7;border:2px solid #F59E0B;color:#92400E;padding:8px 12px;margin-bottom:14px;font-family:Arial,sans-serif;font-weight:bold;font-size:12px;">DEMO REPORT – NOT REAL SALES (FOR TESTING ONLY)</div>'
    : '';

  const html = `
    ${demoBanner}
    <div class="header">
      <div>
        <h1>${SHOWROOM_TITLE}</h1>
        <div class="sub">${SHOWROOM_SUBTITLE}<br/>${SHOWROOM_CONTACT}</div>
      </div>
      <div style="text-align:right; font-family:Arial,sans-serif; font-size:12px;">
        <strong>RECEIPT #RCPT-${order.id}</strong><br/>
        <span>Order ID: ${order.id}</span><br/>
        <span>Order Date: ${placedAt}</span><br/>
        <span style="color:${isVerifiedPaid ? '#064E3B' : '#991B1B'}; font-weight:bold;">
          Payment: ${isVerifiedPaid ? order.payment.status : `${order.payment.status} (Unpaid)`}
        </span>
      </div>
    </div>
    <div class="grid">
      <div class="card">
        <strong>Customer Details</strong><br/><br/>
        ${order.customer.fullName}<br/>
        Phone: ${order.customer.phone}<br/>
        Email: ${order.customer.email}<br/>
        Shipping Address: ${order.delivery.address}, ${order.delivery.city}, ${order.delivery.state} - ${order.delivery.postalCode}
      </div>
      <div class="card">
        <strong>Receipt &amp; Payment Info</strong><br/><br/>
        Receipt No: RCPT-${order.id}<br/>
        Payment Date: ${paymentDateStr}<br/>
        Payment Method: ${order.payment.methodLabel}<br/>
        Transaction ID: ${order.payment.transactionId ?? 'Not Verified'}
      </div>
    </div>
    <table>
      <thead>
        <tr>
          <th>Product</th>
          <th class="right">Qty</th>
          <th class="right">Unit Price</th>
          <th class="right">Discount</th>
          <th class="right">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${order.items
          .map(
            (i) => `<tr>
              <td>${i.productName}${i.variantName ? ` (${i.variantName})` : ''}</td>
              <td class="right">${i.quantity}</td>
              <td class="right">₹${i.originalUnitPrice.toLocaleString('en-IN')}</td>
              <td class="right">-₹${(
                i.discountAppliedPerUnit * i.quantity
              ).toLocaleString('en-IN')}</td>
              <td class="right">₹${i.subtotal.toLocaleString('en-IN')}</td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>
    <div class="summary">
      <div><span>Subtotal</span><span>₹${order.summary.totalOriginalAmount.toLocaleString('en-IN')}</span></div>
      <div><span>Total Discount</span><span>-₹${order.summary.totalDiscount.toLocaleString('en-IN')}</span></div>
      <div><span>Shipping Charges</span><span>${
        order.summary.shippingCharges > 0
          ? `₹${order.summary.shippingCharges.toLocaleString('en-IN')}`
          : 'Complimentary'
      }</span></div>
      <div><span>Taxes</span><span>₹${order.summary.taxAmount.toLocaleString('en-IN')}</span></div>
      <div class="total"><span>Final Amount</span><span>₹${order.summary.finalOrderAmount.toLocaleString('en-IN')}</span></div>
      <div><span>Amount Paid</span><span>₹${order.payment.amountPaid.toLocaleString('en-IN')}</span></div>
      ${
        order.payment.refundAmount > 0
          ? `<div><span>Refund Amount</span><span>-₹${order.payment.refundAmount.toLocaleString('en-IN')}</span></div>`
          : ''
      }
      ${
        outstandingAmount > 0
          ? `<div style="color:#991B1B; font-weight:bold;"><span>Outstanding Amount</span><span>₹${outstandingAmount.toLocaleString('en-IN')}</span></div>`
          : ''
      }
    </div>
  `;
  openPrintDocument(`Receipt RCPT-${order.id}`, html);
}

export function downloadStructuredReportCsv(
  report: StructuredReportResponse
): void {
  const generatedAt = new Date(report.generatedAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });

  const rows: string[] = [
    ...(report.isDemo
      ? [csvCell('DEMO REPORT - NOT REAL SALES (FOR ADMIN TESTING ONLY)')]
      : []),
    csvCell(SHOWROOM_TITLE),
    csvCell(SHOWROOM_CONTACT),
    `${csvCell('Report Type')},${csvCell(report.reportType.toUpperCase())}`,
    `${csvCell('Selected Period')},${csvCell(
      `${report.periodTitle} (${report.startDate} to ${report.endDate}, ${report.timezone})`
    )}`,
    `${csvCell('Generated Date')},${csvCell(generatedAt)}`,
    '',
    'SALES SUMMARY',
    `Total Orders,${report.overview.totalOrders}`,
    `Verified Paid Orders,${report.overview.paidOrders}`,
    `Total Products Sold,${report.overview.totalProductsSold}`,
    `Gross Sales,${report.overview.grossSales}`,
    `Total Discounts,${report.overview.totalDiscountsGiven}`,
    `Total Refunds,${report.overview.totalRefunds}`,
    `Net Collected Revenue,${report.overview.netRevenue}`,
    `Average Order Value,${report.overview.averageOrderValue}`,
    ...(report.reportType === 'yearly'
      ? [
          `Average Monthly Revenue,${report.overview.averageMonthlyRevenue}`,
          `Highest Revenue Month,${csvCell(
            report.overview.highestRevenueMonth
              ? `${report.overview.highestRevenueMonth.label} (${report.overview.highestRevenueMonth.netRevenue})`
              : 'None'
          )}`,
        ]
      : []),
    '',
    'PAYMENT METHOD BREAKDOWN',
    'Method,Paid Orders,Collected Amount,Refunds,Net Amount',
    ...report.paymentMethodBreakdown.map((pm) =>
      [
        csvCell(pm.label),
        pm.orderCount,
        pm.collectedAmount,
        pm.refundAmount,
        pm.netAmount,
      ].join(',')
    ),
  ];

  if (report.dailyBreakdown.length > 0 && report.reportType !== 'daily') {
    rows.push(
      '',
      'DAILY BREAKDOWN',
      'Date,Orders,Products Sold,Gross Sales,Discounts,Refunds,Net Revenue',
      ...report.dailyBreakdown.map((d) =>
        [
          csvCell(d.label),
          d.orders,
          d.productsSold,
          d.grossSales,
          d.discounts,
          d.refunds,
          d.netRevenue,
        ].join(',')
      )
    );
  }

  if (
    report.monthlyBreakdown.length > 0 &&
    (report.reportType === 'yearly' || report.reportType === 'custom')
  ) {
    rows.push(
      '',
      'MONTHLY BREAKDOWN',
      'Month,Orders,Products Sold,Gross Sales,Discounts,Refunds,Net Revenue',
      ...report.monthlyBreakdown.map((m) =>
        [
          csvCell(m.label),
          m.orders,
          m.productsSold,
          m.grossSales,
          m.discounts,
          m.refunds,
          m.netRevenue,
        ].join(',')
      )
    );
  }

  if (report.bestSellingProducts.length > 0) {
    rows.push(
      '',
      'BEST SELLING PRODUCTS',
      'Product Name,Category,Quantity Sold,Total Sales Amount,Total Discounts',
      ...report.bestSellingProducts.map((p) =>
        [
          csvCell(p.productName),
          csvCell(p.category),
          p.quantitySold,
          p.totalSalesAmount,
          p.totalDiscounts,
        ].join(',')
      )
    );
  }

  rows.push(
    '',
    'DETAILED TRANSACTIONS',
    'Order ID,Order Date (IST),Customer Name,Payment Method,Order Amount,Collected Amount,Discount,Refund,Net Revenue,Payment Status',
    ...report.transactions.map((t) =>
      [
        csvCell(t.orderId),
        csvCell(
          new Date(t.orderDate).toLocaleString('en-IN', {
            timeZone: 'Asia/Kolkata',
          })
        ),
        csvCell(t.customerName),
        csvCell(t.paymentMethodLabel),
        t.orderAmount,
        t.collectedAmount,
        t.discount,
        t.refund,
        t.netAmount,
        csvCell(t.paymentStatus),
      ].join(',')
    )
  );

  const bom = '\uFEFF';
  const blob = new Blob([bom + rows.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  triggerFileDownload(blob, getStructuredReportFilename(report, 'csv'));
}

export function downloadStructuredReportPdf(
  report: StructuredReportResponse
): void {
  const generatedAt = new Date(report.generatedAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });

  const typeLabel =
    report.reportType === 'daily'
      ? 'Daily Sales Report'
      : report.reportType === 'monthly'
      ? 'Monthly Sales Report'
      : report.reportType === 'yearly'
      ? 'Yearly Sales Report'
      : 'Custom Date Range Sales Report';

  const refundedTxns = report.transactions.filter((t) => t.refund > 0);

  let blob: Blob;
  if (typeof document !== 'undefined') {
    blob = buildMultiPageA4PdfBlob({
      title: typeLabel,
      subtitle: `${typeLabel} · ${report.periodTitle}`,
      rightMetaLines: [
        `Period: ${report.startDate} to ${report.endDate}`,
        `Generated: ${generatedAt}`,
        `Timezone: ${report.timezone}`,
      ],
      isDemo: Boolean(report.isDemo),
      blocks: [
        {type: 'sectionTitle', text: 'Financial Summary'},
        {
          type: 'kvGrid',
          columns: 4,
          pairs: [
            {
              label: 'Net Collected Revenue',
              value: formatRupee(report.overview.netRevenue),
              highlight: true,
            },
            {label: 'Gross Sales', value: formatRupee(report.overview.grossSales)},
            {
              label: 'Total Discounts',
              value: formatRupee(report.overview.totalDiscountsGiven),
            },
            {
              label: 'Total Refunds',
              value: formatRupee(report.overview.totalRefunds),
            },
            {label: 'Total Orders', value: String(report.overview.totalOrders)},
            {label: 'Verified Paid Orders', value: String(report.overview.paidOrders)},
            {
              label: 'Products Sold',
              value: String(report.overview.totalProductsSold),
            },
            {
              label:
                report.reportType === 'yearly'
                  ? 'Avg Monthly Revenue'
                  : 'Average Order Value',
              value: formatRupee(
                report.reportType === 'yearly'
                  ? report.overview.averageMonthlyRevenue
                  : report.overview.averageOrderValue
              ),
            },
          ],
        },
        ...(report.reportType === 'yearly'
          ? [
              {
                type: 'paragraph' as const,
                text: `Highest Revenue Month: ${
                  report.overview.highestRevenueMonth
                    ? `${report.overview.highestRevenueMonth.label} (${formatRupee(
                        report.overview.highestRevenueMonth.netRevenue
                      )} across ${report.overview.highestRevenueMonth.orders} orders)`
                    : 'None recorded'
                }`,
              },
            ]
          : []),
        {type: 'sectionTitle', text: 'Payment Method Breakdown'},
        {
          type: 'table',
          columns: [
            {label: 'Payment Method', widthPct: 0.34},
            {label: 'Paid Orders', widthPct: 0.16, align: 'right'},
            {label: 'Collected Amount', widthPct: 0.18, align: 'right'},
            {label: 'Refunds', widthPct: 0.14, align: 'right'},
            {label: 'Net Amount', widthPct: 0.18, align: 'right'},
          ],
          rows: report.paymentMethodBreakdown.map((pm) => [
            pm.label,
            String(pm.orderCount),
            formatRupee(pm.collectedAmount),
            formatRupee(pm.refundAmount),
            formatRupee(pm.netAmount),
          ]),
        },
        ...(report.dailyBreakdown.length > 0 && report.reportType === 'monthly'
          ? [
              {
                type: 'sectionTitle' as const,
                text: `Daily Breakdown (${report.periodTitle})`,
              },
              {
                type: 'table' as const,
                columns: [
                  {label: 'Date', widthPct: 0.25},
                  {label: 'Orders', widthPct: 0.13, align: 'right' as const},
                  {label: 'Gross Sales', widthPct: 0.22, align: 'right' as const},
                  {label: 'Refunds', widthPct: 0.18, align: 'right' as const},
                  {label: 'Net Revenue', widthPct: 0.22, align: 'right' as const},
                ],
                rows: report.dailyBreakdown.map((d) => [
                  d.label,
                  String(d.orders),
                  formatRupee(d.grossSales),
                  formatRupee(d.refunds),
                  formatRupee(d.netRevenue),
                ]),
              },
            ]
          : []),
        ...(report.monthlyBreakdown.length > 0 &&
        (report.reportType === 'yearly' || report.reportType === 'custom')
          ? [
              {
                type: 'sectionTitle' as const,
                text: `Monthly Breakdown (${report.periodTitle})`,
              },
              {
                type: 'table' as const,
                columns: [
                  {label: 'Month', widthPct: 0.26},
                  {label: 'Orders', widthPct: 0.12, align: 'right' as const},
                  {label: 'Gross Sales', widthPct: 0.16, align: 'right' as const},
                  {label: 'Discounts', widthPct: 0.15, align: 'right' as const},
                  {label: 'Refunds', widthPct: 0.14, align: 'right' as const},
                  {label: 'Net Revenue', widthPct: 0.17, align: 'right' as const},
                ],
                rows: report.monthlyBreakdown.map((m) => [
                  m.label,
                  String(m.orders),
                  formatRupee(m.grossSales),
                  formatRupee(m.discounts),
                  formatRupee(m.refunds),
                  formatRupee(m.netRevenue),
                ]),
              },
            ]
          : []),
        ...(report.bestSellingProducts.length > 0
          ? [
              {type: 'sectionTitle' as const, text: 'Best-Selling Jewellery Products'},
              {
                type: 'table' as const,
                columns: [
                  {label: 'Product Name', widthPct: 0.42},
                  {label: 'Category', widthPct: 0.24},
                  {label: 'Qty Sold', widthPct: 0.12, align: 'right' as const},
                  {label: 'Sales Amount', widthPct: 0.22, align: 'right' as const},
                ],
                rows: report.bestSellingProducts.map((p) => [
                  p.productName,
                  p.category,
                  String(p.quantitySold),
                  formatRupee(p.totalSalesAmount),
                ]),
              },
            ]
          : []),
        ...(refundedTxns.length > 0
          ? [
              {type: 'sectionTitle' as const, text: 'Refund Details'},
              {
                type: 'table' as const,
                columns: [
                  {label: 'Order ID', widthPct: 0.24},
                  {label: 'Customer Name', widthPct: 0.28},
                  {label: 'Status', widthPct: 0.24},
                  {label: 'Refund Amount', widthPct: 0.24, align: 'right' as const},
                ],
                rows: refundedTxns.map((r) => [
                  r.orderId,
                  r.customerName,
                  r.paymentStatus,
                  `-${formatRupee(r.refund)}`,
                ]),
              },
            ]
          : []),
        {
          type: 'sectionTitle',
          text: `Transaction Table (${report.transactions.length})`,
        },
        ...(report.transactions.length === 0
          ? [
              {
                type: 'paragraph' as const,
                text: 'No sales records found for the selected period.',
              },
            ]
          : [
              {
                type: 'table' as const,
                columns: [
                  {label: 'Order ID', widthPct: 0.2},
                  {label: 'Customer', widthPct: 0.22},
                  {label: 'Method', widthPct: 0.17},
                  {label: 'Order Amt', widthPct: 0.14, align: 'right' as const},
                  {label: 'Net Collected', widthPct: 0.14, align: 'right' as const},
                  {label: 'Status', widthPct: 0.13},
                ],
                rows: report.transactions.map((t) => [
                  t.orderId,
                  t.customerName,
                  t.paymentMethodLabel,
                  formatRupee(t.orderAmount),
                  formatRupee(t.netAmount),
                  t.paymentStatus,
                ]),
              },
            ]),
      ],
    });
  } else {
    blob = buildSimplePdfBlob([SHOWROOM_TITLE, typeLabel]);
  }

  triggerFileDownload(blob, getStructuredReportFilename(report, 'pdf'));
}

export function printStructuredReport(report: StructuredReportResponse): void {
  const generatedAt = new Date(report.generatedAt).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
  });
  const demoBanner = report.isDemo
    ? '<div style="background:#FEF3C7;border:2px solid #F59E0B;color:#92400E;padding:8px 12px;margin-bottom:14px;font-family:Arial,sans-serif;font-weight:bold;font-size:12px;">DEMO REPORT – NOT REAL SALES (FOR TESTING ONLY)</div>'
    : '';
  const html = `
    ${demoBanner}
    <div class="header">
      <div>
        <h1>${SHOWROOM_TITLE}</h1>
        <div class="sub">${report.reportType.toUpperCase()} SALES REPORT · ${SHOWROOM_CONTACT}</div>
      </div>
      <div style="text-align:right; font-family:Arial,sans-serif; font-size:12px;">
        <strong>Period: ${report.periodTitle}</strong><br/>
        <span>(${report.startDate} to ${report.endDate})</span><br/>
        <span>Generated: ${generatedAt}</span>
      </div>
    </div>
    <div class="grid">
      <div class="card">
        <strong>Revenue Summary</strong><br/><br/>
        Gross Sales: ₹${report.overview.grossSales.toLocaleString('en-IN')}<br/>
        Discounts Given: ₹${report.overview.totalDiscountsGiven.toLocaleString('en-IN')}<br/>
        Total Refunds: ₹${report.overview.totalRefunds.toLocaleString('en-IN')}<br/>
        <strong>Net Collected Revenue: ₹${report.overview.netRevenue.toLocaleString('en-IN')}</strong>
      </div>
      <div class="card">
        <strong>Order Summary</strong><br/><br/>
        Total Orders: ${report.overview.totalOrders} (${report.overview.paidOrders} verified paid)<br/>
        Total Products Sold: ${report.overview.totalProductsSold}<br/>
        Average Order Value: ₹${report.overview.averageOrderValue.toLocaleString('en-IN')}
      </div>
    </div>
    ${
      report.dailyBreakdown.length > 0 && report.reportType === 'monthly'
        ? `<h3 style="color:#064E3B;">Daily Breakdown (${report.periodTitle})</h3>
          <table><thead><tr><th>Date</th><th class="right">Orders</th><th class="right">Gross Sales</th><th class="right">Net Revenue</th></tr></thead>
          <tbody>${report.dailyBreakdown
            .map(
              (d) =>
                `<tr><td>${d.label}</td><td class="right">${d.orders}</td><td class="right">₹${d.grossSales.toLocaleString(
                  'en-IN'
                )}</td><td class="right">₹${d.netRevenue.toLocaleString('en-IN')}</td></tr>`
            )
            .join('')}</tbody></table>`
        : ''
    }
    ${
      report.monthlyBreakdown.length > 0 &&
      (report.reportType === 'yearly' || report.reportType === 'custom')
        ? `<h3 style="color:#064E3B;">Monthly Breakdown (${report.periodTitle})</h3>
          <table><thead><tr><th>Month</th><th class="right">Orders</th><th class="right">Gross Sales</th><th class="right">Net Revenue</th></tr></thead>
          <tbody>${report.monthlyBreakdown
            .map(
              (m) =>
                `<tr><td>${m.label}</td><td class="right">${m.orders}</td><td class="right">₹${m.grossSales.toLocaleString(
                  'en-IN'
                )}</td><td class="right">₹${m.netRevenue.toLocaleString('en-IN')}</td></tr>`
            )
            .join('')}</tbody></table>`
        : ''
    }
    <h3 style="color:#064E3B; margin-top:18px;">Transaction History</h3>
    ${
      report.transactions.length === 0
        ? '<p style="font-family:Arial,sans-serif; font-size:12px;">No sales records found for the selected period.</p>'
        : `<table><thead><tr><th>Order ID</th><th>Customer</th><th class="right">Amount</th><th>Payment Status</th><th class="right">Net Collected</th></tr></thead>
          <tbody>${report.transactions
            .map(
              (t) =>
                `<tr><td>${t.orderId}</td><td>${t.customerName}</td><td class="right">₹${t.orderAmount.toLocaleString(
                  'en-IN'
                )}</td><td>${t.paymentStatus}</td><td class="right">₹${t.netAmount.toLocaleString(
                  'en-IN'
                )}</td></tr>`
            )
            .join('')}</tbody></table>`
    }
  `;
  openPrintDocument(`${report.reportType} Sales Report - ${report.periodTitle}`, html);
}

