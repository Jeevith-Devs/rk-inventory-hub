import { useState, useMemo } from 'react';
import {
  Plus,
  Search,
  Edit,
  Trash2,
  ArrowLeft,
  ArrowUpRight,
  Table as TableIcon,
  LayoutList,
  Loader2,
  Database,
  MoreVertical,
  Building2,
  Phone,
  MapPin,
} from 'lucide-react';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
import { useSuppliers, useCreateSupplier, useUpdateSupplier, useDeleteSupplier, Supplier, SupplierInput } from '@/hooks/useSuppliers';
import { SupplierForm } from '@/components/forms/SupplierForm';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { AppHeader } from '@/components/layout/AppHeader';

export default function Suppliers() {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [deletingSupplier, setDeletingSupplier] = useState<Supplier | null>(null);

  const { data: suppliers, isLoading } = useSuppliers();
  const createSupplier = useCreateSupplier();
  const updateSupplier = useUpdateSupplier();
  const deleteSupplier = useDeleteSupplier();

  const statusCounts = useMemo(() => {
    const list = suppliers || [];
    return {
      all: list.length,
      active: list.filter((s) => s.is_active).length,
      inactive: list.filter((s) => !s.is_active).length,
    };
  }, [suppliers]);

  const filteredSuppliers = useMemo(() => {
    if (!suppliers) return [];
    const q = searchQuery.toLowerCase();
    return suppliers.filter((supplier) => {
      const matchSearch =
        !searchQuery ||
        supplier.company_name.toLowerCase().includes(q) ||
        supplier.supplier_code.toLowerCase().includes(q) ||
        (supplier.contact_person && supplier.contact_person.toLowerCase().includes(q));

      let matchStatus = true;
      if (statusTab === 'active') matchStatus = !!supplier.is_active;
      else if (statusTab === 'inactive') matchStatus = !supplier.is_active;

      return matchSearch && matchStatus;
    });
  }, [suppliers, searchQuery, statusTab]);

  const currentSelectedSupplier: Supplier | undefined = useMemo(() => {
    if (!filteredSuppliers.length) return undefined;
    if (selectedSupplierId) {
      const found = filteredSuppliers.find((s) => s.id === selectedSupplierId);
      if (found) return found;
    }
    return filteredSuppliers[0];
  }, [filteredSuppliers, selectedSupplierId]);

  const handleCreate = (data: SupplierInput) => {
    createSupplier.mutate(data, {
      onSuccess: () => setIsFormOpen(false),
    });
  };

  const handleUpdate = (data: SupplierInput) => {
    if (editingSupplier) {
      updateSupplier.mutate({ id: editingSupplier.id, ...data }, {
        onSuccess: () => setEditingSupplier(null),
      });
    }
  };

  const handleDelete = () => {
    if (deletingSupplier) {
      deleteSupplier.mutate(deletingSupplier.id, {
        onSuccess: () => setDeletingSupplier(null),
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      <AppHeader title="Suppliers" />

      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Search & Actions Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search supplier, code or contact..."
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
              onClick={() => setIsFormOpen(true)}
              className="h-9 px-4 sm:px-5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-bold text-xs tracking-wide flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Supplier</span>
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
                  {statusTab === 'all' ? 'All Suppliers' : statusTab === 'active' ? 'Active Suppliers' : 'Inactive Suppliers'}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({filteredSuppliers.length})</span>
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
                      title="Suppliers sync"
                      onClick={() => toast({ title: 'Suppliers directory synced' })}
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
                          Add New Supplier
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
                  <span>Suppliers ({filteredSuppliers.length})</span>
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
                  <span>Details {currentSelectedSupplier ? `(${currentSelectedSupplier.supplier_code})` : ''}</span>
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
                    <p className="mt-2 text-xs">Loading suppliers...</p>
                  </div>
                ) : filteredSuppliers.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                    <p className="text-sm font-medium text-slate-600">No suppliers found</p>
                    <button
                      type="button"
                      onClick={() => setIsFormOpen(true)}
                      className="mt-4 px-4 py-2 rounded-full bg-[#0187DE] text-white font-bold text-xs"
                    >
                      Add First Supplier
                    </button>
                  </div>
                ) : (
                  filteredSuppliers.map((supplier, idx) => {
                    const isSelected = currentSelectedSupplier?.id === supplier.id;

                    return (
                      <div
                        key={supplier.id}
                        onClick={() => {
                          setSelectedSupplierId(supplier.id);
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
                            {supplier.company_name}
                          </p>
                          <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            {supplier.supplier_code} <span className="font-sans text-[10px] opacity-70">• {supplier.contact_person || 'No contact'}</span>
                          </p>
                        </div>

                        <div className="shrink-0">
                          <span className={cn(
                            'px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-all',
                            isSelected ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                          )}>
                            {supplier.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>

                        <div className="text-right shrink-0 hidden sm:block">
                          <p className={cn('text-xs font-mono tracking-tight', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            {supplier.city || '-'}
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
                {currentSelectedSupplier ? (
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
                        {currentSelectedSupplier.supplier_code}
                      </span>
                    </div>

                    {/* Top Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-5 sm:pb-6 border-b border-white/10">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Supplier Code
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-lg sm:text-xl font-extrabold font-mono tracking-tight text-white">
                            {currentSelectedSupplier.supplier_code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-slate-300">
                            {currentSelectedSupplier.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Location
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-sm sm:text-base font-bold text-white truncate">
                            {currentSelectedSupplier.city || 'N/A'}{currentSelectedSupplier.state ? `, ${currentSelectedSupplier.state}` : ''}
                          </span>
                          <MapPin className="h-4 w-4 text-[#D4F53C] shrink-0" />
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Supplier
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="truncate">
                            <p className="text-xs font-bold text-white leading-tight truncate">
                              {currentSelectedSupplier.company_name}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {currentSelectedSupplier.contact_person || 'No contact person'}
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
                              {currentSelectedSupplier.phone || 'N/A'}
                            </span>
                            <Phone className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors shrink-0" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">Phone</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 truncate block">{currentSelectedSupplier.email || 'No email'}</span>
                          </div>
                        </div>

                        <div className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-white font-mono truncate">
                              {currentSelectedSupplier.gst_no || 'Unregistered'}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors shrink-0" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">GST Number</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 truncate block">PAN: {currentSelectedSupplier.pan_no || '-'}</span>
                          </div>
                        </div>

                        <div className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-extrabold text-white truncate">
                              {currentSelectedSupplier.bank_name || 'Not added'}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors shrink-0" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">Bank Details</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 truncate block font-mono">
                              {currentSelectedSupplier.bank_ifsc || 'No IFSC'}
                            </span>
                          </div>
                        </div>

                        <div
                          onClick={() => setEditingSupplier(currentSelectedSupplier)}
                          className="border border-dashed border-white/20 hover:border-[#D4F53C] hover:bg-white/5 rounded-2xl p-3 sm:p-3.5 flex flex-col items-center justify-center text-slate-400 hover:text-white cursor-pointer min-h-[90px] sm:min-h-[95px] transition-all group"
                        >
                          <Edit className="h-5 w-5 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                          <span className="text-[10px] mt-1 font-medium">Edit Supplier</span>
                        </div>
                      </div>

                      {(currentSelectedSupplier.address || currentSelectedSupplier.notes) && (
                        <div className="mt-4 p-3.5 rounded-2xl bg-[#131926]/60 border border-white/5 text-xs text-slate-300 space-y-1.5">
                          {currentSelectedSupplier.address && (
                            <p>
                              <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-2">Address:</span>
                              {currentSelectedSupplier.address} {currentSelectedSupplier.pincode ? `- ${currentSelectedSupplier.pincode}` : ''}
                            </p>
                          )}
                          {currentSelectedSupplier.notes && (
                            <p>
                              <span className="text-[10px] uppercase tracking-wider text-slate-500 mr-2">Notes:</span>
                              {currentSelectedSupplier.notes}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Bottom Summary & Actions */}
                    <div className="pt-5 sm:pt-6 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-4 sm:gap-8 flex-wrap">
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Account No</span>
                          <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                            {currentSelectedSupplier.bank_account_no || '-'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Branch</span>
                          <span className="text-xs sm:text-sm font-bold tracking-tight text-slate-200">
                            {currentSelectedSupplier.bank_branch || '-'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingSupplier(currentSelectedSupplier)}
                            title="Edit Supplier"
                            className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingSupplier(currentSelectedSupplier)}
                            title="Delete Supplier"
                            className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-400 flex items-center justify-center transition-all hover:bg-red-500/10 active:scale-95 shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setEditingSupplier(currentSelectedSupplier)}
                          className="flex-1 sm:flex-initial px-5 sm:px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide shadow-lg shadow-lime-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <span>Edit supplier</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-slate-800 flex items-center justify-center text-slate-500 text-sm">
                    Select a supplier from the list to preview details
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
                    <TableHead className="text-slate-400">GST No</TableHead>
                    <TableHead className="text-slate-400">Status</TableHead>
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
                  ) : filteredSuppliers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-12 text-slate-400">
                        No suppliers found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredSuppliers.map((supplier) => (
                      <TableRow key={supplier.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="font-mono text-xs font-bold text-white">{supplier.supplier_code}</TableCell>
                        <TableCell className="font-semibold text-slate-200 text-xs">{supplier.company_name}</TableCell>
                        <TableCell className="text-slate-300 text-xs">{supplier.contact_person || '-'}</TableCell>
                        <TableCell className="text-slate-300 text-xs">{supplier.phone || '-'}</TableCell>
                        <TableCell className="text-slate-300 text-xs font-mono">{supplier.gst_no || '-'}</TableCell>
                        <TableCell>
                          <span className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-bold',
                            supplier.is_active ? 'bg-[#D4F53C]/20 text-[#D4F53C]' : 'bg-white/10 text-slate-400'
                          )}>
                            {supplier.is_active ? 'Active' : 'Inactive'}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setEditingSupplier(supplier)}
                              className="h-8 w-8 text-blue-400 hover:text-blue-300 hover:bg-white/10"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletingSupplier(supplier)}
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

      {/* Create Dialog */}
      <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Supplier</DialogTitle>
          </DialogHeader>
          <SupplierForm
            onSubmit={handleCreate}
            isLoading={createSupplier.isPending}
            onCancel={() => setIsFormOpen(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={!!editingSupplier} onOpenChange={() => setEditingSupplier(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Supplier</DialogTitle>
          </DialogHeader>
          {editingSupplier && (
            <SupplierForm
              supplier={editingSupplier}
              onSubmit={handleUpdate}
              isLoading={updateSupplier.isPending}
              onCancel={() => setEditingSupplier(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingSupplier} onOpenChange={() => setDeletingSupplier(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Supplier</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingSupplier?.company_name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
