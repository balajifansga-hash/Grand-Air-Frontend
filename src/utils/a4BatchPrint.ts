import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QRCodeSVG } from 'qrcode.react';
import { ProductUnit, StickerVariant } from '../types';

export type A4GridDensity = '20' | '12';

const CUSTOMER_VERCEL_URL = 'https://grand-air-frontend-fegl.vercel.app';
const ELECTRICIAN_VERCEL_URL = 'https://grand-air-electrician.vercel.app';

/**
 * Extracts a friendly sequential label (e.g. "Batch 1", "Batch 2") from a batchNumber.
 */
export function getBatchLabel(batchNumber: string): string {
  const match = batchNumber.match(/-(\d+)$/);
  if (match) {
    return `Batch ${parseInt(match[1], 10)}`;
  }
  return batchNumber;
}

function getBatchSortNumber(batchNumber: string): number {
  const match = batchNumber.match(/-(\d+)$/);
  return match ? parseInt(match[1], 10) : 0;
}

interface LabelItem {
  unit: ProductUnit;
  role: 'customer' | 'electrician';
}

function buildStickerHtml(item: LabelItem, density: A4GridDensity, batchLabel: string): string {
  const { unit, role } = item;
  const isCustomer = role === 'customer';
  const qrUrl = isCustomer
    ? `${CUSTOMER_VERCEL_URL}/?verify=${encodeURIComponent(unit.serialNumber)}`
    : `${ELECTRICIAN_VERCEL_URL}/?verify=${encodeURIComponent(unit.serialNumber)}`;

  const qrSize = density === '20' ? 92 : 124;
  const svgMarkup = renderToStaticMarkup(
    React.createElement(QRCodeSVG, {
      value: qrUrl,
      size: qrSize,
      level: 'M',
      includeMargin: false,
      bgColor: '#ffffff',
      fgColor: '#0f172a'
    })
  );

  const elecAmt = unit.electricianAmount !== undefined ? Number(unit.electricianAmount) : 50;
  const badgeText = isCustomer ? 'CUSTOMER WARRANTY' : `ELECTRICIAN ₹${elecAmt}`;
  const badgeColor = isCustomer ? '#1d4ed8' : '#047857';
  const calloutText = isCustomer ? 'Scan Box QR • 24M Warranty' : `Scan Canopy QR • ₹${elecAmt} UPI`;

  return `
    <div class="sticker-cell">
      <div class="sticker-top">
        <span class="brand">GRAND AIR</span>
        <span class="role-badge" style="color:${badgeColor}; border-color:${badgeColor};">${badgeText}</span>
      </div>
      <div class="qr-wrap">${svgMarkup}</div>
      <div class="serial">${unit.serialNumber}</div>
      <div class="meta-row">
        <span>${batchLabel}</span>
        <span>•</span>
        <span>${unit.verificationCode}</span>
      </div>
      <div class="callout" style="color:${badgeColor};">${calloutText}</div>
    </div>
  `;
}

/**
 * Generates an A4 print-ready HTML document grouped strictly by batch,
 * with dashed cut-lines and exact 4x5 (20/page) or 3x4 (12/page) A4 fit.
 */
