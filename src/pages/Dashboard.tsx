import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  ShoppingCart,
  Database,
  AlertTriangle,
  Package,
  ArrowRight,
  Boxes,
  Layers,
  FileSpreadsheet,
  Wrench,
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
import { format, subDays, startOfMonth, eachDayOfInterval, subMonths } from 'date-fns';
import { AppHeader } from '@/components/layout/AppHeader';
import { useDashboardStats } from '@/hooks/useDashboard';
import { useProducts } from '@/hooks/useProducts';
import { useSales, extractLinkedPurchaseId } from '@/hooks/useSales';
import { usePurchases, extractTransportCharges } from '@/hooks/usePurchases';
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

// ─── Accurate Profit Calculation matching Reports.tsx ───────────────────────────
// Calculates Cost of Goods Sold (COGS) for a sale based on linked purchase or purchase_price
function getSaleCOGS(sale: any, purchases: any[] = []): number {
  const linkedPurchaseId = extractLinkedPurchaseId(sale.notes);
  const linkedPurchase = linkedPurchaseId ? purchases.find((p) => p.id === linkedPurchaseId) : null;

  let totalCost = 0;
  const totalTransport = linkedPurchase ? extractTransportCharges(linkedPurchase.notes) : 0;
  const totalPurchaseQty = linkedPurchase
    ? linkedPurchase.purchase_items?.reduce((sum: number, item: any) => sum + (item.quantity || 0), 0) || 0
    : 0;
  const transportCostPerUnit = totalPurchaseQty > 0 ? totalTransport / totalPurchaseQty : 0;

  (sale.sale_items || []).forEach((saleItem: any) => {
    let unitCost = 0;
    if (linkedPurchase) {
      const match = linkedPurchase.purchase_items?.find(
        (pi: any) => pi.product_id === saleItem.product_id
      );
      if (match && match.quantity > 0) {
        unitCost = ((match.total_amount || 0) / match.quantity) + transportCostPerUnit;
      } else {
        unitCost = saleItem.products?.purchase_price || 0;
      }
    } else {
      unitCost = saleItem.products?.purchase_price || 0;
    }
    totalCost += unitCost * (saleItem.quantity || 0);
  });

  return totalCost;
}

// True Profit = Grand Total - COGS (matching Profit Report in Reports.tsx)
function getSaleProfit(sale: any, purchases: any[] = []): number {
  const saleAmount = sale.grand_total || 0;
  const cost = getSaleCOGS(sale, purchases);
  return saleAmount - cost;
}
// ─────────────────────────────────────────────────────────────────────────────

type TimeRange = '1D' | '1W' | '1M' | '6M' | '1Y';

