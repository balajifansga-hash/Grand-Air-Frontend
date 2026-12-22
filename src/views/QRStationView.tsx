import React, { useState, useMemo } from 'react';
import { ProductUnit, ManufacturingBatch, Product, StickerVariant } from '../types';
import { QRLabelCard } from '../components/QRLabelCard';
import {
  openBatchA4PrintWindow,
  downloadBatchA4Html,
  getBatchLabel,
  A4GridDensity
} from '../utils/a4BatchPrint';
import { 
  Printer, 
  Search, 
  QrCode, 
  Sparkles, 
  FileSpreadsheet,
  ShieldCheck,
  Gift,
  Layers,
  Download,
  ChevronDown,
  ChevronUp,
  Zap
} from 'lucide-react';

interface QRStationViewProps {
  units: ProductUnit[];
  batches: ManufacturingBatch[];
  products: Product[];
  selectedBatchFilter?: string;
  onNavigateToVerify: (serial: string) => void;
  onOpenProduce: () => void;
}

export const QRStationView: React.FC<QRStationViewProps> = ({
  units,
  batches,
  products,
  selectedBatchFilter,
  onNavigateToVerify,
  onOpenProduce
}) => {
  const [stickerType, setStickerType] = useState<StickerVariant>('customer');
  const [searchQuery, setSearchQuery] = useState('');
  const [batchFilter, setBatchFilter] = useState<string>(selectedBatchFilter || 'all');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [a4Density, setA4Density] = useState<A4GridDensity>('20');
  const [openDownloadMenu, setOpenDownloadMenu] = useState<string | null>(null);
  const [expandedBatches, setExpandedBatches] = useState<Record<string, boolean>>({});

  const toggleBatchExpand = (batchNumber: string) => {
    setExpandedBatches((prev) => ({
      ...prev,
      [batchNumber]: !prev[batchNumber]
    }));
  };

  React.useEffect(() => {
    if (selectedBatchFilter) {
      setBatchFilter(selectedBatchFilter);
    }
  }, [selectedBatchFilter]);

  // Filtered units
  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      // Search
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesSerial = u.serialNumber.toLowerCase().includes(q);
        const matchesProduct = u.productName.toLowerCase().includes(q);
        const matchesBatch = u.batchNumber.toLowerCase().includes(q);
        const matchesVcode = u.verificationCode.toLowerCase().includes(q);
        if (!matchesSerial && !matchesProduct && !matchesBatch && !matchesVcode) return false;
      }

      // Batch
      if (batchFilter !== 'all' && u.batchId !== batchFilter) return false;

      // Product
      if (productFilter !== 'all' && u.productId !== productFilter) return false;

      // Status
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;

      return true;
    });
  }, [units, searchQuery, batchFilter, productFilter, statusFilter]);

  const handlePrintA4 = () => {
    if (filteredUnits.length === 0) return;
    openBatchA4PrintWindow(filteredUnits, stickerType, a4Density);
  };

  const unitsByBatch = useMemo(() => {
    const map = new Map<string, ProductUnit[]>();
    for (const u of filteredUnits) {
      const key = u.batchNumber || 'Batch-1';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(u);
    }
    return Array.from(map.entries()).sort(([a], [b]) => {
      const ma = a.match(/-(\d+)$/);
      const mb = b.match(/-(\d+)$/);
      return (ma ? parseInt(ma[1], 10) : 0) - (mb ? parseInt(mb[1], 10) : 0);
    });
  }, [filteredUnits]);

  const handleExportCSV = () => {
    const headers = [
      'Serial Number',
      'Product Name',
      'Model Number',
      'Category',
      'Batch Number',
      'Manufacturing Date',
      'QC Passed',
      'Status',
      'Verification Code',
      'Plant Location',
      'Sweep (mm)',
      'RPM',
      'Power (W)',
      'Color',
      'Customer QR Payload',
      'Electrician QR Payload'
    ];

    const rows = filteredUnits.map(u => [
      `"${u.serialNumber}"`,
      `"${u.productName}"`,
      `"${u.modelNumber}"`,
      `"${u.category}"`,
      `"${u.batchNumber}"`,
      `"${new Date(u.manufacturingDate).toLocaleDateString()}"`,
      `"${u.qcPassed ? 'YES' : 'NO'}"`,
      `"${u.status}"`,
      `"${u.verificationCode}"`,
      `"${u.plantLocation}"`,
      u.specsSnapshot.sweepMm,
      u.specsSnapshot.rpm,
      u.specsSnapshot.powerWatts,
      `"${u.specsSnapshot.color}"`,
      `https://grand-air-frontend-fegl.vercel.app/?verify=${encodeURIComponent(u.serialNumber)}`,
      `https://grand-air-electrician.vercel.app/?verify=${encodeURIComponent(u.serialNumber)}`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GrandAir-Manufactured-Units-${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const totalLabelCount = stickerType === 'both' ? filteredUnits.length * 2 : filteredUnits.length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Header (Hidden on Print) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5 no-print">
        <div>
          <div className="flex items-center gap-2 text-blue-600 text-xs font-bold uppercase tracking-wider">
            <QrCode className="w-4 h-4" />
            <span>Dual QR Label Management & Sticker Printing Station</span>
          </div>
          <h1 className="text-2xl font-black text-slate-900 mt-1">
            {stickerType === 'customer' && `Customer Box Warranty Stickers (${filteredUnits.length} Units)`}
            {stickerType === 'electrician' && `Electrician ₹50 Cashback Vouchers (${filteredUnits.length} Units)`}
            {stickerType === 'both' && `All Dual Sticker Sets (${filteredUnits.length * 2} Labels for ${filteredUnits.length} Units)`}
          </h1>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">
            Print separate outer-box customer warranty stickers and inside-box electrician cashback vouchers.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center flex-wrap gap-2">
          {/* A4 Grid Density Toggle */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setA4Density('20')}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                a4Density === '20'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="20 stickers per A4 sheet (4 columns × 5 rows) — 1 batch of 20 fans fits on 1 A4 page"
            >
              20 / A4 (4×5)
            </button>
            <button
              type="button"
              onClick={() => setA4Density('12')}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                a4Density === '12'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-900'
              }`}
              title="12 larger stickers per A4 sheet (3 columns × 4 rows)"
            >
              12 / A4 (3×4)
            </button>
          </div>

          <button
            onClick={handleExportCSV}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-xl text-xs font-semibold shadow-xs transition-all cursor-pointer"
            title="Export filtered records as CSV"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>CSV</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenDownloadMenu(openDownloadMenu === 'top' ? null : 'top')}
              disabled={filteredUnits.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-xl text-xs font-bold shadow-xs transition-all disabled:opacity-50 cursor-pointer"
              title="Download Batch-Wise A4 Cut-and-Paste Sheet"
            >
              <Download className="w-4 h-4 text-blue-600" />
              <span>Download A4 Sheet</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>
            {openDownloadMenu === 'top' && (
              <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-56 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 z-30">
                <button
                  type="button"
                  onClick={() => {
                    setOpenDownloadMenu(null);
                    downloadBatchA4Html(filteredUnits, 'customer', a4Density);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>Customer QR Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpenDownloadMenu(null);
                    downloadBatchA4Html(filteredUnits, 'electrician', a4Density);
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2 cursor-pointer"
                >
                  <Zap className="w-4 h-4 text-emerald-600" />
                  <span>Electrician QR Download</span>
                </button>
              </div>
            )}
          </div>

          <button
            onClick={handlePrintA4}
            disabled={filteredUnits.length === 0}
            className={`flex items-center gap-2 px-4 py-2 text-white rounded-xl text-xs font-bold shadow-md transition-all disabled:opacity-50 cursor-pointer ${
              stickerType === 'electrician'
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 shadow-emerald-500/20'
                : 'bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 shadow-blue-500/20'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>
              {stickerType === 'customer' && `Print A4 (${filteredUnits.length} Customer)`}
              {stickerType === 'electrician' && `Print A4 (${filteredUnits.length} Electrician)`}
              {stickerType === 'both' && `Print A4 (${totalLabelCount} Labels)`}
            </span>
          </button>
        </div>
      </div>

      {/* Dual Sticker Selector Switcher (Hidden on Print) */}
      <div className="bg-slate-100 p-1.5 rounded-2xl flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5 border border-slate-200 no-print">
        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-1.5 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => setStickerType('customer')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              stickerType === 'customer'
                ? 'bg-white text-blue-700 shadow-sm border border-blue-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-blue-600" />
            <span>1. Customer Box Label (2-Yr Warranty)</span>
          </button>

          <button
            type="button"
            onClick={() => setStickerType('electrician')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              stickerType === 'electrician'
                ? 'bg-white text-emerald-700 shadow-sm border border-emerald-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <Gift className="w-4 h-4 text-emerald-600" />
            <span>2. Electrician Coupon (₹50 Cashback)</span>
          </button>

          <button
            type="button"
            onClick={() => setStickerType('both')}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
              stickerType === 'both'
                ? 'bg-white text-indigo-700 shadow-sm border border-indigo-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <Layers className="w-4 h-4 text-indigo-600" />
            <span>Show Both (Side-by-Side)</span>
          </button>
        </div>

        <div className="text-[11px] text-slate-500 font-medium px-2 text-center sm:text-right">
          {stickerType === 'customer' && '📦 Pasted on Outer Carton: Name & Address form'}
          {stickerType === 'electrician' && '⚡ Placed Inside Canopy: Name, Phone & UPI form'}
          {stickerType === 'both' && '📋 Generating complete 2-sticker set per fan'}
        </div>
      </div>

      {/* Filter and Search Bar (Hidden on Print) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center">
          {/* Search Box */}
          <div className="lg:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search serial no, model, batch, or V-code..."
              className="w-full bg-slate-50 border border-slate-300 rounded-lg pl-9 pr-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            />
          </div>

          {/* Batch Filter */}
          <div className="lg:col-span-3">
            <select
              value={batchFilter}
              onChange={(e) => setBatchFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            >
              <option value="all">All Manufacturing Batches ({batches.length})</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {getBatchLabel(b.batchNumber)} • {b.batchNumber} ({b.quantity} fans)
                </option>
              ))}
            </select>
          </div>

          {/* Product Model Filter */}
          <div className="lg:col-span-3">
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            >
              <option value="all">All Models ({products.length})</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="lg:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
            >
              <option value="all">All Statuses</option>
              <option value="manufactured">Manufactured</option>
              <option value="packaged">Packaged</option>
              <option value="dispatched">Dispatched</option>
              <option value="sold">Sold</option>
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
          <div>
            Showing <strong className="text-slate-900 font-bold">{filteredUnits.length}</strong> fans ({totalLabelCount} labels)
          </div>
          {(batchFilter !== 'all' || productFilter !== 'all' || statusFilter !== 'all' || searchQuery) && (
            <button
              onClick={() => {
                setBatchFilter('all');
                setProductFilter('all');
                setStatusFilter('all');
                setSearchQuery('');
              }}
              className="text-blue-600 hover:text-blue-700 text-xs font-bold"
            >
              Clear all filters
            </button>
          )}
        </div>
      </div>

      {/* Grid of QR Sticker Cards */}
      {filteredUnits.length === 0 ? (
        <div className="bg-white border-2 border-slate-200 border-dashed rounded-3xl p-12 text-center space-y-4 no-print shadow-xs">
          <div className="w-16 h-16 rounded-2xl bg-blue-50 flex items-center justify-center mx-auto text-blue-600">
            <QrCode className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">No Manufactured Units Found</h3>
            <p className="text-slate-500 text-xs mt-1 max-w-sm mx-auto">
              There are no units matching your search or filters. Produce a new batch of fans to generate unique QR stickers.
            </p>
          </div>
          <button
            onClick={onOpenProduce}
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-blue-500/20 inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Manufacture Batch of Fans</span>
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {unitsByBatch.map(([batchNumber, batchUnits]) => {
            const batchMeta = batches.find((b) => b.batchNumber === batchNumber);
            const isCustomerOnlyBatch =
              batchMeta?.qrMode === 'customer' || batchUnits[0]?.qrMode === 'customer';
            const effectiveBatchStickerType: StickerVariant =
              isCustomerOnlyBatch && stickerType !== 'customer' ? 'customer' : stickerType;
            const isExpanded = !!expandedBatches[batchNumber];
            const visibleUnits = isExpanded ? batchUnits : batchUnits.slice(0, 4);
            const hasMore = batchUnits.length > 4;
            return (
            <div key={batchNumber} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-100/90 border border-slate-200 px-4 py-2.5 rounded-2xl no-print">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-black tracking-wide">
                    {getBatchLabel(batchNumber)}
                  </span>
                  <span className="font-mono text-xs font-bold text-slate-700">{batchNumber}</span>
                  <span className="text-xs text-slate-500">• {batchUnits.length} fans</span>
                  {isCustomerOnlyBatch && (
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 border border-blue-200 text-[10px] font-bold">
                      Customer Only QR
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {hasMore && (
                    <button
                      type="button"
                      onClick={() => toggleBatchExpand(batchNumber)}
                      className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer"
                    >
                      {isExpanded ? (
                        <>
                          <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                          <span>Show Less</span>
                        </>
                      ) : (
                        <>
                          <ChevronDown className="w-3.5 h-3.5 text-blue-600" />
                          <span>Show All ({batchUnits.length})</span>
                        </>
                      )}
                    </button>
                  )}
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setOpenDownloadMenu(openDownloadMenu === batchNumber ? null : batchNumber)}
                      className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      <span>Download {getBatchLabel(batchNumber)} A4</span>
                      <ChevronDown className="w-3 h-3 text-slate-400" />
                    </button>
                    {openDownloadMenu === batchNumber && (
                      <div className="absolute left-0 sm:left-auto sm:right-0 mt-1.5 w-52 bg-white border border-slate-200 rounded-xl shadow-xl py-1.5 z-30">
                        <button
                          type="button"
                          onClick={() => {
                            setOpenDownloadMenu(null);
                            downloadBatchA4Html(batchUnits, 'customer', a4Density);
                          }}
                          className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2 cursor-pointer"
                        >
                          <ShieldCheck className="w-4 h-4 text-blue-600" />
                          <span>Customer QR Download</span>
                        </button>
                        {!isCustomerOnlyBatch && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpenDownloadMenu(null);
                              downloadBatchA4Html(batchUnits, 'electrician', a4Density);
                            }}
                            className="w-full px-3.5 py-2 text-left text-xs font-bold text-slate-800 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2 cursor-pointer"
                          >
                            <Zap className="w-4 h-4 text-emerald-600" />
                            <span>Electrician QR Download</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openBatchA4PrintWindow(batchUnits, effectiveBatchStickerType, a4Density)}
                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print {getBatchLabel(batchNumber)} A4</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5 print-grid">
                {visibleUnits.flatMap((unit) => {
                  if (effectiveBatchStickerType === 'both') {
                    return [
                      <QRLabelCard
                        key={`${unit.id}-cust`}
                        unit={unit}
                        defaultVariant="customer"
                        onVerify={(u, role) => onNavigateToVerify(`${u.serialNumber}#${(role || 'customer').toUpperCase()}`)}
                      />,
                      <QRLabelCard
                        key={`${unit.id}-elec`}
                        unit={unit}
                        defaultVariant="electrician"
                        onVerify={(u, role) => onNavigateToVerify(`${u.serialNumber}#${(role || 'electrician').toUpperCase()}`)}
                      />
                    ];
                  }

                  return [
                    <QRLabelCard
                      key={unit.id}
                      unit={unit}
                      defaultVariant={effectiveBatchStickerType}
                      onVerify={(u, role) => onNavigateToVerify(`${u.serialNumber}#${(role || effectiveBatchStickerType).toUpperCase()}`)}
                    />
                  ];
                })}
              </div>
            </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
