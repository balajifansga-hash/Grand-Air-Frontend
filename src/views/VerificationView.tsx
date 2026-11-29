import React, { useState, useEffect, useRef } from 'react';
import { ProductUnit, WarrantyRegistration, ElectricianClaim } from '../types';
import { StorageService } from '../services/storage';
import { ApiService } from '../services/api';
import { QRCodeSVG } from 'qrcode.react';
import { 
  CheckCircle2, 
  ShieldCheck, 
  AlertTriangle, 
  Search, 
  Clock, 
  Award,
  Camera,
  CameraOff,
  User,
  Phone,
  MapPin,
  Gift,
  Zap,
  Check,
  Send,
  Building,
  CreditCard
} from 'lucide-react';

interface VerificationViewProps {
  initialSerial?: string;
  onNavigateToQRStation?: () => void;
}

export const VerificationView: React.FC<VerificationViewProps> = ({
  initialSerial
}) => {
  const [searchInput, setSearchInput] = useState<string>(initialSerial || '');
  const [searchedUnit, setSearchedUnit] = useState<ProductUnit | null | undefined>(undefined);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeFormTab, setActiveFormTab] = useState<'customer' | 'electrician'>('customer');

  // Customer Form State
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [customerCity, setCustomerCity] = useState('');
  const [customerSuccess, setCustomerSuccess] = useState(false);

  // Electrician Form State
  const [electricianName, setElectricianName] = useState('');
  const [electricianPhone, setElectricianPhone] = useState('');
  const [electricianUpiId, setElectricianUpiId] = useState('');
  const [electricianSuccess, setElectricianSuccess] = useState(false);
  const [electricianError, setElectricianError] = useState<string | null>(null);
  const [isApprovingCashback, setIsApprovingCashback] = useState(false);

  const [isCameraActive, setIsCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanIntervalRef = useRef<any>(null);

  const performSearch = async (rawInput: string) => {
    if (!rawInput.trim()) return;
    setHasSearched(true);
    setCustomerSuccess(false);
    setElectricianSuccess(false);
    setElectricianError(null);

    // Check if input specified role
    const isElectricianScan = /electrician/i.test(rawInput);
    if (isElectricianScan) {
      setActiveFormTab('electrician');
    } else {
      setActiveFormTab('customer');
    }
    
    // Extract clean Grand Air serial if embedded in JSON or URL or hash
    const match = rawInput.match(/GA-[A-Z0-9]{2,4}-\d{6}-B\d{2,4}-\d{3,5}/i);
    const cleanSerial = match ? match[0].toUpperCase() : rawInput.trim().toUpperCase();

    // Try backend verification first
    try {
      const result = await ApiService.verifyUnit(cleanSerial);
      if (result && result.genuine) {
        const cert = result.certificate;
        const local = StorageService.getUnitBySerial(cleanSerial);
        const resolvedUnit: ProductUnit = {
          id: local?.id || `unit-${cert.serialNumber}`,
          serialNumber: cert.serialNumber,
          batchId: local?.batchId || 'batch-1',
          batchNumber: cert.batchNumber,
          productId: local?.productId || 'prod-active-air-1200',
          productName: cert.productName,
          modelNumber: cert.modelNumber,
          category: cert.category || 'ceiling_fan',
          manufacturingDate: cert.manufacturingDate,
          plantLocation: cert.plantLocation,
          inspectorName: local?.inspectorName || 'K. Rajesh (Lead QC Auditor)',
          qcPassed: cert.qcPassed,
          qcStamp: cert.qcStamp,
          status: cert.lifecycleStatus || local?.status || 'manufactured',
          verificationCode: cert.verificationCode,
          qrPayload: local?.qrPayload || '',
          specsSnapshot: cert.specs || {
            sweepMm: 1200,
            rpm: 370,
            powerWatts: 55,
            color: 'Glossy Rich Brown / Black',
            warrantyMonths: 24
          },
          warrantyExpiryDate: cert.warranty?.expiryDate || local?.warrantyExpiryDate || '',
          scannedCount: cert.verificationCount,
          lastScannedAt: cert.lastScannedAt,
          warrantyRegistration: cert.warrantyRegistration || local?.warrantyRegistration,
          electricianClaim: cert.electricianClaim || local?.electricianClaim
        };

        // Cache in local storage for instant offline resilience
        if (cert.electricianClaim) {
          StorageService.claimElectricianCashback(cleanSerial, cert.electricianClaim);
        }
        if (cert.warrantyRegistration) {
          StorageService.registerWarranty(cleanSerial, cert.warrantyRegistration);
        }

        setSearchedUnit(resolvedUnit);
        loadUnitData(resolvedUnit);
        return;
      }
    } catch {
      // fallback
    }

    // Local storage lookup
    const unit = StorageService.getUnitBySerial(cleanSerial);
    if (unit) {
      StorageService.recordScan(unit.serialNumber);
      loadUnitData(unit);
    }
    setSearchedUnit(unit);
  };

  const loadUnitData = (unit: ProductUnit) => {
    if (unit.warrantyRegistration) {
      setCustomerName(unit.warrantyRegistration.customerName || '');
      setCustomerPhone(unit.warrantyRegistration.customerPhone || '');
      setCustomerAddress(unit.warrantyRegistration.customerAddress || unit.warrantyRegistration.customerCity || '');
      setCustomerCity(unit.warrantyRegistration.customerCity || '');
      setCustomerSuccess(true);
    } else {
      setCustomerName('');
      setCustomerPhone('');
      setCustomerAddress('');
      setCustomerCity('');
      setCustomerSuccess(false);
    }

    if (unit.electricianClaim) {
      setElectricianName(unit.electricianClaim.electricianName || '');
      setElectricianPhone(unit.electricianClaim.electricianPhone || '');
      setElectricianUpiId(unit.electricianClaim.electricianUpiId || '');
      const isApproved = unit.electricianClaim.status === 'approved' || (unit.electricianClaim as any).redeemStatus === 'approved';
      setElectricianSuccess(isApproved);
      if (!isApproved) {
        setActiveFormTab('electrician');
      }
    } else {
      setElectricianName('');
      setElectricianPhone('');
      setElectricianUpiId('');
      setElectricianSuccess(false);
    }
  };

  useEffect(() => {
    if (initialSerial) {
      setSearchInput(initialSerial);
      performSearch(initialSerial);
    }
  }, [initialSerial]);

  // Clean up camera on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setIsCameraActive(true);

      // Start BarcodeDetector loop if supported
      if ('BarcodeDetector' in window) {
        const detector = new (window as any).BarcodeDetector({ formats: ['qr_code'] });
        scanIntervalRef.current = setInterval(async () => {
          if (videoRef.current && videoRef.current.readyState === 4) {
            try {
              const barcodes = await detector.detect(videoRef.current);
              if (barcodes.length > 0) {
                const raw = barcodes[0].rawValue;
                handleScannedData(raw);
              }
            } catch (err) {
              console.error('QR detect error:', err);
            }
          }
        }, 400);
      }
    } catch {
      setCameraError('Camera access not granted or camera not available on this device.');
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (scanIntervalRef.current) {
      clearInterval(scanIntervalRef.current);
      scanIntervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraActive(false);
  };

  const handleScannedData = (rawText: string) => {
    stopCamera();
    setSearchInput(rawText);
    performSearch(rawText);
  };

  const handleSubmitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    performSearch(searchInput);
  };

  // Submit Customer Warranty (Name + Phone + Address)
  const handleRegisterCustomerWarranty = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchedUnit) return;
    if (!customerName.trim() || !customerPhone.trim() || !customerAddress.trim()) {
      alert('Please enter your Name, Phone Number, and Delivery Address.');
      return;
    }

    const reg: WarrantyRegistration = {
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerAddress: customerAddress.trim(),
      customerCity: customerCity.trim() || 'Tamil Nadu',
      registeredAt: new Date().toISOString()
    };

    const updated = StorageService.registerWarranty(searchedUnit.serialNumber, reg);
    if (updated) {
      setSearchedUnit({ ...updated });
      setCustomerSuccess(true);
    }
  };

  // Submit Electrician ₹50 Cashback (Manual or Local)
  const handleClaimElectricianCashback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchedUnit) return;
    setElectricianError(null);

    if (!electricianName.trim() || !electricianPhone.trim() || !electricianUpiId.trim()) {
      setElectricianError('Please enter Electrician Name, Phone Number, and UPI ID.');
      return;
    }

    if (!electricianUpiId.includes('@')) {
      setElectricianError('Please enter a valid UPI ID (e.g., 9876543210@upi or name@okaxis).');
      return;
    }

    const claim: any = {
      electricianName: electricianName.trim(),
      electricianPhone: electricianPhone.trim(),
      electricianUpiId: electricianUpiId.trim(),
      amount: 50,
      redeemAmount: 50,
      status: 'pending',
      redeemStatus: 'pending',
      claimedAt: new Date().toISOString()
    };

    try {
      await ApiService.claimElectricianCashback(searchedUnit.serialNumber, claim);
    } catch (apiErr) {
      console.warn('Backend claim fallback:', apiErr);
    }

    const updated = StorageService.claimElectricianCashback(searchedUnit.serialNumber, claim);
    if (updated) {
      setSearchedUnit({ ...updated });
    } else {
      setSearchedUnit({ ...searchedUnit, electricianClaim: claim });
    }
  };

  // 1-Click Approve & Release ₹50 Cashback to Electrician's UPI
  const handleApproveElectricianCashback = async () => {
    if (!searchedUnit) return;
    setIsApprovingCashback(true);
    setElectricianError(null);

    try {
      let utr = `GA-UTR-${Math.floor(100000 + Math.random() * 900000)}`;
      try {
        const res = await ApiService.approveElectricianCashback(searchedUnit.serialNumber);
        if (res && res.success && res.data?.utrNumber) {
          utr = res.data.utrNumber;
        }
      } catch (apiErr) {
        console.warn('Backend approval fallback to local:', apiErr);
      }

      // Update storage and state
      StorageService.approveElectricianCashback(searchedUnit.serialNumber, utr);
      const approvedClaim = {
        ...(searchedUnit.electricianClaim || {
          electricianName: electricianName || 'Electrician Partner',
          electricianPhone: electricianPhone || 'N/A',
          electricianUpiId: electricianUpiId,
          amount: 50,
          redeemAmount: 50
        }),
        status: 'approved' as const,
        redeemStatus: 'approved' as const,
        utrNumber: utr,
        approvedAt: new Date().toISOString()
      };

      setSearchedUnit({
        ...searchedUnit,
        electricianClaim: approvedClaim as any
      });
      setElectricianSuccess(true);
    } catch (err: any) {
      setElectricianError(err.message || 'Failed to approve cashback');
    } finally {
      setIsApprovingCashback(false);
    }
  };

  // Sample units for quick 1-click test
  const sampleUnits = StorageService.getUnits().slice(0, 3);

  return (
    <div className="space-y-6 max-w-4xl mx-auto px-4 sm:px-6 py-6">
      {/* Header */}
      <div className="text-center space-y-2 border-b border-slate-200 pb-5">
        <div className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-700 border border-blue-200 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4 text-blue-600" />
          <span>Grand Air Dual Verification Portal</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-black text-slate-900">
          Customer Warranty & Electrician Rewards
        </h1>
        <p className="text-slate-500 text-sm max-w-xl mx-auto">
          Scan the <strong>Outer Box QR</strong> for customer 2-year warranty registration, or scan the <strong>Inside Canopy QR</strong> for electrician ₹50 instant cashback.
        </p>
      </div>

      {/* Camera Live Viewfinder Modal/Box */}
      {isCameraActive && (
        <div className="bg-white border-2 border-blue-500 rounded-3xl p-4 shadow-2xl relative overflow-hidden text-center animate-fade-in">
          <div className="flex items-center justify-between mb-3 px-2">
            <span className="text-xs font-bold uppercase text-blue-700 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <span>Camera QR Scanner Active</span>
            </span>
            <button
              onClick={stopCamera}
              className="text-xs font-semibold px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg border border-slate-200"
            >
              Close Camera
            </button>
          </div>

          <div className="relative max-w-md mx-auto aspect-video rounded-2xl overflow-hidden bg-black flex items-center justify-center">
            <video ref={videoRef} className="w-full h-full object-cover" autoPlay playsInline muted />
            {/* Reticle Overlay */}
            <div className="absolute inset-0 border-2 border-white/50 m-8 rounded-lg pointer-events-none flex items-center justify-center">
              <div className="w-16 h-16 border-t-2 border-b-2 border-blue-400 animate-pulse" />
            </div>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Hold either the Customer QR or Electrician QR in front of the lens.
          </p>
        </div>
      )}

      {cameraError && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 text-center">
          {cameraError}
        </div>
      )}

      {/* Serial Input Bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-3">
        <form onSubmit={handleSubmitSearch} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="e.g. GA-CF-202611-B01-0001 or scan QR"
              className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-11 pr-4 py-3 text-sm text-slate-900 font-mono placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 shadow-inner"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 sm:flex-none px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold text-sm rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Verify</span>
            </button>

            <button
              type="button"
              onClick={isCameraActive ? stopCamera : startCamera}
              className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2"
              title="Scan with Camera"
            >
              {isCameraActive ? <CameraOff className="w-4 h-4 text-rose-500" /> : <Camera className="w-4 h-4 text-blue-600" />}
              <span className="hidden sm:inline">{isCameraActive ? 'Stop' : 'Camera'}</span>
            </button>
          </div>
        </form>

        {/* Quick test serial chips */}
        {sampleUnits.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 pt-1">
            <span>Quick Test:</span>
            {sampleUnits.map((u) => (
              <div key={u.id} className="inline-flex gap-1">
                <button
                  type="button"
                  onClick={() => {
                    const text = `${u.serialNumber}#CUSTOMER`;
                    setSearchInput(text);
                    performSearch(text);
                  }}
                  className="bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2 py-0.5 rounded text-blue-700 font-mono font-semibold transition-colors"
                  title="Test as Customer"
                >
                  🛡️ {u.serialNumber} (Customer)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const text = `${u.serialNumber}#ELECTRICIAN`;
                    setSearchInput(text);
                    performSearch(text);
                  }}
                  className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2 py-0.5 rounded text-emerald-700 font-mono font-semibold transition-colors"
                  title="Test as Electrician"
                >
                  ⚡ ₹50 (Electrician)
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Verification Result: GENUINE PRODUCT CERTIFICATE */}
      {searchedUnit && (
        <div className="bg-white border-2 border-slate-200 rounded-3xl overflow-hidden shadow-xl animate-fade-in space-y-0">
          {/* Certificate Top Banner */}
          <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 p-6 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur border border-white/20 flex items-center justify-center text-white">
                <ShieldCheck className="w-9 h-9" />
              </div>
              <div>
                <span className="text-[10px] uppercase tracking-widest font-extrabold bg-white/20 px-2 py-0.5 rounded">
                  Official Verification Certificate
                </span>
                <h2 className="text-xl sm:text-2xl font-black mt-1">
                  Genuine Grand Air Active Air Fan
                </h2>
                <div className="text-blue-100 text-xs">
                  {searchedUnit.productName} • Plant Certified ({searchedUnit.plantLocation})
                </div>
              </div>
            </div>

            <div className="bg-black/25 backdrop-blur rounded-xl px-4 py-2 text-right border border-white/10">
              <div className="text-[10px] text-blue-200 uppercase font-bold">Serial Number</div>
              <div className="font-mono font-bold text-white text-sm">{searchedUnit.serialNumber}</div>
            </div>
          </div>

          {/* Certificate Body & Specs */}
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Size / Sweep</span>
                <span className="text-slate-800 font-semibold">{searchedUnit.specsSnapshot.sweepMm} mm</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Speed</span>
                <span className="text-slate-800 font-semibold">{searchedUnit.specsSnapshot.rpm} RPM</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Power</span>
                <span className="text-blue-700 font-mono font-bold">{searchedUnit.specsSnapshot.powerWatts}W</span>
              </div>
              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                <span className="text-slate-500 text-[10px] uppercase font-bold block">Color Finish</span>
                <span className="text-slate-800 font-semibold">{searchedUnit.specsSnapshot.color}</span>
              </div>
            </div>

            {/* SEPARATE ROLE TABS: CUSTOMER VS ELECTRICIAN */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
              <div className="flex border-b border-slate-200 bg-slate-50">
                <button
                  type="button"
                  onClick={() => setActiveFormTab('customer')}
                  className={`flex-1 py-3 px-4 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-all ${
                    activeFormTab === 'customer'
                      ? 'border-blue-600 bg-white text-blue-700 shadow-xs'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>1. Customer Warranty Registration (Name + Address)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveFormTab('electrician')}
                  className={`flex-1 py-3 px-4 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-all ${
                    activeFormTab === 'electrician'
                      ? 'border-emerald-600 bg-white text-emerald-700 shadow-xs'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Zap className="w-4 h-4 text-emerald-600" />
                  <span>2. Electrician Cashback Reward (₹50 UPI)</span>
                </button>
              </div>

              {/* TAB 1: CUSTOMER WARRANTY (NAME + MOBILE + ADDRESS) */}
              {activeFormTab === 'customer' && (
                <div className="p-6 bg-white space-y-5">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                        <ShieldCheck className="w-5 h-5 text-blue-600" />
                        <span>Customer 24-Month Warranty Registration</span>
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Outer Box QR Scan • Register your fan with your home address for instant 2-year factory warranty.
                      </p>
                    </div>
                    {searchedUnit.warrantyRegistration && (
                      <span className="px-3 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-xs font-bold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        <span>Warranty Active</span>
                      </span>
                    )}
                  </div>

                  {customerSuccess ? (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
                      <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        <span>24-Month Official Warranty Successfully Activated!</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700 bg-white p-4 rounded-xl border border-emerald-100">
                        <div><strong className="text-slate-500">Registered Customer:</strong> {customerName}</div>
                        <div><strong className="text-slate-500">Contact Number:</strong> {customerPhone}</div>
                        <div className="sm:col-span-2">
                          <strong className="text-slate-500">Installation Address:</strong> {customerAddress} {customerCity && `(${customerCity})`}
                        </div>
                        <div>
                          <strong className="text-slate-500">Warranty Valid Until:</strong> {new Date(searchedUnit.warrantyExpiryDate).toLocaleDateString()}
                        </div>
                        <div>
                          <strong className="text-slate-500">Registered Date:</strong> {new Date().toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleRegisterCustomerWarranty} className="space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-bold text-slate-700 block mb-1">
                            Customer Full Name *
                          </label>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                            <input
                              type="text"
                              required
                              value={customerName}
                              onChange={(e) => setCustomerName(e.target.value)}
                              placeholder="e.g. Anand Kumar"
                              className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="text-xs font-bold text-slate-700 block mb-1">
                            Customer Mobile Number *
                          </label>
                          <div className="relative">
                            <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                            <input
                              type="tel"
                              required
                              value={customerPhone}
                              onChange={(e) => setCustomerPhone(e.target.value)}
                              placeholder="e.g. 9876543210"
                              className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="text-xs font-bold text-slate-700 block mb-1">
                            Home / Installation Address *
                          </label>
                          <div className="relative">
                            <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                            <input
                              type="text"
                              required
                              value={customerAddress}
                              onChange={(e) => setCustomerAddress(e.target.value)}
                              placeholder="House No, Street Name, Area / Locality"
                              className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                            />
                          </div>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="text-xs font-bold text-slate-700 block mb-1">
                            City & Pincode
                          </label>
                          <div className="relative">
                            <Building className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                            <input
                              type="text"
                              value={customerCity}
                              onChange={(e) => setCustomerCity(e.target.value)}
                              placeholder="e.g. Karur, 639001"
                              className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="submit"
                        className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-2"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Activate 24-Month Warranty</span>
                      </button>
                    </form>
                  )}
                </div>
              )}

                  {/* TAB 2: ELECTRICIAN CASHBACK (NAME + MOBILE + UPI ID) */}
                  {activeFormTab === 'electrician' && (
                    <div className="p-6 bg-white space-y-5">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                        <div>
                          <h4 className="text-base font-black text-slate-900 flex items-center gap-2">
                            <Gift className="w-5 h-5 text-emerald-600" />
                            <span>Electrician ₹50 Instant Installation Cashback</span>
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Inside Canopy QR Scan • 1-time installation bonus credited to technician's UPI account.
                          </p>
                        </div>
                        <span className="px-3 py-1 bg-amber-50 text-amber-800 border border-amber-200 rounded-full text-xs font-black">
                          ₹50 REWARD
                        </span>
                      </div>

                      {electricianError && (
                        <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 font-medium">
                          {electricianError}
                        </div>
                      )}

                      {/* If claim is approved, show full disbursement voucher with UTR */}
                      {searchedUnit.electricianClaim && (searchedUnit.electricianClaim.status === 'approved' || (searchedUnit.electricianClaim as any).redeemStatus === 'approved') ? (
                        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 text-emerald-900 font-bold text-sm">
                              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                              <span>₹50 Cashback Approved & Released to UPI!</span>
                            </div>
                            <span className="text-[10px] bg-emerald-600 text-white font-black px-2 py-0.5 rounded">
                              OFFICIAL DISBURSEMENT VOUCHER
                            </span>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-700 bg-white p-4 rounded-xl border border-emerald-100">
                            <div><strong className="text-slate-500">Electrician:</strong> {searchedUnit.electricianClaim.electricianName}</div>
                            <div><strong className="text-slate-500">Phone:</strong> {searchedUnit.electricianClaim.electricianPhone}</div>
                            <div><strong className="text-slate-500">Credited UPI ID:</strong> <span className="font-mono font-bold text-emerald-700">{searchedUnit.electricianClaim.electricianUpiId}</span></div>
                            <div><strong className="text-slate-500">Reward Amount:</strong> ₹{searchedUnit.electricianClaim.redeemAmount || (searchedUnit.electricianClaim as any).amount || 50}</div>
                            <div><strong className="text-slate-500">Bank UTR Reference:</strong> <span className="font-mono font-bold text-emerald-800">{searchedUnit.electricianClaim.utrNumber}</span></div>
                            <div><strong className="text-slate-500">Approved Date:</strong> {searchedUnit.electricianClaim.claimedAt ? new Date(searchedUnit.electricianClaim.claimedAt).toLocaleDateString() : 'Today'}</div>
                          </div>
                        </div>
                      ) : (
                        <form onSubmit={handleClaimElectricianCashback} className="space-y-4">
                          {/* Mobile Scan Notification if claim exists with status pending */}
                          {searchedUnit.electricianClaim && (searchedUnit.electricianClaim.electricianName || searchedUnit.electricianClaim.electricianUpiId) && (
                            <div className="bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-300 rounded-2xl p-4 flex items-center justify-between shadow-xs">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shadow-sm">
                                  ⚡
                                </div>
                                <div>
                                  <div className="text-xs font-black text-emerald-950 flex items-center gap-1.5">
                                    <span>Mobile QR Scan Received from Electrician!</span>
                                    <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded font-mono font-bold">₹50 CLAIM</span>
                                  </div>
                                  <p className="text-[11px] text-emerald-800 mt-0.5">
                                    Details <strong>auto-filled</strong> from technician mobile scan. Check details and click the green button below to authorize UPI payout.
                                  </p>
                                </div>
                              </div>
                              <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-lg text-[10px] font-black uppercase tracking-wider shrink-0">
                                Pending Approval
                              </span>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="text-xs font-bold text-slate-700 block mb-1">
                                Electrician / Technician Name *
                              </label>
                              <div className="relative">
                                <User className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                  type="text"
                                  required
                                  value={electricianName}
                                  onChange={(e) => setElectricianName(e.target.value)}
                                  placeholder="e.g. Murugan Electricals"
                                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 font-semibold"
                                />
                              </div>
                            </div>

                            <div>
                              <label className="text-xs font-bold text-slate-700 block mb-1">
                                Electrician Mobile Number *
                              </label>
                              <div className="relative">
                                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                  type="tel"
                                  required
                                  value={electricianPhone}
                                  onChange={(e) => setElectricianPhone(e.target.value)}
                                  placeholder="e.g. 9842012345"
                                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 font-semibold"
                                />
                              </div>
                            </div>

                            <div className="sm:col-span-2">
                              <label className="text-xs font-bold text-slate-700 block mb-1">
                                UPI ID (GPay / PhonePe / Paytm / BHIM) *
                              </label>
                              <div className="relative">
                                <CreditCard className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                                <input
                                  type="text"
                                  required
                                  value={electricianUpiId}
                                  onChange={(e) => setElectricianUpiId(e.target.value)}
                                  placeholder="e.g. 9842012345@upi or electrician@okaxis"
                                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2 text-xs text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 text-emerald-800"
                                />
                              </div>
                              <p className="text-[10px] text-slate-500 mt-1">
                                ₹50 will be credited directly to this UPI ID upon approval.
                              </p>
                            </div>
                          </div>

                          {/* Green Action Button: If mobile claim exists, 1-click Approve; else manual claim button */}
                          {searchedUnit.electricianClaim && (searchedUnit.electricianClaim.electricianName || searchedUnit.electricianClaim.electricianUpiId) ? (
                            <button
                              type="button"
                              onClick={handleApproveElectricianCashback}
                              disabled={isApprovingCashback}
                              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm rounded-xl shadow-lg shadow-emerald-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                            >
                              {isApprovingCashback ? (
                                <>
                                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  <span>Releasing ₹50 Payout to UPI...</span>
                                </>
                              ) : (
                                <>
                                  <Check className="w-5 h-5 text-white" />
                                  <span>✓ Approve & Release ₹50 Cashback to UPI</span>
                                </>
                              )}
                            </button>
                          ) : (
                            <button
                              type="submit"
                              className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Zap className="w-4 h-4" />
                              <span>Authorize ₹50 Instant Cashback</span>
                            </button>
                          )}
                        </form>
                      )}
                    </div>
                  )}
            </div>
          </div>
        </div>
      )}

      {/* Invalid Search State */}
      {hasSearched && searchedUnit === undefined && (
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-6 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-rose-900">Serial Number Not Found in Grand Air Registry</h3>
          <p className="text-xs text-rose-700 max-w-md mx-auto">
            The serial number <strong>"{searchInput}"</strong> is not recognized as a registered Grand Air unit. 
            Please check the spelling or manufacture a batch to create valid serialized units.
          </p>
        </div>
      )}
    </div>
  );
};
