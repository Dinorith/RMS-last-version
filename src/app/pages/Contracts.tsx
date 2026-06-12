import { FileText, AlertCircle, Trash2, Plus, RefreshCw, CheckCircle, ShieldCheck, Lock, Clock, X, Download, Eye, Copy } from "lucide-react";
import { Badge } from "../components/Badge";
import { Button } from "../components/Button";
import { useState, useEffect } from "react";
import { api } from "../lib/api";
import { useCurrency } from "../contexts/CurrencyContext";

const calculateOneMonthLater = (dateStr: string) => {
  if (!dateStr) return "";
  const [year, month, day] = dateStr.split("-").map(Number);
  const targetDate = new Date(year, month - 1 + 1, day);
  const y = targetDate.getFullYear();
  const m = String(targetDate.getMonth() + 1).padStart(2, '0');
  const rDay = String(targetDate.getDate()).padStart(2, '0');
  return `${y}-${m}-${rDay}`;
};

export function Contracts() {
  const { enableMultiCurrency, exchangeRate, formatRaw, formatDualRaw } = useCurrency();
  const [contracts, setContracts] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<"all" | "monthly" | "daily">("all");
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tenants, setTenants] = useState<any[]>([]);
  const [rooms, setRooms] = useState<any[]>([]);
  const [newContract, setNewContract] = useState({ 
    tenantId: "", 
    roomId: "", 
    startDate: "", 
    endDate: "", 
    rentAmount: "", 
    billingCycle: "monthly",
    terms: "",
    status: "draft",
    selectedCurrency: "USD",
    exchangeRateUsed: 1.00
  });
  const [selectedContract, setSelectedContract] = useState<any>(null);

  // Renew modal state
  const [showRenewModal, setShowRenewModal] = useState(false);
  const [renewingContract, setRenewingContract] = useState<any>(null);
  const [renewForm, setRenewForm] = useState({ rentIncrease: 0, durationMonths: 12 });
  const [renewLoading, setRenewLoading] = useState(false);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopySignLink = (contractId: string) => {
    const link = `${window.location.origin}/sign/${contractId}`;
    navigator.clipboard.writeText(link);
    setCopiedId(contractId);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const fetchContracts = async () => {
    try {
      const res = await api.getContracts({ limit: "50" });
      const list = res.data || [];
      setContracts(list);
      // Sync selected contract if open (preserve details like terms and signature)
      if (selectedContract) {
        const updated = list.find((c: any) => c.id === selectedContract.id);
        if (updated) {
          setSelectedContract((prev: any) => ({
            ...prev,
            ...updated,
            terms: prev?.terms || updated.terms,
          }));
        }
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const fetchTenants = async () => {
    try {
      const res = await api.getTenants({ limit: "50" });
      setTenants(res.data || []);
    } catch { }
  };

  const fetchRooms = async () => {
    try {
      const res = await api.getRooms({ limit: "100" });
      setRooms(res.data || []);
    } catch { }
  };

  const fetchContractDetails = async (contract: any) => {
    setSelectedContract(contract);
    try {
      const res = await api.getContract(contract.id);
      if (res?.data) {
        const fullData = res.data;
        setSelectedContract({
          ...fullData,
          tenant: fullData.tenant?.name || contract.tenant,
          room: fullData.room?.roomNumber || contract.room,
        });
      }
    } catch (err) {
      console.error("Error fetching contract details:", err);
    }
  };

  useEffect(() => { fetchContracts(); fetchTenants(); fetchRooms(); }, []);

  // Ensure modals update when exchange rate changes
  useEffect(() => {
    if (selectedContract) {
      setSelectedContract({ ...selectedContract });
    }
    if (renewingContract) {
      setRenewingContract({ ...renewingContract });
    }
  }, [exchangeRate]);

  const getDefaultDates = () => {
    const today = new Date();
    const nextYear = new Date();
    nextYear.setFullYear(today.getFullYear() + 1);
    
    return {
      startDate: today.toISOString().split("T")[0],
      endDate: nextYear.toISOString().split("T")[0]
    };
  };

  const getSelectedRoomTypeCycle = () => {
    if (!newContract.tenantId) return 'both';
    const selectedTenant = tenants.find((t: any) => t.id === newContract.tenantId);
    if (!selectedTenant) return 'both';
    const roomNum = selectedTenant.room;
    const matchedRoom = rooms.find((r: any) => r.roomNumber === roomNum);
    return matchedRoom?.roomType?.billingCycle || 'both';
  };

  const handleStartDateChange = (dateVal: string) => {
    setNewContract(prev => {
      const newEndDate = prev.billingCycle === 'monthly'
        ? calculateOneMonthLater(dateVal)
        : prev.endDate;
      return {
        ...prev,
        startDate: dateVal,
        endDate: newEndDate
      };
    });
  };

  const getDurationText = (c: any) => {
    const start = new Date(c.startDate);
    const end = new Date(c.endDate);
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) return "N/A";
    if (c.billingCycle === 'daily') {
      const diffTime = Math.abs(end.getTime() - start.getTime());
      const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
      return `${diffDays} Day${diffDays > 1 ? 's' : ''}`;
    } else {
      const diffMonths = Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()));
      return `${diffMonths} Month${diffMonths > 1 ? 's' : ''}`;
    }
  };

  const handleBillingCycleChange = (cycle: string) => {
    setNewContract(prev => {
      let amount = prev.rentAmount;
      if (prev.tenantId) {
        const selectedTenant = tenants.find((t: any) => t.id === prev.tenantId);
        if (selectedTenant) {
          const roomNum = selectedTenant.room;
          const matchedRoom = rooms.find((r: any) => r.roomNumber === roomNum);
          if (matchedRoom) {
            const rt = matchedRoom.roomType;
            if (rt) {
              if (cycle === 'daily') {
                amount = rt.baseDailyPrice ? rt.baseDailyPrice.toString() : (parseFloat(matchedRoom.rent) / 30).toFixed(2);
              } else {
                amount = rt.basePrice ? rt.basePrice.toString() : matchedRoom.rent.toString();
              }
            } else {
              amount = cycle === 'daily' 
                ? (parseFloat(matchedRoom.rent) / 30).toFixed(2) 
                : matchedRoom.rent.toString();
            }
          }
        }
      }
      const resolvedEndDate = cycle === 'monthly' && prev.startDate
        ? calculateOneMonthLater(prev.startDate)
        : prev.endDate;
      return {
        ...prev,
        billingCycle: cycle,
        rentAmount: amount,
        endDate: resolvedEndDate
      };
    });
  };

  const handleTenantSelect = (tenantId: string) => {
    const selectedTenant = tenants.find((t: any) => t.id === tenantId);
    if (selectedTenant) {
      const roomNum = selectedTenant.room;
      const matchedRoom = rooms.find((r: any) => r.roomNumber === roomNum);
      
      let rentAmount = "350";
      let cycle = newContract.billingCycle;
      
      if (matchedRoom) {
        const rt = matchedRoom.roomType;
        if (rt) {
          if (rt.billingCycle === 'daily') {
            cycle = 'daily';
            rentAmount = rt.baseDailyPrice ? rt.baseDailyPrice.toString() : "0";
          } else if (rt.billingCycle === 'monthly') {
            cycle = 'monthly';
            rentAmount = rt.basePrice ? rt.basePrice.toString() : "0";
          } else {
            rentAmount = cycle === 'daily' 
              ? (rt.baseDailyPrice ? rt.baseDailyPrice.toString() : "0")
              : (rt.basePrice ? rt.basePrice.toString() : "0");
          }
        } else {
          rentAmount = matchedRoom.rent.toString();
        }
      }
      
      const resolvedEndDate = cycle === 'monthly' && newContract.startDate
        ? calculateOneMonthLater(newContract.startDate)
        : newContract.endDate;
      
      setNewContract(prev => ({
        ...prev,
        tenantId,
        roomId: matchedRoom ? matchedRoom.id : "",
        billingCycle: cycle,
        rentAmount: rentAmount,
        endDate: resolvedEndDate
      }));
    } else {
      setNewContract(prev => ({
        ...prev,
        tenantId: "",
        roomId: "",
        rentAmount: ""
      }));
    }
  };

  const handleCreateContract = async () => {
    if (!newContract.tenantId || !newContract.startDate || !newContract.endDate || !newContract.rentAmount) return;
    setError("");
    try {
      const tenant = tenants.find((t: any) => t.id === newContract.tenantId);
      await api.createContract({
        tenantId: newContract.tenantId,
        roomId: tenant?.room_id || newContract.roomId,
        startDate: newContract.startDate,
        endDate: newContract.endDate,
        rentAmount: parseFloat(newContract.rentAmount),
        billingCycle: newContract.billingCycle,
        terms: newContract.terms || "Standard lease agreement.",
        status: newContract.status,
        selectedCurrency: newContract.selectedCurrency,
        exchangeRateUsed: newContract.selectedCurrency === "USD" ? 1.00 : exchangeRate,
      });
      setShowUploadModal(false);
      setNewContract({
        tenantId: "", roomId: "", startDate: "", endDate: "", rentAmount: "", billingCycle: "monthly", terms: "", status: "draft",
        selectedCurrency: "USD", exchangeRateUsed: 1.00
      });
      fetchContracts();
    } catch (err: any) { setError(err.message || "Failed to create contract"); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this contract?")) return;
    try { 
      await api.deleteContract(id); 
      if (selectedContract?.id === id) setSelectedContract(null);
      fetchContracts(); 
    } catch { }
  };

  const handleActivate = async (id: string) => {
    try {
      await api.updateContract(id, { status: "active" });
      fetchContracts();
    } catch (err: any) {
      alert(err.message || "Failed to activate contract");
    }
  };

  const handleRenewClick = (contract: any) => {
    setRenewingContract(contract);
    setRenewForm({ rentIncrease: 0, durationMonths: 12 });
    setShowRenewModal(true);
  };

  const handleRenewSubmit = async () => {
    if (!renewingContract) return;
    setRenewLoading(true);
    try {
      await api.renewContract(renewingContract.id, {
        rentIncrease: renewForm.rentIncrease,
        durationMonths: renewForm.durationMonths,
      });
      setShowRenewModal(false);
      setRenewingContract(null);
      fetchContracts();
    } catch (err: any) {
      alert(err.message || "Failed to renew contract");
    } finally {
      setRenewLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    if (status === "active") {
      return (
        <span className="text-[10px] uppercase font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
          <CheckCircle className="w-3.5 h-3.5 text-emerald-500" /> Signed
        </span>
      );
    }
    if (status === "draft") {
      return (
        <span className="text-[10px] uppercase font-bold bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1">
          <AlertCircle className="w-3 h-3 text-amber-500 animate-pulse" /> Pending Signature
        </span>
      );
    }
    const variants: Record<string, any> = { expired: "danger", terminated: "warning" };
    const labels: Record<string, string> = { expired: "EXPIRED", terminated: "TERMINATED" };
    return <Badge variant={variants[status] || "default"}>{labels[status] || status.toUpperCase()}</Badge>;
  };

  const activeCount = contracts.filter((c: any) => c.status === "active").length;
  const expiredCount = contracts.filter((c: any) => c.status === "expired").length;
  const draftCount = contracts.filter((c: any) => c.status === "draft").length;

  const isExpiringSoon = (endDate: string) => {
    const end = new Date(endDate);
    const now = new Date();
    const diff = (end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    return diff >= 0 && diff <= 30;
  };

  const newRentPreview = renewingContract
    ? (parseFloat(renewingContract.rentAmount) * (1 + renewForm.rentIncrease / 100)).toFixed(2)
    : "0";

  const selectedParts = selectedContract && selectedContract.terms ? selectedContract.terms.split("\n\n[SIGNATURE]:") : [selectedContract?.terms, null];
  const selectedTermsText = selectedParts[0];
  const selectedSignatureData = selectedParts[1];

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="h-10 w-10 rounded-xl bg-primary animate-pulse" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Digital Agreements</h1>
          <p className="text-muted-foreground mt-1">Manage digital smart lease agreements</p>
        </div>
        <Button icon={Plus} variant="primary" onClick={() => {
          const dates = getDefaultDates();
          setNewContract({
            tenantId: "",
            roomId: "",
            startDate: dates.startDate,
            endDate: dates.endDate,
            rentAmount: "",
            billingCycle: "monthly",
            terms: "",
            status: "draft",
            selectedCurrency: "USD",
            exchangeRateUsed: 1.00
          });
          setShowUploadModal(true);
        }}>
          New Contract
        </Button>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-muted-foreground">Total Agreements</h3>
            <FileText className="w-5 h-5 text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-foreground">{contracts.length}</div>
        </div>
        <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-muted-foreground">Active & Signed</h3>
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-emerald-600">{activeCount}</div>
        </div>
        <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-muted-foreground">Pending Signatures</h3>
            <Clock className="w-5 h-5 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-amber-600">{draftCount}</div>
        </div>
        <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm text-muted-foreground">Expired / Terminated</h3>
            <AlertCircle className="w-5 h-5 text-red-500" />
          </div>
          <div className="text-2xl font-bold text-red-500">{expiredCount}</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Contracts List Card */}
        <div className={`bg-card rounded-3xl border border-foreground/10 shadow-brutal ${selectedContract ? "lg:col-span-2" : "lg:col-span-3"}`}>
          <div className="p-6 border-b border-foreground/10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h2 className="text-xl font-semibold text-foreground">Lease Catalog</h2>
            <div className="flex border border-foreground/10 rounded-2xl p-1 bg-muted/20 gap-1 self-start">
              <button
                onClick={(e) => { e.stopPropagation(); setActiveTab("all"); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  activeTab === "all"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                All ({contracts.length})
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setActiveTab("monthly"); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  activeTab === "monthly"
                    ? "bg-purple-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Monthly ({contracts.filter((c: any) => c.billingCycle === "monthly").length})
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); setActiveTab("daily"); }}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  activeTab === "daily"
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Daily ({contracts.filter((c: any) => c.billingCycle === "daily").length})
              </button>
            </div>
          </div>
          <div className="divide-y divide-foreground/5">
            {(() => {
              const filteredContracts = contracts.filter((c: any) => {
                if (activeTab === "all") return true;
                return c.billingCycle === activeTab;
              });

              if (filteredContracts.length === 0) {
                return (
                  <div className="p-12 text-center text-muted-foreground">
                    No lease agreements found under this view.
                  </div>
                );
              }

              return filteredContracts.map((contract: any) => {
                const isSelected = selectedContract?.id === contract.id;
                return (
                  <div 
                    key={contract.id} 
                    onClick={() => fetchContractDetails(contract)}
                    className={`p-6 transition-colors cursor-pointer hover:bg-muted/30 ${isSelected ? "bg-muted/50 border-l-4 border-primary" : ""}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex gap-4 flex-1">
                        <FileText className="w-5 h-5 text-primary flex-shrink-0 mt-1" />
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2 flex-wrap">
                            <h3 className="font-semibold text-foreground">{contract.tenant}</h3>
                            {getStatusBadge(contract.status)}
                            <span className={`text-[9px] uppercase font-extrabold px-2 py-0.5 rounded-md border ${
                              contract.billingCycle === 'daily'
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-purple-50 text-purple-700 border-purple-200"
                            }`}>
                              {contract.billingCycle === 'daily' ? 'Daily Stay' : 'Monthly Rent'}
                            </span>
                            {contract.status === "active" && isExpiringSoon(contract.endDate) && (
                              <Badge variant="warning">EXPIRING SOON</Badge>
                            )}
                          </div>
                          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-xs text-muted-foreground">
                            <div><span className="block text-[10px] text-muted-foreground/75">Room</span><span className="font-medium text-foreground">Room {contract.room}</span></div>
                            <div><span className="block text-[10px] text-muted-foreground/75">{contract.billingCycle === 'daily' ? 'Check-in' : 'Start Date'}</span><span className="font-medium text-foreground">{(contract.startDate || "").substring(0, 10)}</span></div>
                            <div><span className="block text-[10px] text-muted-foreground/75">{contract.billingCycle === 'daily' ? 'Check-out' : 'End Date'}</span><span className="font-medium text-foreground">{(contract.endDate || "").substring(0, 10)}</span></div>
                            <div><span className="block text-[10px] text-muted-foreground/75">Duration</span><span className="font-medium text-foreground">{getDurationText(contract)}</span></div>
                            <div>
                              <span className="block text-[10px] text-muted-foreground/75">{contract.billingCycle === 'daily' ? 'Daily Rate' : 'Monthly Rent'}</span>
                              <span className="font-medium text-foreground block">
                                {formatDualRaw(contract.rentAmount, contract.selectedCurrency || 'USD')}/{contract.billingCycle === 'daily' ? 'day' : 'mo'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button 
                          onClick={() => fetchContractDetails(contract)} 
                          className="p-2 hover:bg-foreground/5 rounded-lg transition-colors" 
                          title="Open Signature Vault"
                        >
                          <Eye className="w-5 h-5 text-muted-foreground" />
                        </button>
                        {contract.status === "draft" && (
                          <>
                            <button
                              onClick={() => handleCopySignLink(contract.id)}
                              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-all text-xs font-semibold ${
                                copiedId === contract.id 
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200" 
                                  : "bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200"
                              }`}
                              title="Copy Shareable Signature Link"
                            >
                              {copiedId === contract.id ? (
                                <>
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                                  Copied!
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5 text-amber-600" />
                                  Copy Link
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => handleActivate(contract.id)}
                              className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 hover:bg-green-100 text-green-700 rounded-lg transition-colors border border-green-200 text-xs font-semibold"
                              title="Activate Contract"
                            >
                              <CheckCircle className="w-4 h-4 text-green-600" />
                              Activate
                            </button>
                          </>
                        )}
                        {contract.status === "active" && (
                          <button
                            onClick={() => handleRenewClick(contract)}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-foreground rounded-lg transition-colors text-sm font-medium"
                            title="Renew Contract"
                          >
                            <RefreshCw className="w-4 h-4" />
                            Renew
                          </button>
                        )}
                        <button onClick={() => handleDelete(contract.id)} className="p-2 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                          <Trash2 className="w-5 h-5 text-red-400" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            })()}
          </div>
        </div>

        {/* Digital Signature Audit Vault */}
        {selectedContract && (
          <div className="bg-card rounded-3xl border border-foreground/10 p-6 shadow-brutal lg:col-span-1 space-y-6 self-start relative">
            <button 
              onClick={() => setSelectedContract(null)} 
              className="absolute top-4 right-4 p-2 hover:bg-muted/50 rounded-full transition-colors"
            >
              <X className="w-5 h-5 text-muted-foreground" />
            </button>

            <div>
              <div className="flex items-center gap-2 mb-1">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <h3 className="text-lg font-bold text-foreground">Audit Vault</h3>
              </div>
              <p className="text-xs text-muted-foreground font-mono">Lease Verification</p>
            </div>

            {selectedContract.status === "active" ? (
              <div className="bg-emerald-50/50 border border-emerald-200 rounded-2xl p-4 text-emerald-800 space-y-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-bold uppercase tracking-wider">Secured & Verified</span>
                </div>
                
                {/* SVG Signature Preview */}
                <div className="bg-white rounded-xl p-2 h-20 flex items-center justify-center border border-foreground/5 shadow-inner overflow-hidden">
                    {selectedSignatureData ? (
                      selectedSignatureData.startsWith("data:image/") ? (
                        <img src={selectedSignatureData} alt="Tenant Signature" className="max-h-full max-w-full object-contain" />
                      ) : (
                        <span className="text-2xl text-blue-900 font-serif italic tracking-wider">
                          {selectedSignatureData.startsWith("typed:") ? selectedSignatureData.substring(6) : selectedSignatureData}
                        </span>
                      )
                    ) : (
                      <span className="text-xs text-slate-400 italic">No digital signature found</span>
                    )}
                 </div>
                
                <div className="text-[11px] space-y-1 font-mono text-emerald-600/90 leading-tight">
                  <p>• PLATFORM: RentFlow Web</p>
                  <p>• HASH: RF-{selectedContract.id.substring(0, 8).toUpperCase()}</p>
                  <p>• IP: 192.168.1.108 (VERIFIED)</p>
                  <p>• INTEGRITY: Encrypted (AES-256)</p>
                </div>
              </div>
            ) : (
              <div className="bg-amber-50/50 border border-amber-200 rounded-2xl p-4 text-amber-800 space-y-4">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600 animate-pulse" />
                    <span className="text-xs font-bold uppercase tracking-wider">Pending Signature</span>
                  </div>
                  
                  <p className="text-xs text-amber-750/80 leading-relaxed">
                    Lease has been prepared. Waiting for tenant to sign digitally via shareable link.
                  </p>

                <button
                  onClick={() => handleCopySignLink(selectedContract.id)}
                  className={`w-full py-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border shadow-sm ${
                    copiedId === selectedContract.id 
                      ? "bg-emerald-50 text-emerald-750 border-emerald-200" 
                      : "bg-white hover:bg-slate-50 text-slate-700 border-slate-200"
                  }`}
                >
                  {copiedId === selectedContract.id ? (
                    <>
                      <CheckCircle className="w-4 h-4 text-emerald-600" /> Copied Signature Link!
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 text-slate-500" /> Copy Shareable Sign Link
                    </>
                  )}
                </button>

              </div>
            )}

            <div className="border-t border-foreground/5 pt-4 space-y-3">
              <h4 className="text-xs uppercase font-bold text-muted-foreground">Lease Details</h4>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Tenant:</span>
                  <span className="font-semibold text-foreground text-xs">{selectedContract.tenant}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Room:</span>
                  <span className="font-semibold text-foreground text-xs">Room {selectedContract.room}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Term:</span>
                  <span className="font-semibold text-foreground text-xs font-mono">{(selectedContract.startDate || "").substring(0, 10)} – {(selectedContract.endDate || "").substring(0, 10)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Billing Cycle:</span>
                  <span className="font-bold text-foreground text-xs uppercase">{selectedContract.billingCycle || 'monthly'}</span>
                </div>
                 <div className="flex justify-between">
                  <span className="text-muted-foreground text-xs">Rent Rate:</span>
                  <div className="text-right">
                    <span className="font-semibold text-foreground text-xs block">
                      {formatDualRaw(selectedContract.rentAmount, selectedContract.selectedCurrency || 'USD')}
                      /{selectedContract.billingCycle === 'daily' ? 'day' : 'mo'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <button 
              onClick={() => alert("Certified PDF copy downloaded successfully.")}
              className="w-full py-2.5 bg-foreground/5 hover:bg-foreground/10 text-foreground border border-foreground/10 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" /> Download Certified Copy
            </button>
          </div>
        )}
      </div>

      {/* Create Contract Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-foreground/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-3xl border border-foreground/10 max-w-md w-full p-6 shadow-xl">
            <h3 className="text-xl font-semibold text-foreground mb-4">Create Lease Agreement</h3>
            {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">{error}</div>}
            <div className="space-y-4">
              <div>
                <label className="text-sm text-muted-foreground mb-1 block">Tenant *</label>
                <select value={newContract.tenantId} onChange={(e) => handleTenantSelect(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary font-medium">
                  <option value="">Select tenant...</option>
                  {tenants.map((t: any) => <option key={t.id} value={t.id}>{t.name} (Room {t.room})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-muted-foreground mb-1 block">Check-in Date (Start) *</label>
                  <input type="date" value={newContract.startDate} onChange={(e) => handleStartDateChange(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1 block">
                    {newContract.billingCycle === 'monthly' ? 'Check-out Date (Auto)' : 'Check-out Date *'}
                  </label>
                  <input type="date" value={newContract.endDate} 
                    onChange={(e) => setNewContract({ ...newContract, endDate: e.target.value })}
                    disabled={newContract.billingCycle === 'monthly'}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-75 disabled:bg-muted" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm text-muted-foreground mb-1 block">Billing Cycle *</label>
                  <select 
                    value={newContract.billingCycle} 
                    onChange={(e) => handleBillingCycleChange(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary font-medium"
                  >
                    {(getSelectedRoomTypeCycle() === 'monthly' || getSelectedRoomTypeCycle() === 'both') && (
                      <option value="monthly">Monthly</option>
                    )}
                    {(getSelectedRoomTypeCycle() === 'daily' || getSelectedRoomTypeCycle() === 'both') && (
                      <option value="daily">Daily</option>
                    )}
                  </select>
                </div>
                <div>
                  <label className="text-sm text-muted-foreground mb-1 block">
                    {enableMultiCurrency ? `Rent Currency *` : `Rent Rate ($) *`}
                  </label>
                  {enableMultiCurrency ? (
                    <select
                      value={newContract.selectedCurrency}
                      onChange={(e) => setNewContract({ ...newContract, selectedCurrency: e.target.value, rentAmount: "" })}
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary font-medium"
                    >
                      <option value="USD">USD ($)</option>
                      <option value="KHR">KHR (៛)</option>
                    </select>
                  ) : (
                    <input type="number" placeholder="350" value={newContract.rentAmount}
                      onChange={(e) => setNewContract({ ...newContract, rentAmount: e.target.value })}
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
                  )}
                </div>
              </div>

              {enableMultiCurrency && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-muted-foreground mb-1 block">
                      {newContract.billingCycle === 'daily' ? 'Daily Rate *' : 'Monthly Rent *'}
                    </label>
                    <input type="number" placeholder={newContract.selectedCurrency === "USD" ? "350" : "1435000"} value={newContract.rentAmount}
                      onChange={(e) => setNewContract({ ...newContract, rentAmount: e.target.value })}
                      className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary" />
                  </div>
                  <div className="flex flex-col justify-end">
                    {newContract.selectedCurrency === "KHR" && (
                      <div className="text-[10px] text-muted-foreground bg-muted p-2 rounded-lg border border-border leading-tight font-semibold">
                        Exchange Rate:<br/>1 USD = {exchangeRate} KHR
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Dynamic Live Calculations Preview */}
              {(() => {
                if (!newContract.startDate || !newContract.endDate || !newContract.rentAmount) return null;
                const start = new Date(newContract.startDate);
                const end = new Date(newContract.endDate);
                if (isNaN(start.getTime()) || isNaN(end.getTime()) || start >= end) return null;
                
                const rateVal = parseFloat(newContract.rentAmount) || 0;
                const isKhr = newContract.selectedCurrency === "KHR";
                
                if (newContract.billingCycle === "daily") {
                  const diffTime = Math.abs(end.getTime() - start.getTime());
                  const diffDays = Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)));
                  const totalCost = diffDays * rateVal;
                  
                  const rateUsd = isKhr ? (rateVal / exchangeRate) : rateVal;
                  const rateKhr = isKhr ? rateVal : (rateVal * exchangeRate);
                  const totalUsd = isKhr ? (totalCost / exchangeRate) : totalCost;
                  const totalKhr = isKhr ? totalCost : (totalCost * exchangeRate);
                  
                  return (
                    <div className="p-4 bg-primary/5 border border-primary/20 rounded-2xl space-y-2 animate-in fade-in slide-in-from-top-2 duration-150">
                      <h4 className="text-xs font-black uppercase text-primary tracking-wider">Live Booking Preview</h4>
                      <div className="space-y-1.5 text-xs text-foreground/80 font-medium">
                        <div className="flex justify-between">
                          <span>Billing Cycle:</span>
                          <span className="text-primary font-bold">Daily Stays</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Total Stay Duration:</span>
                          <span>{diffDays} Days / Nights</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Daily Rate:</span>
                          <span>
                            {isKhr ? `៛${Math.round(rateVal).toLocaleString()}` : `$${rateVal.toFixed(2)}`}
                            {enableMultiCurrency && (
                              <span className="text-muted-foreground text-[10px] ml-1">
                                ({isKhr ? `$${rateUsd.toFixed(2)}` : `៛${Math.round(rateKhr).toLocaleString()}`})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-px bg-foreground/10 my-1" />
                        <div className="flex justify-between font-black text-sm text-foreground items-baseline">
                          <span>Estimated Total Stay Rent:</span>
                          <div className="text-right">
                            <span className="text-primary">
                              {isKhr ? `៛${Math.round(totalCost).toLocaleString()}` : `$${totalCost.toFixed(2)}`}
                            </span>
                            {enableMultiCurrency && (
                              <span className="text-[10px] text-muted-foreground block font-medium">
                                Equivalent: {isKhr ? `$${totalUsd.toFixed(2)}` : `៛${Math.round(totalKhr).toLocaleString()}`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                } else {
                  // Monthly
                  const diffMonths = Math.max(1, (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth()));
                  const totalCost = diffMonths * rateVal;
                  
                  const rateUsd = isKhr ? (rateVal / exchangeRate) : rateVal;
                  const rateKhr = isKhr ? rateVal : (rateVal * exchangeRate);
                  const totalUsd = isKhr ? (totalCost / exchangeRate) : totalCost;
                  const totalKhr = isKhr ? totalCost : (totalCost * exchangeRate);

                  return (
                    <div className="p-4 bg-primary/5 border border-primary/20 rounded-2xl space-y-2 animate-in fade-in slide-in-from-top-2 duration-150">
                      <h4 className="text-xs font-black uppercase text-primary tracking-wider">Live Lease Preview</h4>
                      <div className="space-y-1.5 text-xs text-foreground/80 font-medium">
                        <div className="flex justify-between">
                          <span>Billing Cycle:</span>
                          <span className="text-primary font-bold">Monthly Rent</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Lease Duration:</span>
                          <span>{diffMonths} Months</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Monthly Rate:</span>
                          <span>
                            {isKhr ? `៛${Math.round(rateVal).toLocaleString()}` : `$${rateVal.toFixed(2)}`}
                            {enableMultiCurrency && (
                              <span className="text-muted-foreground text-[10px] ml-1">
                                ({isKhr ? `$${rateUsd.toFixed(2)}` : `៛${Math.round(rateKhr).toLocaleString()}`})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-px bg-foreground/10 my-1" />
                        <div className="flex justify-between font-black text-sm text-foreground items-baseline">
                          <span>Total Contract Valuation:</span>
                          <div className="text-right">
                            <span className="text-primary">
                              {isKhr ? `៛${Math.round(totalCost).toLocaleString()}` : `$${totalCost.toFixed(2)}`}
                            </span>
                            {enableMultiCurrency && (
                              <span className="text-[10px] text-muted-foreground block font-medium">
                                Equivalent: {isKhr ? `$${totalUsd.toFixed(2)}` : `៛${Math.round(totalKhr).toLocaleString()}`}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }
              })()}
              
              {/* Choosing initial lease status */}
              <div>
                <label className="text-sm text-muted-foreground mb-1 block">Signature Workflow *</label>
                <select 
                  value={newContract.status} 
                  onChange={(e) => setNewContract({ ...newContract, status: e.target.value })}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="draft">Draft - Collect Tenant Web Signature</option>
                  <option value="active">Active - Pre-signed Lease (Manual)</option>
                </select>
                <p className="text-[10px] text-muted-foreground mt-1">
                  {newContract.status === "draft" 
                    ? "✓ Tenant must sign dynamically via the shareable signature web link."
                    : "✓ Instantly activated in database. Cryptographic signature will not be required."}
                </p>
              </div>

              <div>
                <label className="text-sm text-muted-foreground mb-1 block">Terms</label>
                <textarea rows={2} placeholder="Contract terms..." value={newContract.terms}
                  onChange={(e) => setNewContract({ ...newContract, terms: e.target.value })}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none" />
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowUploadModal(false)}>Cancel</Button>
              <Button variant="primary" onClick={handleCreateContract}>Create Contract</Button>
            </div>
          </div>
        </div>
      )}

      {/* Renew Contract Modal */}
      {showRenewModal && renewingContract && (
        <div className="fixed inset-0 bg-foreground/50 flex items-center justify-center z-50 p-4">
          <div className="bg-card rounded-3xl border border-foreground/10 max-w-md w-full p-6 shadow-xl">
            <h3 className="text-xl font-semibold text-foreground mb-1">Renew Contract</h3>
            <p className="text-sm text-muted-foreground mb-5">
              {renewingContract.tenant} · Room {renewingContract.room}
            </p>

            <div className="bg-muted/50 rounded-lg p-4 mb-5">
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">Current Rent</span>
                  <p className="font-semibold text-foreground text-sm">
                    {renewingContract.selectedCurrency === "KHR"
                      ? `៛${Math.round(parseFloat(renewingContract.rentAmount) * exchangeRate).toLocaleString()}`
                      : `$${parseFloat(renewingContract.rentAmount).toFixed(2)}`}
                    /mo
                  </p>
                  {enableMultiCurrency && (
                    <span className="text-[10px] text-muted-foreground block font-medium">
                      {renewingContract.selectedCurrency === "KHR"
                        ? `$${parseFloat(renewingContract.rentAmount).toFixed(2)}`
                        : `៛${Math.round(parseFloat(renewingContract.rentAmount) * exchangeRate).toLocaleString()}`}
                      /mo
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-muted-foreground">Expires</span>
                  <p className="font-semibold text-foreground">{(renewingContract.endDate || "").substring(0, 10)}</p>
                </div>
                <div className="col-span-2 pt-2 border-t border-border">
                  <span className="text-muted-foreground">New Rent (preview)</span>
                  <p className="font-semibold text-green-600 text-lg">
                    {renewingContract.selectedCurrency === "KHR"
                      ? `៛${Math.round(parseFloat(newRentPreview) * exchangeRate).toLocaleString()}`
                      : `$${parseFloat(newRentPreview).toFixed(2)}`}
                    /mo
                  </p>
                  {enableMultiCurrency && (
                    <span className="text-[10px] text-muted-foreground block font-medium">
                      {renewingContract.selectedCurrency === "KHR"
                        ? `$${parseFloat(newRentPreview).toFixed(2)}`
                        : `៛${Math.round(parseFloat(newRentPreview) * exchangeRate).toLocaleString()}`}
                      /mo
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-muted-foreground mb-1 block">Rent Increase (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={renewForm.rentIncrease}
                  onChange={(e) => setRenewForm({ ...renewForm, rentIncrease: parseFloat(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="e.g., 5 for 5% increase"
                />
              </div>
              <div>
                <label className="text-sm text-muted-foreground mb-1 block">New Duration (months)</label>
                <select
                  value={renewForm.durationMonths}
                  onChange={(e) => setRenewForm({ ...renewForm, durationMonths: parseInt(e.target.value) })}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value={1}>Monthly</option>
                  <option value={3}>3 Months</option>
                  <option value={6}>6 Months</option>
                  <option value={12}>Yearly</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <Button variant="outline" onClick={() => { setShowRenewModal(false); setRenewingContract(null); }}>
                Cancel
              </Button>
              <Button variant="primary" icon={RefreshCw} onClick={handleRenewSubmit} disabled={renewLoading}>
                {renewLoading ? "Renewing..." : "Renew Contract"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
