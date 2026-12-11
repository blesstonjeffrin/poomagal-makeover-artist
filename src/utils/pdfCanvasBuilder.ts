const PAGE_W = 1190; // 595pt * 2 (A4 width @ 144 DPI)
const PAGE_H = 1684; // 842pt * 2 (A4 height @ 144 DPI)
const MARGIN_X = 64;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const MAX_Y = PAGE_H - 96;

export interface PdfTableColumn {
  label: string;
  widthPct: number; // sum = 1
  align?: 'left' | 'right';
}

export interface PdfKvPair {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface PdfDocumentSpec {
  title: string;
  subtitle: string;
  rightMetaLines: string[];
  isDemo?: boolean;
  blocks: PdfBlock[];
}

export type PdfBlock =
  | {type: 'sectionTitle'; text: string}
  | {type: 'kvGrid'; pairs: PdfKvPair[]; columns?: number}
  | {type: 'paragraph'; text: string; muted?: boolean}
  | {type: 'table'; columns: PdfTableColumn[]; rows: string[][]};

function drawWatermark(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.translate(PAGE_W / 2, PAGE_H / 2);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.fillStyle = 'rgba(180, 83, 9, 0.08)';
  ctx.font = 'bold 58px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DEMO REPORT – NOT REAL SALES', 0, -140);
  ctx.fillText('DEMO REPORT – NOT REAL SALES', 0, 140);
  ctx.restore();
}

function createA4Canvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  return {canvas, ctx};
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

function drawPageHeader(
  ctx: CanvasRenderingContext2D,
  spec: PdfDocumentSpec,
  continued: boolean
): number {
  const headerH = spec.isDemo ? 164 : 132;
  ctx.fillStyle = '#064E3B';
  ctx.fillRect(0, 0, PAGE_W, headerH);

  ctx.fillStyle = '#C6A15B';
  ctx.fillRect(0, headerH - 5, PAGE_W, 5);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('VILVAH BRIDAL JEWELLERY | SALEM', MARGIN_X, 52);

  ctx.fillStyle = '#FAF8F2';
  ctx.font = '18px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(
    `${spec.subtitle}${continued ? ' (Continued)' : ''}`,
    MARGIN_X,
    84
  );

  ctx.fillStyle = '#C6A15B';
  ctx.font = '16px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('Salem, Tamil Nadu, India · Phone: 9629958833', MARGIN_X, 110);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FAF8F2';
  let metaY = 48;
  for (const line of spec.rightMetaLines.slice(0, 3)) {
    ctx.font =
      metaY === 48
        ? 'bold 18px "Plus Jakarta Sans", Arial, sans-serif'
        : '15px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(line, PAGE_W - MARGIN_X, metaY);
    metaY += 26;
  }

  if (spec.isDemo) {
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(MARGIN_X, 124, 380, 28);
    ctx.fillStyle = '#1F2937';
    ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DEMO REPORT – NOT REAL SALES', MARGIN_X + 14, 143);
    drawWatermark(ctx);
  }

  ctx.textAlign = 'left';
  return headerH + 34;
}

