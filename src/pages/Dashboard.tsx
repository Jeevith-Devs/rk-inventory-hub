import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  Boxes,
  FileSpreadsheet,
  Wrench,
  Printer,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { format, subDays, subMonths, addMonths } from 'date-fns';
import { AppHeader } from '@/components/layout/AppHeader';
import { useDashboardStats } from '@/hooks/useDashboard';
import { useProducts } from '@/hooks/useProducts';
import { useSales, getSaleProfit } from '@/hooks/useSales';
import { usePurchases } from '@/hooks/usePurchases';
import { cn } from '@/lib/utils';

// Helper for formatting Indian Rupee currency
function formatINR(amount: number | null | undefined): string {
  const val = amount || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(val);
}

// Helper to choose appropriate icon for product categories
function getProductIcon(name: string = '', categoryName: string = '') {
  const text = `${name} ${categoryName}`.toLowerCase();
  if (text.includes('tape') || text.includes('roll') || text.includes('cord')) {
    return <Layers className="h-3.5 w-3.5" />;
  }
  if (text.includes('tool') || text.includes('tensinor')) {
    return <Wrench className="h-3.5 w-3.5" />;
  }
  if (text.includes('paper') || text.includes('copier') || text.includes('gsm')) {
    return <FileSpreadsheet className="h-3.5 w-3.5" />;
  }
  if (text.includes('glove') || text.includes('vci') || text.includes('bag')) {
    return <Boxes className="h-3.5 w-3.5" />;
  }
  return <Package className="h-3.5 w-3.5" />;
}

// ─── Profit calculation uses shared calculateSaleCostBreakdown in useSales.ts ──

function getInitials(name: string = 'RK'): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'RK';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

type TimeRange = '1D' | '1W' | '1M' | '6M' | '1Y';
type SheetTab = 'all' | 'unpaid' | 'low_stock';

