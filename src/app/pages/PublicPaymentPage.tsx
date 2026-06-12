import { useState, useEffect } from "react";
import { useParams, Link } from "react-router";
import { 
  ArrowLeft, Check, Clock, AlertTriangle, Building2, Copy, Receipt, Zap, Shield, 
  CheckCircle2, Download, Printer, CheckCircle, Eye, Droplet, DollarSign
} from "lucide-react";
import { api } from "../lib/api";

const getStayDays = (payment: any) => {
  if (!payment || !payment.billingPeriodStart || !payment.billingPeriodEnd) return 1;
  const start = new Date(payment.billingPeriodStart.substring(0, 10));
  const end = new Date(payment.billingPeriodEnd.substring(0, 10));
  const diffTime = Math.abs(end.getTime() - start.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
};

const formatQrCodeUrl = (url: string) => {
  if (!url) return "";
  if (url.startsWith("/storage")) return url;
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return parsed.pathname;
    }
  } catch (e) {}
  return url;
};

export function PublicPaymentPage() {
  const { paymentId } = useParams();
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [checkoutCompleted, setCheckoutCompleted] = useState(false);
  const [isSettling, setIsSettling] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("instant");
  const [chosenCurrency, setChosenCurrency] = useState<"USD" | "KHR">("USD");

  useEffect(() => {
    if (payment && payment.enableMultiCurrency && payment.paymentOptions) {
      const selectedOpt = payment.paymentOptions.find((o: any) => o.id === activeTab);
      if (selectedOpt && (selectedOpt.currency === "USD" || selectedOpt.currency === "KHR")) {
        setChosenCurrency(selectedOpt.currency);
      }
    }
  }, [activeTab, payment]);

  useEffect(() => {
    let active = true;
    let pollInterval: any = null;

    const fetchInvoice = async (isInitial = false) => {
      try {
        if (isInitial) setLoading(true);
        const res = await api.get(`/tenant-portal/payments/${paymentId}`);
        if (!active) return;

        setPayment(res.data);
        if (res.data?.currencyCode === "KHR") {
          setChosenCurrency("KHR");
        } else {
          setChosenCurrency("USD");
        }
        if (res.data?.paymentOptions && res.data.paymentOptions.length > 0) {
          setActiveTab(res.data.paymentOptions[0].id);
        }
        if (res.data.status === "paid") {
          setCheckoutCompleted(true);
          if (pollInterval) {
            clearInterval(pollInterval);
            pollInterval = null;
          }
        } else if (isInitial) {
          // Auto-settle the payment if URL contains ?scan=true
          const queryParams = new URLSearchParams(window.location.search);
          if (queryParams.get("scan") === "true") {
            try {
              setIsSettling(true);
              const payRes = await api.post(`/tenant-portal/payments/${paymentId}/pay`, { paymentMethod: "qr_code" });
              if (active) {
                setPayment((prev: any) => ({ 
                  ...prev, 
                  status: "paid", 
                  paidDate: payRes.data?.paid_date || payRes.data?.paidDate || new Date().toISOString().split('T')[0] 
                }));
                setCheckoutCompleted(true);
              }
            } catch (err: any) {
              console.error("Auto-settle via QR failed:", err);
            } finally {
              if (active) setIsSettling(false);
            }
          } else {
            // Start polling if not paid and not scanning
            pollInterval = setInterval(() => {
              fetchInvoice(false);
            }, 3000);
          }
        }
      } catch (err: any) {
        if (active && isInitial) {
          setError(err.message || "Unable to load invoice");
        }
      } finally {
        if (active && isInitial) {
          setLoading(false);
        }
      }
    };

    if (paymentId) {
      fetchInvoice(true);
    }
    return () => {
      active = false;
      if (pollInterval) {
        clearInterval(pollInterval);
      }
    };
  }, [paymentId]);

  const handleSettlePayment = async () => {
    try {
      setIsSettling(true);
      const isKhr = chosenCurrency === "KHR";
      const payRate = payment.exchangeRate || 4000;
      const paidAmount = isKhr ? Math.round(payment.total * payRate) : payment.total;
      
      const res = await api.post(`/tenant-portal/payments/${paymentId}/pay`, { 
        paymentMethod: "qr_code",
        currency: chosenCurrency,
        exchangeRateUsed: isKhr ? payRate : 1.00,
        paidAmount: paidAmount
      });
      setPayment((prev: any) => ({ 
        ...prev, 
        status: "paid", 
        currency: chosenCurrency,
        exchangeRateUsed: isKhr ? payRate : 1.00,
        paidAmount: paidAmount,
        paidDate: res.data?.paid_date || res.data?.paidDate || new Date().toISOString().split('T')[0] 
      }));
      setCheckoutCompleted(true);
    } catch (err: any) {
      alert(err.message || "Failed to settle payment");
    } finally {
      setIsSettling(false);
    }
  };

  const handleSettlePaymentWithMethod = async (method: string) => {
    try {
      setIsSettling(true);
      const isKhr = chosenCurrency === "KHR";
      const payRate = payment.exchangeRate || 4000;
      const paidAmount = isKhr ? Math.round(payment.total * payRate) : payment.total;
      
      const res = await api.post(`/tenant-portal/payments/${paymentId}/pay`, { 
        paymentMethod: method,
        currency: chosenCurrency,
        exchangeRateUsed: isKhr ? payRate : 1.00,
        paidAmount: paidAmount
      });
      setPayment((prev: any) => ({ 
        ...prev, 
        status: "paid", 
        paymentMethod: method,
        currency: chosenCurrency,
        exchangeRateUsed: isKhr ? payRate : 1.00,
        paidAmount: paidAmount,
        paidDate: res.data?.paid_date || res.data?.paidDate || new Date().toISOString().split('T')[0] 
      }));
      setCheckoutCompleted(true);
    } catch (err: any) {
      alert(err.message || "Failed to settle payment");
    } finally {
      setIsSettling(false);
    }
  };

  const handleCopyReference = (ref: string) => {
    navigator.clipboard.writeText(ref);
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-slate-50 text-slate-800">
        <div className="w-16 h-16 rounded-2xl bg-amber-400 animate-pulse flex items-center justify-center shadow-lg shadow-amber-400/20">
          <Receipt className="w-8 h-8 text-slate-900 animate-bounce" />
        </div>
        <p className="mt-5 text-sm font-semibold text-slate-550 tracking-wider uppercase">Retrieving Secure Invoice...</p>
      </div>
    );
  }

  if (error || !payment) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-6 bg-slate-50 text-slate-800 text-center">
        <div className="w-20 h-20 rounded-full bg-red-500/10 flex items-center justify-center mb-6 border border-red-500/20">
          <AlertTriangle className="w-10 h-10 text-red-500 animate-bounce" />
        </div>
        <h2 className="text-2xl font-bold text-slate-900">Invoice Expired or Not Found</h2>
        <p className="mt-2.5 text-sm text-slate-500 max-w-sm">
          This invoice link might have been deleted, or the direct ID is invalid. Please check with your landlord.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex rounded-full bg-slate-900 text-white hover:bg-slate-850 px-8 py-3.5 text-sm font-bold transition-all shadow-md"
        >
          Go Back
        </Link>
      </div>
    );
  }

  const utilityAmount = payment.utilityAmount || 0;
  const elecUsage = Math.round((utilityAmount * 0.7) / 0.20);
  const waterUsage = Math.round((utilityAmount * 0.3) / 0.50);
  const refCode = `RF-${payment.roomNumber}-${payment.month.substring(0,3).toUpperCase()}-${Math.round(payment.total)}`;

  // Multi-Currency Helper details
  const getPaidDetails = () => {
    if (!payment) return { symbol: "$", total: 0, isKhr: false, rate: 4000 };
    
    // Check if paid already
    if (payment.status === "paid" || checkoutCompleted) {
      const isKhr = payment.currency === "KHR";
      const rate = payment.exchangeRateUsed || payment.exchangeRate || 4000;
      const total = isKhr ? (payment.paidAmount || (payment.total * rate)) : (payment.total);
      return { 
        symbol: isKhr ? "៛" : "$", 
        total, 
        isKhr, 
        rate 
      };
    }
    
    // Unpaid checkout state
    const isKhr = chosenCurrency === "KHR";
    const rate = payment.exchangeRate || 4000;
    const total = isKhr ? (payment.total * rate) : payment.total;
    return {
      symbol: isKhr ? "៛" : "$",
      total,
      isKhr,
      rate
    };
  };

  const paidDetails = getPaidDetails();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex items-center justify-center py-6 px-4 sm:px-6 lg:px-8 relative overflow-x-hidden">
      {/* Background soft color spots */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-7xl h-full pointer-events-none overflow-hidden z-0">
        <div className="absolute top-[-10%] left-[20%] w-[600px] h-[600px] rounded-full bg-amber-500/5 blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[20%] w-[600px] h-[600px] rounded-full bg-blue-500/5 blur-[120px]" />
      </div>

      <div className="relative w-full max-w-md md:max-w-4xl bg-white border border-slate-200/80 rounded-[2rem] md:rounded-[2.5rem] shadow-xl overflow-hidden z-10 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <header className="px-6 py-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-white text-slate-800 p-2.5 rounded-2xl border border-slate-200/80 shadow-sm">
              <Building2 className="w-5 h-5 text-amber-500" />
            </div>
            <div>
              <p className="text-sm md:text-base font-black leading-none tracking-tight text-slate-900">RentFlow Direct</p>
              <p className="text-[10px] md:text-xs text-slate-500 mt-1 font-semibold">Secure Tenant Invoice Checkout</p>
            </div>
          </div>
          <span className={`text-[10px] font-extrabold uppercase rounded-full px-3 py-1.5 tracking-wider border ${
            checkoutCompleted 
              ? "bg-emerald-50 text-emerald-600 border-emerald-200" 
              : "bg-amber-50 text-amber-600 border-amber-200 animate-pulse"
          }`}>
            {payment.status.toUpperCase()}
          </span>
        </header>

        {/* Content */}
        <div className="p-6 md:p-8">
          {!checkoutCompleted ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8 items-start">
              {/* Left Column: Billing summary & invoice meta */}
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <Receipt className="w-5 h-5 text-amber-500" /> Invoice Details
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Invoice Ref: <span className="font-mono font-bold text-slate-700">{payment.invoiceNumber || `INV-${payment.id.substring(0, 8).toUpperCase()}`}</span></p>
                </div>

                {/* Currency Toggle Selector - HIDDEN */}

                {/* Summary Card */}
                <div className="rounded-3xl bg-white border border-slate-200/80 p-5 space-y-4 shadow-sm">
                  <div className="flex justify-between items-start gap-4">
                    <div className="min-w-0">
                      <p className="text-[9px] font-extrabold uppercase tracking-widest text-slate-400">Billed To</p>
                      <p className="text-base font-bold mt-1 text-slate-900 truncate">{payment.tenantName}</p>
                      <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5"><Building2 className="w-3.5 h-3.5 text-slate-400" /> Room {payment.roomNumber} · {payment.roomType}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[9px] font-extrabold uppercase tracking-widest text-slate-400">Billing Period</p>
                      <p className="text-xs font-extrabold mt-1 text-slate-800 bg-slate-100 py-0.5 px-2 rounded-md inline-block">{payment.month}</p>
                      <p className="text-[10px] text-red-500 font-bold mt-1.5 flex items-center gap-1 justify-end"><Clock className="w-3 h-3" /> Due {payment.dueDate}</p>
                    </div>
                  </div>

                  <div className="h-px bg-slate-100 my-2" />

                  {/* Line Items */}
                  <div className="space-y-3">
                    {/* Base Rent Row */}
                    {(() => {
                      const isDaily = payment.billingCycle === 'daily';
                      const days = isDaily ? getStayDays(payment) : 1;
                      const dailyRate = isDaily ? (parseFloat(payment.amount) / days) : parseFloat(payment.amount);
                      
                      return (
                        <div className="flex items-center justify-between text-xs font-semibold p-2.5 rounded-2xl bg-slate-50/60 border border-slate-100 hover:bg-slate-50 transition-colors">
                          <div className="flex items-center gap-3">
                            <div className="w-7.5 h-7.5 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shadow-sm shrink-0">
                              <Building2 className="w-4 h-4" />
                            </div>
                            <div>
                              <span className="text-slate-800 font-bold block">
                                {isDaily ? `Daily Room Stay (${days} ${days === 1 ? 'day' : 'days'})` : 'Monthly Base Lease'}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {isDaily ? `Standard daily rate: $${dailyRate.toFixed(2)}/day` : 'Full room occupancy rental'}
                              </span>
                            </div>
                          </div>
                          <span className="font-black text-slate-900">${payment.amount.toFixed(2)} / ៛{Math.round(parseFloat(payment.amount) * (payment.exchangeRate || 4000)).toLocaleString()}</span>
                        </div>
                      );
                    })()}
                    
                    {utilityAmount > 0 && (
                      <>
                        {/* Electricity Row */}
                        <div className="flex items-center justify-between text-xs font-semibold p-2.5 rounded-2xl bg-slate-50/60 border border-slate-100 hover:bg-slate-50 transition-colors">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-7.5 h-7.5 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shadow-sm shrink-0">
                              <Zap className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-slate-800 font-bold block truncate">Electricity Utility</span>
                              <span className="text-[10px] text-slate-400 block truncate">{elecUsage} kWh @ $0.20/kWh</span>
                            </div>
                          </div>
                          <span className="font-black text-slate-900 shrink-0">${(elecUsage * 0.20).toFixed(2)} / ៛{Math.round((elecUsage * 0.20) * (payment.exchangeRate || 4000)).toLocaleString()}</span>
                        </div>

                        {/* Water Row */}
                        <div className="flex items-center justify-between text-xs font-semibold p-2.5 rounded-2xl bg-slate-50/60 border border-slate-100 hover:bg-slate-50 transition-colors">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-7.5 h-7.5 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-sm shrink-0">
                              <Droplet className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <span className="text-slate-800 font-bold block truncate">Water Utility</span>
                              <span className="text-[10px] text-slate-400 block truncate">{waterUsage} m³ @ $0.50/m³</span>
                            </div>
                          </div>
                          <span className="font-black text-slate-900 shrink-0">${(waterUsage * 0.50).toFixed(2)} / ៛{Math.round((waterUsage * 0.50) * (payment.exchangeRate || 4000)).toLocaleString()}</span>
                        </div>
                      </>
                    )}

                    {payment.lateFee > 0 && (
                      <div className="flex items-center justify-between text-xs font-bold p-2.5 rounded-2xl bg-red-50 border border-red-100 text-red-700">
                        <div className="flex items-center gap-3">
                          <div className="w-7.5 h-7.5 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shadow-sm shrink-0">
                            <AlertTriangle className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-bold block">Late Payment Penalty</span>
                            <span className="text-[10px] text-red-400">Overdue settlement surcharge</span>
                          </div>
                        </div>
                            <span className="font-black">${payment.lateFee.toFixed(2)} / ៛{Math.round(payment.lateFee * (payment.exchangeRate || 4000)).toLocaleString()}</span>
                      </div>
                    )}
                  </div>

                  <div className="h-px bg-slate-100 my-2 border-dashed" />

                  {/* Total */}
                  <div className="flex items-center justify-between p-4 bg-amber-50 border border-amber-200 rounded-2xl">
                    <span className="text-xs font-bold uppercase tracking-wider text-amber-800">Total Amount Due</span>
                    <div className="text-right">
                      <span className="text-2xl md:text-3xl font-black tracking-tight text-amber-600 font-mono block">
                        ${payment.total.toFixed(2)} / ៛{Math.round(payment.total * (payment.exchangeRate || 4000)).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-amber-800 font-bold block mt-0.5">
                        USD / KHR @ 1 = {(payment.exchangeRate || 4000).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Reference ID Copy Card */}
                <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[9px] uppercase text-slate-400 font-bold tracking-wider">Transaction Reference</p>
                    <p className="text-sm font-mono font-bold mt-0.5 text-slate-900">{refCode}</p>
                  </div>
                  <button
                    onClick={() => handleCopyReference(refCode)}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                      copiedRef 
                        ? "bg-emerald-50 text-emerald-600 border border-emerald-200" 
                        : "bg-white hover:bg-slate-50 text-slate-700 border border-slate-200/80 shadow-sm active:scale-95 cursor-pointer"
                    }`}
                    title="Copy Reference"
                  >
                    {copiedRef ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Right Column: Dynamic Payment Methods */}
              <div className="space-y-5">
                <div>
                  <h3 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-550" /> Select Settlement Method
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">Choose your preferred way to pay</p>
                </div>

                {/* Tab Selectors */}
                <div className="flex flex-wrap bg-slate-100 p-1.5 rounded-2xl border border-slate-200/50 gap-1">
                  {payment.paymentOptions && payment.paymentOptions.length > 0 ? (
                    payment.paymentOptions.map((opt: any) => (
                      <button
                        key={opt.id}
                        onClick={() => setActiveTab(opt.id)}
                        className={`flex-1 py-3 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 min-w-[120px] ${
                          activeTab === opt.id
                            ? "bg-white text-slate-900 shadow-md shadow-slate-900/5 border border-slate-200/30"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <Building2 className="w-3.5 h-3.5" /> {opt.paymentType === "cash" ? opt.paymentMethodName : `${opt.bankName}`}
                      </button>
                    ))
                  ) : (
                    <>
                      <button
                        onClick={() => setActiveTab("instant")}
                        className={`flex-1 py-3.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          activeTab === "instant"
                            ? "bg-white text-slate-900 shadow-md shadow-slate-900/5 border border-slate-200/30"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <Zap className="w-3.5 h-3.5" /> Direct Instant Pay
                      </button>
                      <button
                        onClick={() => setActiveTab("qr")}
                        className={`flex-1 py-3.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 ${
                          activeTab === "qr"
                            ? "bg-white text-slate-900 shadow-md shadow-slate-900/5 border border-slate-200/30"
                            : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        <Building2 className="w-3.5 h-3.5" /> Scan KHQR Code
                      </button>
                    </>
                  )}
                </div>

                {(() => {
                  if (payment.paymentOptions && payment.paymentOptions.length > 0) {
                    const selectedOpt = payment.paymentOptions.find((o: any) => o.id === activeTab) || payment.paymentOptions[0];
                    if (!selectedOpt) return null;

                    if (selectedOpt.paymentType === "static_qr") {
                      return (
                        <div className="space-y-4">
                          <div className="bg-[#0b2d49] text-white rounded-[2rem] p-5 shadow-lg border border-white/5 space-y-4">
                            <div className="flex items-center justify-between pb-3 border-b border-[#1c3e5c]">
                              <span className="text-sm font-black tracking-widest text-[#E6B012]">KHQR Code ({selectedOpt.currency})</span>
                              <span className="text-[10px] text-gray-300 font-extrabold uppercase tracking-wider">{selectedOpt.bankName}</span>
                            </div>

                            <div className="text-center space-y-1">
                              <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Account: {selectedOpt.accountName}</p>
                              {selectedOpt.accountNumber && <p className="text-sm font-mono text-gray-350">{selectedOpt.accountNumber}</p>}
                              <p className="text-3xl font-black text-white font-mono mt-2">
                                {paidDetails.symbol}
                                {paidDetails.isKhr
                                  ? Math.round(paidDetails.total).toLocaleString()
                                  : paidDetails.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </p>
                              <p className="text-[9px] font-mono text-gray-405">Ref: {refCode}</p>
                            </div>

                            {/* Dynamic Uploaded QR Image */}
                            <div className="bg-white rounded-[1.75rem] p-4 flex items-center justify-center relative shadow-inner">
                              <div className="w-36 h-36 md:w-40 md:h-40 relative flex items-center justify-center">
                                <img 
                                  src={formatQrCodeUrl(selectedOpt.qrCode)}
                                  alt="Landlord QR Settle Code" 
                                  className="max-w-full max-h-full object-contain rounded-2xl"
                                />
                              </div>
                            </div>

                            {selectedOpt.remark && (
                              <p className="text-center text-xs text-gray-350 italic px-2 leading-relaxed">
                                {selectedOpt.remark}
                              </p>
                            )}

                            <p className="text-center text-[9px] text-gray-450 tracking-wider font-extrabold uppercase leading-snug">
                              Open your Mobile Banking App<br />to scan & settle instantly
                            </p>
                          </div>

                          <button
                            onClick={() => handleSettlePaymentWithMethod(selectedOpt.paymentMethodName || `${selectedOpt.bankName} Static QR`)}
                            disabled={isSettling}
                            className="w-full bg-amber-400 hover:bg-amber-500 text-slate-950 rounded-full py-3.5 md:py-4 text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-amber-400/20 active:scale-[0.98] disabled:opacity-50"
                          >
                            {isSettling ? (
                              <>
                                <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                                Recording Settle...
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4.5 h-4.5 shrink-0" /> I've Completed Payment
                              </>
                            )}
                          </button>
                        </div>
                      );
                    }

                    if (selectedOpt.paymentType === "bank_transfer") {
                      return (
                        <div className="space-y-4 animate-in fade-in duration-200">
                          <div className="bg-slate-900 text-white rounded-[2rem] p-6 shadow-xl border border-white/5 space-y-5 relative overflow-hidden">
                            {/* Visual glowing backgrounds */}
                            <div className="absolute top-[-20%] right-[-20%] w-48 h-48 rounded-full bg-blue-550/10 blur-[40px] pointer-events-none" />

                            <div className="flex justify-between items-start">
                              <div>
                                <p className="text-[10px] text-gray-400 font-extrabold uppercase tracking-widest">Bank Wire Transfer</p>
                                <h4 className="text-lg font-black mt-1 text-white">{selectedOpt.bankName}</h4>
                              </div>
                              <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center border border-white/10">
                                <Building2 className="w-5 h-5 text-blue-400" />
                              </div>
                            </div>

                            <div className="bg-white/5 rounded-2xl p-4.5 border border-white/10 backdrop-blur-md space-y-3 font-medium">
                              <div className="flex justify-between text-xs text-gray-400">
                                <span>Account Name</span>
                                <span className="text-white font-bold">{selectedOpt.accountName}</span>
                              </div>
                              <div className="flex justify-between text-xs text-gray-400">
                                <span>Account Number</span>
                                <span className="text-white font-bold font-mono">{selectedOpt.accountNumber}</span>
                              </div>
                              <div className="flex justify-between text-xs text-gray-400">
                                <span>Currency</span>
                                <span className="text-white font-bold">{selectedOpt.currency}</span>
                              </div>
                              <div className="flex justify-between text-xs text-gray-400">
                                <span>Reference Code</span>
                                <span className="text-white font-bold font-mono">{refCode}</span>
                              </div>
                              <div className="h-px bg-white/10 my-1" />
                              <div className="flex justify-between items-baseline">
                                <span className="text-xs text-gray-300 font-medium">Total Settle Rate</span>
                                <span className="text-2xl font-black text-amber-400 font-mono">
                                  {paidDetails.symbol}
                                  {paidDetails.isKhr
                                    ? Math.round(paidDetails.total).toLocaleString()
                                    : paidDetails.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>

                            {selectedOpt.remark && (
                              <div className="text-xs text-gray-300 leading-relaxed bg-white/5 p-3 rounded-xl border border-white/5 italic">
                                📌 {selectedOpt.remark}
                              </div>
                            )}

                            <button
                              onClick={() => handleSettlePaymentWithMethod(`${selectedOpt.bankName} Wire Transfer`)}
                              disabled={isSettling}
                              className="w-full bg-gradient-to-r from-blue-400 to-blue-500 hover:from-blue-500 hover:to-blue-600 text-white rounded-full py-4 text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-blue-500/20 active:scale-[0.98] disabled:opacity-50"
                            >
                              {isSettling ? (
                                <>
                                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                  Recording Settle...
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-4.5 h-4.5 shrink-0" /> I've Done the Transfer
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      );
                    }

                    if (selectedOpt.paymentType === "cash") {
                      return (
                        <div className="space-y-4 animate-in fade-in duration-200">
                          <div className="bg-amber-50 border border-amber-250 rounded-[2rem] p-6 space-y-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-amber-100 rounded-2xl flex items-center justify-center border border-amber-250">
                                <DollarSign className="w-5 h-5 text-amber-700" />
                              </div>
                              <div>
                                <h4 className="text-base font-black text-amber-950">{selectedOpt.paymentMethodName || "Cash Payment"}</h4>
                                <p className="text-[10px] text-amber-700 font-bold uppercase tracking-wider">No Bank Transfer or Online clearing needed</p>
                              </div>
                            </div>

                            {selectedOpt.remark && (
                              <div className="bg-white/80 rounded-2xl p-4 border border-amber-200/50 text-sm text-slate-850 leading-relaxed font-semibold">
                                " {selectedOpt.remark} "
                              </div>
                            )}

                            <div className="text-xs text-slate-500 leading-relaxed font-medium">
                              💵 Once you submit cash to the office, the property manager will instantly record and verify the transaction in the ledger, sending a receipt directly to your portal.
                            </div>
                          </div>

                          <button
                            onClick={() => handleSettlePaymentWithMethod(selectedOpt.paymentMethodName || "Cash")}
                            disabled={isSettling}
                            className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded-full py-4 text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-slate-950/20 active:scale-[0.98] disabled:opacity-50"
                          >
                            {isSettling ? (
                              <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                Submitting Request...
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4.5 h-4.5 shrink-0" /> Settle via Cash
                              </>
                            )}
                          </button>
                        </div>
                      );
                    }

                    return null;
                  }

                  // Standard Fallback rendering
                  return activeTab === "instant" ? (
                    <div className="bg-slate-900 text-white rounded-[2rem] p-6 shadow-xl border border-white/5 space-y-5 relative overflow-hidden">
                      {/* Visual glowing backgrounds */}
                      <div className="absolute top-[-20%] right-[-20%] w-48 h-48 rounded-full bg-amber-500/10 blur-[40px] pointer-events-none" />
                      <div className="absolute bottom-[-20%] left-[-20%] w-48 h-48 rounded-full bg-blue-500/10 blur-[40px] pointer-events-none" />

                      <div className="flex justify-between items-start">
                        <div>
                          <p className="text-[10px] text-gray-400 font-extrabold uppercase tracking-widest">Digital Settle Portal</p>
                          <p className="text-xl font-black mt-1">RentFlow Direct Wallet</p>
                        </div>
                        <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center backdrop-blur-sm border border-white/10">
                          <Zap className="w-5 h-5 text-amber-400" />
                        </div>
                      </div>

                      <div className="bg-white/5 rounded-2xl p-4.5 border border-white/10 backdrop-blur-md space-y-3">
                        <div className="flex justify-between text-xs text-gray-400 font-medium">
                          <span>Invoice Reference</span>
                          <span className="font-mono text-white font-bold">{refCode}</span>
                        </div>
                        <div className="flex justify-between text-xs text-gray-400 font-medium">
                          <span>Associated Unit</span>
                          <span className="text-white font-bold">Room {payment.roomNumber}</span>
                        </div>
                        <div className="h-px bg-white/10 my-1" />
                        <div className="flex justify-between items-baseline">
                          <span className="text-xs text-gray-300 font-medium">Total Settlement</span>
                          <span className="text-2xl font-black text-amber-400 font-mono">
                            {paidDetails.symbol}
                            {paidDetails.isKhr
                              ? Math.round(paidDetails.total).toLocaleString()
                              : paidDetails.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={handleSettlePayment}
                        disabled={isSettling}
                        className="w-full bg-gradient-to-r from-amber-400 to-amber-300 hover:from-amber-500 hover:to-amber-400 text-slate-950 rounded-full py-4 text-sm font-black flex items-center justify-center gap-2 transition-all cursor-pointer shadow-lg shadow-amber-400/20 active:scale-[0.98] disabled:opacity-50 relative overflow-hidden group"
                      >
                        {isSettling ? (
                          <>
                            <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                            Processing Settlement...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4.5 h-4.5 shrink-0" /> Pay & Settle Instantly
                          </>
                        )}
                      </button>
                      
                      <p className="text-center text-[10px] text-gray-400 leading-relaxed font-semibold">
                        🔒 Secured via RentFlow PMS. Click the button to instantly record your payment and lock it into the general ledger.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* ABA KHQR Frame */}
                      <div className="bg-[#0b2d49] text-white rounded-[2rem] p-5 shadow-lg border border-white/5 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-[#1c3e5c]">
                          <span className="text-sm font-black tracking-widest text-[#E6B012]">KHQR</span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[8px] text-gray-400 font-extrabold tracking-wider">CAMBODIA</span>
                          </div>
                        </div>

                        <div className="text-center space-y-1">
                          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">RentFlow Direct Transfer</p>
                          <p className="text-3xl font-black text-white font-mono">
                            {paidDetails.symbol}
                            {paidDetails.isKhr
                              ? Math.round(paidDetails.total).toLocaleString()
                              : paidDetails.total.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </p>
                          <p className="text-[9px] font-mono text-gray-400">Ref: {refCode}</p>
                        </div>

                        {/* QR Target SVG */}
                        <div className="bg-white rounded-[1.75rem] p-4 flex items-center justify-center relative shadow-inner">
                          <div className="w-36 h-36 md:w-40 md:h-40 relative">
                            <img 
                              src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(`${window.location.protocol}//${window.location.host}/pay/${paymentId}?scan=true`)}`}
                              alt="KHQR Settle Code" 
                              className="w-full h-full object-contain rounded-2xl"
                            />
                            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-7 bg-white rounded-lg shadow border border-gray-100 flex items-center justify-center">
                              <div className="w-8.5 h-5.5 bg-[#0b2d49] rounded-md flex items-center justify-center text-[7px] font-black text-[#E6B012] tracking-widest uppercase">
                                DEMO
                              </div>
                            </div>
                          </div>
                        </div>

                        <p className="text-center text-[9px] text-gray-450 tracking-wider font-extrabold uppercase leading-snug">
                          Open your Mobile Banking App<br />to scan & settle instantly
                        </p>
                      </div>

                      {/* Settle confirmation button */}
                      <button
                        onClick={handleSettlePayment}
                        disabled={isSettling}
                        className="w-full bg-amber-400 hover:bg-amber-500 text-slate-950 rounded-full py-3.5 md:py-4 text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-amber-400/20 active:scale-[0.98] disabled:opacity-50"
                      >
                        {isSettling ? (
                          <>
                            <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                            Recording Settle...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4.5 h-4.5 shrink-0" /> I've Completed Payment
                          </>
                        )}
                      </button>
                    </div>
                  );
                })()}
              </div>
            </div>
          ) : (
            /* Success / Receipt Screen - 2 Columns on Desktop */
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-start">
              {/* Left Column: Success card and Direct actions */}
              <div className="md:col-span-5 space-y-5">
                {/* Success Banner */}
                <div className="rounded-3xl bg-emerald-50 border border-emerald-250 p-6 relative overflow-hidden text-center shadow-sm">
                  <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full bg-emerald-500/10 blur-2xl animate-pulse" />
                  <div className="absolute -bottom-12 -left-12 w-32 h-32 rounded-full bg-emerald-500/5 blur-2xl" />

                  <div className="relative mx-auto w-14 h-14 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mb-3.5 shadow-sm">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600" />
                  </div>
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-extrabold">Payment Successful for Invoice {payment.invoiceNumber || `INV-${payment.id.substring(0, 8).toUpperCase()}`}</p>
                  <p className="mt-1 text-2xl md:text-3xl font-black text-slate-900 font-mono">
                    {paidDetails.isKhr 
                      ? `៛${Math.round(paidDetails.total).toLocaleString()}` 
                      : `$${payment.total.toFixed(2)}`}
                  </p>
                  {paidDetails.isKhr && (
                    <p className="text-[10px] text-emerald-700 font-bold tracking-wide bg-emerald-500/10 py-1 px-3.5 rounded-full inline-block border border-emerald-500/20 mt-1">
                      {payment.total.toFixed(2)} USD @ 1 USD = {paidDetails.rate} KHR
                    </p>
                  )}
                  <p className="mt-2 text-[10px] text-emerald-700 font-bold tracking-wide bg-emerald-500/10 py-1 px-3.5 rounded-full inline-block border border-emerald-500/20">
                    Settle logged: {payment.paidDate || new Date().toISOString().split('T')[0]}
                  </p>
                </div>

                {/* Settle Action Button */}
                <div className="space-y-3">
                  <button
                    onClick={() => window.print()}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white rounded-full py-3.5 text-xs font-extrabold flex items-center justify-center gap-2 shadow transition-all cursor-pointer active:scale-98"
                  >
                    <Printer className="w-4 h-4 text-amber-400" /> Print Settle Receipt
                  </button>
                  
                  {/* Security disclaimer */}
                  <div className="rounded-2xl bg-slate-50 p-4 border border-slate-200/80 flex items-start gap-3">
                    <Shield className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="text-[10px] text-slate-500 leading-relaxed font-semibold">
                      This is a secure automated receipt processed by RentFlow PMS. This transaction has been locked into the general ledger.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: Receipt detailed ledger breakdown */}
              <div className="md:col-span-7">
                {/* Printable Invoice Receipt Card */}
                <div className="rounded-3xl bg-white border border-slate-200/80 p-6 space-y-4 printable-invoice shadow-sm">
                  <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                    <div>
                      <p className="text-[9px] uppercase tracking-wider font-extrabold text-slate-400">Official Receipt</p>
                      <p className="text-sm font-mono font-bold mt-1 text-slate-900">#{payment.receiptNumber || `RCPT-${payment.id.substring(0,8).toUpperCase()}`}</p>
                    </div>
                    <span className="text-[10px] font-bold uppercase bg-emerald-50 text-emerald-600 rounded-full px-3 py-1 border border-emerald-200 shadow-sm">
                      PAID
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3.5">
                      <p className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider">Tenant Name</p>
                      <p className="font-bold mt-1 text-slate-900">{payment.tenantName}</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3.5">
                      <p className="text-[9px] text-slate-400 font-extrabold uppercase tracking-wider">Property Unit</p>
                      <p className="font-bold mt-1 text-slate-900 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" /> Room {payment.roomNumber}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2.5 text-xs border-b border-slate-100 pb-3.5">
                    <div className="flex justify-between text-slate-500 font-medium">
                      <span>
                        {payment.billingCycle === 'daily' 
                          ? `Daily Room Stay (${getStayDays(payment)} ${getStayDays(payment) === 1 ? 'day' : 'days'})` 
                          : 'Monthly Base Lease'}
                      </span>
                      <span className="font-bold text-slate-900">${payment.amount.toFixed(2)}</span>
                    </div>
                    {utilityAmount > 0 && (
                      <div className="flex justify-between text-slate-500 font-medium">
                        <span>Utility surcharge (Water & Elec)</span>
                        <span className="font-bold text-slate-900">${utilityAmount.toFixed(2)}</span>
                      </div>
                    )}
                    {payment.lateFee > 0 && (
                      <div className="flex justify-between text-slate-500 font-medium">
                        <span>Late Payment Penalty</span>
                        <span className="font-bold text-red-500">${payment.lateFee.toFixed(2)}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px] uppercase font-extrabold text-slate-400 tracking-wider">Total Paid</span>
                    <span className="text-xl font-bold font-mono text-slate-900">
                      {paidDetails.isKhr 
                        ? `៛${Math.round(paidDetails.total).toLocaleString()}` 
                        : `$${payment.total.toFixed(2)}`}
                    </span>
                  </div>
                  {paidDetails.isKhr && (
                    <div className="flex justify-between text-[10px] text-slate-400 font-semibold pt-1 border-t border-slate-100 mt-1">
                      <span>USD Original</span>
                      <span>${payment.total.toFixed(2)} USD</span>
                    </div>
                  )}

                  <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3.5 flex items-center justify-between">
                    <div>
                      <p className="text-[9px] uppercase text-slate-400 font-bold tracking-wider">Transaction Reference</p>
                      <p className="text-xs font-mono font-bold mt-0.5 text-slate-900">{refCode}</p>
                    </div>
                    <div className="w-8 h-8 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center border border-emerald-200">
                      <Check className="w-4 h-4 text-emerald-600" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function QrSvg() {
  const cells = Array.from({ length: 21 * 21 }, (_, i) => {
    const x = i % 21;
    const y = Math.floor(i / 21);
    const corner = (cx: number, cy: number) => x >= cx && x < cx + 7 && y >= cy && y < cy + 7;
    if (corner(0, 0) || corner(14, 0) || corner(0, 14)) {
      const local = corner(0, 0) ? [x, y] : corner(14, 0) ? [x - 14, y] : [x, y - 14];
      const [lx, ly] = local;
      const edge = lx === 0 || lx === 6 || ly === 0 || ly === 6;
      const inner = lx >= 2 && lx <= 4 && ly >= 2 && ly <= 4;
      return edge || inner;
    }
    return (x * 7 + y * 13 + ((x * y) % 5)) % 3 === 0;
  });
  return (
    <svg viewBox="0 0 21 21" className="w-full h-full">
      <rect width="21" height="21" fill="#fff" />
      {cells.map((on, i) =>
        on ? <rect key={i} x={i % 21} y={Math.floor(i / 21)} width="1" height="1" fill="#111" /> : null,
      )}
    </svg>
  );
}