export function buildBatchA4Html(
  units: ProductUnit[],
  stickerType: StickerVariant,
  density: A4GridDensity
): string {
  const perPage = density === '20' ? 20 : 12;
  const cols = density === '20' ? 4 : 3;
  const rows = density === '20' ? 5 : 4;
  const cellHeightMm = density === '20' ? 51 : 64;

  // Group units by batchNumber
  const batchMap = new Map<string, ProductUnit[]>();
  for (const unit of units) {
    const key = unit.batchNumber || 'Batch-1';
    if (!batchMap.has(key)) batchMap.set(key, []);
    batchMap.get(key)!.push(unit);
  }

  // Sort batches sequentially: Batch 1, Batch 2, ...
  const sortedBatches = Array.from(batchMap.entries()).sort(
    ([a], [b]) => getBatchSortNumber(a) - getBatchSortNumber(b)
  );

  const pagesHtml: string[] = [];

  for (const [batchNumber, batchUnits] of sortedBatches) {
    const batchLabel = getBatchLabel(batchNumber);
    // Sort units inside batch by serial number ascending
    const sortedUnits = [...batchUnits].sort((a, b) =>
      a.serialNumber.localeCompare(b.serialNumber)
    );

    const labels: LabelItem[] = [];
    for (const unit of sortedUnits) {
      if (stickerType === 'both') {
        labels.push({ unit, role: 'customer' });
        labels.push({ unit, role: 'electrician' });
      } else {
        labels.push({ unit, role: stickerType });
      }
    }

    const totalPagesInBatch = Math.ceil(labels.length / perPage);
    for (let p = 0; p < totalPagesInBatch; p++) {
      const chunk = labels.slice(p * perPage, (p + 1) * perPage);
      const stickersHtml = chunk.map((item) => buildStickerHtml(item, density, batchLabel)).join('');
      const typeLabel =
        stickerType === 'customer'
          ? 'Customer Box Warranty'
          : stickerType === 'electrician'
          ? 'Electrician Canopy ₹50'
          : 'Dual Customer + Electrician';

      pagesHtml.push(`
        <section class="a4-sheet">
          <header class="sheet-header">
            <div class="sheet-title">
              <strong>GRAND AIR</strong> • ${batchLabel} <span class="muted">(${batchNumber})</span>
            </div>
            <div class="sheet-meta">
              ${typeLabel} • Sheet ${p + 1} of ${totalPagesInBatch} (${chunk.length} stickers) • Cut along dashed lines
            </div>
          </header>
          <div class="grid-container">
            ${stickersHtml}
          </div>
        </section>
      `);
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Grand Air Batch-Wise A4 QR Sheet (${density} per A4)</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #f1f5f9;
      color: #0f172a;
    }
    .toolbar-no-print {
      position: sticky;
      top: 0;
      z-index: 20;
      background: #0f172a;
      color: #ffffff;
      padding: 10px 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 13px;
    }
    .toolbar-no-print button {
      background: #2563eb;
      color: #ffffff;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 700;
      cursor: pointer;
      font-size: 12px;
    }
    .a4-sheet {
      width: 194mm;
      min-height: 278mm;
      margin: 12px auto;
      background: #ffffff;
      padding: 3mm;
      box-shadow: 0 4px 16px rgba(15, 23, 42, 0.08);
      page-break-after: always;
      break-after: page;
    }
    .a4-sheet:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .sheet-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1.5px solid #0f172a;
      padding-bottom: 2.5mm;
      margin-bottom: 3mm;
      font-size: 10px;
    }
    .sheet-title {
      font-size: 11px;
    }
    .sheet-meta {
      color: #475569;
      font-weight: 600;
    }
    .muted {
      color: #64748b;
      font-family: monospace;
    }
    .grid-container {
      display: grid;
      grid-template-columns: repeat(${cols}, 1fr);
      grid-template-rows: repeat(${rows}, ${cellHeightMm}mm);
      gap: 0;
      border-top: 1px dashed #94a3b8;
      border-left: 1px dashed #94a3b8;
    }
    .sticker-cell {
      border-right: 1px dashed #94a3b8;
      border-bottom: 1px dashed #94a3b8;
      padding: 2mm;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      text-align: center;
      background: #ffffff;
      overflow: hidden;
    }
    .sticker-top {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 2px;
    }
    .brand {
      font-size: ${density === '20' ? '7.5px' : '9px'};
      font-weight: 900;
      letter-spacing: 0.4px;
      color: #0f172a;
    }
    .role-badge {
      font-size: ${density === '20' ? '6.5px' : '7.5px'};
      font-weight: 800;
      border: 1px solid;
      border-radius: 3px;
      padding: 1px 3px;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .qr-wrap {
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 1mm 0;
    }
    .serial {
      font-family: monospace;
      font-size: ${density === '20' ? '8px' : '9.5px'};
      font-weight: 900;
      color: #0f172a;
      letter-spacing: 0.2px;
    }
    .meta-row {
      font-size: ${density === '20' ? '7px' : '8px'};
      color: #475569;
      font-weight: 700;
      display: flex;
      gap: 3px;
    }
    .callout {
      font-size: ${density === '20' ? '7px' : '8.5px'};
      font-weight: 800;
    }
    @media print {
      body {
        background: #ffffff;
      }
      .toolbar-no-print {
        display: none !important;
      }
      .a4-sheet {
        width: auto;
        min-height: auto;
        margin: 0;
        padding: 0;
        box-shadow: none;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar-no-print">
    <div><strong>Grand Air Batch-Wise A4 Sheet</strong> • ${pagesHtml.length} A4 page(s) ready (${density} QR/page, dashed cut lines)</div>
    <button onclick="window.print()">Print / Save as PDF (A4)</button>
  </div>
  ${pagesHtml.join('')}
</body>
</html>`;
}

export function openBatchA4PrintWindow(
  units: ProductUnit[],
  stickerType: StickerVariant,
  density: A4GridDensity
): void {
  const html = buildBatchA4Html(units, stickerType, density);
  const win = window.open('', '_blank', 'width=900,height=1000');
  if (!win) {
    downloadBatchA4Html(units, stickerType, density);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 350);
}

export function downloadBatchA4Html(
  units: ProductUnit[],
  stickerType: StickerVariant,
  density: A4GridDensity
): void {
  const html = buildBatchA4Html(units, stickerType, density);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `GrandAir-A4-QR-Batch-Sheet-${density}perPage-${Date.now()}.html`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