function PerformanceTooltipContent({ active, payload, label }: any) {
  if (!active || !payload || !payload.length) return null;

  const salesVal = payload.find((p: any) => p.dataKey === 'sales')?.value || 0;
  const purchasesVal = payload.find((p: any) => p.dataKey === 'purchases')?.value || 0;
  const profitVal = payload.find((p: any) => p.dataKey === 'profit')?.value || 0;
  const fullDate = payload[0]?.payload?.fullDate || label;

  return (
    <div className="bg-[#0B101D]/95 border border-white/15 backdrop-blur-md rounded-xl p-3.5 shadow-2xl min-w-[200px] text-xs">
      <p className="text-slate-400 font-medium mb-2.5 pb-1 border-b border-white/10">
        {fullDate}
      </p>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-[#0187DE] shadow-[0_0_6px_#0187DE]" />
            Sales
          </span>
          <span className="font-mono font-semibold text-white">
            {formatINR(salesVal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-[#F43F5E] shadow-[0_0_6px_#F43F5E]" />
            Purchases
          </span>
          <span className="font-mono font-semibold text-white">
            {formatINR(purchasesVal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-[#D4F53C] shadow-[0_0_6px_#D4F53C]" />
            Profit (Report)
          </span>
          <span className="font-mono font-semibold text-white">
            {formatINR(profitVal)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { data: stats } = useDashboardStats();
  const { data: products = [], isLoading: isProductsLoading } = useProducts();
  const { data: salesList = [], isLoading: isSalesLoading } = useSales();
  const { data: purchasesList = [] } = usePurchases();

  const [timeRange, setTimeRange] = useState<TimeRange>('1M');

  // Filter bar states
  const [customerFilter, setCustomerFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Bottom white sheet states
  const [sheetTab, setSheetTab] = useState<SheetTab>('unpaid');
  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(null);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<string>(() => format(new Date(), 'yyyy-MM'));

  // -------------------------------------------------------------
  // Compute Live Metrics from Database
  // -------------------------------------------------------------
  const liveMetrics = useMemo(() => {
    const now = new Date();
    const todayKey = format(now, 'yyyy-MM-dd');
    const currentYM = format(now, 'yyyy-MM');
    const lastMonthDate = subMonths(now, 1);
    const lastYM = format(lastMonthDate, 'yyyy-MM');

    let thisMonthSales = 0;
    let lastMonthSales = 0;
    let thisMonthPurchases = 0;
    let lastMonthPurchases = 0;
    let thisMonthProfit = 0;
    let lastMonthProfit = 0;
    let overdueAmount = 0;
    let dueThisMonthAmount = 0;

    salesList.forEach((s: any) => {
      const dateStr = (s.sale_date || s.created_at || '').substring(0, 10);
      const ym = dateStr.substring(0, 7);
      const saleProfit = getSaleProfit(s, purchasesList);
      const grand = s.grand_total || 0;
      const paid = s.paid_amount || 0;
      const balance = Math.max(0, grand - paid);

      if (ym === currentYM) {
        thisMonthSales += grand;
        thisMonthProfit += saleProfit;
      } else if (ym === lastYM) {
        lastMonthSales += grand;
        lastMonthProfit += saleProfit;
      }

      const isUnpaid = s.payment_status !== 'Paid' && balance > 0;
      if (isUnpaid) {
        const dueDate = s.due_date ? s.due_date.substring(0, 10) : null;
        if (s.payment_status === 'Overdue' || (dueDate && dueDate < todayKey)) {
          overdueAmount += balance;
        }
        if ((dueDate && dueDate.substring(0, 7) === currentYM) || ym === currentYM) {
          dueThisMonthAmount += balance;
        }
      }
    });

    purchasesList.forEach((p: any) => {
      const dateStr = (p.purchase_date || p.created_at || '').substring(0, 10);
      if (!dateStr) return;
      const ym = dateStr.substring(0, 7);
      if (ym === currentYM) {
        thisMonthPurchases += p.total_amount || 0;
      } else if (ym === lastYM) {
        lastMonthPurchases += p.total_amount || 0;
      }
    });

    if (salesList.length === 0 && stats?.monthlySales) {
      thisMonthSales = stats.monthlySales;
    }
    if (purchasesList.length === 0 && stats?.monthlyPurchases) {
      thisMonthPurchases = stats.monthlyPurchases;
    }

    let totalStockValue = 0;
    let lowStockCount = 0;
    let inStockCount = 0;

    products.forEach((p: any) => {
      const stock = p.current_stock || 0;
      const reorder = p.reorder_level || 0;
      const price = p.purchase_price || 0;

      if (stock > 0) {
        totalStockValue += stock * price;
        inStockCount++;
      }
      if (stock <= reorder) {
        lowStockCount++;
      }
    });

    if (products.length === 0 && stats?.totalStockValue) {
      totalStockValue = stats.totalStockValue;
    }
    if (products.length === 0 && stats?.lowStockCount) {
      lowStockCount = stats.lowStockCount;
    }

    const salesGrowth = lastMonthSales > 0
      ? Math.round(((thisMonthSales - lastMonthSales) / lastMonthSales) * 100)
      : thisMonthSales > 0 ? 100 : 0;

    const profitGrowth = lastMonthProfit !== 0
      ? Math.round(((thisMonthProfit - lastMonthProfit) / Math.abs(lastMonthProfit)) * 100)
      : thisMonthProfit > 0 ? 100 : 0;

    // Last 3 months progress bars (collection completion & customer initials)
    const monthlyBars = [2, 1, 0].map((offset) => {
      const mDate = subMonths(now, offset);
      const ym = format(mDate, 'yyyy-MM');
      const monthLabel = format(mDate, 'MMM');

      let totalBilled = 0;
      let totalPaid = 0;
      const customerSet = new Map<string, string>();

      salesList.forEach((s: any) => {
        const sDate = (s.sale_date || s.created_at || '').substring(0, 7);
        if (sDate === ym) {
          totalBilled += s.grand_total || 0;
          totalPaid += s.payment_status === 'Paid' ? (s.grand_total || 0) : (s.paid_amount || 0);
          const cname = s.buyers?.company_name || s.buyers?.name;
          if (cname && !customerSet.has(cname)) {
            customerSet.set(cname, getInitials(cname));
          }
        }
      });

      const pct = totalBilled > 0 ? Math.min(100, Math.round((totalPaid / totalBilled) * 100)) : 0;

      return {
        label: monthLabel,
        totalBilled,
        pct,
        avatars: Array.from(customerSet.entries()).slice(0, 5),
        extraCount: Math.max(0, customerSet.size - 5),
      };
    });

    return {
      thisMonthSales,
      salesGrowth,
      thisMonthPurchases,
      thisMonthProfit,
      profitGrowth,
      overdueAmount,
      dueThisMonthAmount,
      totalStockValue,
      lowStockCount,
      inStockCount,
      totalProductsCount: products.length,
      monthlyBars,
    };
  }, [salesList, purchasesList, products, stats]);

  // Metrics for the selected month in the right Bento card
  const isCurrentSelectedMonth = selectedMonth >= format(new Date(), 'yyyy-MM');

  const handlePrevMonth = () => {
    const prev = subMonths(new Date(`${selectedMonth}-01T00:00:00`), 1);
    setSelectedMonth(format(prev, 'yyyy-MM'));
  };

  const handleNextMonth = () => {
    if (isCurrentSelectedMonth) return;
    const next = addMonths(new Date(`${selectedMonth}-01T00:00:00`), 1);
    setSelectedMonth(format(next, 'yyyy-MM'));
  };

  const selectedMonthMetrics = useMemo(() => {
    const selDate = new Date(`${selectedMonth}-01T00:00:00`);
    let sales = 0;
    let purchases = 0;
    let profit = 0;

    salesList.forEach((s: any) => {
      const ym = (s.sale_date || s.created_at || '').substring(0, 7);
      if (ym === selectedMonth) {
        sales += s.grand_total || 0;
        profit += getSaleProfit(s, purchasesList);
      }
    });

    purchasesList.forEach((p: any) => {
      const ym = (p.purchase_date || p.created_at || '').substring(0, 7);
      if (ym === selectedMonth) {
        purchases += p.total_amount || 0;
      }
    });

    const profitMarginPct = sales > 0 ? Math.round((profit / sales) * 1000) / 10 : 0;

    return {
      sales,
      purchases,
      profit,
      profitMarginPct,
      monthLabel: format(selDate, 'MMM yyyy'),
    };
  }, [selectedMonth, salesList, purchasesList]);

  // Unique customer options for filter dropdown
  const customerOptions = useMemo(() => {
    const map = new Map<string, string>();
    salesList.forEach((s: any) => {
      const name = s.buyers?.company_name || s.buyers?.name;
      if (s.buyer_id && name) {
        map.set(s.buyer_id, name);
      }
    });
    return Array.from(map.entries());
  }, [salesList]);

  const unpaidSales = useMemo(
    () => salesList.filter((s: any) => s.payment_status !== 'Paid'),
    [salesList]
  );

  const lowStockProducts = useMemo(
    () => products.filter((p: any) => (p.current_stock || 0) <= (p.reorder_level || 0)),
    [products]
  );

  // Filtered sales for bottom sheet
  const filteredSheetSales = useMemo(() => {
    const base = sheetTab === 'unpaid' ? unpaidSales : salesList;
    return base.filter((s: any) => {
      if (customerFilter !== 'all' && s.buyer_id !== customerFilter) return false;
      if (statusFilter !== 'all' && s.payment_status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inv = (s.invoice_number || '').toLowerCase();
        const cname = (s.buyers?.company_name || s.buyers?.name || '').toLowerCase();
        if (!inv.includes(q) && !cname.includes(q)) return false;
      }
      return true;
    });
  }, [sheetTab, unpaidSales, salesList, customerFilter, statusFilter, searchQuery]);

  const filteredStocks = useMemo(() => {
    const sorted = [...products].sort(
      (a: any, b: any) => (b.current_stock || 0) - (a.current_stock || 0)
    );
    if (!searchQuery.trim()) return sorted;
    const q = searchQuery.toLowerCase();
    return sorted.filter(
      (p: any) =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.product_code || '').toLowerCase().includes(q)
    );
  }, [products, searchQuery]);

  const activeSale = useMemo(() => {
    if (filteredSheetSales.length === 0) return null;
    return (
      filteredSheetSales.find((s: any) => s.id === selectedSaleId) ||
      filteredSheetSales[0]
    );
  }, [filteredSheetSales, selectedSaleId]);

  const activeProduct = useMemo(() => {
    if (filteredStocks.length === 0) return null;
    return (
      filteredStocks.find((p: any) => p.id === selectedProductId) ||
      filteredStocks[0]
    );
  }, [filteredStocks, selectedProductId]);

  const activeFilterCount =
    (customerFilter !== 'all' ? 1 : 0) +
    (statusFilter !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  // -------------------------------------------------------------
  // Chart Dataset
  // -------------------------------------------------------------
  const chartData = useMemo(() => {
    const now = new Date();

    if (timeRange === '1M') {
      const days = Array.from({ length: 30 }, (_, i) => subDays(now, 29 - i));
      return days.map((day) => {
        const dateKey = format(day, 'yyyy-MM-dd');
        let daySales = 0;
        let dayPurchases = 0;
        let dayProfit = 0;

        salesList.forEach((s: any) => {
          if ((s.sale_date || s.created_at || '').substring(0, 10) === dateKey) {
            daySales += s.grand_total || 0;
            dayProfit += getSaleProfit(s, purchasesList);
          }
        });
        purchasesList.forEach((p: any) => {
          if ((p.purchase_date || p.created_at || '').substring(0, 10) === dateKey) {
            dayPurchases += p.total_amount || 0;
          }
        });

        return {
          date: format(day, 'MMM d'),
          fullDate: format(day, 'EEE, dd MMM yyyy'),
          sales: Math.round(daySales),
          purchases: Math.round(dayPurchases),
          profit: Math.round(dayProfit),
        };
      });
    }

    if (timeRange === '1W') {
      const days = Array.from({ length: 7 }, (_, i) => subDays(now, 6 - i));
      return days.map((day) => {
        const dateKey = format(day, 'yyyy-MM-dd');
        let daySales = 0;
        let dayPurchases = 0;
        let dayProfit = 0;

        salesList.forEach((s: any) => {
          if ((s.sale_date || s.created_at || '').substring(0, 10) === dateKey) {
            daySales += s.grand_total || 0;
            dayProfit += getSaleProfit(s, purchasesList);
          }
        });
        purchasesList.forEach((p: any) => {
          if ((p.purchase_date || p.created_at || '').substring(0, 10) === dateKey) {
            dayPurchases += p.total_amount || 0;
          }
        });

        return {
          date: format(day, 'EEE'),
          fullDate: format(day, 'EEE, dd MMM yyyy'),
          sales: Math.round(daySales),
          purchases: Math.round(dayPurchases),
          profit: Math.round(dayProfit),
        };
      });
    }

    if (timeRange === '1D') {
      const todayKey = format(now, 'yyyy-MM-dd');
      const timeSlots = ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00'];
      const todaySalesList = salesList.filter(
        (s: any) => (s.sale_date || s.created_at || '').substring(0, 10) === todayKey
      );
      const todayPurchasesList = purchasesList.filter(
        (p: any) => (p.purchase_date || p.created_at || '').substring(0, 10) === todayKey
      );

      return timeSlots.map((slot) => {
        const slotHour = parseInt(slot.split(':')[0], 10);
        let slotSales = 0;
        let slotPurchases = 0;
        let slotProfit = 0;

        todaySalesList.forEach((s: any) => {
          const h = s.created_at ? new Date(s.created_at).getHours() : 13;
          if (Math.abs(h - slotHour) <= 1) {
            slotSales += s.grand_total || 0;
            slotProfit += getSaleProfit(s, purchasesList);
          }
        });
        todayPurchasesList.forEach((p: any) => {
          const h = p.created_at ? new Date(p.created_at).getHours() : 13;
          if (Math.abs(h - slotHour) <= 1) {
            slotPurchases += p.total_amount || 0;
          }
        });

        return {
          date: slot,
          fullDate: `Today, ${slot}`,
          sales: Math.round(slotSales),
          purchases: Math.round(slotPurchases),
          profit: Math.round(slotProfit),
        };
      });
    }

    const monthCount = timeRange === '6M' ? 6 : 12;
    const months = Array.from({ length: monthCount }, (_, i) => subMonths(now, monthCount - 1 - i));
    return months.map((m) => {
      const yearMonth = format(m, 'yyyy-MM');
      let mSales = 0;
      let mPurchases = 0;
      let mProfit = 0;

      salesList.forEach((s: any) => {
        if ((s.sale_date || s.created_at || '').substring(0, 7) === yearMonth) {
          mSales += s.grand_total || 0;
          mProfit += getSaleProfit(s, purchasesList);
        }
      });
      purchasesList.forEach((p: any) => {
        if ((p.purchase_date || p.created_at || '').substring(0, 7) === yearMonth) {
          mPurchases += p.total_amount || 0;
        }
      });

      return {
        date: format(m, 'MMM'),
        fullDate: format(m, 'MMMM yyyy'),
        sales: Math.round(mSales),
        purchases: Math.round(mPurchases),
        profit: Math.round(mProfit),
      };
    });
  }, [timeRange, salesList, purchasesList]);

  const maxChartValue = useMemo(() => {
    let max = 10000;
    chartData.forEach((d) => {
      if (d.sales > max) max = d.sales;
      if (d.purchases > max) max = d.purchases;
      if (d.profit > max) max = d.profit;
    });
    return Math.ceil((max * 1.25) / 5000) * 5000;
  }, [chartData]);

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-14">
      <AppHeader title="Dashboard" />

      <div className="flex-1 max-w-[1680px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-5 space-y-5">

        {/* ─── Title & Top Actions Row ─────────────────────────────────── */}
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white uppercase">
            DASHBOARD
          </h1>

          <button
            type="button"
            onClick={() => navigate('/sales/new')}
            className="h-9 px-4 rounded-full bg-[#161B22] hover:bg-[#1E2530] border border-white/15 hover:border-white/30 text-white text-xs font-semibold flex items-center gap-2 transition-all shrink-0"
          >
            <FileText className="h-3.5 w-3.5 text-[#0187DE]" />
            <span>Create an invoice</span>
          </button>
        </div>

        {/* ─── Top Bento Cards Row ─────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">

          {/* Left Bento Card: 3 KPIs + 3 Monthly Progress Bars */}
          <div className="lg:col-span-8 bg-[#141920] border border-white/10 rounded-[28px] p-6 sm:p-7 flex flex-col justify-between gap-7 shadow-2xl">
            {/* 3 KPI Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div>
                <p className="text-xs font-medium text-slate-400">Overdue</p>
                <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-white mt-1.5">
                  {formatINR(liveMetrics.overdueAmount)}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-400">Due this month</p>
                <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-white mt-1.5">
                  {formatINR(liveMetrics.dueThisMonthAmount)}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-400">This month sales</p>
                <div className="flex items-baseline gap-2.5 mt-1.5">
                  <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                    {formatINR(liveMetrics.thisMonthSales)}
                  </p>
                  <span
                    className={cn(
                      'text-xs font-semibold',
                      liveMetrics.salesGrowth >= 0 ? 'text-[#0187DE]' : 'text-rose-400'
                    )}
                  >
                    {liveMetrics.salesGrowth >= 0 ? '↑' : '↓'} {Math.abs(liveMetrics.salesGrowth)}%
                  </span>
                </div>
              </div>
            </div>

            {/* 3 Monthly Hatched Lime Progress Bars + Customer Avatars */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {liveMetrics.monthlyBars.map((m) => (
                <div key={m.label} className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">{m.label}</span>
                    <span className="text-slate-400 font-mono">{m.pct}% collected</span>
                  </div>

                  {/* Hatched Lime Bar */}
                  <div className="h-3 w-full rounded-full bg-[#222933] overflow-hidden p-0.5 border border-white/5">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${Math.max(m.pct, m.totalBilled > 0 ? 8 : 0)}%`,
                        backgroundImage:
                          'repeating-linear-gradient(135deg, #0187DE 0px, #0187DE 6px, #026CB3 6px, #026CB3 10px)',
                      }}
                    />
                  </div>

                  {/* Overlapping Customer Initial Badges */}
                  <div className="flex items-center justify-between pt-0.5">
                    <div className="flex -space-x-2">
                      {m.avatars.length > 0 ? (
                        m.avatars.map(([cname, initials]) => (
                          <div
                            key={cname}
                            title={cname}
                            className="h-7 w-7 rounded-full bg-[#1E2530] border-2 border-[#141920] flex items-center justify-center text-[10px] font-bold text-slate-200"
                          >
                            {initials}
                          </div>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-500">No invoices</span>
                      )}
                      {m.extraCount > 0 && (
                        <div className="h-7 w-7 rounded-full bg-[#0187DE] border-2 border-[#141920] flex items-center justify-center text-[10px] font-bold text-white">
                          +{m.extraCount}
                        </div>
                      )}
                    </div>
                    <span className="text-[11px] font-mono text-slate-400">
                      {formatINR(m.totalBilled)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Bento Card: Stock Value + Month Selector + Purchase / Net Profit / Sales */}
          <div className="lg:col-span-4 bg-[#141920] border border-white/10 rounded-[28px] p-6 sm:p-7 flex flex-col justify-between shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-400">Total Stock Value</p>
                <div className="flex flex-wrap items-center gap-2 mt-1.5">
                  <p className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                    {formatINR(liveMetrics.totalStockValue)}
                  </p>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#1E2530] border border-white/10 text-[11px] font-medium text-slate-300">
                    {liveMetrics.inStockCount}/{liveMetrics.totalProductsCount} SKUs
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 h-9 px-1.5 rounded-full bg-[#1E2530] border border-white/15 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Previous month"
                  className="h-6 w-6 rounded-full hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1.5 text-xs font-semibold text-white whitespace-nowrap min-w-[64px] text-center">
                  {selectedMonthMetrics.monthLabel}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  disabled={isCurrentSelectedMonth}
                  aria-label="Next month"
                  className="h-6 w-6 rounded-full hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center text-slate-300 hover:text-white transition-colors"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* 3 Staggered Vertical Cards: Purchases (Red), Net Profit (Neon), Sales (Blue) */}
            <div className="grid grid-cols-3 gap-2.5 items-end mt-5">
              {/* 1. Purchases (Red) */}
              <div
                onClick={() => navigate('/purchases')}
                className="bg-[#F43F5E] hover:bg-[#E11D48] text-white rounded-2xl p-3 h-28 flex flex-col justify-between cursor-pointer transition-all shadow-[0_8px_24px_rgba(244,63,94,0.22)]"
              >
                <span className="text-xs font-bold font-mono text-white truncate">
                  {formatINR(selectedMonthMetrics.purchases)}
                </span>
                <div>
                  <p className="text-xs font-bold text-white">Purchases</p>
                  <p className="text-[10px] font-medium text-white/80">{selectedMonthMetrics.monthLabel}</p>
                </div>
              </div>

              {/* 2. Tall Bright Neon Net Profit Card */}
              <div
                onClick={() => navigate('/reports')}
                className="bg-[#D4F53C] hover:bg-[#C6E82B] text-[#0B0F14] rounded-2xl p-3.5 h-36 flex flex-col justify-between cursor-pointer transition-all shadow-[0_8px_24px_rgba(212,245,60,0.22)]"
              >
                <span className="px-2 py-0.5 rounded-full bg-[#0B0F14] text-white text-[10px] font-bold w-fit">
                  {selectedMonthMetrics.profitMarginPct}%
                </span>
                <div>
                  <p className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                    {formatINR(selectedMonthMetrics.profit)}
                  </p>
                  <p className="text-[11px] font-bold text-[#0B0F14]/75">Net Profit</p>
                </div>
              </div>

              {/* 3. Sales (Blue) */}
              <div
                onClick={() => navigate('/sales')}
                className="bg-[#0187DE] hover:bg-[#0277C5] text-white rounded-2xl p-3 h-28 flex flex-col justify-between cursor-pointer transition-all shadow-[0_8px_24px_rgba(1,135,222,0.22)]"
              >
                <span className="text-xs font-bold font-mono text-white truncate">
                  {formatINR(selectedMonthMetrics.sales)}
                </span>
                <div>
                  <p className="text-xs font-bold text-white">Sales</p>
                  <p className="text-[10px] font-medium text-white/80">{selectedMonthMetrics.monthLabel}</p>
                </div>
              </div>
            </div>
          </div>

        </div>

        {/* ─── Business Performance Chart ──────────────────────────────── */}
        <div className="bg-[#141920] border border-white/10 rounded-[28px] p-6 shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5">
            <div className="flex flex-wrap items-center gap-5">
              <h3 className="text-base font-bold text-white tracking-tight">
                Business Performance
              </h3>
              <div className="flex items-center gap-4 text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#0187DE]" /> Sales
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#F43F5E]" /> Purchases
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-[#D4F53C]" /> Profit
                </span>
              </div>
            </div>

            <div className="flex items-center bg-[#0B0F14] p-1 rounded-full border border-white/10 self-start sm:self-auto">
              {(['1D', '1W', '1M', '6M', '1Y'] as TimeRange[]).map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setTimeRange(period)}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs font-semibold transition-all',
                    timeRange === period
                      ? 'bg-[#0187DE] text-white'
                      : 'text-slate-400 hover:text-white'
                  )}
                >
                  {period}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="dashSalesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0187DE" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0187DE" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="dashProfitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D4F53C" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#D4F53C" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  dataKey="date"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  dy={8}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#64748B', fontSize: 11 }}
                  domain={[0, maxChartValue]}
                  tickFormatter={(val) => (val >= 1000 ? `${Math.round(val / 1000)}k` : val)}
                  width={42}
                />
                <Tooltip content={<PerformanceTooltipContent />} />
                <Area
                  type="monotone"
                  dataKey="purchases"
                  stroke="#F43F5E"
                  strokeWidth={2}
                  fillOpacity={0}
                />
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#D4F53C"
                  strokeWidth={2}
                  fill="url(#dashProfitGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#0187DE"
                  strokeWidth={2.5}
                  fill="url(#dashSalesGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* ─── Active Filters Bar ──────────────────────────────────────── */}
        <div className="flex flex-wrap items-center gap-3 pt-1 pb-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300 mr-1">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            <span>Active filters</span>
            <span className="h-5 min-w-[20px] px-1.5 rounded-full bg-white text-[#0B0F14] text-[11px] font-bold flex items-center justify-center">
              {activeFilterCount}
            </span>
          </div>

          <select
            value={customerFilter}
            onChange={(e) => setCustomerFilter(e.target.value)}
            className="h-9 px-3.5 rounded-full bg-[#141920] border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-[#0187DE]"
          >
            <option value="all">All customers</option>
            {customerOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3.5 rounded-full bg-[#141920] border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-[#0187DE]"
          >
            <option value="all">All statuses</option>
            <option value="Unpaid">Unpaid</option>
            <option value="Partial">Partial</option>
            <option value="Overdue">Overdue</option>
            <option value="Paid">Paid</option>
          </select>

          <div className="relative flex-1 min-w-[180px] max-w-xs ml-auto">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice # or customer..."
              className="w-full h-9 pl-9 pr-4 rounded-full bg-[#141920] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#0187DE]"
            />
          </div>
        </div>

        {/* ─── Bottom White Sheet with Top-Center Protruding Notch ─────── */}
        <div className="relative bg-white text-slate-900 rounded-[30px] p-5 sm:p-7 pt-10 shadow-2xl">
          {/* Protruding Center Dark Notch Tabs */}
          <div className="absolute -top-5 left-1/2 -translate-x-1/2 bg-[#0B0F14] p-1.5 rounded-full flex items-center gap-1 shadow-xl border border-white/10 z-10 max-w-[92vw] overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setSheetTab('all')}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5',
                sheetTab === 'all'
                  ? 'bg-[#0187DE] text-white font-bold'
                  : 'text-slate-300 hover:text-white'
              )}
            >
              <span>All Invoices</span>
              <span className={cn('px-1.5 py-0.2 rounded-full text-[10px]', sheetTab === 'all' ? 'bg-[#0B0F14] text-white' : 'bg-white/10 text-slate-300')}>
                {salesList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSheetTab('unpaid')}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5',
                sheetTab === 'unpaid'
                  ? 'bg-[#0187DE] text-white font-bold'
                  : 'text-slate-300 hover:text-white'
              )}
            >
              <span>Unpaid</span>
              <span className={cn('px-1.5 py-0.2 rounded-full text-[10px]', sheetTab === 'unpaid' ? 'bg-[#0B0F14] text-white' : 'bg-white/10 text-slate-300')}>
                {unpaidSales.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSheetTab('low_stock')}
              className={cn(
                'px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5',
                sheetTab === 'low_stock'
                  ? 'bg-[#0187DE] text-white font-bold'
                  : 'text-slate-300 hover:text-white'
              )}
            >
              <span>Stocks</span>
              <span className={cn('px-1.5 py-0.2 rounded-full text-[10px]', sheetTab === 'low_stock' ? 'bg-[#0B0F14] text-white' : 'bg-white/10 text-slate-300')}>
                {products.length}
              </span>
            </button>
          </div>

          {/* Sheet Header */}
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              {sheetTab === 'unpaid'
                ? 'Unpaid Invoices'
                : sheetTab === 'all'
                  ? 'All Invoices'
                  : 'All Stocks'}
            </h2>

            <button
              type="button"
              onClick={() => navigate(sheetTab === 'low_stock' ? '/products' : '/sales')}
              className="h-8 px-3.5 rounded-full border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <span>View All</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Sheet Split Content */}
          {sheetTab !== 'low_stock' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              {/* Left List */}
              <div className="lg:col-span-5 space-y-1.5 max-h-[360px] overflow-y-auto overflow-x-hidden px-1.5 py-1">
                {isSalesLoading ? (
                  <p className="text-xs text-slate-400 py-10 text-center">Loading invoices...</p>
                ) : filteredSheetSales.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl">
                    <p className="text-sm font-medium text-slate-600">No invoices match your filters</p>
                  </div>
                ) : (
                  filteredSheetSales.map((sale: any) => {
                    const isSelected = activeSale?.id === sale.id;
                    const customerName = sale.buyers?.company_name || sale.buyers?.name || 'Customer';
                    const statusLabel = sale.payment_status || 'Unpaid';

                    return (
                      <button
                        key={sale.id}
                        type="button"
                        onClick={() => setSelectedSaleId(sale.id)}
                        className={cn(
                          'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-full text-left transition-all',
                          isSelected
                            ? 'bg-[#0B0F14] text-white shadow-lg'
                            : 'hover:bg-slate-100 text-slate-800'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              'h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0',
                              isSelected ? 'bg-[#0187DE] text-white' : 'bg-slate-200 text-slate-700'
                            )}
                          >
                            {getInitials(customerName)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">
                              # {sale.invoice_number}
                            </p>
                            <p className={cn('text-[11px] truncate', isSelected ? 'text-slate-400' : 'text-slate-500')}>
                              {customerName}
                            </p>
                          </div>
                        </div>

                        <span
                          className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0',
                            isSelected
                              ? 'bg-white text-[#0B0F14]'
                              : statusLabel === 'Paid'
                                ? 'bg-emerald-100 text-emerald-700'
                                : statusLabel === 'Overdue'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-slate-100 text-slate-600'
                          )}
                        >
                          {statusLabel}
                        </span>

                        <span className="text-xs font-bold font-mono shrink-0">
                          {formatINR(sale.grand_total)}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Right Dark Detail Card */}
              <div className="lg:col-span-7 bg-[#141920] text-white rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xl">
                {activeSale ? (
                  <>
                    {/* Top Info Row */}
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-[11px] text-slate-400">Invoice details</p>
                        <div className="flex items-center gap-2.5 mt-1">
                          <h3 className="text-xl sm:text-2xl font-bold tracking-tight">
                            # {activeSale.invoice_number}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#1E2530] border border-white/10 text-[11px] font-medium text-slate-300">
                            {activeSale.payment_status || 'Unpaid'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] text-slate-400">Company</p>
                        <p className="text-base sm:text-lg font-bold text-white mt-1 truncate max-w-[180px]">
                          {activeSale.buyers?.company_name || activeSale.buyers?.name || '—'}
                        </p>
                      </div>

                      <div>
                        <p className="text-[11px] text-slate-400">Customer</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="h-7 w-7 rounded-full bg-[#0187DE] flex items-center justify-center text-[10px] font-bold">
                            {getInitials(activeSale.buyers?.name || activeSale.buyers?.company_name)}
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-white leading-tight">
                              {activeSale.buyers?.name || '—'}
                            </p>
                            <p className="text-[10px] text-slate-400 leading-tight">
                              {activeSale.sale_date ? format(new Date(activeSale.sale_date), 'dd MMM yyyy') : ''}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Middle Row: Up to 3 Line-Item Mini-Cards + "+" Action Card */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(activeSale.sale_items || []).slice(0, 3).map((item: any, idx: number) => (
                        <div
                          key={item.id || idx}
                          onClick={() => navigate(`/invoice/${activeSale.id}`)}
                          className="bg-[#1E2530] hover:bg-[#252D3B] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between h-24 cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-sm font-bold font-mono text-white truncate">
                              {formatINR(item.total_amount)}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          </div>
                          <div>
                            <p className="text-[11px] text-slate-300 truncate">
                              {item.products?.name || 'Item'}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              Qty: {item.quantity}
                            </p>
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => navigate(`/invoice/${activeSale.id}`)}
                        className="bg-[#1E2530]/60 hover:bg-[#1E2530] border border-dashed border-white/15 hover:border-[#0187DE]/60 rounded-2xl h-24 flex flex-col items-center justify-center gap-1 text-slate-400 hover:text-[#0187DE] transition-colors"
                        title="View Full Invoice"
                      >
                        <Plus className="h-4 w-4" />
                        <span className="text-[10px] font-semibold">
                          {(activeSale.sale_items?.length || 0) > 3
                            ? `+${activeSale.sale_items.length - 3} more`
                            : 'Full View'}
                        </span>
                      </button>
                    </div>

                    {/* Bottom Row: Totals & Lime CTA */}
                    <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-white/10">
                      <div className="flex flex-wrap items-center gap-6">
                        <div>
                          <p className="text-[10px] text-slate-400">Sub Total</p>
                          <p className="text-sm sm:text-base font-bold font-mono">
                            {formatINR(activeSale.subtotal ?? activeSale.grand_total)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">Total</p>
                          <p className="text-sm sm:text-base font-bold font-mono">
                            {formatINR(activeSale.grand_total)}
                          </p>
                        </div>
                        <div>
                          <p className="text-[10px] text-slate-400">Balance Due</p>
                          <p className="text-sm sm:text-base font-bold font-mono text-[#0187DE]">
                            {formatINR(
                              Math.max(0, (activeSale.grand_total || 0) - (activeSale.paid_amount || 0))
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => navigate(`/invoice/${activeSale.id}`)}
                          className="h-9 w-9 rounded-full bg-[#1E2530] hover:bg-[#283140] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors"
                          title="Print Invoice"
                        >
                          <Printer className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`/invoice/${activeSale.id}`)}
                          className="h-9 px-4 rounded-full bg-[#0187DE] hover:bg-[#0277C5] text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-lg"
                        >
                          <span>Open Invoice</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="h-full flex items-center justify-center py-14 text-sm text-slate-400">
                    Select an invoice on the left to view details
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Stocks Tab Split View */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 space-y-1.5 max-h-[360px] overflow-y-auto overflow-x-hidden px-1.5 py-1">
                {isProductsLoading ? (
                  <p className="text-xs text-slate-400 py-10 text-center">Loading products...</p>
                ) : filteredStocks.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 rounded-2xl">
                    <p className="text-sm font-medium text-slate-600">No products found</p>
                  </div>
                ) : (
                  filteredStocks.map((product: any) => {
                    const isSelected = activeProduct?.id === product.id;
                    const stock = product.current_stock || 0;
                    const reorder = product.reorder_level || 0;
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => setSelectedProductId(product.id)}
                        className={cn(
                          'w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-full text-left transition-all',
                          isSelected
                            ? 'bg-[#0B0F14] text-white shadow-lg'
                            : 'hover:bg-slate-100 text-slate-800'
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              'h-9 w-9 rounded-full flex items-center justify-center shrink-0',
                              isSelected ? 'bg-[#0187DE] text-white' : 'bg-slate-200 text-slate-700'
                            )}
                          >
                            {getProductIcon(product.name, product.categories?.name)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{product.name}</p>
                            <p className={cn('text-[11px] truncate', isSelected ? 'text-slate-400' : 'text-slate-500')}>
                              {product.product_code || 'No SKU'}
                            </p>
                          </div>
                        </div>

                        <span
                          className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0',
                            stock <= 0
                              ? 'bg-rose-100 text-rose-700'
                              : stock <= reorder
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-700'
                          )}
                        >
                          {stock <= 0 ? 'Out of Stock' : stock <= reorder ? 'Low Stock' : 'In Stock'}
                        </span>

                        <span className="text-xs font-bold font-mono shrink-0">
                          {stock} {product.unit || ''}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              <div className="lg:col-span-7 bg-[#141920] text-white rounded-[24px] p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-xl">
                {activeProduct ? (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-[11px] text-slate-400">Product details</p>
                        <div className="flex items-center gap-2.5 mt-1">
                          <h3 className="text-xl font-bold tracking-tight">{activeProduct.name}</h3>
                          {(activeProduct.current_stock || 0) <= (activeProduct.reorder_level || 0) ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[11px] font-semibold flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" />
                              {(activeProduct.current_stock || 0) <= 0 ? 'Out of Stock' : 'Low Stock'}
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 text-[11px] font-semibold">
                              In Stock
                            </span>
                          )}
                        </div>
                      </div>

                      <div>
                        <p className="text-[11px] text-slate-400">SKU</p>
                        <p className="text-sm font-mono font-bold mt-1">
                          {activeProduct.product_code || '—'}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      <div className="bg-[#1E2530] rounded-2xl p-3.5">
                        <p className="text-[11px] text-slate-400">Current Stock</p>
                        <p className="text-lg font-bold font-mono mt-1">
                          {activeProduct.current_stock || 0} {activeProduct.unit || ''}
                        </p>
                      </div>
                      <div className="bg-[#1E2530] rounded-2xl p-3.5">
                        <p className="text-[11px] text-slate-400">Reorder Level</p>
                        <p className="text-lg font-bold font-mono mt-1">
                          {activeProduct.reorder_level || 0} {activeProduct.unit || ''}
                        </p>
                      </div>
                      <div className="bg-[#1E2530] rounded-2xl p-3.5">
                        <p className="text-[11px] text-slate-400">Purchase Price</p>
                        <p className="text-lg font-bold font-mono mt-1">
                          {formatINR(activeProduct.purchase_price)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/10">
                      <p className="text-xs text-slate-400">
                        Category: <span className="text-white font-semibold">{activeProduct.categories?.name || 'General'}</span>
                      </p>
                      <button
                        type="button"
                        onClick={() => navigate('/purchases/new')}
                        className="h-9 px-4 rounded-full bg-[#0187DE] hover:bg-[#0277C5] text-white text-xs font-bold transition-colors"
                      >
                        Restock / New Purchase
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="h-full flex items-center justify-center py-14 text-sm text-slate-400">
                    No low stock products to display
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
