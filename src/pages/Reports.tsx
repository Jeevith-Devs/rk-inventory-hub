import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { usePurchases, extractTransportCharges } from '@/hooks/usePurchases';
import { useSales, extractLinkedPurchaseId } from '@/hooks/useSales';
import { useSuppliers } from '@/hooks/useSuppliers';
import { useBuyers } from '@/hooks/useBuyers';
import { format, startOfMonth, endOfMonth, isWithinInterval, parseISO } from 'date-fns';
import {
  Search,
  Table as TableIcon,
  LayoutList,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Eye,
  FileText,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AppHeader } from '@/components/layout/AppHeader';

function formatINR(amount: number | null | undefined): string {
  const val = amount || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val);
}

export default function Reports() {
  const navigate = useNavigate();
  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [search, setSearch] = useState('');
  const [reportTab, setReportTab] = useState<'profit' | 'sales' | 'purchases'>('profit');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  const { data: purchases } = usePurchases();
  const { data: sales } = useSales();
  const { data: suppliers } = useSuppliers();
  const { data: buyers } = useBuyers();

  const getSupplierName = (id: string) => suppliers?.find((s) => s.id === id)?.company_name || '-';
  const getBuyerName = (id: string) => buyers?.find((b) => b.id === id)?.company_name || '-';

  const filteredPurchases = useMemo(() => {
    const q = search.toLowerCase();
    return (purchases || []).filter((p) => {
      const inRange = isWithinInterval(parseISO(p.purchase_date), {
        start: parseISO(startDate),
        end: parseISO(endDate),
      });
      if (!inRange) return false;
      if (!search) return true;
      return (
        p.purchase_number.toLowerCase().includes(q) ||
        getSupplierName(p.supplier_id).toLowerCase().includes(q) ||
        (p.invoice_number && p.invoice_number.toLowerCase().includes(q))
      );
    });
  }, [purchases, startDate, endDate, search, suppliers]);

  const filteredSales = useMemo(() => {
    const q = search.toLowerCase();
    return (sales || []).filter((s) => {
      const inRange = isWithinInterval(parseISO(s.sale_date), {
        start: parseISO(startDate),
        end: parseISO(endDate),
      });
      if (!inRange) return false;
      if (!search) return true;
      return (
        s.invoice_number.toLowerCase().includes(q) ||
        getBuyerName(s.buyer_id).toLowerCase().includes(q)
      );
    });
  }, [sales, startDate, endDate, search, buyers]);

  const getSalePurchaseCost = (sale: any) => {
    const linkedPurchaseId = extractLinkedPurchaseId(sale.notes);
    const linkedPurchase = linkedPurchaseId ? purchases?.find((p) => p.id === linkedPurchaseId) : null;

    let totalCost = 0;
    const hasLinkedPurchase = !!linkedPurchase;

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

    return {
      purchaseCost: hasLinkedPurchase ? totalCost : null,
      estimatedCost: totalCost,
    };
  };

  const profitRows = useMemo(() => {
    return filteredSales.map((sale) => {
      const { purchaseCost, estimatedCost } = getSalePurchaseCost(sale);
      const linkedPurchaseId = extractLinkedPurchaseId(sale.notes);
      const linkedPurchase = linkedPurchaseId ? purchases?.find((p) => p.id === linkedPurchaseId) : null;
      const saleAmount = sale.grand_total || 0;
      const profitAmt = purchaseCost !== null ? saleAmount - purchaseCost : null;
      const marginPct = profitAmt !== null && saleAmount > 0 ? (profitAmt / saleAmount) * 100 : null;
      return {
        id: sale.id,
        sale,
        linkedPurchase,
        saleAmount,
        purchaseCost,
        estimatedCost,
        profitAmt,
        marginPct,
      };
    });
  }, [filteredSales, purchases]);

  const totalPurchases = filteredPurchases.reduce((sum, p) => sum + (p.total_amount || 0), 0);
  const totalSales = filteredSales.reduce((sum, s) => sum + (s.grand_total || 0), 0);
  const totalCOGS = profitRows.reduce((sum, r) => sum + r.estimatedCost, 0);
  const grossProfit = totalSales - totalCOGS;

  const activeListLength =
    reportTab === 'purchases'
      ? filteredPurchases.length
      : reportTab === 'sales'
      ? filteredSales.length
      : profitRows.length;

  const currentPurchase = useMemo(() => {
    if (reportTab !== 'purchases' || !filteredPurchases.length) return undefined;
    return filteredPurchases.find((p) => p.id === selectedId) || filteredPurchases[0];
  }, [reportTab, filteredPurchases, selectedId]);

  const currentSale = useMemo(() => {
    if (reportTab !== 'sales' || !filteredSales.length) return undefined;
    return filteredSales.find((s) => s.id === selectedId) || filteredSales[0];
  }, [reportTab, filteredSales, selectedId]);

  const currentProfitRow = useMemo(() => {
    if (reportTab !== 'profit' || !profitRows.length) return undefined;
    return profitRows.find((r) => r.id === selectedId) || profitRows[0];
  }, [reportTab, profitRows, selectedId]);

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      <AppHeader title="Reports" />

      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Search, Date Range & View Toggle Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search party, invoice # or purchase #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#121826] border border-white/10 hover:border-white/20 focus:border-[#D4F53C] text-white rounded-full pl-10 pr-4 py-2 text-xs placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            <div className="w-36">
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 rounded-full bg-[#121826] border-white/10 text-xs px-3"
              />
            </div>
            <span className="text-xs text-slate-500">to</span>
            <div className="w-36">
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9 rounded-full bg-[#121826] border-white/10 text-xs px-3"
              />
            </div>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'master-detail' ? 'table' : 'master-detail')}
              className="h-9 px-3.5 rounded-full bg-[#121826] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all hover:bg-white/5 shrink-0"
            >
              {viewMode === 'master-detail' ? <TableIcon className="h-3.5 w-3.5" /> : <LayoutList className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{viewMode === 'master-detail' ? 'Table View' : 'Split View'}</span>
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#0D152B] border border-white/10 p-4 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Total Purchases</span>
              <span className="text-lg sm:text-xl font-extrabold font-mono text-white mt-0.5 block">{formatINR(totalPurchases)}</span>
            </div>
            <span className="text-xs text-slate-400">{filteredPurchases.length} txns</span>
          </div>
          <div className="rounded-2xl bg-[#0D152B] border border-white/10 p-4 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Total Sales</span>
              <span className="text-lg sm:text-xl font-extrabold font-mono text-white mt-0.5 block">{formatINR(totalSales)}</span>
            </div>
            <span className="text-xs text-slate-400">{filteredSales.length} invoices</span>
          </div>
          <div className="rounded-2xl bg-[#0D152B] border border-white/10 p-4 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D4F53C] block">Gross Profit</span>
              <span className={cn('text-lg sm:text-xl font-extrabold font-mono mt-0.5 block', grossProfit >= 0 ? 'text-[#D4F53C]' : 'text-rose-400')}>
                {formatINR(grossProfit)}
              </span>
            </div>
            <span className="text-xs text-slate-400">
              {totalSales > 0 ? ((grossProfit / totalSales) * 100).toFixed(1) : '0.0'}% margin
            </span>
          </div>
        </div>

        {/* Split View */}
        {viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {reportTab === 'profit'
                    ? 'Profit Report'
                    : reportTab === 'sales'
                    ? 'Sales Report'
                    : 'Purchases Report'}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({activeListLength})</span>
                </h2>

                <div className="flex items-center bg-[#0B1437] p-1 rounded-full shadow-md overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setReportTab('profit');
                      setSelectedId(null);
                    }}
                    className={cn(
                      'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                      reportTab === 'profit' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                    )}
                  >
                    Profit ({profitRows.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReportTab('sales');
                      setSelectedId(null);
                    }}
                    className={cn(
                      'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                      reportTab === 'sales' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                    )}
                  >
                    Sales ({filteredSales.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReportTab('purchases');
                      setSelectedId(null);
                    }}
                    className={cn(
                      'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                      reportTab === 'purchases' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                    )}
                  >
                    Purchases ({filteredPurchases.length})
                  </button>
                </div>
              </div>

              {/* Mobile View Switcher */}
              <div className="lg:hidden flex items-center p-1 bg-slate-100 rounded-2xl w-full">
                <button
                  type="button"
                  onClick={() => setMobileTab('list')}
                  className={cn(
                    'flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5',
                    mobileTab === 'list' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  <span>Records ({activeListLength})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('detail')}
                  className={cn(
                    'flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5',
                    mobileTab === 'detail' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Details</span>
                </button>
              </div>
            </div>

            {/* Split Content */}
            <div className="pt-5 sm:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
              {/* Left List */}
              <div className={cn(
                'lg:col-span-5 space-y-2 sm:space-y-2.5 max-h-[580px] overflow-y-auto pr-1',
                mobileTab === 'detail' ? 'hidden lg:block' : 'block'
              )}>
                {activeListLength === 0 ? (
                  <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                    <p className="text-sm font-medium text-slate-600">No records in this period</p>
                  </div>
                ) : reportTab === 'profit' ? (
                  profitRows.map((row) => {
                    const isSelected = currentProfitRow?.id === row.id;
                    const customerName = getBuyerName(row.sale.buyer_id);
                    return (
                      <div
                        key={row.id}
                        onClick={() => {
                          setSelectedId(row.id);
                          setMobileTab('detail');
                        }}
                        className={cn(
                          'p-3 sm:p-3.5 px-4 rounded-full flex items-center justify-between gap-3 transition-all cursor-pointer select-none',
                          isSelected ? 'bg-[#161922] text-white shadow-xl scale-[1.01] ring-1 ring-white/10' : 'bg-transparent hover:bg-slate-50 text-slate-800'
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-xs sm:text-sm font-bold truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                            {customerName}
                          </p>
                          <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            #{row.sale.invoice_number} • {format(parseISO(row.sale.sale_date), 'dd MMM yyyy')}
                          </p>
                        </div>
                        <div className="shrink-0">
                          <span className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-bold',
                            isSelected ? 'bg-white text-slate-950' : 'text-slate-600'
                          )}>
                            {row.linkedPurchase ? row.linkedPurchase.purchase_number : 'Unlinked'}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={cn('text-xs sm:text-sm font-extrabold font-mono', isSelected ? 'text-[#D4F53C]' : 'text-slate-900')}>
                            {row.profitAmt !== null ? formatINR(row.profitAmt) : formatINR(row.saleAmount)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                ) : reportTab === 'sales' ? (
                  filteredSales.map((sale) => {
                    const isSelected = currentSale?.id === sale.id;
                    return (
                      <div
                        key={sale.id}
                        onClick={() => {
                          setSelectedId(sale.id);
                          setMobileTab('detail');
                        }}
                        className={cn(
                          'p-3 sm:p-3.5 px-4 rounded-full flex items-center justify-between gap-3 transition-all cursor-pointer select-none',
                          isSelected ? 'bg-[#161922] text-white shadow-xl scale-[1.01] ring-1 ring-white/10' : 'bg-transparent hover:bg-slate-50 text-slate-800'
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-xs sm:text-sm font-bold truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                            {getBuyerName(sale.buyer_id)}
                          </p>
                          <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            #{sale.invoice_number} • {format(parseISO(sale.sale_date), 'dd MMM yyyy')}
                          </p>
                        </div>
                        <div className="shrink-0">
                          <span className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-bold',
                            isSelected ? 'bg-white text-slate-950' : 'text-slate-600'
                          )}>
                            {sale.payment_mode}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={cn('text-xs sm:text-sm font-extrabold font-mono', isSelected ? 'text-white' : 'text-slate-900')}>
                            {formatINR(sale.grand_total)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  filteredPurchases.map((purchase) => {
                    const isSelected = currentPurchase?.id === purchase.id;
                    return (
                      <div
                        key={purchase.id}
                        onClick={() => {
                          setSelectedId(purchase.id);
                          setMobileTab('detail');
                        }}
                        className={cn(
                          'p-3 sm:p-3.5 px-4 rounded-full flex items-center justify-between gap-3 transition-all cursor-pointer select-none',
                          isSelected ? 'bg-[#161922] text-white shadow-xl scale-[1.01] ring-1 ring-white/10' : 'bg-transparent hover:bg-slate-50 text-slate-800'
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-xs sm:text-sm font-bold truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                            {getSupplierName(purchase.supplier_id)}
                          </p>
                          <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            #{purchase.purchase_number} • {format(parseISO(purchase.purchase_date), 'dd MMM yyyy')}
                          </p>
                        </div>
                        <div className="shrink-0">
                          <span className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-bold',
                            isSelected ? 'bg-white text-slate-950' : 'text-slate-600'
                          )}>
                            {purchase.invoice_number || 'No Inv'}
                          </span>
                        </div>
                        <div className="text-right shrink-0">
                          <p className={cn('text-xs sm:text-sm font-extrabold font-mono', isSelected ? 'text-white' : 'text-slate-900')}>
                            {formatINR(purchase.total_amount)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Right Detail Panel */}
              <div className={cn('lg:col-span-7', mobileTab === 'list' ? 'hidden lg:block' : 'block')}>
                {reportTab === 'profit' && currentProfitRow ? (
                  <div className="card-inner-glow text-white rounded-[28px] p-5 sm:p-7 border border-white/15 shadow-2xl flex flex-col justify-between min-h-[500px]">
                    <div className="lg:hidden flex items-center justify-between pb-3.5 border-b border-white/10 mb-3">
                      <button
                        type="button"
                        onClick={() => setMobileTab('list')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-white text-xs font-semibold"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Back to list</span>
                      </button>
                      <span className="text-xs text-slate-400 font-mono">#{currentProfitRow.sale.invoice_number}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-5 border-b border-white/10">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Invoice</span>
                        <p className="text-lg font-extrabold font-mono text-white mt-1"># {currentProfitRow.sale.invoice_number}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{format(parseISO(currentProfitRow.sale.sale_date), 'dd MMM yyyy')}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Customer</span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-sm font-bold text-white truncate">{getBuyerName(currentProfitRow.sale.buyer_id)}</span>
                          <Building2 className="h-4 w-4 text-[#D4F53C] shrink-0" />
                        </div>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Linked Purchase</span>
                        <p className="text-sm font-bold font-mono text-white mt-1">
                          {currentProfitRow.linkedPurchase ? `# ${currentProfitRow.linkedPurchase.purchase_number}` : 'Not Linked'}
                        </p>
                      </div>
                    </div>

                    <div className="py-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-extrabold text-white">{formatINR(currentProfitRow.saleAmount)}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                        </div>
                        <span className="text-[11px] text-slate-400 mt-2">Sale Amount</span>
                      </div>
                      <div className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-extrabold text-white">
                            {currentProfitRow.purchaseCost !== null ? formatINR(currentProfitRow.purchaseCost) : formatINR(currentProfitRow.estimatedCost)}
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                        </div>
                        <span className="text-[11px] text-slate-400 mt-2">
                          {currentProfitRow.purchaseCost !== null ? 'Linked COGS' : 'Est. COGS'}
                        </span>
                      </div>
                      <div className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                        <div className="flex items-center justify-between">
                          <span className={cn('text-sm font-extrabold', (currentProfitRow.profitAmt ?? 0) >= 0 ? 'text-[#D4F53C]' : 'text-rose-400')}>
                            {currentProfitRow.profitAmt !== null ? formatINR(currentProfitRow.profitAmt) : '—'}
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-[#D4F53C]" />
                        </div>
                        <span className="text-[11px] text-slate-400 mt-2">Net Profit</span>
                      </div>
                      <div className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-extrabold text-white">
                            {currentProfitRow.marginPct !== null ? `${currentProfitRow.marginPct.toFixed(1)}%` : '—'}
                          </span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                        </div>
                        <span className="text-[11px] text-slate-400 mt-2">Margin %</span>
                      </div>
                    </div>

                    <div className="pt-5 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Invoice Total</span>
                        <span className="text-lg font-extrabold font-mono text-white">{formatINR(currentProfitRow.saleAmount)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/invoice/${currentProfitRow.sale.id}`)}
                        className="px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide flex items-center gap-1.5"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Invoice</span>
                      </button>
                    </div>
                  </div>
                ) : reportTab === 'sales' && currentSale ? (
                  <div className="card-inner-glow text-white rounded-[28px] p-5 sm:p-7 border border-white/15 shadow-2xl flex flex-col justify-between min-h-[500px]">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-5 border-b border-white/10">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Invoice</span>
                        <p className="text-lg font-extrabold font-mono text-white mt-1"># {currentSale.invoice_number}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{format(parseISO(currentSale.sale_date), 'dd MMM yyyy')}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Customer</span>
                        <p className="text-sm font-bold text-white mt-1 truncate">{getBuyerName(currentSale.buyer_id)}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Payment Mode</span>
                        <p className="text-sm font-bold text-white mt-1">{currentSale.payment_mode}</p>
                      </div>
                    </div>

                    <div className="py-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(currentSale.sale_items || []).slice(0, 4).map((it: any, idx: number) => (
                        <div key={it.id || idx} className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                          <span className="text-xs font-extrabold text-white">{formatINR(it.total_amount)}</span>
                          <div className="mt-2">
                            <span className="text-[11px] text-slate-400 truncate block">{it.products?.name || `Item #${idx + 1}`}</span>
                            <span className="text-[10px] text-slate-500 block">{it.quantity} qty &times; {formatINR(it.unit_price)}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-5 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Grand Total</span>
                        <span className="text-lg font-extrabold font-mono text-white">{formatINR(currentSale.grand_total)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/invoice/${currentSale.id}`)}
                        className="px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide flex items-center gap-1.5"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>View Invoice</span>
                      </button>
                    </div>
                  </div>
                ) : reportTab === 'purchases' && currentPurchase ? (
                  <div className="card-inner-glow text-white rounded-[28px] p-5 sm:p-7 border border-white/15 shadow-2xl flex flex-col justify-between min-h-[500px]">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-5 border-b border-white/10">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Purchase</span>
                        <p className="text-lg font-extrabold font-mono text-white mt-1"># {currentPurchase.purchase_number}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{format(parseISO(currentPurchase.purchase_date), 'dd MMM yyyy')}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Supplier</span>
                        <p className="text-sm font-bold text-white mt-1 truncate">{getSupplierName(currentPurchase.supplier_id)}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Invoice No</span>
                        <p className="text-sm font-bold font-mono text-white mt-1">{currentPurchase.invoice_number || '-'}</p>
                      </div>
                    </div>

                    <div className="py-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(currentPurchase.purchase_items || []).slice(0, 4).map((it: any, idx: number) => (
                        <div key={it.id || idx} className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                          <span className="text-xs font-extrabold text-white">{formatINR(it.total_amount)}</span>
                          <div className="mt-2">
                            <span className="text-[11px] text-slate-400 truncate block">{it.products?.name || `Item #${idx + 1}`}</span>
                            <span className="text-[10px] text-slate-500 block">{it.quantity} qty &times; {formatINR(it.unit_price)}</span>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-5 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Total Amount</span>
                        <span className="text-lg font-extrabold font-mono text-white">{formatINR(currentPurchase.total_amount)}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/purchases/edit/${currentPurchase.id}`)}
                        className="px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide"
                      >
                        Edit Purchase
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-white/10 flex items-center justify-center text-slate-500 text-sm">
                    Select a record from the list to preview details
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Table View */
          <div className="bg-[#0D152B] border border-white/10 rounded-3xl p-5 shadow-2xl overflow-hidden">
            <div className="overflow-x-auto">
              {reportTab === 'profit' ? (
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-400">Invoice #</TableHead>
                      <TableHead className="text-slate-400">Customer</TableHead>
                      <TableHead className="text-slate-400">Linked Purchase #</TableHead>
                      <TableHead className="text-slate-400 text-right">Sale Amount</TableHead>
                      <TableHead className="text-slate-400 text-right">Purchase Cost</TableHead>
                      <TableHead className="text-slate-400 text-right">Profit</TableHead>
                      <TableHead className="text-slate-400 text-right">Margin %</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {profitRows.map(({ sale, linkedPurchase, saleAmount, purchaseCost, profitAmt, marginPct }) => (
                      <TableRow key={sale.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="text-xs text-slate-300">{format(parseISO(sale.sale_date), 'dd/MM/yyyy')}</TableCell>
                        <TableCell className="font-mono text-xs font-bold text-white">{sale.invoice_number}</TableCell>
                        <TableCell className="text-xs text-slate-200">{getBuyerName(sale.buyer_id)}</TableCell>
                        <TableCell className="text-xs font-mono text-slate-300">
                          {linkedPurchase ? linkedPurchase.purchase_number : <span className="text-slate-500 italic">Not linked</span>}
                        </TableCell>
                        <TableCell className="text-right text-xs font-mono text-slate-200">{formatINR(saleAmount)}</TableCell>
                        <TableCell className="text-right text-xs font-mono text-slate-300">{purchaseCost !== null ? formatINR(purchaseCost) : '—'}</TableCell>
                        <TableCell className={cn('text-right text-xs font-bold font-mono', (profitAmt ?? 0) >= 0 ? 'text-[#D4F53C]' : 'text-rose-400')}>
                          {profitAmt !== null ? formatINR(profitAmt) : '—'}
                        </TableCell>
                        <TableCell className="text-right text-xs font-mono text-slate-300">
                          {marginPct !== null ? `${marginPct.toFixed(1)}%` : '—'}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : reportTab === 'sales' ? (
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-400">Invoice #</TableHead>
                      <TableHead className="text-slate-400">Customer</TableHead>
                      <TableHead className="text-slate-400">Payment</TableHead>
                      <TableHead className="text-slate-400 text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSales.map((sale) => (
                      <TableRow key={sale.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="text-xs text-slate-300">{format(parseISO(sale.sale_date), 'dd/MM/yyyy')}</TableCell>
                        <TableCell className="font-mono text-xs font-bold text-white">{sale.invoice_number}</TableCell>
                        <TableCell className="text-xs text-slate-200">{getBuyerName(sale.buyer_id)}</TableCell>
                        <TableCell className="text-xs text-slate-300">{sale.payment_mode}</TableCell>
                        <TableCell className="text-right text-xs font-extrabold font-mono text-[#D4F53C]">{formatINR(sale.grand_total)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-400">Purchase #</TableHead>
                      <TableHead className="text-slate-400">Supplier</TableHead>
                      <TableHead className="text-slate-400">Invoice #</TableHead>
                      <TableHead className="text-slate-400 text-right">Amount</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredPurchases.map((purchase) => (
                      <TableRow key={purchase.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="text-xs text-slate-300">{format(parseISO(purchase.purchase_date), 'dd/MM/yyyy')}</TableCell>
                        <TableCell className="font-mono text-xs font-bold text-white">{purchase.purchase_number}</TableCell>
                        <TableCell className="text-xs text-slate-200">{getSupplierName(purchase.supplier_id)}</TableCell>
                        <TableCell className="text-xs text-slate-300">{purchase.invoice_number || '-'}</TableCell>
                        <TableCell className="text-right text-xs font-extrabold font-mono text-[#D4F53C]">{formatINR(purchase.total_amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
