import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuotations, useDeleteQuotation, QuotationWithItems } from '@/hooks/useQuotations';
import { Button } from '@/components/ui/button';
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
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Plus,
  Search,
  Eye,
  Trash2,
  Pencil,
  ArrowLeft,
  ArrowUpRight,
  Table as TableIcon,
  LayoutList,
  Loader2,
  Database,
  MoreVertical,
  Building2,
  FileText,
} from 'lucide-react';
import { format } from 'date-fns';
import { toast } from '@/hooks/use-toast';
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

export default function Quotations() {
  const navigate = useNavigate();
  const { data: quotations, isLoading, error } = useQuotations();
  const deleteQuotation = useDeleteQuotation();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'Draft' | 'Sent' | 'Accepted'>('all');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [selectedQuotationId, setSelectedQuotationId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingQuotationId, setDeletingQuotationId] = useState<string | null>(null);

  const statusCounts = useMemo(() => {
    const list = quotations || [];
    return {
      all: list.length,
      draft: list.filter((q) => q.status === 'Draft').length,
      sent: list.filter((q) => q.status === 'Sent').length,
      accepted: list.filter((q) => q.status === 'Accepted').length,
    };
  }, [quotations]);

  const filteredQuotations = useMemo(() => {
    if (!quotations) return [];
    const q = searchQuery.toLowerCase();
    return quotations.filter((quotation) => {
      const matchesSearch =
        !searchQuery ||
        quotation.quotation_number.toLowerCase().includes(q) ||
        quotation.buyers?.company_name?.toLowerCase().includes(q);

      const matchesStatus = statusTab === 'all' || quotation.status === statusTab;
      return matchesSearch && matchesStatus;
    });
  }, [quotations, searchQuery, statusTab]);

  const currentSelectedQuotation: QuotationWithItems | undefined = useMemo(() => {
    if (!filteredQuotations.length) return undefined;
    if (selectedQuotationId) {
      const found = filteredQuotations.find((q) => q.id === selectedQuotationId);
      if (found) return found;
    }
    return filteredQuotations[0];
  }, [filteredQuotations, selectedQuotationId]);

  const handleDelete = () => {
    if (deletingQuotationId) {
      deleteQuotation.mutate(deletingQuotationId, {
        onSuccess: () => {
          setDeleteDialogOpen(false);
          setDeletingQuotationId(null);
        },
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      <AppHeader title="Quotations" />

      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Search & Actions Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by quotation # or customer..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#121826] border border-white/10 hover:border-white/20 focus:border-[#D4F53C] text-white rounded-full pl-10 pr-4 py-2 text-xs placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'master-detail' ? 'table' : 'master-detail')}
              title={viewMode === 'master-detail' ? 'Switch to Table View' : 'Switch to Split View'}
              className="h-9 px-3.5 rounded-full bg-[#121826] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all hover:bg-white/5 shrink-0"
            >
              {viewMode === 'master-detail' ? <TableIcon className="h-3.5 w-3.5" /> : <LayoutList className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{viewMode === 'master-detail' ? 'Table View' : 'Split View'}</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/quotations/new')}
              className="h-9 px-4 sm:px-5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-bold text-xs tracking-wide flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>New Quotation</span>
            </button>
          </div>
        </div>

        {error ? (
          <div className="bg-[#0D152B] border border-red-500/30 rounded-3xl p-8 text-center">
            <h2 className="text-lg font-bold text-red-400 mb-2">Error loading quotations</h2>
            <p className="text-xs text-slate-400">{error.message}</p>
          </div>
        ) : viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            {/* Header */}
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {statusTab === 'all' ? 'All Quotations' : `${statusTab} Quotations`}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({filteredQuotations.length})</span>
                </h2>

                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className="flex items-center bg-[#0D152B] p-1 rounded-full shadow-md overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setStatusTab('all')}
                      className={cn(
                        'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'all' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                      )}
                    >
                      All ({statusCounts.all})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('Draft')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'Draft' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                      )}
                    >
                      Draft ({statusCounts.draft})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('Sent')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'Sent' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                      )}
                    >
                      Sent ({statusCounts.sent})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('Accepted')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'Accepted' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                      )}
                    >
                      Accepted ({statusCounts.accepted})
                    </button>
                  </div>

                  <div className="hidden sm:flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Quotations sync"
                      onClick={() => toast({ title: 'Quotations synced' })}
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
                        <DropdownMenuItem onClick={() => setViewMode('table')} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2">
                          Switch to Table View
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => navigate('/quotations/new')} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2 text-[#D4F53C] font-semibold">
                          New Quotation
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>

              {/* Mobile Switcher */}
                <div className="lg:hidden flex items-center gap-1 p-1 bg-slate-100 rounded-full w-full">
                  <button
                    type="button"
                    onClick={() => setMobileTab('list')}
                    className={cn(
                      'flex-1 min-w-0 px-2.5 py-2 text-xs font-bold rounded-full transition-all flex items-center justify-center gap-1.5 whitespace-nowrap',
                      mobileTab === 'list' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    <LayoutList className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Quotations ({filteredQuotations.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileTab('detail')}
                    className={cn(
                      'flex-1 min-w-0 px-2.5 py-2 text-xs font-bold rounded-full transition-all flex items-center justify-center gap-1.5 whitespace-nowrap',
                      mobileTab === 'detail' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    <FileText className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Details {currentSelectedQuotation ? `(${currentSelectedQuotation.quotation_number})` : ''}</span>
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
                  {isLoading ? (
                    <div className="py-16 text-center text-slate-400">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#0187DE]" />
                      <p className="mt-2 text-xs">Loading quotations...</p>
                    </div>
                  ) : filteredQuotations.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                      <p className="text-sm font-medium text-slate-600">No quotations found</p>
                      <button
                        type="button"
                        onClick={() => navigate('/quotations/new')}
                        className="mt-4 px-4 py-2 rounded-full bg-[#0187DE] text-white font-bold text-xs"
                      >
                        Create First Quotation
                      </button>
                    </div>
                  ) : (
                    filteredQuotations.map((quotation, idx) => {
                      const isSelected = currentSelectedQuotation?.id === quotation.id;
                      const companyName = quotation.buyers?.company_name || 'Customer';

                      return (
                        <div
                          key={quotation.id}
                          onClick={() => {
                            setSelectedQuotationId(quotation.id);
                            setMobileTab('detail');
                          }}
                          className={cn(
                            'p-3 sm:p-3.5 px-3.5 sm:px-4 rounded-full flex items-center justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer select-none',
                            isSelected
                              ? 'bg-[#161922] text-white shadow-xl scale-[1.01] ring-1 ring-white/10'
                              : 'bg-transparent hover:bg-slate-50 text-slate-800'
                          )}
                        >

                          <div className="flex-1 min-w-0">
                            <p className={cn('text-xs sm:text-sm font-bold tracking-tight truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                              {companyName}
                            </p>
                            <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                              {quotation.quotation_number} <span className="font-sans text-[10px] opacity-70">• {format(new Date(quotation.quotation_date), 'dd MMM yyyy')}</span>
                            </p>
                          </div>

                          <div className="shrink-0">
                            <span className={cn(
                              'px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-all',
                              isSelected ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                            )}>
                              {quotation.status || 'Draft'}
                            </span>
                          </div>

                          <div className="text-right shrink-0">
                            <p className={cn('text-xs sm:text-sm font-extrabold font-mono tracking-tight', isSelected ? 'text-white' : 'text-slate-900')}>
                              {formatINR(quotation.grand_total)}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Right Detail Card */}
                <div className={cn(
                  'lg:col-span-7',
                  mobileTab === 'list' ? 'hidden lg:block' : 'block'
                )}>
                  {currentSelectedQuotation ? (
                    <div className="card-inner-glow text-white rounded-[28px] p-5 sm:p-7 border border-white/15 shadow-2xl flex flex-col justify-between min-h-[520px]">
                      {/* Mobile Back */}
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
                          {currentSelectedQuotation.quotation_number}
                        </span>
                      </div>

                      {/* Top Row */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-5 sm:pb-6 border-b border-white/10">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Quotation Details
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-lg sm:text-xl font-extrabold font-mono tracking-tight text-white">
                              {currentSelectedQuotation.quotation_number}
                            </span>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-slate-300">
                              {currentSelectedQuotation.status || 'Draft'}
                            </span>
                          </div>
                        </div>

                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Validity
                          </span>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-sm sm:text-base font-bold text-white">
                              {format(new Date(currentSelectedQuotation.valid_until), 'dd MMM yyyy')}
                            </span>
                            <Building2 className="h-4 w-4 text-[#D4F53C]" />
                          </div>
                        </div>

                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Customer
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="truncate">
                              <p className="text-xs font-bold text-white leading-tight truncate">
                                {currentSelectedQuotation.buyers?.company_name || 'Customer'}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {currentSelectedQuotation.buyers?.contact_person || 'No contact person'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Middle: Line Item Breakdown Cards */}
                      <div className="py-5 sm:py-6">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                          {(() => {
                            const items = currentSelectedQuotation.quotation_items || [];
                            if (items.length === 0) {
                              return (
                                <div className="col-span-2 sm:col-span-3 bg-[#131926] border border-white/5 rounded-2xl p-4 flex items-center text-xs text-slate-400">
                                  No line items added to this quotation
                                </div>
                              );
                            }
                            return items.slice(0, 3).map((it, idx) => (
                              <div
                                key={it.id || idx}
                                className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs sm:text-sm font-extrabold text-white">
                                    {formatINR(it.total_amount)}
                                  </span>
                                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                                </div>
                                <div className="mt-2">
                                  <span className="text-[11px] font-medium text-slate-400 truncate block">
                                    {it.products?.name || `Item #${idx + 1}`}
                                  </span>
                                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                                    {it.quantity} qty &times; {formatINR(it.unit_price)}
                                  </span>
                                </div>
                              </div>
                            ));
                          })()}

                          <div
                            onClick={() => navigate(`/quotations/edit/${currentSelectedQuotation.id}`)}
                            className="border border-dashed border-white/20 hover:border-[#D4F53C] hover:bg-white/5 rounded-2xl p-3 sm:p-3.5 flex flex-col items-center justify-center text-slate-400 hover:text-white cursor-pointer min-h-[90px] sm:min-h-[95px] transition-all group"
                          >
                            <Plus className="h-6 w-6 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                          </div>
                        </div>
                      </div>

                      {/* Bottom Summary & Actions */}
                      <div className="pt-5 sm:pt-6 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                        <div className="flex items-center gap-4 sm:gap-8 flex-wrap">
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-slate-400 block">Sub Total</span>
                            <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                              {formatINR(currentSelectedQuotation.subtotal)}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-slate-400 block">Tax</span>
                            <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                              {formatINR((currentSelectedQuotation.cgst_amount || 0) + (currentSelectedQuotation.sgst_amount || 0) + (currentSelectedQuotation.igst_amount || 0))}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Grand Total</span>
                            <span className="text-sm sm:text-lg font-extrabold font-mono tracking-tight text-white">
                              {formatINR(currentSelectedQuotation.grand_total)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/quotations/${currentSelectedQuotation.id}`)}
                              title="View Quotation"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => navigate(`/quotations/edit/${currentSelectedQuotation.id}`)}
                              title="Edit Quotation"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeletingQuotationId(currentSelectedQuotation.id);
                                setDeleteDialogOpen(true);
                              }}
                              title="Delete Quotation"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-400 flex items-center justify-center transition-all hover:bg-red-500/10 active:scale-95 shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => navigate(`/quotations/${currentSelectedQuotation.id}`)}
                            className="flex-1 sm:flex-initial px-5 sm:px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide shadow-lg shadow-lime-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                          >
                            <span>View quotation</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-slate-800 flex items-center justify-center text-slate-500 text-sm">
                      Select a quotation from the list to preview details
                    </div>
                  )}
                </div>
              </div>
            </div>
            ) : (
            /* Table View */
            <div className="bg-[#0D152B] border border-white/10 rounded-3xl p-5 shadow-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="border-white/10 hover:bg-transparent">
                      <TableHead className="text-slate-400">Quotation No.</TableHead>
                      <TableHead className="text-slate-400">Customer</TableHead>
                      <TableHead className="text-slate-400">Date</TableHead>
                      <TableHead className="text-slate-400">Valid Until</TableHead>
                      <TableHead className="text-slate-400">Status</TableHead>
                      <TableHead className="text-slate-400 text-right">Amount</TableHead>
                      <TableHead className="text-slate-400 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12 text-slate-400">
                          <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#0187DE]" />
                        </TableCell>
                      </TableRow>
                    ) : filteredQuotations.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center py-12 text-slate-400">
                          No quotations found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredQuotations.map((quotation) => (
                        <TableRow key={quotation.id} className="border-white/5 hover:bg-white/5">
                          <TableCell className="font-mono text-xs font-bold text-white">{quotation.quotation_number}</TableCell>
                          <TableCell className="font-semibold text-slate-200 text-xs">{quotation.buyers?.company_name || 'N/A'}</TableCell>
                          <TableCell className="text-slate-300 text-xs">{format(new Date(quotation.quotation_date), 'dd MMM yyyy')}</TableCell>
                          <TableCell className="text-slate-300 text-xs">{format(new Date(quotation.valid_until), 'dd MMM yyyy')}</TableCell>
                          <TableCell>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-300">
                              {quotation.status || 'Draft'}
                            </span>
                          </TableCell>
                          <TableCell className="text-right font-extrabold text-[#D4F53C] text-xs font-mono">
                            {formatINR(quotation.grand_total)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/quotations/${quotation.id}`)}
                                className="h-8 w-8 text-slate-300 hover:text-white hover:bg-white/10"
                              >
                                <Eye className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/quotations/edit/${quotation.id}`)}
                                className="h-8 w-8 text-blue-400 hover:text-blue-300 hover:bg-white/10"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                  setDeletingQuotationId(quotation.id);
                                  setDeleteDialogOpen(true);
                                }}
                                className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-white/10"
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

      {/* Delete Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Quotation</DialogTitle>
              <DialogDescription>
                Are you sure you want to delete this quotation? This action cannot be undone.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDeleteDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={handleDelete}
                disabled={deleteQuotation.isPending}
              >
                Delete
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
      );
}
