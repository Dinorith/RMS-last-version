import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { api } from "../lib/api";

interface CurrencyContextType {
  displayCurrency: "USD" | "KHR";
  setDisplayCurrency: (currency: "USD" | "KHR") => void;
  enableMultiCurrency: boolean;
  secondaryCurrency: string;
  exchangeRate: number;
  loading: boolean;
  convert: (usdAmount: number) => number;
  format: (usdAmount: number) => string;
  formatRaw: (amount: number, currency: string) => string;
  formatDual: (usdAmount: number) => string;
  formatDualRaw: (amount: number, currency: string) => string;
  refreshSettings: () => Promise<void>;
}

const CurrencyContext = createContext<CurrencyContextType | undefined>(undefined);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [displayCurrency, setDisplayCurrencyState] = useState<"USD" | "KHR">("USD");
  const [enableMultiCurrency, setEnableMultiCurrency] = useState(false);
  const [secondaryCurrency, setSecondaryCurrency] = useState("KHR");
  const [exchangeRate, setExchangeRate] = useState(4100);
  const [loading, setLoading] = useState(true);

  const setDisplayCurrency = (curr: "USD" | "KHR") => {
    setDisplayCurrencyState(curr);
    localStorage.setItem("display_currency", curr);
  };

  const fetchSettings = async () => {
    try {
      const res = await api.getSettings();
      if (res?.data) {
        setEnableMultiCurrency(!!res.data.enableMultiCurrency);
        setSecondaryCurrency(res.data.secondaryCurrency || "KHR");
        setExchangeRate(res.data.exchangeRate || 4100);
      }
    } catch (err) {
      console.error("Error fetching multi-currency settings:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    const stored = localStorage.getItem("display_currency");
    if (stored === "USD" || stored === "KHR") {
      setDisplayCurrencyState(stored);
    }
  }, []);

  const convert = (usdAmount: number): number => {
    const val = typeof usdAmount === "string" ? parseFloat(usdAmount) : usdAmount;
    if (isNaN(val)) return 0;
    if (!enableMultiCurrency || displayCurrency === "USD") {
      return val;
    }
    return val * exchangeRate;
  };

  const format = (usdAmount: number): string => {
    const val = typeof usdAmount === "string" ? parseFloat(usdAmount) : usdAmount;
    if (isNaN(val)) return "—";
    
    if (!enableMultiCurrency || displayCurrency === "USD") {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(val);
    } else {
      const khrVal = Math.round(val * exchangeRate);
      return `៛${khrVal.toLocaleString()}`;
    }
  };

  const formatRaw = (amount: number, currency: string): string => {
    const val = typeof amount === "string" ? parseFloat(amount) : amount;
    if (isNaN(val)) return "—";

    if (currency === "KHR" || (currency === "" && !enableMultiCurrency)) {
      return `៛${Math.round(val).toLocaleString()}`;
    } else {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(val);
    }
  };

  const formatDual = (usdAmount: number): string => {
    const val = typeof usdAmount === "string" ? parseFloat(usdAmount) : usdAmount;
    if (isNaN(val)) return "—";

    if (!enableMultiCurrency) {
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(val);
    } else {
      const khrVal = Math.round(val * exchangeRate);
      const usdStr = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: "USD",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(val);
      return `${usdStr} / ៛${khrVal.toLocaleString()}`;
    }
  };

  const formatDualRaw = (amount: number, currency: string): string => {
    const val = typeof amount === "string" ? parseFloat(amount) : amount;
    if (isNaN(val)) return "—";

    if (!enableMultiCurrency) {
      if (currency === "KHR") {
        return `៛${Math.round(val).toLocaleString()}`;
      } else {
        return new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(val);
      }
    } else {
      if (currency === "KHR") {
        const usdVal = exchangeRate > 0 ? val / exchangeRate : val;
        const usdStr = new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(usdVal);
        return `${usdStr} / ៛${Math.round(val).toLocaleString()}`;
      } else {
        const khrVal = Math.round(val * exchangeRate);
        const usdStr = new Intl.NumberFormat("en-US", {
          style: "currency",
          currency: "USD",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(val);
        return `${usdStr} / ៛${khrVal.toLocaleString()}`;
      }
    }
  };

  return (
    <CurrencyContext.Provider
      value={{
        displayCurrency,
        setDisplayCurrency,
        enableMultiCurrency,
        secondaryCurrency,
        exchangeRate,
        loading,
        convert,
        format,
        formatRaw,
        formatDual,
        formatDualRaw,
        refreshSettings: fetchSettings,
      }}
    >
      {children}
    </CurrencyContext.Provider>
  );
}

export function useCurrency() {
  const context = useContext(CurrencyContext);
  if (context === undefined) {
    throw new Error("useCurrency must be used within a CurrencyProvider");
  }
  return context;
}
