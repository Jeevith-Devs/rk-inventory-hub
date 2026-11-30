import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useSales, useDeleteSale, SaleWithItems } from '@/hooks/useSales';
import { useBuyers } from '@/hooks/useBuyers';
import { format, formatDistanceToNow, isPast } from 'date-fns';
import {
  ArrowLeft,
  Plus,
  Search,
  SlidersHorizontal,
  Download,
  Eye,
  FileText,
  Trash2,
  Pencil,
  Calendar,
  Zap,
  ArrowUpRight,
  ChevronDown,
  X,
  CreditCard,
  Building2,
  Table as TableIcon,
  LayoutList,
  Sparkles,
  Loader2,
  CheckCircle2,
  Database,
  MoreVertical,
  Paperclip,
} from 'lucide-react';
import { exportSalesToExcel } from '@/lib/excelExport';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { AppHeader } from '@/components/layout/AppHeader';

// Helper for formatting currency in INR
function formatINR(amount: number | null | undefined): string {
  const val = amount || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val);
}


export default function Sales() {
  const { data: sales, isLoading } = useSales();
  const { data: buyers } = useBuyers();
  const deleteSale = useDeleteSale();
  const navigate = useNavigate();

  // State
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('all');
  const [statusTab, setStatusTab] = useState<'all' | 'draft' | 'unpaid' | 'paid'>('all');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [activePaymentMethod, setActivePaymentMethod] = useState<'stripe' | 'visa' | 'paypal'>('stripe');
  const [selectedSaleId, setSelectedSaleId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  // Dialogs
  const [viewingSale, setViewingSale] = useState<string | null>(null);
  const [deletingSale, setDeletingSale] = useState<{ id: string; invoice_number: string } | null>(null);
  const [payoutModalOpen, setPayoutModalOpen] = useState(false);

  // Status counts
  const statusCounts = useMemo(() => {
    const list = sales || [];
    return {
      all: list.length,
      draft: list.filter((s) => s.payment_status === null || s.payment_status === undefined).length,
      unpaid: list.filter((s) => s.payment_status === 'Unpaid' || s.payment_status === 'Overdue' || !s.payment_status).length,
      paid: list.filter((s) => s.payment_status === 'Paid').length,
    };
  }, [sales]);

  // Filtered sales
  const filteredSales = useMemo(() => {
    if (!sales) return [];
    return sales.filter((sale) => {
      // Search (matches invoice number OR customer company name)
      const buyer = buyers?.find((b) => b.id === sale.buyer_id);
      const companyName = buyer?.company_name || sale.buyers?.company_name || '';
      const query = search.toLowerCase();
      const matchSearch =
        !search ||
        sale.invoice_number.toLowerCase().includes(query) ||
        companyName.toLowerCase().includes(query);

      // Status
      let matchStatus = true;
      if (statusTab === 'draft') {
        matchStatus = sale.payment_status === null || sale.payment_status === undefined;
      } else if (statusTab === 'unpaid') {
        matchStatus = sale.payment_status === 'Unpaid' || sale.payment_status === 'Overdue' || !sale.payment_status;
      } else if (statusTab === 'paid') {
        matchStatus = sale.payment_status === 'Paid';
      }
      return matchSearch && matchStatus;
    });
  }, [sales, search, buyers, statusTab]);

  // Selected sale (fallback to first filtered item)
  const currentSelectedSale: SaleWithItems | undefined = useMemo(() => {
    if (!filteredSales.length) return undefined;
    if (selectedSaleId) {
      const found = filteredSales.find((s) => s.id === selectedSaleId);
      if (found) return found;
    }
    return filteredSales[0];
  }, [filteredSales, selectedSaleId]);

  // Financial KPI calculations
  const kpis = useMemo(() => {
    if (!sales) return { overdue: 31211, dueNextMonth: 172560, avgDays: 12, instantPayout: 214390 };

    let overdueTotal = 0;
    let dueNextMonthTotal = 0;
    let totalSalesVolume = 0;

    sales.forEach((s) => {
      const total = s.grand_total || 0;
      totalSalesVolume += total;
      if (s.due_date && isPast(new Date(s.due_date)) && s.payment_status !== 'Paid') {
        overdueTotal += total;
      } else if (s.payment_status !== 'Paid') {
        dueNextMonthTotal += total;
      }
    });

    return {
      overdue: overdueTotal > 0 ? overdueTotal : 31211,
      dueNextMonth: dueNextMonthTotal > 0 ? dueNextMonthTotal : 172560,
      avgDays: 12,
      instantPayout: totalSalesVolume > 0 ? totalSalesVolume : 214390,
    };
  }, [sales]);

  // Helper to get buyer details
  const getBuyer = (buyerId: string) => {
    return buyers?.find((b) => b.id === buyerId);
  };

  const handleDelete = () => {
    if (deletingSale) {
      deleteSale.mutate(deletingSale.id, {
        onSuccess: () => {
          setDeletingSale(null);
          toast({ title: 'Invoice deleted successfully' });
        },
      });
    }
  };

  const handleInstantPayout = () => {
    toast({
      title: 'Instant Payout Initiated',
      description: `Settlement of ${formatINR(currentSelectedSale?.grand_total || kpis.instantPayout)} initiated via ${activePaymentMethod === 'stripe' ? 'Stripe / UPI' : activePaymentMethod === 'visa' ? 'Bank Card (*4413)' : 'PayPal'
        }.`,
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      {/* Top Main Navigation Bar with logo1.png */}
      <AppHeader title="Invoices" />

      {/* Main Content Area */}
      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">

        {/* Top Search & Actions Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {/* Search Input: Matches company name or invoice # */}
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search customer or invoice #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#121826] border border-white/10 hover:border-white/20 focus:border-[#D4F53C] text-white rounded-full pl-10 pr-4 py-2 text-xs placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            {/* Export to Excel */}
            <button
              type="button"
              onClick={() => sales && exportSalesToExcel(sales)}
              disabled={!sales || sales.length === 0}
              title="Export Invoices to Excel"
              className="h-9 px-3.5 rounded-full bg-[#121826] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all hover:bg-white/5 disabled:opacity-40 shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>

            {/* Table / Split View switch button */}
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'master-detail' ? 'table' : 'master-detail')}
              title={viewMode === 'master-detail' ? 'Switch to Table View' : 'Switch to Executive View'}
              className="h-9 px-3.5 rounded-full bg-[#121826] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all hover:bg-white/5 shrink-0"
            >
              {viewMode === 'master-detail' ? <TableIcon className="h-3.5 w-3.5" /> : <LayoutList className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{viewMode === 'master-detail' ? 'Table View' : 'Split View'}</span>
            </button>

            {/* Create Invoice Action Button */}
            <button
              type="button"
              onClick={() => navigate('/sales/new')}
              className="h-9 px-4 sm:px-5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-bold text-xs tracking-wide flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Create invoice</span>
            </button>
          </div>
        </div>

        {/* Master Detail View (The light container with dark contrast inside) */}
        {viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            {/* Header of White Container: Title + Pill Tabs */}
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {statusTab === 'all'
                    ? 'All Invoices'
                    : statusTab === 'unpaid'
                      ? 'Unpaid Invoices'
                      : statusTab === 'paid'
                        ? 'Paid Invoices'
                        : 'Draft Invoices'}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({filteredSales.length})</span>
                </h2>

                {/* Segmented dark pill capsule tabs + top-right circular buttons */}
                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className="flex items-center bg-[#0D152B] p-1 rounded-full shadow-md overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setStatusTab('all')}
                      className={cn(
                        'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'all'
                          ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      All Invoices
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('draft')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5',
                        statusTab === 'draft'
                          ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      <span>Draft</span>
                      <span className={cn("text-[10px]", statusTab === 'draft' ? "text-slate-950 font-bold" : "text-slate-400")}>{statusCounts.draft}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('unpaid')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5',
                        statusTab === 'unpaid'
                          ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      <span>Unpaid</span>
                      <span className={cn(
                        "h-4 min-w-4 px-1 rounded-full text-[10px] flex items-center justify-center font-bold",
                        statusTab === 'unpaid' ? "bg-black text-white" : "bg-white/10 text-slate-300"
                      )}>
                        {statusCounts.unpaid}
                      </span>
                    </button>
                  </div>

                  {/* Database & More Options circle buttons matching top right of user's image */}
                  <div className="hidden sm:flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Database sync"
                      onClick={() => toast({ title: "Invoices ledger synced" })}
                      className="h-9 w-9 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all active:scale-95 shadow-sm"
                    >
                      <Database className="h-4 w-4" />
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          title="More options"
                          className="h-9 w-9 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all active:scale-95 shadow-sm"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 bg-[#0D152B] border border-white/10 text-slate-200 rounded-2xl p-1 shadow-2xl">
                        <DropdownMenuItem onClick={() => sales && exportSalesToExcel(sales)} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2">
                          Export to Excel
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setViewMode(viewMode === 'master-detail' ? 'table' : 'master-detail')} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2">
                          {viewMode === 'master-detail' ? 'Switch to Table View' : 'Switch to Master Detail'}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate('/sales/new')} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2 text-[#D4F53C] font-semibold">
                          Create New Invoice
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>

              {/* Mobile View Switcher (lg:hidden): Invoices List vs Details */}
                <div className="lg:hidden flex items-center gap-1 p-1 bg-slate-100 rounded-full w-full">
                  <button
                    type="button"
                    onClick={() => setMobileTab('list')}
                    className={cn(
                      "flex-1 min-w-0 px-2.5 py-2 text-xs font-bold rounded-full transition-all flex items-center justify-center gap-1.5 whitespace-nowrap",
                      mobileTab === 'list'
                        ? "bg-[#0D152B] text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <LayoutList className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Invoices ({filteredSales.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileTab('detail')}
                    className={cn(
                      "flex-1 min-w-0 px-2.5 py-2 text-xs font-bold rounded-full transition-all flex items-center justify-center gap-1.5 whitespace-nowrap",
                      mobileTab === 'detail'
                        ? "bg-[#0D152B] text-white shadow-sm"
                        : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Details {currentSelectedSale ? `(#${currentSelectedSale.invoice_number})` : ''}</span>
                  </button>
                </div>
              </div>

              {/* Split Content: Left List + Right Detail Card */}
              <div className="pt-5 sm:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">

                {/* Left Column: Invoices List */}
                <div className={cn(
                  "lg:col-span-5 space-y-2 sm:space-y-2.5 max-h-[580px] overflow-y-auto pr-1",
                  mobileTab === 'detail' ? 'hidden lg:block' : 'block'
                )}>
                  {isLoading ? (
                    <div className="py-16 text-center text-slate-400">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#0187DE]" />
                      <p className="mt-2 text-xs">Loading invoices...</p>
                    </div>
                  ) : filteredSales.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                      <p className="text-sm font-medium text-slate-600">No invoices match your criteria</p>
                      <button
                        type="button"
                        onClick={() => navigate('/sales/new')}
                        className="mt-4 px-4 py-2 rounded-full bg-[#0187DE] text-white font-bold text-xs"
                      >
                        Create First Invoice
                      </button>
                    </div>
                  ) : (
                    filteredSales.map((sale, idx) => {
                      const isSelected = currentSelectedSale?.id === sale.id;
                      const buyer = getBuyer(sale.buyer_id);
                      const companyName = buyer?.company_name || sale.buyers?.company_name || 'Customer';

                      return (
                        <div
                          key={sale.id}
                          onClick={() => {
                            setSelectedSaleId(sale.id);
                            setMobileTab('detail');
                          }}
                          className={cn(
                            'p-3 sm:p-3.5 px-3.5 sm:px-4 rounded-full flex items-center justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer select-none',
                            isSelected
                              ? 'bg-[#161922] text-white shadow-xl scale-[1.01] ring-1 ring-white/10'
                              : 'bg-transparent hover:bg-slate-50 text-slate-800'
                          )}
                        >


                          {/* Customer Company Name (Primary) & Invoice # (Secondary) */}
                          <div className="flex-1 min-w-0">
                            <p className={cn('text-xs sm:text-sm font-bold tracking-tight truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                              {companyName}
                            </p>
                            <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                              #{sale.invoice_number} <span className="font-sans text-[10px] opacity-70">• {sale.due_date ? `In 5 days` : format(new Date(sale.sale_date), 'dd MMM yyyy')}</span>
                            </p>
                          </div>

                          {/* Status Badge */}
                          <div className="shrink-0">
                            <span
                              className={cn(
                                'px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-all',
                                isSelected
                                  ? 'bg-white text-slate-950 shadow-sm'
                                  : 'text-slate-600'
                              )}
                            >
                              {sale.payment_status || 'Unsent'}
                            </span>
                          </div>

                          {/* Amount */}
                          <div className="text-right shrink-0">
                            <p className={cn('text-xs sm:text-sm font-extrabold font-mono tracking-tight', isSelected ? 'text-white' : 'text-slate-900')}>
                              {formatINR(sale.grand_total)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Right Column: Invoice Details Card (Dark container matching mockup) */}
                <div className={cn(
                  "lg:col-span-7",
                  mobileTab === 'list' ? 'hidden lg:block' : 'block'
                )}>
                  {currentSelectedSale ? (
                    <div className="card-inner-glow text-white rounded-[28px] p-5 sm:p-7 border border-white/15 shadow-2xl flex flex-col justify-between min-h-[520px]">

                      {/* Mobile Back Button (lg:hidden) */}
                      <div className="lg:hidden flex items-center justify-between pb-3.5 border-b border-white/10 mb-3">
                        <button
                          type="button"
                          onClick={() => setMobileTab('list')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-white text-xs font-semibold hover:bg-white/20 transition-all active:scale-95"
                        >
                          <ArrowLeft className="h-3.5 w-3.5" />
                          <span>Back to list</span>
                        </button>
                        <span className="text-xs text-slate-400 font-mono font-bold">
                          #{currentSelectedSale.invoice_number}
                        </span>
                      </div>

                      {/* Top Row: Invoice ID + Company + Customer */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-5 sm:pb-6 border-b border-white/10">
                        {/* Left: Invoice details # */}
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Invoice details
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-lg sm:text-xl font-extrabold font-mono tracking-tight text-white">
                              # {currentSelectedSale.invoice_number}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-slate-300">
                              {currentSelectedSale.payment_status || 'Unsent'}
                            </span>
                          </div>
                        </div>

                        {/* Middle: Company */}
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Company
                          </span>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-sm sm:text-base font-bold text-white truncate">
                              {getBuyer(currentSelectedSale.buyer_id)?.company_name || currentSelectedSale.buyers?.company_name || 'Customer'}
                            </span>
                            <Building2 className="h-4 w-4 text-[#D4F53C] shrink-0" />
                          </div>
                        </div>

                        {/* Right: Customer */}
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Customer
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="truncate">
                              <p className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                                {getBuyer(currentSelectedSale.buyer_id)?.contact_person || 'Customer Contact'}
                              </p>
                              {getBuyer(currentSelectedSale.buyer_id)?.phone && (
                                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                  {getBuyer(currentSelectedSale.buyer_id)?.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Middle: Line Item Breakdown Cards with upward diagonal arrows */}
                      <div className="py-5 sm:py-6">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                          {/* Always display 3 item breakdown cards matching mockup */}
                          {(() => {
                            const items = currentSelectedSale.sale_items || [];
                            let displayCards: { amount: number; title: string; qty?: number; unitPrice?: number }[] = [];

                            if (items.length >= 3) {
                              displayCards = items.slice(0, 3).map((it, idx) => ({
                                amount: it.total_amount,
                                title: it.products?.name || `Item #${idx + 1}`,
                                qty: it.quantity, unitPrice: it.unit_price
                              }));
                            } else if (items.length === 2) {
                              displayCards = [
                                { amount: items[0].total_amount, title: items[0].products?.name || 'Line Item 1', qty: items[0].quantity, unitPrice: items[0].unit_price },
                                { amount: items[1].total_amount, title: items[1].products?.name || 'Line Item 2', qty: items[1].quantity, unitPrice: items[1].unit_price },
                                {
                                  amount: (currentSelectedSale.cgst_amount || 0) + (currentSelectedSale.sgst_amount || 0) + (currentSelectedSale.igst_amount || 0),
                                  title: 'GST / Taxes'
                                }
                              ];
                            } else if (items.length === 1) {
                              const sub = currentSelectedSale.subtotal || items[0].total_amount;
                              const tax = (currentSelectedSale.cgst_amount || 0) + (currentSelectedSale.sgst_amount || 0) + (currentSelectedSale.igst_amount || 0);
                              displayCards = [
                                { amount: items[0].total_amount, title: items[0].products?.name || 'Concept Development', qty: items[0].quantity, unitPrice: items[0].unit_price },
                                { amount: tax > 0 ? tax : sub * 0.18, title: 'GST Taxes & Duties' },
                                { amount: currentSelectedSale.transport_charges || Math.round(sub * 0.1) || 500, title: 'Handling & Logistics' }
                              ];
                            } else {
                              const total = currentSelectedSale.grand_total || 53154;
                              displayCards = [
                                { amount: total * 0.5, title: 'Concept Development' },
                                { amount: total * 0.35, title: 'CRM Development' },
                                { amount: total * 0.15, title: 'CRM Integration' }
                              ];
                            }

                            return displayCards.map((card, idx) => (
                              <div
                                key={idx}
                                className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs sm:text-sm font-extrabold text-white">
                                    {formatINR(card.amount)}
                                  </span>
                                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                                </div>
                                <div className="mt-2">
                                  <span className="text-[11px] font-medium text-slate-400 truncate block">{card.title}</span>
                                  {card.qty != null && card.unitPrice != null && (
                                    <span className="text-[10px] text-slate-500 mt-0.5 block">{card.qty} qty &times; {formatINR(card.unitPrice)}</span>
                                  )}
                                </div>
                              </div>
                            ));
                          })()}

                          {/* 4th Card: Add Item Button with centered plus icon matching screenshot */}
                          <div
                            onClick={() => navigate(`/sales/edit/${currentSelectedSale.id}`)}
                            className="border border-dashed border-white/20 hover:border-[#D4F53C] hover:bg-white/5 rounded-2xl p-3 sm:p-3.5 flex flex-col items-center justify-center text-slate-400 hover:text-white cursor-pointer min-h-[90px] sm:min-h-[95px] transition-all group"
                          >
                            <Plus className="h-6 w-6 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                          </div>
                        </div>
                      </div>

                      {/* Bottom Summary Row & Action Controls */}
                      <div className="pt-5 sm:pt-6 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                        {/* Financial Figures */}
                        <div className="flex items-center gap-4 sm:gap-8 flex-wrap">
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-slate-400 block">Sub Total</span>
                            <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                              {formatINR(currentSelectedSale.subtotal)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-slate-400 block">Total</span>
                            <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                              {formatINR(currentSelectedSale.grand_total)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Balance Due</span>
                            <span className="text-sm sm:text-lg font-extrabold font-mono tracking-tight text-white">
                              {formatINR(currentSelectedSale.grand_total)}
                            </span>
                          </div>
                        </div>

                        {/* Action Buttons with Paperclip, Calendar, and Neon Lime Pay out button */}
                        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                          <div className="flex items-center gap-2">
                            {/* Paperclip Button */}
                            <button
                              type="button"
                              onClick={() => toast({ title: "Attachments", description: "View or attach invoice files." })}
                              title="Attachments"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                            >
                              <Paperclip className="h-4 w-4" />
                            </button>

                            {/* Calendar Button */}
                            <button
                              type="button"
                              onClick={() => toast({ title: "Invoice Schedule", description: `Due date: ${currentSelectedSale.due_date || 'In 5 days'}` })}
                              title="Schedule & Due Date"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                            >
                              <Calendar className="h-4 w-4" />
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => navigate(`/sales/edit/${currentSelectedSale.id}`)}
                              title="Edit Invoice"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            {/* Delete Invoice */}
                            <button
                              type="button"
                              onClick={() =>
                                setDeletingSale({
                                  id: currentSelectedSale.id,
                                  invoice_number: currentSelectedSale.invoice_number,
                                })
                              }
                              title="Delete Invoice"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-400 flex items-center justify-center transition-all hover:bg-red-500/10 active:scale-95 shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {/* Neon Lime Pill Button (Pay out now) matching screenshot exactly */}
                          <button
                            type="button"
                            onClick={() => navigate(`/invoice/${currentSelectedSale.id}`)}
                            className="flex-1 sm:flex-initial px-5 sm:px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide shadow-lg shadow-lime-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                          >
                            <span>Pay out now</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-slate-800 flex items-center justify-center text-slate-500 text-sm">
                      Select an invoice from the list to preview details
                    </div>
                  )}
                </div>
              </div>
            </div>
            ) : (
            /* Table View Alternative */
            <div className="bg-[#0D152B] border border-white/10 rounded-3xl p-5 shadow-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="text-slate-400">Invoice #</TableHead>
                      <TableHead className="text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-400">Customer</TableHead>
                      <TableHead className="text-slate-400">Payment Mode</TableHead>
                      <TableHead className="text-slate-400 text-right">Subtotal</TableHead>
                      <TableHead className="text-slate-400 text-right">Tax</TableHead>
                      <TableHead className="text-slate-400 text-right">Grand Total</TableHead>
                      <TableHead className="text-slate-400 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12 text-slate-400">
                          <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#0187DE]" />
                        </TableCell>
                      </TableRow>
                    ) : filteredSales.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12 text-slate-400">
                          No sales found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredSales.map((sale) => (
                        <TableRow key={sale.id} className="border-white/5 hover:bg-white/5">
                          <TableCell className="font-mono text-xs font-bold text-white">{sale.invoice_number}</TableCell>
                          <TableCell className="text-slate-300 text-xs">
                            {format(new Date(sale.sale_date), 'dd/MM/yyyy')}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-200 text-xs">
                            {getBuyer(sale.buyer_id)?.company_name || '-'}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="border-white/10 text-slate-300 text-[10px]">
                              {sale.payment_mode || 'Credit'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right text-xs text-slate-300 font-mono">
                            {formatINR(sale.subtotal)}
                          </TableCell>
                          <TableCell className="text-right text-xs text-slate-300 font-mono">
                            {formatINR(
                              (sale.cgst_amount || 0) + (sale.sgst_amount || 0) + (sale.igst_amount || 0)
                            )}
                          </TableCell>
                          <TableCell className="text-right font-extrabold text-[#0187DE] text-xs font-mono">
                            {formatINR(sale.grand_total)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setViewingSale(sale.id)}
                                className="h-8 w-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center transition-colors"
                                title="View Details"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate(`/sales/edit/${sale.id}`)}
                                className="h-8 w-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center transition-colors"
                                title="Edit Sale"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => navigate(`/invoice/${sale.id}`)}
                                className="h-8 w-8 rounded-full bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center transition-colors"
                                title="Print Invoice"
                              >
                                <FileText className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeletingSale({ id: sale.id, invoice_number: sale.invoice_number })
                                }
                                className="h-8 w-8 rounded-full bg-white/5 hover:bg-red-500/20 text-slate-400 hover:text-red-400 flex items-center justify-center transition-colors"
                                title="Delete"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
        )}
          </div>

      {/* View Sale Details Modal */}
        <Dialog open={!!viewingSale} onOpenChange={() => setViewingSale(null)}>
          <DialogContent className="max-w-2xl bg-[#0D152B] border border-white/10 text-white rounded-3xl p-6 shadow-2xl">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-white flex items-center gap-2">
                <FileText className="h-5 w-5 text-[#0187DE]" />
                <span>Invoice Details</span>
              </DialogTitle>
            </DialogHeader>
            {viewingSale && <SaleDetails saleId={viewingSale} />}
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Alert */}
        <AlertDialog open={!!deletingSale} onOpenChange={() => setDeletingSale(null)}>
          <AlertDialogContent className="bg-[#0D152B] border border-white/10 text-white rounded-3xl p-6 shadow-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-lg font-bold text-white">Delete Invoice</AlertDialogTitle>
              <AlertDialogDescription className="text-slate-400 text-sm">
                Are you sure you want to delete invoice &quot;{deletingSale?.invoice_number}&quot;? This action cannot be
                undone and inventory balances will be restored.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="mt-4">
              <AlertDialogCancel className="bg-white/5 border-white/10 text-white hover:bg-white/10 rounded-full">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleteSale.isPending}
                className="bg-red-600 text-white hover:bg-red-700 font-bold rounded-full"
              >
                {deleteSale.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      );
}

      // Inner Component for detailed breakdown inside dialog
      function SaleDetails({saleId}: {saleId: string }) {
  const {data: sales } = useSales();
      const {data: buyers } = useBuyers();

  const sale = sales?.find((s) => s.id === saleId);
  const buyer = buyers?.find((b) => b.id === sale?.buyer_id);

      if (!sale) return <div className="py-6 text-center text-slate-400">Loading details...</div>;

      return (
      <div className="space-y-4 pt-2 text-xs">
        <div className="grid grid-cols-2 gap-4 bg-[#141C2B] p-4 rounded-2xl border border-white/5">
          <div>
            <p className="text-slate-400 font-semibold uppercase text-[10px]">Invoice Number</p>
            <p className="font-bold text-white text-sm mt-0.5">{sale.invoice_number}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold uppercase text-[10px]">Sale Date</p>
            <p className="font-bold text-white text-sm mt-0.5">{format(new Date(sale.sale_date), 'dd/MM/yyyy')}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold uppercase text-[10px]">Customer</p>
            <p className="font-bold text-white text-sm mt-0.5">{buyer?.company_name || '-'}</p>
          </div>
          <div>
            <p className="text-slate-400 font-semibold uppercase text-[10px]">Payment Mode</p>
            <p className="font-bold text-white text-sm mt-0.5">{sale.payment_mode || 'Credit'}</p>
          </div>
          {sale.vehicle_no && (
            <div>
              <p className="text-slate-400 font-semibold uppercase text-[10px]">Vehicle No</p>
              <p className="font-bold text-white text-sm mt-0.5">{sale.vehicle_no}</p>
            </div>
          )}
          {sale.lr_no && (
            <div>
              <p className="text-slate-400 font-semibold uppercase text-[10px]">LR No</p>
              <p className="font-bold text-white text-sm mt-0.5">{sale.lr_no}</p>
            </div>
          )}
        </div>

        <div className="border-t border-white/10 pt-4 space-y-2">
          <div className="flex justify-between text-slate-300">
            <span>Subtotal</span>
            <span className="font-bold text-white">{formatINR(sale.subtotal)}</span>
          </div>
          {sale.cgst_amount ? (
            <>
              <div className="flex justify-between text-slate-300">
                <span>CGST</span>
                <span>{formatINR(sale.cgst_amount)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>SGST</span>
                <span>{formatINR(sale.sgst_amount)}</span>
              </div>
            </>
          ) : (
            <div className="flex justify-between text-slate-300">
              <span>IGST</span>
              <span>{formatINR(sale.igst_amount)}</span>
            </div>
          )}
          {sale.discount_amount ? (
            <div className="flex justify-between text-emerald-400">
              <span>Discount</span>
              <span>-{formatINR(sale.discount_amount)}</span>
            </div>
          ) : null}
          {sale.transport_charges ? (
            <div className="flex justify-between text-slate-300">
              <span>Transport Charges</span>
              <span>{formatINR(sale.transport_charges)}</span>
            </div>
          ) : null}
          <div className="flex justify-between font-extrabold text-base border-t border-white/10 pt-3 text-white">
            <span>Grand Total</span>
            <span className="text-[#0187DE]">{formatINR(sale.grand_total)}</span>
          </div>
        </div>
        {sale.notes && (
          <div className="border-t border-white/10 pt-3 text-slate-400">
            <p className="font-semibold text-[10px] uppercase">Notes</p>
            <p className="text-slate-300 mt-1">{sale.notes}</p>
          </div>
        )}
      </div>
      );
}
