import React, { useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ProductUnit, StickerVariant } from '../types';
import { 
  CheckCircle2, 
  Download, 
  Printer, 
  ShieldCheck, 
  Copy, 
  Check, 
  Zap, 
  Sparkles, 
  Gift, 
  Tag 
} from 'lucide-react';

interface QRLabelCardProps {
  unit: ProductUnit;
  defaultVariant?: StickerVariant;
  onVerify?: (unit: ProductUnit, role?: 'customer' | 'electrician') => void;
  onPrintSingle?: (unit: ProductUnit, role?: 'customer' | 'electrician') => void;
}

export const QRLabelCard: React.FC<QRLabelCardProps> = ({ 
  unit, 
  defaultVariant = 'customer', 
  onVerify 
}) => {
  const [copied, setCopied] = useState(false);
  const [currentVariant, setCurrentVariant] = useState<'customer' | 'electrician'>(
    defaultVariant === 'electrician' ? 'electrician' : 'customer'
  );

  React.useEffect(() => {
    if (defaultVariant === 'customer' || defaultVariant === 'electrician') {
      setCurrentVariant(defaultVariant);
    }
  }, [defaultVariant]);

  const cardRef = useRef<HTMLDivElement>(null);
  const qrContainerRef = useRef<HTMLDivElement>(null);

  const isCustomer = currentVariant === 'customer';
  const qrPayload = isCustomer 
    ? `https://grand-air-frontend-fegl.vercel.app/?verify=${encodeURIComponent(unit.serialNumber)}`
    : `https://grand-air-electrician.vercel.app/?verify=${encodeURIComponent(unit.serialNumber)}`;

  const handleCopySerial = () => {
    navigator.clipboard.writeText(unit.serialNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadQrCode = () => {
    const svg = qrContainerRef.current?.querySelector('svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();

    // 500x580 for high-res crisp label
    canvas.width = 500;
    canvas.height = 580;

    img.onload = () => {
      if (!ctx) return;

      // Clean White Card Background
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Outer Border
      ctx.strokeStyle = isCustomer ? '#3b82f6' : '#10b981';
      ctx.lineWidth = 4;
      ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

      // Header Background
      ctx.fillStyle = isCustomer ? '#eff6ff' : '#ecfdf5';
      ctx.fillRect(16, 16, canvas.width - 32, 68);
      ctx.strokeStyle = isCustomer ? '#bfdbfe' : '#a7f3d0';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(16, 84);
      ctx.lineTo(canvas.width - 16, 84);
      ctx.stroke();

      // Header Brand
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('GRAND AIR', 32, 50);

      ctx.fillStyle = isCustomer ? '#1d4ed8' : '#047857';
      ctx.font = 'bold 11px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        isCustomer ? 'ACTIVE AIR • CUSTOMER WARRANTY TAG' : 'TECHNICIAN CLUB • CASHBACK VOUCHER',
        32,
        70
      );

      // Header Badge
      const badgeText = isCustomer ? 'QC PASSED' : '₹50 CASHBACK';
      ctx.fillStyle = isCustomer ? '#dbeafe' : '#fef3c7';
      ctx.strokeStyle = isCustomer ? '#60a5fa' : '#f59e0b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(canvas.width - 145, 34, 115, 32, 6);
      } else {
        ctx.rect(canvas.width - 145, 34, 115, 32);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isCustomer ? '#1e40af' : '#b45309';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, canvas.width - 87, 55);

      // Purpose Ribbon
      ctx.fillStyle = isCustomer ? '#2563eb' : '#059669';
      ctx.fillRect(16, 84, canvas.width - 32, 28);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isCustomer 
          ? '📦 PLACE ON OUTER BOX — FOR CUSTOMER 2-YEAR WARRANTY' 
          : '⚡ PLACE INSIDE MOTOR CANOPY — FOR ELECTRICIAN REWARD',
        canvas.width / 2,
        103
      );

      // Product Title
      ctx.fillStyle = '#1e293b';
      ctx.font = 'bold 15px system-ui, -apple-system, sans-serif';
      ctx.fillText(unit.productName, canvas.width / 2, 138);

      // Model & Batch
      ctx.fillStyle = '#64748b';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(`MODEL: ${unit.modelNumber}  |  BATCH: ${unit.batchNumber}`, canvas.width / 2, 158);

      // QR Image
      const qrSize = 210;
      const qrX = (canvas.width - qrSize) / 2;
      const qrY = 175;

      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = isCustomer ? '#e2e8f0' : '#d1fae5';
      ctx.lineWidth = 2;
      ctx.strokeRect(qrX - 8, qrY - 8, qrSize + 16, qrSize + 16);
      ctx.drawImage(img, qrX, qrY, qrSize, qrSize);

      // QR Action Instruction
      ctx.fillStyle = isCustomer ? '#1d4ed8' : '#047857';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.fillText(
        isCustomer 
          ? '🛡️ SCAN FOR 24-MONTH DIGITAL WARRANTY' 
          : '⚡ SCAN FOR INSTANT ₹50 UPI CASHBACK',
        canvas.width / 2,
        420
      );

      // Serial Number
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 16px monospace';
      ctx.fillText(unit.serialNumber, canvas.width / 2, 450);

      // Security V-CODE
      ctx.fillStyle = '#475569';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`SECURITY CODE: ${unit.verificationCode}`, canvas.width / 2, 474);

      // Form Notice
      ctx.fillStyle = isCustomer ? '#2563eb' : '#059669';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(
        isCustomer
          ? 'Customer details required: Name, Mobile & Installation Address'
          : 'Electrician details required: Name, Mobile & UPI ID (1-Time Claim)',
        canvas.width / 2,
        508
      );

      // Specs footer
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px system-ui, sans-serif';
      ctx.fillText(
        `${unit.specsSnapshot.sweepMm}mm Sweep • ${unit.specsSnapshot.rpm} RPM • ${unit.specsSnapshot.powerWatts}W • ${unit.specsSnapshot.color}`,
        canvas.width / 2,
        538
      );

      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      const prefix = isCustomer ? 'CUSTOMER-WARRANTY' : 'ELECTRICIAN-CASHBACK';
      downloadLink.download = `${prefix}-${unit.serialNumber}.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };

    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  const printSingleLabel = () => {
    const printWindow = window.open('', '_blank', 'width=620,height=750');
    if (!printWindow) return;

    const svg = qrContainerRef.current?.querySelector('svg');
    const svgHtml = svg ? svg.outerHTML : '';

    const titleText = isCustomer ? 'CUSTOMER WARRANTY LABEL' : 'ELECTRICIAN CASHBACK VOUCHER';
    const badgeColor = isCustomer ? '#2563eb' : '#059669';
    const ribbonText = isCustomer 
      ? '📦 FOR OUTER PACKAGING BOX (Customer 2-Year Warranty)' 
      : '⚡ PLACE INSIDE MOTOR CANOPY (Electrician ₹50 Reward)';
    const scanCallout = isCustomer
      ? 'SCAN TO ACTIVATE 24-MONTH WARRANTY'
      : 'SCAN FOR ₹50 INSTANT UPI CASHBACK';
    const formNotice = isCustomer
      ? 'Customer registers: Name, Mobile & Home Address'
      : 'Electrician enters: Name, Mobile & UPI ID for Instant ₹50 Transfer';

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${titleText} - ${unit.serialNumber}</title>
          <style>
            @page { size: auto; margin: 8mm; }
            body { font-family: system-ui, -apple-system, sans-serif; margin: 0; padding: 15px; color: #000; }
            .label-box {
              border: 3px solid #000;
              border-radius: 10px;
              padding: 16px;
              max-width: 380px;
              margin: 0 auto;
              background: #fff;
              text-align: center;
            }
            .header {
              border-bottom: 2px solid #000;
              padding-bottom: 8px;
              margin-bottom: 8px;
              display: flex;
              justify-content: space-between;
              align-items: center;
              text-align: left;
            }
            .brand-title { font-size: 20px; font-weight: 900; letter-spacing: 0.5px; }
            .tagline { font-size: 9px; color: #444; text-transform: uppercase; font-weight: 700; }
            .badge {
              border: 2px solid #000;
              padding: 4px 8px;
              font-size: 11px;
              font-weight: 900;
              border-radius: 6px;
              background: #f0f0f0;
            }
            .ribbon {
              background: #000;
              color: #fff;
              font-size: 9px;
              font-weight: 800;
              padding: 4px;
              border-radius: 4px;
              margin-bottom: 10px;
              text-transform: uppercase;
              letter-spacing: 0.5px;
            }
            .prod-title { font-size: 13px; font-weight: 800; margin: 4px 0; }
            .model-badge { display: inline-block; background: #eee; padding: 2px 6px; font-size: 10px; font-weight: 700; border-radius: 4px; }
            .qr-center { text-align: center; margin: 12px 0; }
            .scan-callout { font-size: 12px; font-weight: 900; letter-spacing: 0.3px; margin: 6px 0; }
            .serial-no { font-family: monospace; font-size: 14px; font-weight: 900; letter-spacing: 1px; }
            .vcode { font-family: monospace; font-size: 11px; font-weight: 700; color: #333; margin-top: 2px; }
            .form-notice { font-size: 9px; font-weight: 700; border: 1px dashed #666; padding: 4px; border-radius: 4px; margin-top: 8px; }
            .grid-specs { display: grid; grid-template-columns: 1fr 1fr; gap: 4px; font-size: 9px; border-top: 1px solid #ccc; padding-top: 8px; margin-top: 8px; text-align: left; }
          </style>
        </head>
        <body>
          <div class="label-box">
            <div class="header">
              <div>
                <div class="brand-title">GRAND AIR</div>
                <div class="tagline">${isCustomer ? 'Active Air Fan Tag' : 'Technician Club Bonus'}</div>
              </div>
              <div class="badge">${isCustomer ? 'QC PASSED' : '₹50 CASHBACK'}</div>
            </div>

            <div class="ribbon">${ribbonText}</div>
            
            <div class="prod-title">${unit.productName}</div>
            <div>
              <span class="model-badge">MODEL: ${unit.modelNumber}</span>
              <span class="model-badge" style="margin-left: 4px;">BATCH: ${unit.batchNumber}</span>
            </div>

            <div class="qr-center">
              ${svgHtml}
            </div>

            <div class="scan-callout">${scanCallout}</div>
            <div class="serial-no">${unit.serialNumber}</div>
            <div class="vcode">SECURITY CODE: ${unit.verificationCode}</div>

            <div class="form-notice">${formNotice}</div>

            <div class="grid-specs">
              <div><strong>SIZE:</strong> ${unit.specsSnapshot.sweepMm} mm</div>
              <div><strong>SPEED:</strong> ${unit.specsSnapshot.rpm} RPM</div>
              <div><strong>POWER:</strong> ${unit.specsSnapshot.powerWatts} W</div>
              <div><strong>COLOR:</strong> ${unit.specsSnapshot.color}</div>
              <div><strong>WARRANTY:</strong> 24 Months</div>
              <div><strong>DATE:</strong> ${new Date(unit.manufacturingDate).toLocaleDateString()}</div>
            </div>
          </div>
          <script>
            window.onload = function() {
              window.print();
              setTimeout(function() { window.close(); }, 500);
            };
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  return (
    <div 
      ref={cardRef} 
      className={`bg-white border rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col group print-label-item ${
        isCustomer ? 'border-blue-200' : 'border-emerald-200'
      }`}
    >
      {/* Top Banner & Mode Toggle */}
      <div className={`px-3 py-2 border-b flex items-center justify-between ${
        isCustomer ? 'bg-blue-50/70 border-blue-100' : 'bg-emerald-50/70 border-emerald-100'
      }`}>
        <div className="flex items-center gap-1.5">
          <div className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-black text-white ${
            isCustomer 
              ? 'bg-gradient-to-tr from-blue-600 to-indigo-600' 
              : 'bg-gradient-to-tr from-emerald-600 to-teal-600'
          }`}>
            {isCustomer ? 'GA' : '⚡'}
          </div>
          <div>
            <div className="text-[11px] font-black tracking-tight text-slate-900">
              {isCustomer ? 'CUSTOMER STICKER' : 'ELECTRICIAN VOUCHER'}
            </div>
          </div>
        </div>

        {/* Quick in-card toggle */}
        <div className="flex items-center bg-white rounded-lg p-0.5 border border-slate-200 shadow-xs no-print">
          <button
            type="button"
            onClick={() => setCurrentVariant('customer')}
            className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all ${
              isCustomer 
                ? 'bg-blue-600 text-white shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Customer
          </button>
          <button
            type="button"
            onClick={() => setCurrentVariant('electrician')}
            className={`px-2 py-0.5 text-[10px] font-bold rounded-md transition-all ${
              !isCustomer 
                ? 'bg-emerald-600 text-white shadow-xs' 
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            Electrician
          </button>
        </div>
      </div>

      {/* Ribbon Identifier */}
      <div className={`px-3 py-1 text-[10px] font-bold text-center border-b uppercase tracking-wider flex items-center justify-center gap-1 ${
        isCustomer 
          ? 'bg-blue-600 text-white border-blue-700' 
          : 'bg-emerald-600 text-white border-emerald-700'
      }`}>
        {isCustomer ? (
          <>
            <ShieldCheck className="w-3 h-3" />
            <span>Outer Box Sticker (2-Year Warranty)</span>
          </>
        ) : (
          <>
            <Gift className="w-3 h-3" />
            <span>Inside Canopy Slip (₹50 Cashback)</span>
          </>
        )}
      </div>

      {/* Product Details Header */}
      <div className="px-4 pt-3 pb-1">
        <div className="text-xs font-bold text-slate-900 line-clamp-1" title={unit.productName}>
          {unit.productName}
        </div>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[10px] bg-slate-100 text-slate-700 font-mono px-2 py-0.5 rounded font-semibold">
            {unit.modelNumber}
          </span>
          <span className="text-[10px] text-slate-500 font-mono">
            {unit.batchNumber}
          </span>
        </div>
      </div>

      {/* QR Code Container */}
      <div 
        ref={qrContainerRef} 
        className={`px-4 py-3 flex flex-col items-center justify-center bg-white mx-3 my-1 rounded-xl border shadow-inner ${
          isCustomer ? 'border-blue-100' : 'border-emerald-100'
        }`}
      >
        <div className="p-1 bg-white rounded-lg shadow-xs">
          <QRCodeSVG
            value={qrPayload}
            size={130}
            level="M"
            includeMargin={false}
          />
        </div>
        <div className={`text-[10px] font-extrabold uppercase tracking-wider mt-2 flex items-center gap-1 text-center ${
          isCustomer ? 'text-blue-700' : 'text-emerald-700'
        }`}>
          {isCustomer ? (
            <span>Scan to Activate 2-Year Warranty</span>
          ) : (
            <span>Scan to Claim ₹50 Instant Cashback</span>
          )}
        </div>
      </div>

      {/* Serial Number & Security Code */}
      <div className="px-3 py-1.5 space-y-1">
        <div className="flex items-center justify-between bg-slate-50 p-2 rounded-xl border border-slate-200">
          <div className="space-y-0.5 overflow-hidden">
            <div className="text-[9px] text-slate-500 uppercase font-bold">Serial Number</div>
            <div className={`text-xs font-mono font-black truncate ${
              isCustomer ? 'text-blue-700' : 'text-emerald-700'
            }`}>
              {unit.serialNumber}
            </div>
          </div>
          <button
            onClick={handleCopySerial}
            className="p-1 hover:bg-slate-200 rounded-lg text-slate-500 hover:text-slate-800 transition-colors"
            title="Copy Serial Number"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="flex items-center justify-between text-[10px] text-slate-500 px-1 font-mono">
          <span>CODE: <strong className="text-slate-800">{unit.verificationCode}</strong></span>
          <span className="font-semibold text-slate-600">
            {isCustomer ? 'Name & Address' : 'Name & UPI ID'}
          </span>
        </div>
      </div>

      {/* Specifications Footer */}
      <div className="px-3 py-1.5 mt-auto border-t border-slate-200 bg-slate-50/70 grid grid-cols-2 gap-y-0.5 text-[10px] text-slate-700">
        <div><span className="text-slate-500">Sweep:</span> <strong>{unit.specsSnapshot.sweepMm}mm</strong></div>
        <div><span className="text-slate-500">Speed:</span> <strong>{unit.specsSnapshot.rpm} RPM</strong></div>
        <div><span className="text-slate-500">Power:</span> <strong>{unit.specsSnapshot.powerWatts}W</strong></div>
        <div><span className="text-slate-500">Reward:</span> <strong className={isCustomer ? 'text-blue-700' : 'text-emerald-700'}>
          {isCustomer ? '24m Warranty' : '₹50 Cashback'}
        </strong></div>
      </div>

      {/* Action buttons (hidden on print) */}
      <div className="px-3 py-2 bg-white border-t border-slate-200 flex items-center justify-between gap-1.5 no-print">
        <button
          onClick={printSingleLabel}
          className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors border border-slate-200"
          title={`Print ${isCustomer ? 'Customer Label' : 'Electrician Coupon'}`}
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print</span>
        </button>

        <button
          onClick={downloadQrCode}
          className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-slate-900 rounded-xl border border-slate-200 transition-colors"
          title="Download PNG"
        >
          <Download className="w-3.5 h-3.5" />
        </button>

        {onVerify && (
          <button
            onClick={() => onVerify(unit, currentVariant)}
            className={`flex-1 py-1.5 px-2 text-white rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors shadow-xs ${
              isCustomer 
                ? 'bg-blue-600 hover:bg-blue-700 shadow-blue-500/20' 
                : 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Verify</span>
          </button>
        )}
      </div>
    </div>
  );
};
