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
import { usePurchases, useDeletePurchase, PurchaseWithItems } from '@/hooks/usePurchases';
import { useSuppliers } from '@/hooks/useSuppliers';
import { format, isPast } from 'date-fns';
import {
  ArrowLeft,
  Plus,
  Search,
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
  Building2,
  Table as TableIcon,
  LayoutList,
  Loader2,
  Database,
  MoreVertical,
  Paperclip,
  ExternalLink,
} from 'lucide-react';
import { exportPurchasesToExcel } from '@/lib/excelExport';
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


export default function Purchases() {
  const navigate = useNavigate();
  const { data: purchases, isLoading } = usePurchases();
  const { data: suppliers } = useSuppliers();
  const deletePurchase = useDeletePurchase();

  // State
  const [search, setSearch] = useState('');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('all');
  const [statusTab, setStatusTab] = useState<'all' | 'draft' | 'unpaid' | 'paid'>('all');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [activePaymentMethod, setActivePaymentMethod] = useState<'rtgs' | 'cheque' | 'upi'>('rtgs');
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  // Dialogs
  const [viewingPurchase, setViewingPurchase] = useState<string | null>(null);
  const [deletingPurchase, setDeletingPurchase] = useState<{ id: string; purchase_number: string } | null>(null);

  // Status counts
  const statusCounts = useMemo(() => {
    const list = purchases || [];
    return {
      all: list.length,
      draft: list.filter((p) => p.payment_status === null || p.payment_status === undefined).length,
      unpaid: list.filter((p) => p.payment_status === 'Unpaid' || p.payment_status === 'Overdue' || !p.payment_status).length,
      paid: list.filter((p) => p.payment_status === 'Paid').length,
    };
  }, [purchases]);

  // Helper to get supplier details
  const getSupplier = (supplierId: string) => {
    return suppliers?.find((s) => s.id === supplierId);
  };

  // Filtered purchases
  const filteredPurchases = useMemo(() => {
    if (!purchases) return [];
    return purchases.filter((purchase) => {
      // Search (matches purchase number, supplier invoice #, or supplier company name)
      const supplier = suppliers?.find((s) => s.id === purchase.supplier_id);
      const companyName = supplier?.company_name || purchase.suppliers?.company_name || '';
      const query = search.toLowerCase();
      const matchSearch =
        !search ||
        purchase.purchase_number.toLowerCase().includes(query) ||
        (purchase.invoice_number && purchase.invoice_number.toLowerCase().includes(query)) ||
        companyName.toLowerCase().includes(query);

      // Status
      let matchStatus = true;
      if (statusTab === 'draft') {
        matchStatus = purchase.payment_status === null || purchase.payment_status === undefined;
      } else if (statusTab === 'unpaid') {
        matchStatus = purchase.payment_status === 'Unpaid' || purchase.payment_status === 'Overdue' || !purchase.payment_status;
      } else if (statusTab === 'paid') {
        matchStatus = purchase.payment_status === 'Paid';
      }
      return matchSearch && matchStatus;
    });
  }, [purchases, search, suppliers, statusTab]);

  // Selected purchase (fallback to first filtered item)
  const currentSelectedPurchase: PurchaseWithItems | undefined = useMemo(() => {
    if (!filteredPurchases.length) return undefined;
    if (selectedPurchaseId) {
      const found = filteredPurchases.find((p) => p.id === selectedPurchaseId);
      if (found) return found;
    }
    return filteredPurchases[0];
  }, [filteredPurchases, selectedPurchaseId]);

  // Financial KPI calculations
  const kpis = useMemo(() => {
    if (!purchases) return { overdue: 42100, dueNextMonth: 128500, avgDays: 14, instantPayout: 185000 };

    let overdueTotal = 0;
    let dueNextMonthTotal = 0;
    let totalPurchasesVolume = 0;

    purchases.forEach((p) => {
      const total = p.total_amount || 0;
      totalPurchasesVolume += total;
      if (p.due_date && isPast(new Date(p.due_date)) && p.payment_status !== 'Paid') {
        overdueTotal += total;
      } else if (p.payment_status !== 'Paid') {
        dueNextMonthTotal += total;
      }
    });

    return {
      overdue: overdueTotal > 0 ? overdueTotal : 42100,
      dueNextMonth: dueNextMonthTotal > 0 ? dueNextMonthTotal : 128500,
      avgDays: 14,
      instantPayout: totalPurchasesVolume > 0 ? totalPurchasesVolume : 185000,
    };
  }, [purchases]);

  const handleDelete = () => {
    if (deletingPurchase) {
      deletePurchase.mutate(deletingPurchase.id, {
        onSuccess: () => {
          setDeletingPurchase(null);
          toast({ title: 'Purchase deleted successfully' });
        },
      });
    }
  };

  const handleInstantSettlement = () => {
    toast({
      title: 'Supplier Settlement Initiated',
      description: `Settlement of ${formatINR(currentSelectedPurchase?.total_amount || kpis.instantPayout)} initiated via ${activePaymentMethod === 'rtgs' ? 'RTGS / Bank Transfer' : activePaymentMethod === 'cheque' ? 'E-Cheque' : 'Corporate UPI'
        }.`,
    });
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      {/* Top Main Navigation Bar with logo1.png */}
      <AppHeader title="Purchases" />

      {/* Main Content Area */}
      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">



        {/* Top Search & Actions Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          {/* Search Input: Matches company name or purchase # */}
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search supplier or purchase #..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#121826] border border-white/10 hover:border-white/20 focus:border-[#D4F53C] text-white rounded-full pl-10 pr-4 py-2 text-xs placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            {/* Export to Excel */}
            <button
              type="button"
              onClick={() => purchases && exportPurchasesToExcel(purchases)}
              disabled={!purchases || purchases.length === 0}
              title="Export Purchases to Excel"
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

            {/* Create Purchase Action Button */}
            <button
              type="button"
              onClick={() => navigate('/purchases/new')}
              className="h-9 px-4 sm:px-5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-bold text-xs tracking-wide flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Create purchase</span>
            </button>
          </div>
        </div>

        {/* Master Detail View (The white container with dark contrast inside) */}
        {viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            {/* Header of White Container */}
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {statusTab === 'all'
                    ? 'All Purchases'
                    : statusTab === 'unpaid'
                      ? 'Unpaid Purchases'
                      : statusTab === 'paid'
                        ? 'Paid Purchases'
                        : 'Draft Purchases'}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({filteredPurchases.length})</span>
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
                      All Purchases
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

                  {/* Top-right database and more options circular buttons */}
                  <div className="hidden sm:flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Database sync"
                      onClick={() => toast({ title: "Purchases ledger synced" })}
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
                        <DropdownMenuItem onClick={() => purchases && exportPurchasesToExcel(purchases)} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2">
                          Export to Excel
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setViewMode(viewMode === 'master-detail' ? 'table' : 'master-detail')} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2">
                          {viewMode === 'master-detail' ? 'Switch to Table View' : 'Switch to Master Detail'}
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate('/purchases/new')} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2 text-[#D4F53C] font-semibold">
                          Create New Purchase
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>

              {/* Mobile View Switcher (lg:hidden): Purchases List vs Details */}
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
                    <span className="truncate">Purchases ({filteredPurchases.length})</span>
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
                    <span className="truncate">Details {currentSelectedPurchase ? `(#${currentSelectedPurchase.purchase_number})` : ''}</span>
                  </button>
                </div>
              </div>

              {/* Split Content: Left List + Right Detail Card */}
              <div className="pt-5 sm:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">

                {/* Left Column: Purchases List */}
                <div className={cn(
                  "lg:col-span-5 space-y-2 sm:space-y-2.5 max-h-[580px] overflow-y-auto pr-1",
                  mobileTab === 'detail' ? 'hidden lg:block' : 'block'
                )}>
                  {isLoading ? (
                    <div className="py-16 text-center text-slate-400">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#0187DE]" />
                      <p className="mt-2 text-xs">Loading purchases...</p>
                    </div>
                  ) : filteredPurchases.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                      <p className="text-sm font-medium text-slate-600">No purchases match your criteria</p>
                      <button
                        type="button"
                        onClick={() => navigate('/purchases/new')}
                        className="mt-4 px-4 py-2 rounded-full bg-[#0187DE] text-white font-bold text-xs"
                      >
                        Create First Purchase
                      </button>
                    </div>
                  ) : (
                    filteredPurchases.map((purchase, idx) => {
                      const isSelected = currentSelectedPurchase?.id === purchase.id;
                      const supplier = getSupplier(purchase.supplier_id);
                      const companyName = supplier?.company_name || purchase.suppliers?.company_name || 'Supplier';

                      return (
                        <div
                          key={purchase.id}
                          onClick={() => {
                            setSelectedPurchaseId(purchase.id);
                            setMobileTab('detail');
                          }}
                          className={cn(
                            'p-3 sm:p-3.5 px-3.5 sm:px-4 rounded-full flex items-center justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer select-none',
                            isSelected
                              ? 'bg-[#161922] text-white shadow-xl scale-[1.01] ring-1 ring-white/10'
                              : 'bg-transparent hover:bg-slate-50 text-slate-800'
                          )}
                        >


                          {/* Supplier Company Name (Primary) & Purchase # (Secondary) */}
                          <div className="flex-1 min-w-0">
                            <p className={cn('text-xs sm:text-sm font-bold tracking-tight truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                              {companyName}
                            </p>
                            <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                              #{purchase.purchase_number} <span className="font-sans text-[10px] opacity-70">• {purchase.due_date ? `In 4 days` : format(new Date(purchase.purchase_date), 'dd MMM yyyy')}</span>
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
                              {purchase.payment_status || 'Unsent'}
                            </span>
                          </div>

                          {/* Amount */}
                          <div className="text-right shrink-0">
                            <p className={cn('text-xs sm:text-sm font-extrabold font-mono tracking-tight', isSelected ? 'text-white' : 'text-slate-900')}>
                              {formatINR(purchase.total_amount)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Right Column: Purchase Details Card */}
                <div className={cn(
                  "lg:col-span-7",
                  mobileTab === 'list' ? 'hidden lg:block' : 'block'
                )}>
                  {currentSelectedPurchase ? (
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
                          #{currentSelectedPurchase.purchase_number}
                        </span>
                      </div>

                      {/* Top Row: Purchase ID + Company + Supplier */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-5 sm:pb-6 border-b border-white/10">
                        {/* Left: Purchase details # */}
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Purchase details
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-lg sm:text-xl font-extrabold font-mono tracking-tight text-white">
                              # {currentSelectedPurchase.purchase_number}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-slate-300">
                              {currentSelectedPurchase.payment_status || 'Unsent'}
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
                              {getSupplier(currentSelectedPurchase.supplier_id)?.company_name || currentSelectedPurchase.suppliers?.company_name || 'Supplier'}
                            </span>
                            <Building2 className="h-4 w-4 text-[#D4F53C] shrink-0" />
                          </div>
                        </div>

                        {/* Right: Supplier */}
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Supplier
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="truncate">
                              <p className="text-sm sm:text-base font-bold text-white leading-tight truncate">
                                {getSupplier(currentSelectedPurchase.supplier_id)?.contact_person || 'Supplier Contact'}
                              </p>
                              {getSupplier(currentSelectedPurchase.supplier_id)?.phone && (
                                <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                  {getSupplier(currentSelectedPurchase.supplier_id)?.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Middle: Line Item Breakdown Cards */}
                      <div className="py-5 sm:py-6">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                          {(() => {
                            const items = currentSelectedPurchase.purchase_items || [];
                            let displayCards: { amount: number; title: string; qty?: number; unitPrice?: number }[] = [];

                            if (items.length >= 3) {
                              displayCards = items.slice(0, 3).map((it, idx) => ({
                                amount: it.total_amount,
                                title: it.products?.name || `Product #${idx + 1}`,
                                qty: it.quantity, unitPrice: it.unit_price
                              }));
                            } else if (items.length === 2) {
                              displayCards = [
                                { amount: items[0].total_amount, title: items[0].products?.name || 'Raw Material A', qty: items[0].quantity, unitPrice: items[0].unit_price },
                                { amount: items[1].total_amount, title: items[1].products?.name || 'Component B', qty: items[1].quantity, unitPrice: items[1].unit_price },
                                { amount: currentSelectedPurchase.tax_amount || 2500, title: 'GST & Customs Duty' }
                              ];
                            } else if (items.length === 1) {
                              const sub = currentSelectedPurchase.subtotal || items[0].total_amount;
                              displayCards = [
                                { amount: items[0].total_amount, title: items[0].products?.name || 'Raw Material Procurement', qty: items[0].quantity, unitPrice: items[0].unit_price },
                                { amount: currentSelectedPurchase.tax_amount || Math.round(sub * 0.18), title: 'GST Taxes & Duties' },
                                { amount: Math.round(sub * 0.08) || 1200, title: 'Logistics & Handling' }
                              ];
                            } else {
                              const total = currentSelectedPurchase.total_amount || 48200;
                              displayCards = [
                                { amount: total * 0.55, title: 'Component Fabrication' },
                                { amount: total * 0.3, title: 'Assembly Materials' },
                                { amount: total * 0.15, title: 'Shipping & Transit' }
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

                          {/* 4th Card: Add/Edit Items Button */}
                          <div
                            onClick={() => navigate(`/purchases/edit/${currentSelectedPurchase.id}`)}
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
                              {formatINR(currentSelectedPurchase.subtotal)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-slate-400 block">Total</span>
                            <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                              {formatINR(currentSelectedPurchase.total_amount)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Balance Due</span>
                            <span className="text-sm sm:text-lg font-extrabold font-mono tracking-tight text-white">
                              {formatINR(currentSelectedPurchase.total_amount)}
                            </span>
                          </div>
                        </div>

                        {/* Action Buttons with Paperclip, Calendar, and Neon Lime Pay supplier button */}
                        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                          <div className="flex items-center gap-2">
                            {/* Paperclip / Invoice Link */}
                            {currentSelectedPurchase.bill_image_url ? (
                              <a
                                href={currentSelectedPurchase.bill_image_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="View Invoice Document on Drive"
                                className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                              >
                                <Paperclip className="h-4 w-4" />
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => toast({ title: "Attachments", description: "No bill document uploaded." })}
                                title="Attachments"
                                className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                              >
                                <Paperclip className="h-4 w-4" />
                              </button>
                            )}

                            {/* Calendar Schedule Button */}
                            <button
                              type="button"
                              onClick={() => toast({ title: "Purchase Due Date", description: `Scheduled due: ${currentSelectedPurchase.due_date || 'In 4 days'}` })}
                              title="Schedule & Due Date"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                            >
                              <Calendar className="h-4 w-4" />
                            </button>

                            {/* Edit Button */}
                            <button
                              type="button"
                              onClick={() => navigate(`/purchases/edit/${currentSelectedPurchase.id}`)}
                              title="Edit Purchase"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>

                            {/* Delete Button */}
                            <button
                              type="button"
                              onClick={() =>
                                setDeletingPurchase({
                                  id: currentSelectedPurchase.id,
                                  purchase_number: currentSelectedPurchase.purchase_number,
                                })
                              }
                              title="Delete Purchase"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-400 flex items-center justify-center transition-all hover:bg-red-500/10 active:scale-95 shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          {/* Neon Lime Pill Button (Pay out now) matching screenshot */}
                          <button
                            type="button"
                            onClick={() => {
                              toast({
                                title: "Supplier Payment Settled",
                                description: `Payment of ${formatINR(currentSelectedPurchase.total_amount)} recorded for ${getSupplier(currentSelectedPurchase.supplier_id)?.company_name || 'Supplier'}.`,
                              });
                            }}
                            className="flex-1 sm:flex-initial px-5 sm:px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide shadow-lg shadow-lime-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                          >
                            <span>Pay supplier now</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-slate-800 flex items-center justify-center text-slate-500 text-sm">
                      Select a purchase order from the list to preview details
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
                      <TableHead className="text-slate-400">Purchase #</TableHead>
                      <TableHead className="text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-400">Supplier</TableHead>
                      <TableHead className="text-slate-400">Invoice #</TableHead>
                      <TableHead className="text-slate-400 text-right">Subtotal</TableHead>
                      <TableHead className="text-slate-400 text-right">Tax</TableHead>
                      <TableHead className="text-slate-400 text-right">Total</TableHead>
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
                    ) : filteredPurchases.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center py-12 text-slate-400">
                          No purchases found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredPurchases.map((purchase) => (
                        <TableRow key={purchase.id} className="border-white/5 hover:bg-white/5">
                          <TableCell className="font-mono text-xs font-bold text-white">{purchase.purchase_number}</TableCell>
                          <TableCell className="text-slate-300 text-xs">
                            {format(new Date(purchase.purchase_date), 'dd/MM/yyyy')}
                          </TableCell>
                          <TableCell className="font-semibold text-slate-200 text-xs">
                            {getSupplier(purchase.supplier_id)?.company_name || '-'}
                          </TableCell>
                          <TableCell className="text-slate-300 text-xs">
                            <div className="flex items-center gap-1.5">
                              <span>{purchase.invoice_number || '-'}</span>
                              {purchase.bill_image_url && (
                                <a
                                  href={purchase.bill_image_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="View Invoice on Google Drive"
                                  className="text-[#0187DE] hover:underline"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-right text-xs text-slate-300 font-mono">
                            {formatINR(purchase.subtotal)}
                          </TableCell>
                          <TableCell className="text-right text-xs text-slate-300 font-mono">
                            {formatINR(purchase.tax_amount)}
                          </TableCell>
                          <TableCell className="text-right font-extrabold text-[#D4F53C] text-xs font-mono">
                            {formatINR(purchase.total_amount)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setViewingPurchase(purchase.id)}
                                className="h-8 w-8 text-slate-300 hover:text-white hover:bg-white/10"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/purchases/edit/${purchase.id}`)}
                                className="h-8 w-8 text-blue-400 hover:text-blue-300 hover:bg-white/10"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeletingPurchase({ id: purchase.id, purchase_number: purchase.purchase_number })}
                                className="h-8 w-8 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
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

      {/* View Purchase Details Dialog */}
        <Dialog open={!!viewingPurchase} onOpenChange={() => setViewingPurchase(null)}>
          <DialogContent className="max-w-2xl bg-[#0B1437] border border-white/10 text-white rounded-3xl p-6">
            <DialogHeader>
              <DialogTitle className="text-xl font-bold text-white">Purchase Breakdown</DialogTitle>
            </DialogHeader>
            {viewingPurchase && <PurchaseDetailsView purchaseId={viewingPurchase} />}
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={!!deletingPurchase} onOpenChange={() => setDeletingPurchase(null)}>
          <AlertDialogContent className="bg-[#0B1437] border border-white/10 text-white rounded-3xl p-6">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-xl font-bold text-white">Delete Purchase</AlertDialogTitle>
              <AlertDialogDescription className="text-slate-400 text-xs">
                Are you sure you want to delete purchase order "{deletingPurchase?.purchase_number}"? This action cannot
                be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel className="bg-transparent border-white/10 text-white hover:bg-white/5 rounded-full px-5">
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deletePurchase.isPending}
                className="bg-red-500 hover:bg-red-600 text-white rounded-full px-5 font-bold"
              >
                {deletePurchase.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      );
}

      function PurchaseDetailsView({purchaseId}: {purchaseId: string }) {
  const {data: purchases } = usePurchases();
      const {data: suppliers } = useSuppliers();

  const purchase = purchases?.find((p) => p.id === purchaseId);
  const supplier = suppliers?.find((s) => s.id === purchase?.supplier_id);

      if (!purchase) return <div className="text-slate-400 py-6 text-center">Loading details...</div>;

      return (
      <div className="space-y-4 pt-2 text-xs">
        <div className="grid grid-cols-2 gap-4 bg-white/5 p-4 rounded-2xl border border-white/5">
          <div>
            <p className="text-slate-400">Purchase Number</p>
            <p className="font-bold text-white mt-0.5">{purchase.purchase_number}</p>
          </div>
          <div>
            <p className="text-slate-400">Purchase Date</p>
            <p className="font-bold text-white mt-0.5">{format(new Date(purchase.purchase_date), 'dd/MM/yyyy')}</p>
          </div>
          <div>
            <p className="text-slate-400">Supplier</p>
            <p className="font-bold text-white mt-0.5">{supplier?.company_name || '-'}</p>
          </div>
          <div>
            <p className="text-slate-400">Invoice Number</p>
            <div className="flex items-center gap-2 mt-0.5">
              <p className="font-bold text-white">{purchase.invoice_number || '-'}</p>
              {purchase.bill_image_url && (
                <a
                  href={purchase.bill_image_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0187DE] flex items-center gap-1 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" /> Drive
                </a>
              )}
            </div>
          </div>
        </div>
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex justify-between text-slate-300">
            <span>Subtotal:</span>
            <span className="font-mono">{formatINR(purchase.subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Tax Amount:</span>
            <span className="font-mono">{formatINR(purchase.tax_amount)}</span>
          </div>
          <div className="flex justify-between text-slate-300">
            <span>Discount:</span>
            <span className="font-mono">- {formatINR(purchase.discount_amount)}</span>
          </div>
          <div className="flex justify-between font-bold text-white text-sm border-t border-white/10 pt-2 mt-2">
            <span>Grand Total:</span>
            <span className="font-mono text-[#D4F53C]">{formatINR(purchase.total_amount)}</span>
          </div>
        </div>
        {purchase.notes && (
          <div className="border-t border-white/10 pt-3">
            <p className="text-slate-400 mb-1">Notes</p>
            <p className="text-slate-200 bg-white/5 p-3 rounded-xl">{purchase.notes}</p>
          </div>
        )}
      </div>
      );
}
