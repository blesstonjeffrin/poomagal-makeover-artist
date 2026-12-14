import type {OrderRecord} from '../types';

const PAGE_W = 1190; // 595pt @ 2x retina DPI
const PAGE_H = 1684; // 842pt @ 2x retina DPI
const MARGIN_X = 64;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const MAX_Y = PAGE_H - 110;

function formatRupee(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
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

function loadSafeImage(
  src: string | undefined | null,
  timeoutMs = 1500
): Promise<HTMLImageElement | null> {
  if (!src || typeof window === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const finish = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };
    const timer = window.setTimeout(() => finish(null), timeoutMs);
    img.onload = () => finish(img);
    img.onerror = () => finish(null);
    img.src = src;
  });
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 3 && ctx.measureText(`${clipped}...`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}...`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const out: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth && current) {
      out.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) out.push(current);
  return out;
}

function drawDemoWatermark(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(PAGE_W / 2, PAGE_H / 2);
  ctx.rotate((-30 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(180, 83, 9, 0.08)';
  ctx.font = 'bold 54px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DEMO RECEIPT – NOT REAL SALES', 0, -150);
  ctx.fillText('DEMO RECEIPT – NOT REAL SALES', 0, 150);
  ctx.restore();
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] ?? '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function concatUint8Arrays(chunks: Uint8Array[]): Uint8Array {
  const totalLen = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(totalLen);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

function encodeCanvasesToPdfBlob(canvases: HTMLCanvasElement[]): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offsets: number[] = [0];
  let bytePos = 0;

  const pushStr = (s: string) => {
    const b = encoder.encode(s);
    parts.push(b);
    bytePos += b.length;
  };
  const pushBytes = (b: Uint8Array) => {
    parts.push(b);
    bytePos += b.length;
  };

  pushStr('%PDF-1.4\n');

  const totalPages = canvases.length;
  const pageIds = Array.from({length: totalPages}, (_, i) => 3 + i * 3);

  offsets[1] = bytePos;
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  offsets[2] = bytePos;
  pushStr(
    `2 0 obj\n<< /Type /Pages /Kids [${pageIds
      .map((id) => `${id} 0 R`)
      .join(' ')}] /Count ${totalPages} >>\nendobj\n`
  );

  for (let i = 0; i < totalPages; i += 1) {
    const pageObjId = 3 + i * 3;
    const imgObjId = 4 + i * 3;
    const cntObjId = 5 + i * 3;

    const jpgBytes = dataUrlToBytes(canvases[i].toDataURL('image/jpeg', 0.92));
    const drawStream = 'q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n';

    offsets[pageObjId] = bytePos;
    pushStr(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imgObjId} 0 R >> >> /Contents ${cntObjId} 0 R >>\nendobj\n`
    );

    offsets[imgObjId] = bytePos;
    pushStr(
      `${imgObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${PAGE_W} /Height ${PAGE_H} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBytes.length} >>\nstream\n`
    );
    pushBytes(jpgBytes);
    pushStr('\nendstream\nendobj\n');

    offsets[cntObjId] = bytePos;
    pushStr(
      `${cntObjId} 0 obj\n<< /Length ${drawStream.length} >>\nstream\n${drawStream}endstream\nendobj\n`
    );
  }

  const totalObjects = 3 + totalPages * 3;
  const xrefPos = bytePos;
  pushStr(`xref\n0 ${totalObjects}\n`);
  pushStr('0000000000 65535 f \n');
  for (let id = 1; id < totalObjects; id += 1) {
    pushStr(`${String(offsets[id]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(
    `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`
  );

  const finalBytes = concatUint8Arrays(parts);
  const buffer = new ArrayBuffer(finalBytes.byteLength);
  new Uint8Array(buffer).set(finalBytes);
  return new Blob([buffer], {type: 'application/pdf'});
}

function drawReceiptHeader(
  ctx: CanvasRenderingContext2D,
  order: OrderRecord,
  receiptNumber: string,
  logoImg: HTMLImageElement | null,
  continued: boolean
): number {
  const headerH = order.isDemo ? 204 : 170;

  // Forest & Emerald luxury backdrop
  ctx.fillStyle = '#022C22';
  ctx.fillRect(0, 0, PAGE_W, headerH);
  ctx.fillStyle = '#064E3B';
  ctx.fillRect(0, 0, PAGE_W, headerH - 8);

  // Champagne Gold lower accent band
  ctx.fillStyle = '#C6A15B';
  ctx.fillRect(0, headerH - 6, PAGE_W, 6);

  // Brand logo crest
  const logoSize = 96;
  const textStartX = MARGIN_X + logoSize + 24;
  if (logoImg) {
    ctx.save();
    ctx.fillStyle = '#022C22';
    ctx.strokeStyle = '#C6A15B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(MARGIN_X, 34, logoSize, logoSize, 12);
    ctx.fill();
    ctx.stroke();
    ctx.clip();
    ctx.drawImage(logoImg, MARGIN_X, 34, logoSize, logoSize);
    ctx.restore();
  } else {
    ctx.fillStyle = '#022C22';
    ctx.strokeStyle = '#C6A15B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(MARGIN_X, 34, logoSize, logoSize, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C6A15B';
    ctx.font = 'bold 42px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('V', MARGIN_X + logoSize / 2, 96);
    ctx.textAlign = 'left';
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 31px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('VILVAH BRIDAL JEWELLERY', textStartX, 66);

  ctx.fillStyle = '#FAF8F2';
  ctx.font = '18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    'The Biggest Bridal Imitation Jewellery Showroom · Salem, Tamil Nadu',
    textStartX,
    96
  );

  ctx.fillStyle = '#C6A15B';
  ctx.font = '16px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Phone: +91 9629958833 · Salem, Tamil Nadu, India', textStartX, 124);

  // Right receipt badge & title
  ctx.textAlign = 'right';
  ctx.fillStyle = '#C6A15B';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText(
    continued ? 'PAYMENT RECEIPT (CONT.)' : 'PAYMENT RECEIPT',
    PAGE_W - MARGIN_X,
    60
  );

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 17px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(`Receipt No: ${receiptNumber}`, PAGE_W - MARGIN_X, 90);

  ctx.fillStyle = '#FAF8F2';
  ctx.font = '15px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(`Order ID: ${order.id}`, PAGE_W - MARGIN_X, 114);

  // Clear PAID / Status seal pill
  const pillW = 148;
  const pillH = 30;
  const pillX = PAGE_W - MARGIN_X - pillW;
  const pillY = 124;
  ctx.fillStyle = '#ECFDF5';
  ctx.strokeStyle = '#C6A15B';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#065F46';
  ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  const sealLabel =
    order.payment.status === 'Refunded'
      ? 'REFUNDED'
      : order.payment.status === 'Partially Refunded'
      ? 'PART. REFUND'
      : 'STATUS: PAID';
  ctx.fillText(sealLabel, pillX + pillW / 2, pillY + 20);

  if (order.isDemo) {
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(MARGIN_X, 160, 410, 30);
    ctx.fillStyle = '#1F2937';
    ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DEMO RECEIPT – NOT REAL SALES', MARGIN_X + 14, 180);
    drawDemoWatermark(ctx);
  }

  ctx.textAlign = 'left';
  return headerH + 34;
}

function drawItemsTableHeader(
  ctx: CanvasRenderingContext2D,
  y: number
): number {
  const rowH = 40;
  ctx.fillStyle = '#064E3B';
  ctx.fillRect(MARGIN_X, y, CONTENT_W, rowH);

  ctx.fillStyle = '#FAF8F2';
  ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';

  ctx.textAlign = 'left';
  ctx.fillText('Product / Jewellery Item', MARGIN_X + 14, y + 25);

  ctx.textAlign = 'right';
  ctx.fillText('Qty', MARGIN_X + CONTENT_W * 0.56, y + 25);
  ctx.fillText('Unit Price', MARGIN_X + CONTENT_W * 0.72, y + 25);
  ctx.fillText('Discount', MARGIN_X + CONTENT_W * 0.86, y + 25);
  ctx.fillText('Amount', MARGIN_X + CONTENT_W - 14, y + 25);
  ctx.textAlign = 'left';

  return y + rowH;
}

/**
 * Generates a canonical branded A4 PDF Payment Receipt for an order whose payment
 * has been verified (Paid / Partially Refunded / Refunded).
 */
export async function buildBrandedPaymentReceiptBlob(
  order: OrderRecord
): Promise<Blob> {
  const isVerifiedPaid =
    order.payment.status === 'Paid' ||
    order.payment.status === 'Partially Refunded' ||
    order.payment.status === 'Refunded';

  if (!isVerifiedPaid) {
    throw new Error(
      'Cannot generate a payment receipt for an unverified or unpaid transaction.'
    );
  }

  const receiptNumber =
    order.fulfillment?.receiptNumber ?? `RCPT-${order.id}`;
  const receiptGenDate =
    order.fulfillment?.receiptGeneratedAt ?? new Date().toISOString();
  const paymentDate =
    order.payment.verifiedAt ??
    order.fulfillment?.paymentReceivedAt ??
    order.createdAt;

  const [logoImg, ...thumbImages] = await Promise.all([
    loadSafeImage('/vilvah-logo.jpg', 1800),
    ...order.items
      .slice(0, 12)
      .map((item) => loadSafeImage(item.productImage, 1200)),
  ]);

  const pages: HTMLCanvasElement[] = [];
  const startPage = (continued: boolean) => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable for receipt PDF.');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    pages.push(canvas);
    const y = drawReceiptHeader(ctx, order, receiptNumber, logoImg, continued);
    return {canvas, ctx, y};
  };

  let cur = startPage(false);

  const ensureSpace = (neededH: number, onPageBreak?: () => void) => {
    if (cur.y + neededH > MAX_Y) {
      cur = startPage(true);
      if (onPageBreak) onPageBreak();
    }
  };

  // Warm Ivory two-card summary block: Receipt Details & Customer Information
  const boxGap = 24;
  const boxW = (CONTENT_W - boxGap) / 2;
  const boxH = 228;
  ensureSpace(boxH + 20);

  const drawInfoCard = (
    x: number,
    y: number,
    heading: string,
    rows: [string, string][]
  ) => {
    cur.ctx.fillStyle = '#FAF8F2';
    cur.ctx.strokeStyle = '#C6A15B';
    cur.ctx.lineWidth = 1.5;
    cur.ctx.beginPath();
    cur.ctx.roundRect(x, y, boxW, boxH, 10);
    cur.ctx.fill();
    cur.ctx.stroke();

    cur.ctx.fillStyle = '#064E3B';
    cur.ctx.font = 'bold 18px Georgia, serif';
    cur.ctx.fillText(heading, x + 20, y + 32);

    cur.ctx.fillStyle = '#C6A15B';
    cur.ctx.fillRect(x + 20, y + 42, boxW - 40, 2);

    let rowY = y + 70;
    for (const [k, v] of rows) {
      cur.ctx.fillStyle = '#77766F';
      cur.ctx.font = '14px "Plus Jakarta Sans", Arial, sans-serif';
      cur.ctx.fillText(`${k}:`, x + 20, rowY);

      cur.ctx.fillStyle = '#25251F';
      cur.ctx.font = 'bold 14px "Plus Jakarta Sans", Arial, sans-serif';
      cur.ctx.fillText(fitText(cur.ctx, v, boxW - 190), x + 165, rowY);
      rowY += 29;
    }
  };

  drawInfoCard(MARGIN_X, cur.y, 'Payment & Receipt Info', [
    ['Receipt No', receiptNumber],
    ['Order ID', order.id],
    ['Receipt Date', formatISTDateTime(receiptGenDate)],
    ['Payment Date', formatISTDateTime(paymentDate)],
    ['Method', order.payment.methodLabel],
    ['Transaction Ref', order.payment.transactionId ?? 'Showroom Verified'],
  ]);

  const addressLine = `${order.delivery.address}, ${order.delivery.city}, ${order.delivery.state} - ${order.delivery.postalCode}`;
  drawInfoCard(MARGIN_X + boxW + boxGap, cur.y, 'Customer Information', [
    ['Customer', order.customer.fullName],
    ['Phone', order.customer.phone],
    ['Email', order.customer.email || '—'],
    ['Delivery', order.delivery.method === 'pickup' ? 'Showroom Pickup' : 'Insured Courier'],
    ['City / PIN', `${order.delivery.city} - ${order.delivery.postalCode}`],
    ['Status', 'PAYMENT VERIFIED (PAID)'],
  ]);

  cur.y += boxH + 14;

  // Shipping Address strip
  ensureSpace(58);
  cur.ctx.fillStyle = '#F1EDE3';
  cur.ctx.beginPath();
  cur.ctx.roundRect(MARGIN_X, cur.y, CONTENT_W, 44, 8);
  cur.ctx.fill();
  cur.ctx.fillStyle = '#064E3B';
  cur.ctx.font = 'bold 14px "Plus Jakarta Sans", Arial, sans-serif';
  cur.ctx.fillText('Shipping Address:', MARGIN_X + 16, cur.y + 27);
  cur.ctx.fillStyle = '#25251F';
  cur.ctx.font = '14px "Plus Jakarta Sans", Arial, sans-serif';
  cur.ctx.fillText(fitText(cur.ctx, addressLine, CONTENT_W - 190), MARGIN_X + 165, cur.y + 27);
  cur.y += 66;

  // Product Items Section
  ensureSpace(120);
  cur.ctx.fillStyle = '#064E3B';
  cur.ctx.font = 'bold 21px Georgia, serif';
  cur.ctx.fillText('Purchased Jewellery Details', MARGIN_X, cur.y + 18);
  cur.ctx.fillStyle = '#C6A15B';
  cur.ctx.fillRect(MARGIN_X, cur.y + 26, CONTENT_W, 2);
  cur.y += 38;

  cur.y = drawItemsTableHeader(cur.ctx, cur.y);

  order.items.forEach((item, idx) => {
    const rowH = 66;
    ensureSpace(rowH + 10, () => {
      cur.y = drawItemsTableHeader(cur.ctx, cur.y);
    });

    if (idx % 2 === 1) {
      cur.ctx.fillStyle = '#FAF8F2';
      cur.ctx.fillRect(MARGIN_X, cur.y, CONTENT_W, rowH);
    }

    const thumb = thumbImages[idx] ?? null;
    const thumbSize = 44;
    const thumbX = MARGIN_X + 12;
    const thumbY = cur.y + 11;

    if (thumb) {
      cur.ctx.save();
      cur.ctx.strokeStyle = '#E6E1D6';
      cur.ctx.lineWidth = 1;
      cur.ctx.beginPath();
      cur.ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 6);
      cur.ctx.clip();
      cur.ctx.drawImage(thumb, thumbX, thumbY, thumbSize, thumbSize);
      cur.ctx.restore();
    } else {
      cur.ctx.fillStyle = '#F1EDE3';
      cur.ctx.strokeStyle = '#C6A15B';
      cur.ctx.beginPath();
      cur.ctx.roundRect(thumbX, thumbY, thumbSize, thumbSize, 6);
      cur.ctx.fill();
      cur.ctx.stroke();
      cur.ctx.fillStyle = '#064E3B';
      cur.ctx.font = 'bold 18px Georgia, serif';
      cur.ctx.textAlign = 'center';
      cur.ctx.fillText('V', thumbX + thumbSize / 2, thumbY + 29);
      cur.ctx.textAlign = 'left';
    }

    const textX = thumbX + thumbSize + 14;
    cur.ctx.fillStyle = '#25251F';
    cur.ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';
    cur.ctx.fillText(
      fitText(cur.ctx, item.productName, CONTENT_W * 0.44 - thumbSize),
      textX,
      cur.y + 29
    );

    cur.ctx.fillStyle = '#77766F';
    cur.ctx.font = '13px "Plus Jakarta Sans", Arial, sans-serif';
    cur.ctx.fillText(
      fitText(
        cur.ctx,
        `${item.category}${item.variantName ? ` · ${item.variantName}` : ''}`,
        CONTENT_W * 0.44 - thumbSize
      ),
      textX,
      cur.y + 49
    );

    const lineDiscount = item.discountAppliedPerUnit * item.quantity;
    cur.ctx.textAlign = 'right';
    cur.ctx.fillStyle = '#25251F';
    cur.ctx.font = '15px "Plus Jakarta Sans", Arial, sans-serif';
    cur.ctx.fillText(String(item.quantity), MARGIN_X + CONTENT_W * 0.56, cur.y + 39);
    cur.ctx.fillText(
      formatRupee(item.originalUnitPrice),
      MARGIN_X + CONTENT_W * 0.72,
      cur.y + 39
    );
    cur.ctx.fillStyle = lineDiscount > 0 ? '#064E3B' : '#77766F';
    cur.ctx.fillText(
      lineDiscount > 0 ? `-${formatRupee(lineDiscount)}` : '₹0',
      MARGIN_X + CONTENT_W * 0.86,
      cur.y + 39
    );
    cur.ctx.fillStyle = '#25251F';
    cur.ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';
    cur.ctx.fillText(formatRupee(item.subtotal), MARGIN_X + CONTENT_W - 14, cur.y + 39);
    cur.ctx.textAlign = 'left';

    cur.ctx.fillStyle = '#E6E1D6';
    cur.ctx.fillRect(MARGIN_X, cur.y + rowH - 1, CONTENT_W, 1);
    cur.y += rowH;
  });

  cur.y += 28;

  // Pricing Breakdown & Official PAID Stamp Summary
  const summaryH = 210 + (order.payment.refundAmount > 0 ? 30 : 0);
  ensureSpace(summaryH + 30);

  // Left: Verified PAID Stamp Seal & Showroom Note
  const leftCardW = CONTENT_W * 0.48;
  const rightCardW = CONTENT_W * 0.48;
  const rightCardX = MARGIN_X + CONTENT_W - rightCardW;

  cur.ctx.fillStyle = '#FAF8F2';
  cur.ctx.strokeStyle = '#E6E1D6';
  cur.ctx.lineWidth = 1.5;
  cur.ctx.beginPath();
  cur.ctx.roundRect(MARGIN_X, cur.y, leftCardW, summaryH, 10);
  cur.ctx.fill();
  cur.ctx.stroke();

  // Official Emerald/Gold PAID stamp badge
  cur.ctx.save();
  cur.ctx.strokeStyle = '#064E3B';
  cur.ctx.fillStyle = '#ECFDF5';
  cur.ctx.lineWidth = 2.5;
  cur.ctx.beginPath();
  cur.ctx.roundRect(MARGIN_X + 24, cur.y + 24, 178, 46, 8);
  cur.ctx.fill();
  cur.ctx.stroke();
  cur.ctx.fillStyle = '#064E3B';
  cur.ctx.font = 'bold 20px Georgia, serif';
  cur.ctx.textAlign = 'center';
  cur.ctx.fillText('PAID IN FULL', MARGIN_X + 24 + 89, cur.y + 54);
  cur.ctx.restore();

  cur.ctx.fillStyle = '#25251F';
  cur.ctx.font = '14px "Plus Jakarta Sans", Arial, sans-serif';
  const noteLines = wrapLines(
    cur.ctx,
    'Thank you for shopping with VILVAH BRIDAL JEWELLERY, Salem. Please retain this payment receipt for showroom assistance, care guidance, and order support.',
    leftCardW - 48
  );
  let noteY = cur.y + 98;
  for (const nl of noteLines) {
    cur.ctx.fillText(nl, MARGIN_X + 24, noteY);
    noteY += 22;
  }

  // Right: Totals Card
  cur.ctx.fillStyle = '#FAF8F2';
  cur.ctx.strokeStyle = '#C6A15B';
  cur.ctx.lineWidth = 1.5;
  cur.ctx.beginPath();
  cur.ctx.roundRect(rightCardX, cur.y, rightCardW, summaryH, 10);
  cur.ctx.fill();
  cur.ctx.stroke();

  const totalRows: {label: string; value: string; accent?: string; bold?: boolean}[] = [
    {label: 'Subtotal (Original)', value: formatRupee(order.summary.totalOriginalAmount)},
    {
      label: order.summary.couponCode
        ? `Discounts (${order.summary.couponCode})`
        : 'Total Discount',
      value:
        order.summary.totalDiscount > 0
          ? `-${formatRupee(order.summary.totalDiscount)}`
          : '₹0',
      accent: '#064E3B',
    },
    {
      label: 'Shipping & Handling',
      value:
        order.summary.shippingCharges > 0
          ? formatRupee(order.summary.shippingCharges)
          : 'Complimentary',
    },
    ...(order.summary.taxAmount > 0
      ? [{label: 'Taxes', value: formatRupee(order.summary.taxAmount)}]
      : []),
    {
      label: 'Final Paid Amount',
      value: formatRupee(order.payment.amountPaid),
      accent: '#064E3B',
      bold: true,
    },
    ...(order.payment.refundAmount > 0
      ? [
          {
            label: 'Refund Processed',
            value: `-${formatRupee(order.payment.refundAmount)}`,
            accent: '#991B1B',
          },
        ]
      : []),
  ];

  let ty = cur.y + 34;
  for (const tr of totalRows) {
    if (tr.bold) {
      cur.ctx.fillStyle = '#064E3B';
      cur.ctx.fillRect(rightCardX + 18, ty - 22, rightCardW - 36, 38);
      cur.ctx.fillStyle = '#FFFFFF';
      cur.ctx.font = 'bold 17px "Plus Jakarta Sans", Arial, sans-serif';
      cur.ctx.fillText(tr.label, rightCardX + 28, ty + 3);
      cur.ctx.textAlign = 'right';
      cur.ctx.fillStyle = '#C6A15B';
      cur.ctx.fillText(tr.value, rightCardX + rightCardW - 28, ty + 3);
      cur.ctx.textAlign = 'left';
      ty += 42;
    } else {
      cur.ctx.fillStyle = '#77766F';
      cur.ctx.font = '15px "Plus Jakarta Sans", Arial, sans-serif';
      cur.ctx.fillText(tr.label, rightCardX + 22, ty);
      cur.ctx.textAlign = 'right';
      cur.ctx.fillStyle = tr.accent ?? '#25251F';
      cur.ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';
      cur.ctx.fillText(tr.value, rightCardX + rightCardW - 22, ty);
      cur.ctx.textAlign = 'left';
      ty += 31;
    }
  }

  // Footer across all pages
  const totalPages = pages.length;
  const generatedIst = formatISTDateTime(new Date().toISOString());
  for (let i = 0; i < totalPages; i += 1) {
    const ctx = pages[i].getContext('2d');
    if (!ctx) continue;
    ctx.fillStyle = '#C6A15B';
    ctx.fillRect(MARGIN_X, PAGE_H - 72, CONTENT_W, 2);

    ctx.fillStyle = '#064E3B';
    ctx.font = 'bold 13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      'VILVAH BRIDAL JEWELLERY · Salem, Tamil Nadu · +91 9629958833',
      MARGIN_X,
      PAGE_H - 42
    );

    ctx.fillStyle = '#77766F';
    ctx.font = '13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
      `Generated ${generatedIst} · Page ${i + 1} of ${totalPages}`,
      PAGE_W - MARGIN_X,
      PAGE_H - 42
    );
    ctx.textAlign = 'left';
  }

  return encodeCanvasesToPdfBlob(pages);
}

export async function downloadOrderPaymentReceiptPdf(
  order: OrderRecord
): Promise<void> {
  const blob = await buildBrandedPaymentReceiptBlob(order);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const prefix = order.isDemo ? 'VILVAH_DEMO_' : 'VILVAH_';
  link.href = url;
  link.download = `${prefix}Receipt_${order.id}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function openOrderPaymentReceiptPdf(
  order: OrderRecord
): Promise<void> {
  const blob = await buildBrandedPaymentReceiptBlob(order);
  const url = URL.createObjectURL(blob);
  const opened = window.open(url, '_blank', 'noopener,noreferrer');
  if (!opened) {
    URL.revokeObjectURL(url);
    throw new Error(
      'Browser blocked opening the PDF tab. Use Download Receipt instead or allow popups for this site.'
    );
  }
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