// Custom Tooltip component for the Business Performance chart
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
            <span className="h-2 w-2 rounded-full bg-[#38BDF8] shadow-[0_0_6px_#38BDF8]" />
            Purchases
          </span>
          <span className="font-mono font-semibold text-white">
            {formatINR(purchasesVal)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-slate-300">
            <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_6px_#10B981]" />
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
  const { data: salesList = [] } = useSales();
  const { data: purchasesList = [] } = usePurchases();

  // State for This Month currency vs percentage toggle
  const [metricUnit, setMetricUnit] = useState<'currency' | 'percent'>('currency');

  // State for time range filter in Business Performance
  const [timeRange, setTimeRange] = useState<TimeRange>('1M');

  // -------------------------------------------------------------
  // Compute Live Metrics from Database using Profit Report Formula
  // -------------------------------------------------------------
  const liveMetrics = useMemo(() => {
    const now = new Date();
    const currentYM = format(now, 'yyyy-MM');
    const lastMonthDate = subMonths(now, 1);
    const lastYM = format(lastMonthDate, 'yyyy-MM');

    let thisMonthSales = 0;
    let lastMonthSales = 0;
    let thisMonthPurchases = 0;
    let lastMonthPurchases = 0;
    let thisMonthProfit = 0;
    let lastMonthProfit = 0;

    // Aggregate real sales and calculate exact Profit Report figures
    salesList.forEach((s) => {
      const dateStr = (s.sale_date || s.created_at || '').substring(0, 10);
      if (!dateStr) return;
      const ym = dateStr.substring(0, 7);
      const saleProfit = getSaleProfit(s, purchasesList);

      if (ym === currentYM) {
        thisMonthSales += s.grand_total || 0;
        thisMonthProfit += saleProfit;
      } else if (ym === lastYM) {
        lastMonthSales += s.grand_total || 0;
        lastMonthProfit += saleProfit;
      }
    });

    // Aggregate real purchases
    purchasesList.forEach((p) => {
      const dateStr = (p.purchase_date || p.created_at || '').substring(0, 10);
      if (!dateStr) return;
      const ym = dateStr.substring(0, 7);
      if (ym === currentYM) {
        thisMonthPurchases += p.total_amount || 0;
      } else if (ym === lastYM) {
        lastMonthPurchases += p.total_amount || 0;
      }
    });

    // Fallback to stats only if lists have not loaded yet
    if (salesList.length === 0 && stats?.monthlySales) {
      thisMonthSales = stats.monthlySales;
    }
    if (purchasesList.length === 0 && stats?.monthlyPurchases) {
      thisMonthPurchases = stats.monthlyPurchases;
    }

    // Stock value and low stock count from real products table
    let totalStockValue = 0;
    let lowStockCount = 0;
    let inStockCount = 0;

    products.forEach((p) => {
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

    // Accurate growth percentage calculations
    const salesGrowth = lastMonthSales > 0
      ? Math.round(((thisMonthSales - lastMonthSales) / lastMonthSales) * 100)
      : thisMonthSales > 0 ? 100 : 0;

    const purchasesGrowth = lastMonthPurchases > 0
      ? Math.round(((thisMonthPurchases - lastMonthPurchases) / lastMonthPurchases) * 100)
      : thisMonthPurchases > 0 ? 100 : 0;

    const profitGrowth = lastMonthProfit !== 0
      ? Math.round(((thisMonthProfit - lastMonthProfit) / Math.abs(lastMonthProfit)) * 100)
      : thisMonthProfit > 0 ? 100 : 0;

    return {
      thisMonthSales,
      lastMonthSales,
      salesGrowth,
      thisMonthPurchases,
      purchasesGrowth,
      thisMonthProfit,
      profitGrowth,
      totalStockValue,
      lowStockCount,
      inStockCount,
      totalProductsCount: products.length,
    };
  }, [salesList, purchasesList, products, stats]);

  // -------------------------------------------------------------
  // Compute Dynamic Chart Datasets using exact Profit Report logic
  // -------------------------------------------------------------
  const chartData = useMemo(() => {
    const now = new Date();

    if (timeRange === '1M') {
      const start = startOfMonth(now);
      const end = now;
      const days = eachDayOfInterval({ start, end });

      return days.map((day) => {
        const dateKey = format(day, 'yyyy-MM-dd');
        let daySales = 0;
        let dayPurchases = 0;
        let dayProfit = 0;

        salesList.forEach((s) => {
          const sDate = (s.sale_date || s.created_at || '').substring(0, 10);
          if (sDate === dateKey) {
            daySales += s.grand_total || 0;
            dayProfit += getSaleProfit(s, purchasesList);
          }
        });

        purchasesList.forEach((p) => {
          const pDate = (p.purchase_date || p.created_at || '').substring(0, 10);
          if (pDate === dateKey) {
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

        salesList.forEach((s) => {
          const sDate = (s.sale_date || s.created_at || '').substring(0, 10);
          if (sDate === dateKey) {
            daySales += s.grand_total || 0;
            dayProfit += getSaleProfit(s, purchasesList);
          }
        });

        purchasesList.forEach((p) => {
          const pDate = (p.purchase_date || p.created_at || '').substring(0, 10);
          if (pDate === dateKey) {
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
        (s) => (s.sale_date || s.created_at || '').substring(0, 10) === todayKey
      );
      const todayPurchasesList = purchasesList.filter(
        (p) => (p.purchase_date || p.created_at || '').substring(0, 10) === todayKey
      );

      return timeSlots.map((slot) => {
        const slotHour = parseInt(slot.split(':')[0], 10);
        let slotSales = 0;
        let slotPurchases = 0;
        let slotProfit = 0;

        todaySalesList.forEach((s) => {
          if (s.created_at) {
            const h = new Date(s.created_at).getHours();
            if (Math.abs(h - slotHour) <= 1) {
              slotSales += s.grand_total || 0;
              slotProfit += getSaleProfit(s, purchasesList);
            }
          } else {
            if (slot === '13:00') {
              slotSales += s.grand_total || 0;
              slotProfit += getSaleProfit(s, purchasesList);
            }
          }
        });

        todayPurchasesList.forEach((p) => {
          if (p.created_at) {
            const h = new Date(p.created_at).getHours();
            if (Math.abs(h - slotHour) <= 1) {
              slotPurchases += p.total_amount || 0;
            }
          } else {
            if (slot === '13:00') {
              slotPurchases += p.total_amount || 0;
            }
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

    if (timeRange === '6M') {
      const months = Array.from({ length: 6 }, (_, i) => subMonths(now, 5 - i));

      return months.map((m) => {
        const yearMonth = format(m, 'yyyy-MM');
        let mSales = 0;
        let mPurchases = 0;
        let mProfit = 0;

        salesList.forEach((s) => {
          if ((s.sale_date || s.created_at || '').substring(0, 7) === yearMonth) {
            mSales += s.grand_total || 0;
            mProfit += getSaleProfit(s, purchasesList);
          }
        });

        purchasesList.forEach((p) => {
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
    }

    // 1 Year (12 months)
    const months = Array.from({ length: 12 }, (_, i) => subMonths(now, 11 - i));
    return months.map((m) => {
      const yearMonth = format(m, 'yyyy-MM');
      let mSales = 0;
      let mPurchases = 0;
      let mProfit = 0;

      salesList.forEach((s) => {
        if ((s.sale_date || s.created_at || '').substring(0, 7) === yearMonth) {
          mSales += s.grand_total || 0;
          mProfit += getSaleProfit(s, purchasesList);
        }
      });

      purchasesList.forEach((p) => {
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

  // Max value in chart for dynamic Y-axis scaling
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
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      {/* Top Application Header Dock Navigation */}
      <AppHeader title="Dashboard" />

      {/* Main Dashboard Layout Container */}
      <div className="flex-1 max-w-[1720px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">

        {/* ========================================================
            ROW 1: Top Cards ("This Month" + "Inventory Snapshot")
           ======================================================== */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          
          {/* Card 1 (Left): "This Month" */}
          <div className="lg:col-span-4 card-inner-glow border border-white/15 text-white rounded-[22px] p-6 relative flex flex-col justify-between overflow-hidden shadow-xl hover:border-white/25 transition-all">
            
            {/* Top row: Label + Currency/Percent switch pills */}
            <div className="flex items-center justify-between">
              <span className="text-xs sm:text-sm font-semibold text-slate-300">
                This Month
              </span>
              
              {/* Currency & Percentage Toggle Pills */}
              <div className="flex items-center bg-[#131926] p-0.5 rounded-full border border-white/10">
                <button
                  type="button"
                  onClick={() => setMetricUnit('currency')}
                  className={cn(
                    'h-6 px-2.5 rounded-full text-xs font-semibold transition-all',
                    metricUnit === 'currency'
                      ? 'bg-[#0187DE] text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  )}
                  title="View in INR Currency"
                >
                  ₹
                </button>
                <button
                  type="button"
                  onClick={() => setMetricUnit('percent')}
                  className={cn(
                    'h-6 px-2.5 rounded-full text-xs font-semibold transition-all',
                    metricUnit === 'percent'
                      ? 'bg-[#0187DE] text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  )}
                  title="View in Growth Percentage"
                >
                  %
                </button>
              </div>
            </div>

            {/* Middle & Bottom: Big Metric & Upward Wave Graphic */}
            <div className="relative pt-6 pb-2 flex items-end justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="h-6 w-6 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-200 shrink-0">
                    <TrendingUp className="h-3.5 w-3.5" />
                  </div>
                  <span className="text-2xl sm:text-3xl lg:text-[34px] font-black tracking-tight text-white leading-none">
                    {metricUnit === 'currency'
                      ? formatINR(liveMetrics.thisMonthSales)
                      : `${liveMetrics.salesGrowth > 0 ? '+' : ''}${liveMetrics.salesGrowth}%`}
                  </span>
                </div>

                <p className="text-xs text-slate-400 font-medium mt-2">
                  {metricUnit === 'currency' ? 'Sales' : 'MoM Growth'}
                </p>

                <div className="flex items-center gap-1.5 mt-2">
                  <span
                    className={cn(
                      'text-xs font-semibold flex items-center gap-0.5',
                      liveMetrics.salesGrowth >= 0 ? 'text-emerald-600' : 'text-rose-400'
                    )}
                  >
                    {liveMetrics.salesGrowth >= 0 ? '↑' : '↓'} {Math.abs(liveMetrics.salesGrowth)}%
                  </span>
                  <span className="text-xs text-slate-500 font-normal">
                    vs last month
                  </span>
                </div>
              </div>

              {/* Decorative smooth glowing upward curved sparkline graphic */}
              <div className="pointer-events-none select-none shrink-0 pr-1 pb-1">
                <svg
                  viewBox="0 0 160 80"
                  className="w-32 h-16 sm:w-36 sm:h-20 text-[#0187DE] drop-shadow-[0_0_10px_rgba(0,163,255,0.4)]"
                  fill="none"
                >
                  <defs>
                    <linearGradient id="sparklineGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#0187DE" stopOpacity="0.2" />
                      <stop offset="100%" stopColor="#0187DE" stopOpacity="1" />
                    </linearGradient>
                  </defs>
                  <path
                    d="M 10,65 C 38,65 52,48 80,48 C 110,48 122,22 148,14"
                    stroke="url(#sparklineGrad)"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <circle cx="148" cy="14" r="2.5" fill="#0187DE" />
                  <path
                    d="M 143,10 L 150,13 L 146,19"
                    stroke="#0187DE"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>

          </div>

          {/* Section 2 (Right): "Inventory Snapshot" (4 KPI cards) */}
          <div className="lg:col-span-8 flex flex-col justify-between space-y-2.5">
            <h3 className="text-xs sm:text-sm font-semibold text-slate-400 px-1">
              Inventory Snapshot
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              
              {/* 1. Purchases */}
              <div
                onClick={() => navigate('/purchases')}
                className="card-inner-glow border border-white/15 text-white rounded-[22px] p-5 flex flex-col justify-between hover:border-white/25 transition-all cursor-pointer group shadow-xl"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 group-hover:text-[#0187DE] group-hover:border-[#0187DE]/30 transition-colors">
                    <ShoppingCart className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-medium text-slate-400">
                    Purchases
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    {formatINR(liveMetrics.thisMonthPurchases)}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <span
                      className={cn(
                        'text-xs font-semibold flex items-center gap-0.5',
                        liveMetrics.purchasesGrowth >= 0 ? 'text-emerald-400' : 'text-slate-400'
                      )}
                    >
                      {liveMetrics.purchasesGrowth >= 0 ? '↑' : '↓'} {Math.abs(liveMetrics.purchasesGrowth)}%
                    </span>
                    <span className="text-xs text-slate-500 font-normal">
                      vs last month
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Profit (Calculated using Profit Report logic) */}
              <div
                onClick={() => navigate('/reports')}
                className="card-inner-glow border border-white/15 text-white rounded-[22px] p-5 flex flex-col justify-between hover:border-white/25 transition-all cursor-pointer group shadow-xl"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 group-hover:text-emerald-400 group-hover:border-emerald-500/30 transition-colors">
                    <TrendingUp className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-medium text-slate-400">
                    Profit
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    {formatINR(liveMetrics.thisMonthProfit)}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <span
                      className={cn(
                        'text-xs font-semibold flex items-center gap-0.5',
                        liveMetrics.profitGrowth >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      )}
                    >
                      {liveMetrics.profitGrowth >= 0 ? '↑' : '↓'} {Math.abs(liveMetrics.profitGrowth)}%
                    </span>
                    <span className="text-xs text-slate-500 font-normal">
                      vs last month
                    </span>
                  </div>
                </div>
              </div>

              {/* 3. Stock Value */}
              <div
                onClick={() => navigate('/products')}
                className="card-inner-glow border border-white/15 text-white rounded-[22px] p-5 flex flex-col justify-between hover:border-white/25 transition-all cursor-pointer group shadow-xl"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-300 group-hover:text-cyan-400 group-hover:border-cyan-500/30 transition-colors">
                    <Database className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-medium text-slate-400">
                    Stock Value
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    {formatINR(liveMetrics.totalStockValue)}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    <span className="text-xs font-semibold text-emerald-400">
                      {liveMetrics.inStockCount} of {liveMetrics.totalProductsCount}
                    </span>
                    <span className="text-xs text-slate-500 font-normal">
                      products in stock
                    </span>
                  </div>
                </div>
              </div>

              {/* 4. Low Stock */}
              <div
                onClick={() => navigate('/products')}
                className="card-inner-glow border border-white/15 text-white rounded-[22px] p-5 flex flex-col justify-between hover:border-white/25 transition-all cursor-pointer group shadow-xl"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-amber-400/90 group-hover:text-amber-400 group-hover:border-amber-400/30 transition-colors">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <span className="text-xs font-medium text-slate-400">
                    Low Stock
                  </span>
                </div>

                <div className="mt-4">
                  <p className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    {liveMetrics.lowStockCount}
                  </p>
                  <div className="flex items-center gap-1.5 mt-2">
                    {liveMetrics.lowStockCount === 0 ? (
                      <>
                        <span className="text-xs font-semibold text-emerald-600">
                          ✓ Healthy
                        </span>
                        <span className="text-xs text-slate-500 font-normal">
                          all stock normal
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-xs font-semibold text-amber-400 flex items-center gap-0.5">
                          ⚠ {liveMetrics.lowStockCount} {liveMetrics.lowStockCount === 1 ? 'item' : 'items'}
                        </span>
                        <span className="text-xs text-slate-500 font-normal">
                          needs attention
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

            </div>
          </div>

        </div>

        {/* ========================================================
            ROW 2: "Business Performance" Multi-Line Area Chart Card
           ======================================================== */}
        <div className="card-inner-glow border border-white/15 text-white rounded-[24px] p-6 sm:p-7 shadow-2xl relative overflow-hidden">
          
          {/* Header Row: Title & Legends on Left, Time Range Filter on Right */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6">
            
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8">
              <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Business Performance
              </h3>

              <div className="flex items-center gap-4 sm:gap-6">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-[#0187DE] shadow-[0_0_8px_rgba(0,163,255,0.8)]" />
                  <span>Sales</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-[#38BDF8] shadow-[0_0_8px_rgba(56,189,248,0.8)]" />
                  <span>Purchases</span>
                </div>
                <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                  <span className="h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                  <span>Profit</span>
                </div>
              </div>
            </div>

            {/* Time Range Pills (1D, 1W, 1M, 6M, 1Y) */}
            <div className="flex items-center bg-[#131926] p-1 rounded-full border border-white/10 self-start sm:self-auto">
              {(['1D', '1W', '1M', '6M', '1Y'] as TimeRange[]).map((period) => (
                <button
                  key={period}
                  type="button"
                  onClick={() => setTimeRange(period)}
                  className={cn(
                    'px-3 sm:px-3.5 py-1 rounded-full text-xs font-semibold transition-all',
                    timeRange === period
                      ? 'bg-[#0187DE] text-white shadow-md shadow-[#0187DE]/30'
                      : 'text-slate-400 hover:text-white'
                  )}
                >
                  {period}
                </button>
              ))}
            </div>

          </div>

          {/* Recharts Area Chart */}
          <div className="w-full h-[280px] sm:h-[340px] pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={chartData}
                margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0187DE" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#0187DE" stopOpacity={0.0} />
                  </linearGradient>

                  <linearGradient id="purchasesGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                  </linearGradient>

                  <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="rgba(255, 255, 255, 0.04)"
                  vertical={false}
                />

                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }}
                  dy={10}
                />

                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#475569', fontSize: 11, fontWeight: 500 }}
                  tickFormatter={(val) => (val === 0 ? '0' : `${Math.round(val / 1000)}k`)}
                  domain={[0, maxChartValue]}
                />

                <Tooltip
                  content={<PerformanceTooltipContent />}
                  cursor={{ stroke: 'rgba(255, 255, 255, 0.25)', strokeDasharray: '3 3' }}
                />

                {/* 1. Sales Area (Top Blue Line with Glow) */}
                <Area
                  type="monotone"
                  dataKey="sales"
                  stroke="#0187DE"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#salesGrad)"
                  activeDot={{
                    r: 5,
                    fill: '#0187DE',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                    filter: 'drop-shadow(0 0 8px rgba(0,163,255,0.8))',
                  }}
                />

                {/* 2. Purchases Area (Middle Slate Blue Line) */}
                <Area
                  type="monotone"
                  dataKey="purchases"
                  stroke="#38BDF8"
                  strokeWidth={1.8}
                  fillOpacity={1}
                  fill="url(#purchasesGrad)"
                  activeDot={{
                    r: 4.5,
                    fill: '#38BDF8',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                />

                {/* 3. Profit Area (Bottom Green Line - Accurate COGS Profit) */}
                <Area
                  type="monotone"
                  dataKey="profit"
                  stroke="#10B981"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#profitGrad)"
                  activeDot={{
                    r: 4.5,
                    fill: '#10B981',
                    stroke: '#FFFFFF',
                    strokeWidth: 2,
                  }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

        </div>

        {/* ========================================================
            ROW 3: "Current Stock" Live Table Card
           ======================================================== */}
        <div className="card-inner-glow border border-white/15 text-white rounded-[24px] p-6 sm:p-7 shadow-2xl">
          
          {/* Header Row: Package Icon + Title on Left, View All link on Right */}
          <div className="flex items-center justify-between pb-5 border-b border-white/10">
            <div className="flex items-center gap-3">
              <div className="h-8 w-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-300">
                <Package className="h-4 w-4" />
              </div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Current Stock
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[11px] font-semibold text-slate-300">
                {products.length} Products
              </span>
            </div>

            <button
              type="button"
              onClick={() => navigate('/products')}
              className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors group"
            >
              <span>View All</span>
              <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </div>

          {/* Table Container */}
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400 font-semibold">
                  <th className="py-3.5 px-3 w-12">#</th>
                  <th className="py-3.5 px-4">Product</th>
                  <th className="py-3.5 px-4">SKU</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Quantity</th>
                  <th className="py-3.5 px-4 text-right">Status</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-white/5">
                {isProductsLoading ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Loading current stock...
                    </td>
                  </tr>
                ) : products.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No products found in inventory.
                    </td>
                  </tr>
                ) : (
                  products.map((product, index) => {
                    const stock = product.current_stock || 0;
                    const reorder = product.reorder_level || 0;
                    const categoryName = (product as any).categories?.name || 'General';

                    // Determine stock status
                    let statusLabel = 'In Stock';
                    let statusColor = 'emerald';
                    if (stock <= 0) {
                      statusLabel = 'Out of Stock';
                      statusColor = 'rose';
                    } else if (stock <= reorder) {
                      statusLabel = 'Low Stock';
                      statusColor = 'amber';
                    }

                    return (
                      <tr
                        key={product.id}
                        onClick={() => navigate('/products')}
                        className="hover:bg-white/[0.02] transition-colors cursor-pointer group"
                      >
                        {/* 1. # Column */}
                        <td className="py-3.5 px-3 text-slate-400 font-mono">
                          {index + 1}
                        </td>

                        {/* 2. Product Name with Icon */}
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div className="h-7 w-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center text-slate-400 group-hover:text-white transition-colors shrink-0">
                              {getProductIcon(product.name, categoryName)}
                            </div>
                            <span className="font-semibold text-white group-hover:text-[#0187DE] transition-colors">
                              {product.name}
                            </span>
                          </div>
                        </td>

                        {/* 3. SKU Column */}
                        <td className="py-3.5 px-4 font-mono text-slate-400">
                          {product.product_code || '—'}
                        </td>

                        {/* 4. Category Column */}
                        <td className="py-3.5 px-4 text-slate-300">
                          {categoryName}
                        </td>

                        {/* 5. Quantity Column */}
                        <td className="py-3.5 px-4 font-mono font-medium text-slate-200">
                          {stock.toLocaleString('en-IN')} {product.unit || ''}
                        </td>

                        {/* 6. Status Column with Glowing Dot */}
                        <td className="py-3.5 px-4 text-right">
                          {statusColor === 'emerald' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-medium">
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#10B981]" />
                              {statusLabel}
                            </span>
                          )}
                          {statusColor === 'amber' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 text-xs font-medium">
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_6px_#F59E0B]" />
                              {statusLabel}
                            </span>
                          )}
                          {statusColor === 'rose' && (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-400 text-xs font-medium">
                              <span className="h-1.5 w-1.5 rounded-full bg-rose-400 shadow-[0_0_6px_#F43F5E]" />
                              {statusLabel}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

        </div>

      </div>
    </div>
  );
}
