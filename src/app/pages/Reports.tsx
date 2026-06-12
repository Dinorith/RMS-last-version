import { useState, useEffect } from "react";
import { 
  FileText, 
  Download, 
  Database, 
  DollarSign, 
  TrendingUp, 
  BarChart3, 
  PieChart, 
  Printer, 
  Calendar, 
  ArrowUpRight, 
  Activity, 
  CheckCircle2, 
  Users2, 
  Home, 
  Wrench, 
  Settings, 
  Loader2,
  FileSpreadsheet
} from "lucide-react";
import { api } from "../lib/api";
import { Badge } from "../components/Badge";
import { useCurrency } from "../contexts/CurrencyContext";

const COLORS = ["#6366f1", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#ec4899"];

export function Reports() {
  const { format, formatDual, enableMultiCurrency, displayCurrency, exchangeRate } = useCurrency();
  // Navigation & Tab states
  const [activeTab, setActiveTab] = useState<"overview" | "generator">("overview");
  
  // Dashboard overall financial summary states
  const [summaryData, setSummaryData] = useState<any>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);

  // Dynamic Report Generator states
  const [reportType, setReportType] = useState<"income" | "expenses" | "profit-loss" | "occupancy" | "tenants">("income");
  const [reportMonth, setReportMonth] = useState<string>("");
  const [generatedReport, setGeneratedReport] = useState<any>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  // Backup loading state
  const [backupLoading, setBackupLoading] = useState(false);

  // Generate 12 months select list (e.g. "June 2026")
  const getMonthsList = () => {
    const list = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      list.push(d.toLocaleDateString("en-US", { month: "long", year: "numeric" }));
    }
    return list;
  };
  const months = getMonthsList();

  // Load overall summary data on mount
  useEffect(() => {
    // Set default month in generator to current month
    if (months.length > 0 && !reportMonth) {
      setReportMonth(months[0]);
    }
    
    const fetchSummary = async () => {
      try {
        const res = await api.getFinancialSummary();
        setSummaryData(res.data);
      } catch (err) {
        console.error("Failed to load reports summary:", err);
      } finally {
        setSummaryLoading(false);
      }
    };
    fetchSummary();
  }, []);

  // Generate dynamic report action
  const handleGenerateReport = async () => {
    setReportLoading(true);
    setReportError(null);
    setGeneratedReport(null);

    try {
      let res;
      if (reportType === "income") {
        res = await api.getIncomeReport({ month: reportMonth });
      } else if (reportType === "expenses") {
        res = await api.getExpenseReport({ month: reportMonth });
      } else if (reportType === "profit-loss") {
        res = await api.getProfitLossReport({ month: reportMonth });
      } else if (reportType === "occupancy") {
        res = await api.getOccupancyReport();
      } else if (reportType === "tenants") {
        res = await api.getTenantSummary();
      }

      if (res && res.data) {
        setGeneratedReport(res.data);
      } else {
        throw new Error("Invalid API response format");
      }
    } catch (err: any) {
      console.error("Failed to generate report:", err);
      setReportError(err.message || "An error occurred while generating the report. Please try again.");
    } finally {
      setReportLoading(false);
    }
  };

  // Trigger default generation when shifting tabs or changing reports
  useEffect(() => {
    if (activeTab === "generator") {
      handleGenerateReport();
    }
  }, [activeTab, reportType, reportMonth, exchangeRate]);

  // Export financial summary to CSV
  const exportSummaryCSV = () => {
    if (!summaryData?.monthlySummary) return;
    const headers = "Month,Total Income,Paid,Unpaid,Collection Rate\n";
    const rows = summaryData.monthlySummary
      .map((m: any) => `${m.month},${parseFloat(m.totalIncome || 0).toFixed(2)},${parseFloat(m.paid || 0).toFixed(2)},${parseFloat(m.unpaid || 0).toFixed(2)},${m.collectionRate}%`)
      .join("\n");
    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `financial-summary-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Full backup handler
  const handleFullBackup = async () => {
    setBackupLoading(true);
    try {
      // Fetch comprehensive records in parallel for backup archive
      const [income, expenses, occupancy, tenants] = await Promise.all([
        api.getFinancialSummary(),
        api.getExpenses({ limit: "200" }),
        api.getRooms({ limit: "200" }),
        api.getTenants({ limit: "200" }),
      ]);

      const backupObj = {
        version: "1.0.0",
        timestamp: new Date().toISOString(),
        financialSummary: income.data || null,
        expenses: expenses.data || [],
        rooms: occupancy.data || [],
        tenants: tenants.data || [],
      };

      const blob = new Blob([JSON.stringify(backupObj, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rentflow-full-backup-${new Date().toISOString().split("T")[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert("Failed to generate complete backup. Check connection.");
    } finally {
      setBackupLoading(false);
    }
  };

  // Export dynamic report to CSV
  const exportGeneratedCSV = () => {
    if (!generatedReport) return;
    
    let headers = "";
    let rows = "";
    let filename = `report-${reportType}`;

    if (reportType === "income") {
      filename = `income-report-${generatedReport.month || "all"}`;
      headers = "Room,Rent,Utility,Late Fee,Total,Status\n";
      rows = (generatedReport.breakdown || [])
        .map((b: any) => `${b.room},${b.rent},${b.utility},${b.lateFee},${b.total},${b.status}`)
        .join("\n");
    } else if (reportType === "expenses") {
      filename = `expenses-report-${generatedReport.month || "all"}`;
      headers = "Category,Total Expenses,Transaction Count\n";
      rows = (generatedReport.byCategory || [])
        .map((c: any) => `"${c.category}",${c.total},${c.count}`)
        .join("\n");
    } else if (reportType === "profit-loss") {
      filename = `profit-loss-statement-${generatedReport.month || "all"}`;
      headers = "Ledger Description,Value\n";
      rows = [
        `Total Operating Revenue,${generatedReport.totalIncome}`,
        `Total Operating Expenses,${generatedReport.totalExpenses}`,
        `Net Operating Income (Profit),${generatedReport.netProfit}`,
        `Net Profit Margin,${generatedReport.profitMargin}%`
      ].join("\n");
    } else if (reportType === "occupancy") {
      filename = `occupancy-report-${new Date().toISOString().split("T")[0]}`;
      headers = "Status Property,Value\n";
      rows = [
        `Total Rooms,${generatedReport.totalRooms}`,
        `Occupied Rooms,${generatedReport.occupied}`,
        `Vacant Rooms,${generatedReport.vacant}`,
        `Maintenance Rooms,${generatedReport.maintenance}`,
        `Occupancy Rate,${generatedReport.occupancyRate}%`
      ].join("\n");
    } else if (reportType === "tenants") {
      filename = `tenants-summary-${new Date().toISOString().split("T")[0]}`;
      headers = "Tenant ID,Name,Room Number,Move-In Date,Status\n";
      rows = (generatedReport.recentTenants || [])
        .map((t: any) => `${t.id},"${t.name}",${t.room || "N/A"},${t.moveInDate},${t.status}`)
        .join("\n");
    }

    const blob = new Blob([headers + rows], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename.replace(/\s+/g, "_").toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Stylesheet injection for native print formatting */}
      <style>{`
        @media print {
          body {
            background: white !important;
            color: black !important;
          }
          /* Hide sidebar, dashboard header, print button, tabs, filters */
          aside, 
          header, 
          .no-print, 
          .tabs-container, 
          .filters-card,
          .page-header-container,
          .backup-box {
            display: none !important;
          }
          /* Expand and center print page */
          .print-sheet {
            border: none !important;
            box-shadow: none !important;
            background: white !important;
            color: black !important;
            width: 100% !important;
            max-width: 100% !important;
            margin: 0 !important;
            padding: 20px !important;
            position: absolute;
            left: 0;
            top: 0;
          }
          .print-header {
            margin-bottom: 2rem !important;
          }
        }
      `}</style>

      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 page-header-container">
        <div>
          <h1 className="text-3xl font-semibold text-foreground">Financial & Operations Reports</h1>
          <p className="text-muted-foreground mt-1">Generate dynamic statements, check stats, and download CSV reports.</p>
        </div>
        
        {/* Tab Controls */}
        <div className="flex bg-muted/65 p-1 rounded-2xl border border-foreground/5 shadow-inner no-print w-fit">
          <button
            onClick={() => setActiveTab("overview")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
              activeTab === "overview"
                ? "bg-card text-foreground shadow-brutal-sm scale-102"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Activity className="w-4.5 h-4.5" />
            Overview & Analytics
          </button>
          <button
            onClick={() => setActiveTab("generator")}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 cursor-pointer ${
              activeTab === "generator"
                ? "bg-card text-foreground shadow-brutal-sm scale-102"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BarChart3 className="w-4.5 h-4.5" />
            Dynamic Report Generator
          </button>
        </div>
      </div>

      {/* -------------------------------------------------------------
          TAB 1: OVERVIEW & ANALYTICS
          ------------------------------------------------------------- */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {summaryLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="h-10 w-10 text-primary animate-spin" />
            </div>
          ) : !summaryData ? (
            <div className="bg-card rounded-3xl p-8 border border-foreground/10 text-center text-muted-foreground shadow-brutal">
              Failed to load reports overview. Ensure backend is running.
            </div>
          ) : (
            <>
              {/* Premium Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal hover:shadow-md transition-all relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full -mr-8 -mt-8 group-hover:scale-125 transition-transform" />
                  <p className="text-sm text-muted-foreground mb-1">Year to Date Revenue</p>
x                  <p className="text-3xl font-bold text-foreground">{formatDual(summaryData.ytdRevenue || 0)}</p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <TrendingUp className="w-3.5 h-3.5 text-green-600" />
                    <span className="text-xs text-green-600 font-semibold">Net Income: {formatDual(summaryData.netProfit || 0)}</span>
                  </div>
                </div>

                <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal hover:shadow-md transition-all relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full -mr-8 -mt-8 group-hover:scale-125 transition-transform" />
                  <p className="text-sm text-muted-foreground mb-1">This Month Target</p>
                  <p className="text-3xl font-bold text-foreground">{formatDual(summaryData.thisMonthIncome || 0)}</p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <DollarSign className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs text-muted-foreground font-medium">Billed payments summary</span>
                  </div>
                </div>

                <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal hover:shadow-md transition-all relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full -mr-8 -mt-8 group-hover:scale-125 transition-transform" />
                  <p className="text-sm text-muted-foreground mb-1">Collection Performance</p>
                  <p className="text-3xl font-bold text-foreground">{summaryData.collectionRate}%</p>
                  <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden mt-3.5">
                    <div className="bg-amber-500 h-full rounded-full" style={{ width: `${summaryData.collectionRate}%` }} />
                  </div>
                </div>

                <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal hover:shadow-md transition-all relative overflow-hidden group">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-purple-500/5 rounded-full -mr-8 -mt-8 group-hover:scale-125 transition-transform" />
                  <p className="text-sm text-muted-foreground mb-1">Current Occupancy</p>
                  <p className="text-3xl font-bold text-foreground">{summaryData.occupancyRate}%</p>
                  <div className="w-full bg-muted h-1.5 rounded-full overflow-hidden mt-3.5">
                    <div className="bg-purple-500 h-full rounded-full" style={{ width: `${summaryData.occupancyRate}%` }} />
                  </div>
                </div>
              </div>

              {/* Fast Download Panel */}
              <div className="bg-gradient-to-r from-indigo-900 to-indigo-950 text-white rounded-3xl p-6 shadow-brutal border border-indigo-950 flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-white/10 rounded-2xl border border-white/10">
                    <Download className="w-7 h-7 text-indigo-200" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold tracking-tight">Export Current Summary</h2>
                    <p className="text-indigo-200/80 text-sm">Download the 6-month transaction and collections dataset in CSV layout.</p>
                  </div>
                </div>
                <button
                  onClick={exportSummaryCSV}
                  className="flex items-center justify-center gap-2 px-6 py-3 bg-white hover:bg-indigo-50 text-indigo-950 rounded-2xl font-bold transition-all shadow-md active:scale-98 cursor-pointer w-full md:w-auto"
                >
                  <FileText className="w-4.5 h-4.5" />
                  Export Summary CSV
                </button>
              </div>

              {/* Monthly Income Summary Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Monthly Income Table */}
                <div className="bg-card rounded-3xl border border-foreground/10 shadow-brutal lg:col-span-2 overflow-hidden flex flex-col">
                  <div className="p-6 border-b border-foreground/10 bg-card/50 flex justify-between items-center flex-wrap gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <BarChart3 className="w-5 h-5 text-indigo-500" />
                        <h2 className="text-xl font-semibold text-foreground">Monthly Ledger Summary</h2>
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">Overview of the last 6 months transaction metrics</p>
                    </div>
                  </div>
                  
                  <div className="overflow-x-auto flex-1">
                    <table className="w-full border-collapse">
                      <thead className="bg-muted/40">
                        <tr>
                          <th className="px-6 py-4 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider border-b border-foreground/5">Month</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider border-b border-foreground/5">Total Income</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider border-b border-foreground/5">Collected (Paid)</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider border-b border-foreground/5">Unpaid</th>
                          <th className="px-6 py-4 text-left text-xs font-bold text-muted-foreground uppercase tracking-wider border-b border-foreground/5">Rate %</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-foreground/5 bg-card">
                        {summaryData.monthlySummary?.map((month: any, idx: number) => (
                          <tr key={idx} className="hover:bg-muted/20 transition-colors">
                            <td className="px-6 py-4.5 whitespace-nowrap text-sm font-semibold text-foreground">{month.month}</td>
                            <td className="px-6 py-4.5 whitespace-nowrap text-sm text-foreground">{formatDual(month.totalIncome || 0)}</td>
                            <td className="px-6 py-4.5 whitespace-nowrap text-sm text-emerald-600 font-medium">{formatDual(month.paid || 0)}</td>
                            <td className="px-6 py-4.5 whitespace-nowrap text-sm text-red-500 font-medium">{formatDual(month.unpaid || 0)}</td>
                            <td className="px-6 py-4.5 whitespace-nowrap">
                              <div className="flex items-center gap-3">
                                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden max-w-[100px]">
                                  <div
                                    className="h-full rounded-full transition-all duration-500"
                                    style={{
                                      width: `${month.collectionRate}%`,
                                      backgroundColor: month.collectionRate >= 90 ? '#10b981' : month.collectionRate >= 70 ? '#3b82f6' : '#f59e0b',
                                    }}
                                  />
                                </div>
                                <span className="text-sm font-bold text-foreground w-8 text-right">{month.collectionRate}%</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Distributions */}
                <div className="space-y-6 lg:col-span-1">
                  {/* Payment Methods */}
                  <div className="bg-card rounded-3xl border border-foreground/10 shadow-brutal p-6 flex flex-col">
                    <div className="flex items-center gap-2 pb-4 border-b border-foreground/5 mb-4">
                      <DollarSign className="w-5 h-5 text-indigo-500" />
                      <h3 className="text-lg font-semibold text-foreground">Payment Channels</h3>
                    </div>
                    <div className="space-y-4 flex-1">
                      {summaryData.paymentMethods?.length > 0 ? (
                        summaryData.paymentMethods.map((method: any, idx: number) => (
                          <div key={idx} className="space-y-1">
                            <div className="flex justify-between items-center text-xs font-semibold">
                              <span className="text-foreground flex items-center gap-2">
                                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                                {method.method}
                              </span>
                              <span className="text-muted-foreground">{method.percentage}%</span>
                            </div>
                            <div className="w-full bg-muted h-2 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${method.percentage}%`,
                                  backgroundColor: COLORS[idx % COLORS.length]
                                }}
                              />
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="text-sm text-muted-foreground py-6 text-center">No payment distributions data.</div>
                      )}
                    </div>
                  </div>

                  {/* Room Type Distribution */}
                  <div className="bg-card rounded-3xl border border-foreground/10 shadow-brutal p-6 flex flex-col">
                    <div className="flex items-center gap-2 pb-4 border-b border-foreground/5 mb-4">
                      <PieChart className="w-5 h-5 text-emerald-500" />
                      <h3 className="text-lg font-semibold text-foreground">Room Configurations</h3>
                    </div>
                    <div className="space-y-3.5 flex-1">
                      {summaryData.roomTypes?.length > 0 ? (
                        summaryData.roomTypes.map((type: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center">
                            <span className="text-sm text-foreground font-medium flex items-center gap-2">
                              <span className="w-2 h-2 rounded-sm" style={{ backgroundColor: COLORS[(idx + 2) % COLORS.length] }} />
                              {type.type}
                            </span>
                            <span className="text-xs font-bold bg-muted px-2.5 py-1 rounded-lg border border-foreground/5 text-muted-foreground">
                              {type.count} rooms
                            </span>
                          </div>
                        ))
                      ) : (
                        <div className="text-sm text-muted-foreground py-6 text-center">No room configuration logs.</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Complete System Backup Card */}
              <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal flex flex-col md:flex-row md:items-center justify-between gap-5 backup-box">
                <div className="flex items-start gap-4">
                  <div className="p-3.5 bg-primary/10 rounded-2xl flex items-center justify-center border border-primary/20 shrink-0">
                    <Database className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-foreground">Complete Database Backup</h3>
                    <p className="text-sm text-muted-foreground mt-0.5 max-w-2xl">
                      Generate a unified snapshot of all tenant rosters, utility histories, billing items, and ledger balances. Keep this archive secure for regulatory compliance.
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleFullBackup}
                  disabled={backupLoading}
                  className="flex items-center justify-center gap-2 px-5 py-3 bg-primary text-primary-foreground rounded-2xl font-bold hover:bg-primary/95 transition-all shadow-md active:scale-98 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {backupLoading ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                      Backing Up...
                    </>
                  ) : (
                    <>
                      <Database className="w-4.5 h-4.5" />
                      Backup All Data
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* -------------------------------------------------------------
          TAB 2: DYNAMIC REPORT GENERATOR
          ------------------------------------------------------------- */}
      {activeTab === "generator" && (
        <div className="space-y-6">
          
          {/* Filters Selection Card */}
          <div className="bg-card rounded-3xl p-6 border border-foreground/10 shadow-brutal filters-card no-print">
            <h2 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
              <Settings className="w-4.5 h-4.5 text-indigo-500" />
              Configure Custom Parameters
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-end">
              
              {/* Report Type selector */}
              <div className="md:col-span-5">
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Report Document Type</label>
                <select
                  value={reportType}
                  onChange={(e) => setReportType(e.target.value as any)}
                  className="w-full px-4 py-3 border border-foreground/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary bg-background text-foreground text-sm font-semibold transition-shadow cursor-pointer"
                >
                  <option value="income">Income Report (Breakdown per room)</option>
                  <option value="expenses">Expense Report (Category breakdown)</option>
                  <option value="profit-loss">Profit & Loss (P&L Ledger Statement)</option>
                  <option value="occupancy">Occupancy & Inventory Status</option>
                  <option value="tenants">Tenant Directory & Status Summary</option>
                </select>
              </div>

              {/* Month selector - only enabled for monthly parameters */}
              <div className="md:col-span-4">
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                  Target Billing Period
                </label>
                <select
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                  disabled={reportType === "occupancy" || reportType === "tenants"}
                  className="w-full px-4 py-3 border border-foreground/10 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary bg-background text-foreground text-sm font-semibold transition-shadow cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {months.map((m, idx) => (
                    <option key={idx} value={m}>{m}</option>
                  ))}
                </select>
              </div>

              {/* Generate Trigger */}
              <div className="md:col-span-3">
                <button
                  onClick={handleGenerateReport}
                  disabled={reportLoading}
                  className="w-full flex items-center justify-center gap-2 px-5 py-3.5 bg-primary text-primary-foreground font-bold rounded-2xl hover:bg-primary/95 transition-all shadow-md active:scale-98 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {reportLoading ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Activity className="w-4.5 h-4.5" />
                      Generate Report
                    </>
                  )}
                </button>
              </div>

            </div>
          </div>

          {/* Dynamic Document Sheet Display */}
          {reportLoading ? (
            <div className="bg-card rounded-3xl border border-foreground/10 p-12 shadow-brutal flex flex-col items-center justify-center space-y-4">
              <Loader2 className="h-10 w-10 text-primary animate-spin" />
              <p className="text-sm font-medium text-muted-foreground">Compiling ledger statistics and compiling report tables...</p>
            </div>
          ) : reportError ? (
            <div className="bg-red-50 border border-red-200 text-red-800 rounded-3xl p-6 shadow-md text-center">
              <h3 className="font-bold text-lg mb-1">Failed to Compile Report</h3>
              <p className="text-sm mb-4">{reportError}</p>
              <button 
                onClick={handleGenerateReport} 
                className="px-4 py-2 bg-red-800 text-white rounded-xl text-xs font-semibold hover:bg-red-900 transition-colors"
              >
                Retry Request
              </button>
            </div>
          ) : !generatedReport ? (
            <div className="bg-card rounded-3xl border border-foreground/10 p-16 shadow-brutal text-center flex flex-col items-center justify-center">
              <FileText className="w-16 h-16 text-muted-foreground/40 mb-4" />
              <h3 className="text-xl font-bold text-foreground">No Generated Report Active</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-sm">Configure the parameters in the panel above and click Generate to build the ledger sheet.</p>
            </div>
          ) : (
            <div className="space-y-6">
              
              {/* Output Actions Bar */}
              <div className="flex items-center justify-end gap-3 no-print">
                <button
                  onClick={exportGeneratedCSV}
                  className="flex items-center gap-2 px-4 py-2.5 bg-card hover:bg-muted text-foreground border border-foreground/10 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-97 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                  Export to CSV
                </button>
                <button
                  onClick={handlePrint}
                  className="flex items-center gap-2 px-4 py-2.5 bg-card hover:bg-muted text-foreground border border-foreground/10 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-97 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-indigo-500" />
                  Print Report (PDF)
                </button>
              </div>

              {/* The Actual Report sheet (Print-optimized container) */}
              <div className="bg-card border border-foreground/10 rounded-3xl shadow-brutal p-8 md:p-12 print-sheet relative overflow-hidden">
                {/* Visual Accent */}
                <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-primary to-emerald-500" />
                
                {/* Document Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 pb-6 border-b border-foreground/10 print-header">
                  <div>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="w-6 h-6 rounded-lg bg-indigo-600 flex items-center justify-center">
                        <span className="w-2.5 h-2.5 rounded-sm bg-white" />
                      </span>
                      <span className="text-lg font-bold tracking-tight text-foreground">RentFlow System</span>
                    </div>
                    <p className="text-xs text-muted-foreground">Property Ledger & Operations Auditor</p>
                  </div>
                  
                  <div className="text-left md:text-right">
                    <h2 className="text-lg font-extrabold uppercase tracking-wider text-foreground">
                      {reportType === "income" && "Monthly Income Audit"}
                      {reportType === "expenses" && "Monthly Expense Statement"}
                      {reportType === "profit-loss" && "Profit & Loss Ledger"}
                      {reportType === "occupancy" && "Occupancy & Inventory Audit"}
                      {reportType === "tenants" && "Tenant Operations Directory"}
                    </h2>
                    <p className="text-sm font-semibold text-primary mt-0.5">
                      {reportType === "occupancy" || reportType === "tenants" ? "Real-Time Directory" : `Period: ${generatedReport.month}`}
                    </p>
                    <p className="text-3xs text-muted-foreground mt-1">Generated: {new Date().toLocaleString()}</p>
                  </div>
                </div>

                {/* -------------------------------------------
                    REPORT LAYOUT: INCOME
                    ------------------------------------------- */}
                {reportType === "income" && (
                  <div className="mt-8 space-y-8">
                    {/* Header Widgets */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      <div className="p-5 rounded-2xl bg-muted/40 border border-foreground/5">
                        <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider mb-1">Total Target Revenue</p>
                        <p className="text-2xl font-bold text-foreground">{formatDual(generatedReport.totalIncome || 0)}</p>
                      </div>
                      <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200">
                        <p className="text-xs text-emerald-800 font-bold uppercase tracking-wider mb-1">Total Paid (Collected)</p>
                        <p className="text-2xl font-bold text-emerald-700">{formatDual(generatedReport.paidAmount || 0)}</p>
                      </div>
                      <div className="p-5 rounded-2xl bg-red-50/50 border border-red-200">
                        <p className="text-xs text-red-800 font-bold uppercase tracking-wider mb-1">Pending Balance</p>
                        <p className="text-2xl font-bold text-red-600">{formatDual(generatedReport.pendingAmount || 0)}</p>
                      </div>
                    </div>

                    {/* Breakdown table */}
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Breakdown per Occupied Room</h3>
                      <div className="overflow-x-auto rounded-2xl border border-foreground/5">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/50">
                            <tr>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Room</th>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Rent Billed</th>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Utilities</th>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Late Fees</th>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Total Due</th>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-foreground/5 bg-card">
                            {(generatedReport.breakdown || []).length > 0 ? (
                              generatedReport.breakdown.map((row: any, idx: number) => (
                                <tr key={idx} className="hover:bg-muted/10">
                                  <td className="px-5 py-3.5 font-bold text-foreground">Room {row.room}</td>
                                  <td className="px-5 py-3.5 text-muted-foreground">{formatDual(row.rent || 0)}</td>
                                  <td className="px-5 py-3.5 text-muted-foreground">{formatDual(row.utility || 0)}</td>
                                  <td className="px-5 py-3.5 text-muted-foreground">{formatDual(row.lateFee || 0)}</td>
                                  <td className="px-5 py-3.5 font-bold text-foreground">{formatDual(row.total || 0)}</td>
                                  <td className="px-5 py-3.5">
                                    <Badge variant={row.status === "paid" ? "success" : row.status === "overdue" ? "danger" : "warning"}>
                                      {row.status?.toUpperCase()}
                                    </Badge>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={6} className="px-5 py-8 text-center text-muted-foreground">No income statements recorded for this billing cycle.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* -------------------------------------------
                    REPORT LAYOUT: EXPENSES
                    ------------------------------------------- */}
                {reportType === "expenses" && (
                  <div className="mt-8 space-y-8">
                    {/* Header Widget */}
                    <div className="p-6 rounded-2xl bg-muted/40 border border-foreground/5 max-w-sm">
                      <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider mb-1">Total Capital Expenses</p>
                      <p className="text-3xl font-extrabold text-foreground">{formatDual(generatedReport.totalExpenses || 0)}</p>
                    </div>

                    {/* Category List */}
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Expenses Classified by Category</h3>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {/* Table */}
                        <div className="overflow-x-auto rounded-2xl border border-foreground/5">
                          <table className="w-full text-sm">
                            <thead className="bg-muted/50">
                              <tr>
                                <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Expense Category</th>
                                <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Transactions</th>
                                <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Total Capital Outlay</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-foreground/5 bg-card">
                              {(generatedReport.byCategory || []).length > 0 ? (
                                generatedReport.byCategory.map((cat: any, idx: number) => (
                                  <tr key={idx} className="hover:bg-muted/10">
                                    <td className="px-5 py-3.5 font-semibold text-foreground">{cat.category}</td>
                                    <td className="px-5 py-3.5 text-muted-foreground">{cat.count} payments</td>
                                    <td className="px-5 py-3.5 font-bold text-foreground">{formatDual(cat.total || 0)}</td>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <td colSpan={3} className="px-5 py-8 text-center text-muted-foreground">No business expense items logs matching this date query.</td>
                                </tr>
                              )}
                            </tbody>
                          </table>
                        </div>

                        {/* Custom Micro Chart */}
                        <div className="bg-muted/20 border border-foreground/5 rounded-2xl p-6 flex flex-col justify-center space-y-4">
                          <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Outlay Distribution</h4>
                          <div className="space-y-3.5">
                            {(generatedReport.byCategory || []).map((cat: any, idx: number) => {
                              const totalOutlay = generatedReport.totalExpenses || 1;
                              const pct = Math.round((cat.total / totalOutlay) * 100);
                              return (
                                <div key={idx} className="space-y-1">
                                  <div className="flex justify-between text-xs font-semibold">
                                    <span className="text-foreground">{cat.category}</span>
                                    <span className="text-muted-foreground">{formatDual(cat.total)} ({pct}%)</span>
                                  </div>
                                  <div className="w-full bg-muted h-2.5 rounded-full overflow-hidden">
                                    <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: COLORS[idx % COLORS.length] }} />
                                  </div>
                                </div>
                              );
                            })}
                            {(generatedReport.byCategory || []).length === 0 && (
                              <p className="text-xs text-muted-foreground text-center">No visual data matrix available.</p>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* -------------------------------------------
                    REPORT LAYOUT: PROFIT & LOSS (P&L)
                    ------------------------------------------- */}
                {reportType === "profit-loss" && (
                  <div className="mt-8 space-y-8">
                    {/* KPI Widget Row */}
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
                      <div className="p-4 rounded-2xl bg-muted/40 border border-foreground/5 col-span-1">
                        <p className="text-2xs text-muted-foreground font-bold uppercase tracking-wider mb-0.5">Operating Income</p>
                        <p className="text-xl font-bold text-foreground">{formatDual(generatedReport.totalIncome || 0)}</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-muted/40 border border-foreground/5 col-span-1">
                        <p className="text-2xs text-muted-foreground font-bold uppercase tracking-wider mb-0.5">Operating Costs</p>
                        <p className="text-xl font-bold text-foreground">{formatDual(generatedReport.totalExpenses || 0)}</p>
                      </div>
                      <div className={`p-4 rounded-2xl col-span-1 border ${generatedReport.netProfit >= 0 ? 'bg-green-50/50 border-green-200' : 'bg-red-50/50 border-red-200'}`}>
                        <p className="text-2xs font-bold uppercase tracking-wider mb-0.5" style={{ color: generatedReport.netProfit >= 0 ? '#15803d' : '#b91c1c' }}>Net Operating Profit</p>
                        <p className="text-xl font-bold" style={{ color: generatedReport.netProfit >= 0 ? '#15803d' : '#b91c1c' }}>{formatDual(generatedReport.netProfit || 0)}</p>
                      </div>
                      <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200 col-span-1">
                        <p className="text-2xs text-indigo-800 font-bold uppercase tracking-wider mb-0.5">Net Profit Margin</p>
                        <p className="text-xl font-bold text-indigo-700">{generatedReport.profitMargin}%</p>
                      </div>
                    </div>

                    {/* Detailed Ledger Sheet */}
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">General P&L Statement</h3>
                      <div className="border border-foreground/10 rounded-2xl overflow-hidden bg-card">
                        
                        {/* Revenues block */}
                        <div className="p-5 border-b border-foreground/5 bg-muted/20">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-primary mb-3">1. Revenue Accounts</h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between font-medium">
                              <span className="text-foreground">Collected Tenant Payments (Rent, Utilities, Late Fees)</span>
                              <span className="text-foreground">{formatDual(generatedReport.totalIncome || 0)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-muted-foreground pl-4">
                              <span>Gross Cash Receipts</span>
                              <span>{formatDual(generatedReport.totalIncome || 0)}</span>
                            </div>
                            <div className="border-t border-foreground/5 pt-2 flex justify-between font-bold text-foreground">
                              <span>Total Net Revenues</span>
                              <span>{formatDual(generatedReport.totalIncome || 0)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Expenses block */}
                        <div className="p-5 border-b border-foreground/5">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-red-500 mb-3">2. Operating Expenses</h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between font-medium">
                              <span className="text-foreground">Total Cash Outflow / Property Maintenance</span>
                              <span className="text-red-500">-{formatDual(generatedReport.totalExpenses || 0)}</span>
                            </div>
                            <div className="flex justify-between text-xs text-muted-foreground pl-4">
                              <span>General Vendor Capital Outflow</span>
                              <span className="text-red-500">-{formatDual(generatedReport.totalExpenses || 0)}</span>
                            </div>
                            <div className="border-t border-foreground/5 pt-2 flex justify-between font-bold text-foreground">
                              <span>Total Expenses</span>
                              <span className="text-red-500">-{formatDual(generatedReport.totalExpenses || 0)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Totals block */}
                        <div className="p-5 bg-muted/30">
                          <div className="space-y-2 text-sm">
                            <div className="flex justify-between font-extrabold text-base text-foreground">
                              <span>Net Operating Income (Profit)</span>
                              <span className={generatedReport.netProfit >= 0 ? "text-emerald-600" : "text-red-500"}>
                                {formatDual(generatedReport.netProfit || 0)}
                              </span>
                            </div>
                            <div className="flex justify-between text-xs font-semibold text-muted-foreground">
                              <span>Audited Margin Percentage</span>
                              <span>{generatedReport.profitMargin}%</span>
                            </div>
                          </div>
                        </div>

                      </div>
                    </div>
                  </div>
                )}

                {/* -------------------------------------------
                    REPORT LAYOUT: OCCUPANCY
                    ------------------------------------------- */}
                {reportType === "occupancy" && (
                  <div className="mt-8 space-y-8">
                    {/* Header Widgets */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                      <div className="p-5 rounded-2xl bg-muted/40 border border-foreground/5">
                        <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider mb-1">Total Room Count</p>
                        <p className="text-2xl font-bold text-foreground">{generatedReport.totalRooms}</p>
                      </div>
                      <div className="p-5 rounded-2xl bg-indigo-50/50 border border-indigo-200">
                        <p className="text-xs text-indigo-800 font-bold uppercase tracking-wider mb-1">Occupied (Leased)</p>
                        <p className="text-2xl font-bold text-indigo-700">{generatedReport.occupied}</p>
                      </div>
                      <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200">
                        <p className="text-xs text-emerald-800 font-bold uppercase tracking-wider mb-1">Vacant Units</p>
                        <p className="text-2xl font-bold text-emerald-700">{generatedReport.vacant}</p>
                      </div>
                      <div className="p-5 rounded-2xl bg-amber-50/50 border border-amber-200">
                        <p className="text-xs text-amber-800 font-bold uppercase tracking-wider mb-1">Under Maintenance</p>
                        <p className="text-2xl font-bold text-amber-700">{generatedReport.maintenance}</p>
                      </div>
                    </div>

                    {/* Progress Bar & Audit Table */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* Breakdown table */}
                      <div className="space-y-3">
                        <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Properties Inventory Split</h3>
                        <div className="border border-foreground/5 rounded-2xl overflow-hidden">
                          <table className="w-full text-sm">
                            <thead className="bg-muted/40">
                              <tr>
                                <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Room Status</th>
                                <th className="px-5 py-3 text-right font-bold text-muted-foreground border-b border-foreground/5">Units</th>
                                <th className="px-5 py-3 text-right font-bold text-muted-foreground border-b border-foreground/5">Percentage</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-foreground/5 bg-card">
                              <tr className="hover:bg-muted/10">
                                <td className="px-5 py-3.5 font-medium text-foreground flex items-center gap-2">
                                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                                  Occupied Units
                                </td>
                                <td className="px-5 py-3.5 text-right font-bold text-foreground">{generatedReport.occupied}</td>
                                <td className="px-5 py-3.5 text-right text-muted-foreground">
                                  {generatedReport.totalRooms > 0 ? Math.round((generatedReport.occupied / generatedReport.totalRooms) * 100) : 0}%
                                </td>
                              </tr>
                              <tr className="hover:bg-muted/10">
                                <td className="px-5 py-3.5 font-medium text-foreground flex items-center gap-2">
                                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                                  Vacant Units
                                </td>
                                <td className="px-5 py-3.5 text-right font-bold text-foreground">{generatedReport.vacant}</td>
                                <td className="px-5 py-3.5 text-right text-muted-foreground">
                                  {generatedReport.totalRooms > 0 ? Math.round((generatedReport.vacant / generatedReport.totalRooms) * 100) : 0}%
                                </td>
                              </tr>
                              <tr className="hover:bg-muted/10">
                                <td className="px-5 py-3.5 font-medium text-foreground flex items-center gap-2">
                                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                                  Maintenance
                                </td>
                                <td className="px-5 py-3.5 text-right font-bold text-foreground">{generatedReport.maintenance}</td>
                                <td className="px-5 py-3.5 text-right text-muted-foreground">
                                  {generatedReport.totalRooms > 0 ? Math.round((generatedReport.maintenance / generatedReport.totalRooms) * 100) : 0}%
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </div>

                      {/* Visual gauge */}
                      <div className="bg-muted/20 border border-foreground/5 rounded-3xl p-6 flex flex-col justify-center space-y-4">
                        <h4 className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Occupancy Performance Rate</h4>
                        
                        <div className="space-y-2">
                          <div className="flex justify-between items-baseline">
                            <span className="text-3xl font-extrabold text-foreground">{generatedReport.occupancyRate}%</span>
                            <span className="text-xs font-bold text-muted-foreground">Occupied Target</span>
                          </div>
                          
                          <div className="w-full bg-muted h-4 rounded-full overflow-hidden flex">
                            <div className="h-full bg-indigo-500" style={{ width: `${generatedReport.occupancyRate}%` }} />
                            <div className="h-full bg-emerald-500" style={{ width: `${generatedReport.totalRooms > 0 ? (generatedReport.vacant / generatedReport.totalRooms) * 100 : 0}%` }} />
                            <div className="h-full bg-amber-500" style={{ width: `${generatedReport.totalRooms > 0 ? (generatedReport.maintenance / generatedReport.totalRooms) * 100 : 0}%` }} />
                          </div>
                          
                          <div className="flex justify-between text-2xs text-muted-foreground mt-2">
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" /> Occupied</span>
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" /> Vacant</span>
                            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500 inline-block" /> Maintenance</span>
                          </div>
                        </div>
                      </div>

                    </div>
                  </div>
                )}

                {/* -------------------------------------------
                    REPORT LAYOUT: TENANTS
                    ------------------------------------------- */}
                {reportType === "tenants" && (
                  <div className="mt-8 space-y-8">
                    {/* Header Widgets */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                      <div className="p-5 rounded-2xl bg-muted/40 border border-foreground/5">
                        <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider mb-1">Total System Tenants</p>
                        <p className="text-2xl font-bold text-foreground">{generatedReport.total}</p>
                      </div>
                      <div className="p-5 rounded-2xl bg-emerald-50/50 border border-emerald-200">
                        <p className="text-xs text-emerald-800 font-bold uppercase tracking-wider mb-1">Active Leases</p>
                        <p className="text-2xl font-bold text-emerald-700">{generatedReport.active}</p>
                      </div>
                      <div className="p-5 rounded-2xl bg-muted/60 border border-foreground/5">
                        <p className="text-xs text-muted-foreground font-bold uppercase tracking-wider mb-1">Archived Tenants</p>
                        <p className="text-2xl font-bold text-muted-foreground">{generatedReport.inactive}</p>
                      </div>
                    </div>

                    {/* Recent Leases List */}
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-foreground uppercase tracking-wider">Recently Onboarded Tenants</h3>
                      <div className="overflow-x-auto rounded-2xl border border-foreground/5">
                        <table className="w-full text-sm">
                          <thead className="bg-muted/50">
                            <tr>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Tenant Name</th>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Assigned Room</th>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Lease Move-In</th>
                              <th className="px-5 py-3 text-left font-bold text-muted-foreground border-b border-foreground/5">Profile Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-foreground/5 bg-card">
                            {(generatedReport.recentTenants || []).length > 0 ? (
                              generatedReport.recentTenants.map((tenant: any, idx: number) => (
                                <tr key={idx} className="hover:bg-muted/10">
                                  <td className="px-5 py-3.5 font-bold text-foreground">{tenant.name}</td>
                                  <td className="px-5 py-3.5 text-muted-foreground">
                                    {tenant.room ? `Room ${tenant.room}` : "No unit assigned"}
                                  </td>
                                  <td className="px-5 py-3.5 text-muted-foreground">{tenant.moveInDate}</td>
                                  <td className="px-5 py-3.5">
                                    <Badge variant={tenant.status === "active" ? "success" : "default"}>
                                      {tenant.status?.toUpperCase()}
                                    </Badge>
                                  </td>
                                </tr>
                              ))
                            ) : (
                              <tr>
                                <td colSpan={4} className="px-5 py-8 text-center text-muted-foreground">No tenant directory log matches.</td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* Document Footer */}
                <div className="mt-12 pt-6 border-t border-dashed border-foreground/15 flex justify-between items-center text-3xs text-muted-foreground">
                  <span>System generated statement. Secure & confidential.</span>
                  <span>RentFlow PM © 2026.</span>
                </div>

              </div>
            </div>
          )}

        </div>
      )}

    </div>
  );
}