function drawTableHeaderRow(
  ctx: CanvasRenderingContext2D,
  columns: PdfTableColumn[],
  y: number
): number {
  const rowH = 38;
  ctx.fillStyle = '#064E3B';
  ctx.fillRect(MARGIN_X, y, CONTENT_W, rowH);

  ctx.fillStyle = '#FAF8F2';
  ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';

  let colX = MARGIN_X;
  for (const col of columns) {
    const colW = CONTENT_W * col.widthPct;
    if (col.align === 'right') {
      ctx.textAlign = 'right';
      ctx.fillText(fitText(ctx, col.label, colW - 18), colX + colW - 10, y + 24);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(fitText(ctx, col.label, colW - 18), colX + 10, y + 24);
    }
    colX += colW;
  }
  ctx.textAlign = 'left';
  return y + rowH;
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

export function buildMultiPageA4PdfBlob(spec: PdfDocumentSpec): Blob {
  const pages: {canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D}[] = [];

  const startNewPage = (continued: boolean) => {
    const page = createA4Canvas();
    pages.push(page);
    const nextY = drawPageHeader(page.ctx, spec, continued);
    return {page, y: nextY};
  };

  let {page: curPage, y: curY} = startNewPage(false);

  const ensureSpace = (neededH: number, onNewPage?: () => void) => {
    if (curY + neededH > MAX_Y) {
      const next = startNewPage(true);
      curPage = next.page;
      curY = next.y;
      if (onNewPage) onNewPage();
    }
  };

  for (const block of spec.blocks) {
    if (block.type === 'sectionTitle') {
      ensureSpace(46);
      const {ctx} = curPage;
      ctx.fillStyle = '#064E3B';
      ctx.font = 'bold 22px Georgia, serif';
      ctx.fillText(block.text, MARGIN_X, curY + 20);
      ctx.fillStyle = '#C6A15B';
      ctx.fillRect(MARGIN_X, curY + 29, CONTENT_W, 2);
      curY += 44;
    } else if (block.type === 'paragraph') {
      ensureSpace(34);
      const {ctx} = curPage;
      ctx.fillStyle = block.muted ? '#555555' : '#242424';
      ctx.font = '16px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(fitText(ctx, block.text, CONTENT_W), MARGIN_X, curY + 18);
      curY += 32;
    } else if (block.type === 'kvGrid') {
      const cols = block.columns ?? 4;
      const rows = Math.ceil(block.pairs.length / cols);
      const cellW = (CONTENT_W - (cols - 1) * 14) / cols;
      const cellH = 74;

      for (let r = 0; r < rows; r += 1) {
        ensureSpace(cellH + 14);
        const {ctx} = curPage;
        for (let c = 0; c < cols; c += 1) {
          const item = block.pairs[r * cols + c];
          if (!item) continue;
          const x = MARGIN_X + c * (cellW + 14);
          ctx.fillStyle = item.highlight ? '#064E3B' : '#FAF8F2';
          ctx.fillRect(x, curY, cellW, cellH);
          ctx.strokeStyle = '#C6A15B';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, curY, cellW, cellH);

          ctx.fillStyle = item.highlight ? '#C6A15B' : '#555555';
          ctx.font = '14px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText(fitText(ctx, item.label, cellW - 20), x + 12, curY + 24);

          ctx.fillStyle = item.highlight ? '#FFFFFF' : '#064E3B';
          ctx.font = 'bold 22px "Plus Jakarta Sans", Arial, sans-serif';
          ctx.fillText(fitText(ctx, item.value, cellW - 20), x + 12, curY + 56);
        }
        curY += cellH + 14;
      }
      curY += 6;
    } else if (block.type === 'table') {
      const rowH = 36;
      ensureSpace(rowH * 2 + 12);
      curY = drawTableHeaderRow(curPage.ctx, block.columns, curY);

      for (let rIdx = 0; rIdx < block.rows.length; rIdx += 1) {
        ensureSpace(rowH + 6, () => {
          curY = drawTableHeaderRow(curPage.ctx, block.columns, curY);
        });
        const {ctx} = curPage;
        if (rIdx % 2 === 1) {
          ctx.fillStyle = '#FAF8F2';
          ctx.fillRect(MARGIN_X, curY, CONTENT_W, rowH);
        }
        ctx.strokeStyle = '#E5DEC9';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(MARGIN_X, curY + rowH);
        ctx.lineTo(MARGIN_X + CONTENT_W, curY + rowH);
        ctx.stroke();

        ctx.fillStyle = '#242424';
        ctx.font = '15px "Plus Jakarta Sans", Arial, sans-serif';
        let colX = MARGIN_X;
        const rowVals = block.rows[rIdx];
        for (let c = 0; c < block.columns.length; c += 1) {
          const col = block.columns[c];
          const colW = CONTENT_W * col.widthPct;
          const text = rowVals[c] ?? '';
          if (col.align === 'right') {
            ctx.textAlign = 'right';
            ctx.fillText(fitText(ctx, text, colW - 18), colX + colW - 10, curY + 23);
          } else {
            ctx.textAlign = 'left';
            ctx.fillText(fitText(ctx, text, colW - 18), colX + 10, curY + 23);
          }
          colX += colW;
        }
        ctx.textAlign = 'left';
        curY += rowH;
      }
      curY += 20;
    }
  }

  // Stamp consistent footers with total page count
  const totalPages = pages.length;
  for (let i = 0; i < totalPages; i += 1) {
    const {ctx} = pages[i];
    ctx.strokeStyle = '#C6A15B';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, PAGE_H - 58);
    ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 58);
    ctx.stroke();

    ctx.fillStyle = '#555555';
    ctx.font = '14px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      spec.isDemo
        ? 'VILVAH BRIDAL JEWELLERY | SALEM · DEMO REPORT – NOT REAL SALES'
        : 'VILVAH BRIDAL JEWELLERY | SALEM · Official System Generated Document',
      MARGIN_X,
      PAGE_H - 34
    );
    ctx.textAlign = 'right';
    ctx.fillText(`Page ${i + 1} of ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 34);
    ctx.textAlign = 'left';
  }

  // Assemble clean multi-page PDF 1.4 wrapping each 150-DPI JPEG image onto exact 595x842 A4 mediaBox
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

  // Object numbering:
  // 1: Catalog
  // 2: Pages
  // For page i (0..totalPages-1):
  //   pageObj = 3 + i * 3
  //   imgObj  = 4 + i * 3
  //   cntObj  = 5 + i * 3
  const pageIds: number[] = [];
  for (let i = 0; i < totalPages; i += 1) {
    pageIds.push(3 + i * 3);
  }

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

    const jpgBytes = dataUrlToBytes(
      pages[i].canvas.toDataURL('image/jpeg', 0.9)
    );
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
  pushStr(`trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`);

  const finalBytes = concatUint8Arrays(parts);
  const buffer = new ArrayBuffer(finalBytes.byteLength);
  new Uint8Array(buffer).set(finalBytes);
  return new Blob([buffer], {type: 'application/pdf'});
}
