import { useState, useMemo } from 'react';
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
import { useBuyers, useCreateBuyer, useUpdateBuyer, useDeleteBuyer, Buyer, BuyerInput } from '@/hooks/useBuyers';
import { BuyerForm } from '@/components/forms/BuyerForm';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  ArrowLeft,
  ArrowUpRight,
  Table as TableIcon,
  LayoutList,
  Database,
  MoreVertical,
  Building2,
  Phone,
  MapPin,
} from 'lucide-react';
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

export default function Buyers() {
  const { data: buyers, isLoading } = useBuyers();
  const createBuyer = useCreateBuyer();
  const updateBuyer = useUpdateBuyer();
  const deleteBuyer = useDeleteBuyer();

  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [selectedBuyerId, setSelectedBuyerId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBuyer, setEditingBuyer] = useState<Buyer | undefined>();
  const [deletingBuyer, setDeletingBuyer] = useState<Buyer | null>(null);

  const statusCounts = useMemo(() => {
    const list = buyers || [];
    return {
      all: list.length,
      active: list.filter((b) => b.is_active).length,
      inactive: list.filter((b) => !b.is_active).length,
    };
  }, [buyers]);

  const filteredBuyers = useMemo(() => {
    if (!buyers) return [];
    const q = search.toLowerCase();
    return buyers.filter((buyer) => {
      const matchSearch =
        !search ||
        buyer.company_name.toLowerCase().includes(q) ||
        buyer.buyer_code.toLowerCase().includes(q) ||
        (buyer.contact_person && buyer.contact_person.toLowerCase().includes(q)) ||
        (buyer.city && buyer.city.toLowerCase().includes(q));

      let matchStatus = true;
      if (statusTab === 'active') matchStatus = !!buyer.is_active;
      else if (statusTab === 'inactive') matchStatus = !buyer.is_active;

      return matchSearch && matchStatus;
    });
  }, [buyers, search, statusTab]);

  const currentSelectedBuyer: Buyer | undefined = useMemo(() => {
    if (!filteredBuyers.length) return undefined;
    if (selectedBuyerId) {
      const found = filteredBuyers.find((b) => b.id === selectedBuyerId);
      if (found) return found;
    }
    return filteredBuyers[0];
  }, [filteredBuyers, selectedBuyerId]);

  const handleSubmit = (data: BuyerInput) => {
    if (editingBuyer) {
      updateBuyer.mutate(
        { id: editingBuyer.id, ...data },
        {
          onSuccess: () => {
            setIsFormOpen(false);
            setEditingBuyer(undefined);
          },
        }
      );
    } else {
      createBuyer.mutate(data, {
        onSuccess: () => {
          setIsFormOpen(false);
        },
      });
    }
  };

  const handleEdit = (buyer: Buyer) => {
    setEditingBuyer(buyer);
    setIsFormOpen(true);
  };

  const handleDelete = () => {
    if (deletingBuyer) {
      deleteBuyer.mutate(deletingBuyer.id, {
        onSuccess: () => setDeletingBuyer(null),
      });
    }
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingBuyer(undefined);
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      <AppHeader title="Customers" />

      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Search & Actions Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search customer, code, city or contact..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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
              onClick={() => setIsFormOpen(true)}
              className="h-9 px-4 sm:px-5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-bold text-xs tracking-wide flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Customer</span>
            </button>
          </div>
        </div>

        {/* Split View */}
        {viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            {/* Header */}
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {statusTab === 'all' ? 'All Customers' : statusTab === 'active' ? 'Active Customers' : 'Inactive Customers'}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({filteredBuyers.length})</span>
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
                      onClick={() => setStatusTab('active')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'active' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                      )}
                    >
                      Active ({statusCounts.active})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('inactive')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'inactive' ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold' : 'text-slate-400 hover:text-white'
                      )}
                    >
                      Inactive ({statusCounts.inactive})
                    </button>
                  </div>

                  <div className="hidden sm:flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Customers sync"
                      onClick={() => toast({ title: 'Customers directory synced' })}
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
                        <DropdownMenuItem onClick={() => setIsFormOpen(true)} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2 text-[#D4F53C] font-semibold">
                          Add New Customer
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>

              {/* Mobile Switcher */}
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
                  <span>Customers ({filteredBuyers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('detail')}
                  className={cn(
                    'flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5',
                    mobileTab === 'detail' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Details {currentSelectedBuyer ? `(${currentSelectedBuyer.buyer_code})` : ''}</span>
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
                    <p className="mt-2 text-xs">Loading customers...</p>
                  </div>
                ) : filteredBuyers.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                    <p className="text-sm font-medium text-slate-600">No customers found</p>
                    <button
                      type="button"
                      onClick={() => setIsFormOpen(true)}
                      className="mt-4 px-4 py-2 rounded-full bg-[#0187DE] text-white font-bold text-xs"
                    >
                      Add First Customer
                    </button>
                  </div>
                ) : (
                  filteredBuyers.map((buyer, idx) => {
                    const isSelected = currentSelectedBuyer?.id === buyer.id;

                    return (
                      <div
                        key={buyer.id}
                        onClick={() => {
                          setSelectedBuyerId(buyer.id);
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
                            {buyer.company_name}
                          </p>
                          <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            {buyer.buyer_code} <span className="font-sans text-[10px] opacity-70">• {buyer.contact_person || buyer.city || 'No contact'}</span>
                          </p>
                        </div>

                        <div className="shrink-0">
                          <span className={cn(
                            'px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-all',
                            isSelected ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                          )}>
                            {buyer.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>

                        <div className="text-right shrink-0">
                          <p className={cn('text-xs sm:text-sm font-extrabold font-mono tracking-tight', isSelected ? 'text-white' : 'text-slate-900')}>
                            {formatINR(buyer.credit_limit)}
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
                {currentSelectedBuyer ? (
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
                        {currentSelectedBuyer.buyer_code}
                      </span>
                    </div>

                    {/* Top Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-5 sm:pb-6 border-b border-white/10">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Customer Code
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-lg sm:text-xl font-extrabold font-mono tracking-tight text-white">
                            {currentSelectedBuyer.buyer_code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-slate-300">
                            {currentSelectedBuyer.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Location
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-sm sm:text-base font-bold text-white truncate">
                            {currentSelectedBuyer.city || 'N/A'}{currentSelectedBuyer.state ? `, ${currentSelectedBuyer.state}` : ''}
                          </span>
                          <MapPin className="h-4 w-4 text-[#D4F53C] shrink-0" />
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Customer
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="truncate">
                            <p className="text-xs font-bold text-white leading-tight truncate">
                              {currentSelectedBuyer.company_name}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {currentSelectedBuyer.contact_person || 'No contact person'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Middle Cards */}
                    <div className="py-5 sm:py-6">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                        <div className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-white truncate">
                              {currentSelectedBuyer.phone || 'N/A'}
                            </span>
                            <Phone className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors shrink-0" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">Phone</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 truncate block">{currentSelectedBuyer.email || 'No email'}</span>
                          </div>
                        </div>

                        <div className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-white font-mono truncate">
                              {currentSelectedBuyer.gst_no || 'Unregistered'}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors shrink-0" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">GST Number</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 truncate block">
                              {currentSelectedBuyer.payment_terms || 'Standard terms'}
                            </span>
                          </div>
                        </div>

                        <div className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group">
                          <div className="flex items-center justify-between">
                            <span className="text-xs sm:text-sm font-extrabold text-white">
                              {formatINR(currentSelectedBuyer.credit_limit)}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors shrink-0" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">Credit Limit</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 truncate block">Approved cap</span>
                          </div>
                        </div>

                        <div
                          onClick={() => handleEdit(currentSelectedBuyer)}
                          className="border border-dashed border-white/20 hover:border-[#D4F53C] hover:bg-white/5 rounded-2xl p-3 sm:p-3.5 flex flex-col items-center justify-center text-slate-400 hover:text-white cursor-pointer min-h-[90px] sm:min-h-[95px] transition-all group"
                        >
                          <Pencil className="h-5 w-5 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                          <span className="text-[10px] mt-1 font-medium">Edit Customer</span>
                        </div>
                      </div>

                      {(currentSelectedBuyer.billing_address || currentSelectedBuyer.delivery_address) && (
                        <div className="mt-4 p-3.5 rounded-2xl bg-[#131926]/60 border border-white/5 text-xs text-slate-300 space-y-1.5">
                          {currentSelectedBuyer.billing_address && (
                            <p>
                              <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-2">Billing:</span>
                              {currentSelectedBuyer.billing_address} {currentSelectedBuyer.pincode ? `- ${currentSelectedBuyer.pincode}` : ''}
                            </p>
                          )}
                          {currentSelectedBuyer.delivery_address && (
                            <p>
                              <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-2">Delivery:</span>
                              {currentSelectedBuyer.delivery_address}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bottom Summary & Actions */}
                    <div className="pt-5 sm:pt-6 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-4 sm:gap-8 flex-wrap">
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Payment Terms</span>
                          <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-200">
                            {currentSelectedBuyer.payment_terms || 'Immediate'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Credit Limit</span>
                          <span className="text-sm sm:text-lg font-extrabold font-mono tracking-tight text-white">
                            {formatINR(currentSelectedBuyer.credit_limit)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(currentSelectedBuyer)}
                            title="Edit Customer"
                            className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingBuyer(currentSelectedBuyer)}
                            title="Delete Customer"
                            className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-400 flex items-center justify-center transition-all hover:bg-red-500/10 active:scale-95 shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleEdit(currentSelectedBuyer)}
                          className="flex-1 sm:flex-initial px-5 sm:px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide shadow-lg shadow-lime-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <span>Edit customer</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-slate-800 flex items-center justify-center text-slate-500 text-sm">
                    Select a customer from the list to preview details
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
                    <TableHead className="text-slate-400">Code</TableHead>
                    <TableHead className="text-slate-400">Company Name</TableHead>
                    <TableHead className="text-slate-400">Contact Person</TableHead>
                    <TableHead className="text-slate-400">Phone</TableHead>
                    <TableHead className="text-slate-400">City</TableHead>
                    <TableHead className="text-slate-400 text-right">Credit Limit</TableHead>
                    <TableHead className="text-slate-400">Status</TableHead>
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
                  ) : filteredBuyers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center py-12 text-slate-400">
                        No customers found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredBuyers.map((buyer) => (
                      <TableRow key={buyer.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="font-mono text-xs font-bold text-white">{buyer.buyer_code}</TableCell>
                        <TableCell className="font-semibold text-slate-200 text-xs">{buyer.company_name}</TableCell>
                        <TableCell className="text-slate-300 text-xs">{buyer.contact_person || '-'}</TableCell>
                        <TableCell className="text-slate-300 text-xs">{buyer.phone || '-'}</TableCell>
                        <TableCell className="text-slate-300 text-xs">{buyer.city || '-'}</TableCell>
                        <TableCell className="text-right font-extrabold text-[#D4F53C] text-xs font-mono">{formatINR(buyer.credit_limit)}</TableCell>
                        <TableCell>
                          <span className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-bold',
                            buyer.is_active ? 'bg-[#D4F53C]/20 text-[#D4F53C]' : 'bg-white/10 text-slate-400'
                          )}>
                            {buyer.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(buyer)}
                              className="h-8 w-8 text-blue-400 hover:text-blue-300 hover:bg-white/10"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletingBuyer(buyer)}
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

      {/* Form Dialog */}
      <Dialog open={isFormOpen} onOpenChange={handleCloseForm}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingBuyer ? 'Edit Customer' : 'Add New Customer'}
            </DialogTitle>
          </DialogHeader>
          <BuyerForm
            buyer={editingBuyer}
            onSubmit={handleSubmit}
            isLoading={createBuyer.isPending || updateBuyer.isPending}
            onCancel={handleCloseForm}
          />
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingBuyer} onOpenChange={() => setDeletingBuyer(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Customer</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingBuyer?.company_name}"? This action
              cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
