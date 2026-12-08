import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useDeliveryChallans,
  useCreateDeliveryChallan,
  useDeleteDeliveryChallan,
  DeliveryChallanWithSale,
} from '@/hooks/useDeliveryChallans';
import { useSales } from '@/hooks/useSales';
import { useNextDCNumber } from '@/hooks/useInvoiceSequence';
import { format } from 'date-fns';
import {
  Plus,
  Search,
  Loader2,
  FileText,
  Trash2,
  ArrowLeft,
  ArrowUpRight,
  Truck,
  Table as TableIcon,
  LayoutList,
  Database,
  MoreVertical,
  Building2,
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

export default function DeliveryChallans() {
  const { data: challans, isLoading } = useDeliveryChallans();
  const { data: sales } = useSales();
  const { data: nextDCNumber } = useNextDCNumber();
  const createDC = useCreateDeliveryChallan();
  const deleteDC = useDeleteDeliveryChallan();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [selectedDCId, setSelectedDCId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  const [showNewDCDialog, setShowNewDCDialog] = useState(false);
  const [selectedSaleId, setSelectedSaleId] = useState('');
  const [dcDate, setDcDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [deletingDC, setDeletingDC] = useState<{
    id: string;
    dc_number: string;
  } | null>(null);

  const filteredChallans = useMemo(() => {
    if (!challans) return [];
    const q = search.toLowerCase();
    return challans.filter(
      (dc) =>
        !search ||
        dc.dc_number.toLowerCase().includes(q) ||
        dc.sales?.buyers?.company_name?.toLowerCase().includes(q) ||
        dc.sales?.invoice_number?.toLowerCase().includes(q)
    );
  }, [challans, search]);

  const currentSelectedDC: DeliveryChallanWithSale | undefined = useMemo(() => {
    if (!filteredChallans.length) return undefined;
    if (selectedDCId) {
      const found = filteredChallans.find((dc) => dc.id === selectedDCId);
      if (found) return found;
    }
    return filteredChallans[0];
  }, [filteredChallans, selectedDCId]);

  const handleCreateDC = () => {
    if (!selectedSaleId || !nextDCNumber) return;

    const selectedSale = sales?.find((s) => s.id === selectedSaleId);

    createDC.mutate(
      {
        dc_number: nextDCNumber,
        sale_id: selectedSaleId,
        dc_date: dcDate,
        vehicle_no: selectedSale?.vehicle_no || null,
        transport_mode: selectedSale?.transport_mode || null,
      },
      {
        onSuccess: (data) => {
          setShowNewDCDialog(false);
          setSelectedSaleId('');
          setDcDate(format(new Date(), 'yyyy-MM-dd'));
          navigate(`/delivery-challan/${data.id}`);
        },
      }
    );
  };

  const handleDelete = () => {
    if (deletingDC) {
      deleteDC.mutate(deletingDC.id, {
        onSuccess: () => setDeletingDC(null),
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      <AppHeader title="Delivery Challans" />

      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Search & Actions Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search by DC #, invoice, or customer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#121826] border border-white/10 hover:border-white/20 focus:border-[#0187DE] text-white rounded-full pl-10 pr-4 py-2 text-xs placeholder:text-slate-500 outline-none transition-colors"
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
              onClick={() => setShowNewDCDialog(true)}
              className="h-9 px-4 sm:px-5 rounded-full bg-[#0187DE] hover:bg-[#c2e32b] text-white font-bold text-xs tracking-wide flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Generate New DC</span>
            </button>
          </div>
        </div>

        {/* Split View */}
        {viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  All Delivery Challans
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({filteredChallans.length})</span>
                </h2>

                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    title="Challans sync"
                    onClick={() => toast({ title: 'Delivery challans synced' })}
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
                      <DropdownMenuItem onClick={() => setShowNewDCDialog(true)} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2 text-[#0187DE] font-semibold">
                        Generate New DC
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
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
                    <span className="truncate">Challans ({filteredChallans.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileTab('detail')}
                    className={cn(
                      'flex-1 min-w-0 px-2.5 py-2 text-xs font-bold rounded-full transition-all flex items-center justify-center gap-1.5 whitespace-nowrap',
                      mobileTab === 'detail' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    )}
                  >
                    <Truck className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">Details {currentSelectedDC ? `(${currentSelectedDC.dc_number})` : ''}</span>
                  </button>
                </div>
              </div>

              {/* Split Content */}
              <div className="pt-5 sm:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
                {/* Left List */}
                <div className={cn(
                  'lg:col-span-5 space-y-2 sm:space-y-2.5 max-h-[580px] overflow-y-auto overflow-x-hidden px-1.5 py-1',
                  mobileTab === 'detail' ? 'hidden lg:block' : 'block'
                )}>
                  {isLoading ? (
                    <div className="py-16 text-center text-slate-400">
                      <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#0187DE]" />
                      <p className="mt-2 text-xs">Loading delivery challans...</p>
                    </div>
                  ) : filteredChallans.length === 0 ? (
                    <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                      <p className="text-sm font-medium text-slate-600">No delivery challans found</p>
                      <button
                        type="button"
                        onClick={() => setShowNewDCDialog(true)}
                        className="mt-4 px-4 py-2 rounded-full bg-[#0187DE] text-white font-bold text-xs"
                      >
                        Generate First DC
                      </button>
                    </div>
                  ) : (
                    filteredChallans.map((dc, idx) => {
                      const isSelected = currentSelectedDC?.id === dc.id;
                      const companyName = dc.sales?.buyers?.company_name || 'Customer';

                      return (
                        <div
                          key={dc.id}
                          onClick={() => {
                            setSelectedDCId(dc.id);
                            setMobileTab('detail');
                          }}
                          className={cn(
                            'p-3 sm:p-3.5 px-3.5 sm:px-4 rounded-full flex items-center justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer select-none',
                            isSelected
                              ? 'bg-[#161922] text-white shadow-xl ring-1 ring-white/10'
                              : 'bg-transparent hover:bg-slate-50 text-slate-800'
                          )}
                        >

                          <div className="flex-1 min-w-0">
                            <p className={cn('text-xs sm:text-sm font-bold tracking-tight truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                              {companyName}
                            </p>
                            <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                              {dc.dc_number} <span className="font-sans text-[10px] opacity-70">• Inv: {dc.sales?.invoice_number || '-'}</span>
                            </p>
                          </div>

                          <div className="shrink-0">
                            <span className={cn(
                              'px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-all',
                              isSelected ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                            )}>
                              {dc.sales?.sale_items?.length || 0} items
                            </span>
                          </div>

                          <div className="text-right shrink-0">
                            <p className={cn('text-xs font-mono tracking-tight', isSelected ? 'text-slate-300' : 'text-slate-600')}>
                              {format(new Date(dc.dc_date), 'dd MMM yy')}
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
                  {currentSelectedDC ? (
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
                          {currentSelectedDC.dc_number}
                        </span>
                      </div>

                      {/* Top Row */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-5 sm:pb-6 border-b border-white/10">
                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Challan Details
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <span className="text-lg sm:text-xl font-extrabold font-mono tracking-tight text-white">
                              {currentSelectedDC.dc_number}
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                            Inv: {currentSelectedDC.sales?.invoice_number || '-'}
                          </p>
                        </div>

                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Dispatch & Transport
                          </span>
                          <div className="flex items-center gap-1.5 mt-1">
                            <span className="text-sm sm:text-base font-bold text-white truncate">
                              {currentSelectedDC.transport_mode || 'Road'}
                            </span>
                            <Building2 className="h-4 w-4 text-[#0187DE] shrink-0" />
                          </div>
                          <p className="text-[10px] text-slate-400 mt-0.5 font-mono">
                            Vehicle: {currentSelectedDC.vehicle_no || 'N/A'}
                          </p>
                        </div>

                        <div>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                            Customer
                          </span>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="truncate">
                              <p className="text-xs font-bold text-white leading-tight truncate">
                                {currentSelectedDC.sales?.buyers?.company_name || 'Customer'}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate">
                                {currentSelectedDC.sales?.buyers?.contact_person || 'No contact person'}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Middle: Line Items */}
                      <div className="py-5 sm:py-6">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                          {(() => {
                            const items = currentSelectedDC.sales?.sale_items || [];
                            if (items.length === 0) {
                              return (
                                <div className="col-span-2 sm:col-span-3 bg-[#131926] border border-white/5 rounded-2xl p-4 flex items-center text-xs text-slate-400">
                                  No line items linked to this challan
                                </div>
                              );
                            }
                            return items.slice(0, 3).map((it, idx) => (
                              <div
                                key={it.id || idx}
                                className="bg-[#131926] border border-white/5 hover:border-[#0187DE]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="text-xs sm:text-sm font-extrabold text-white">
                                    {formatINR(it.total_amount)}
                                  </span>
                                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0187DE] transition-colors" />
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
                            onClick={() => navigate(`/delivery-challan/${currentSelectedDC.id}`)}
                            className="border border-dashed border-white/20 hover:border-[#0187DE] hover:bg-white/5 rounded-2xl p-3 sm:p-3.5 flex flex-col items-center justify-center text-slate-400 hover:text-white cursor-pointer min-h-[90px] sm:min-h-[95px] transition-all group"
                          >
                            <FileText className="h-5 w-5 text-slate-400 group-hover:text-[#0187DE] transition-colors" />
                            <span className="text-[10px] mt-1 font-medium">Print DC</span>
                          </div>
                        </div>
                      </div>

                      {/* Bottom Summary & Actions */}
                      <div className="pt-5 sm:pt-6 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                        <div className="flex items-center gap-4 sm:gap-8 flex-wrap">
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-slate-400 block">DC Date</span>
                            <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                              {format(new Date(currentSelectedDC.dc_date), 'dd MMM yyyy')}
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-semibold text-slate-400 block">Total Qty</span>
                            <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                              {(currentSelectedDC.sales?.sale_items || []).reduce((acc, it) => acc + (it.quantity || 0), 0)} units
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] uppercase font-bold text-[#0187DE] block">Invoice Value</span>
                            <span className="text-sm sm:text-lg font-extrabold font-mono tracking-tight text-white">
                              {formatINR((currentSelectedDC.sales?.sale_items || []).reduce((acc, it) => acc + (it.total_amount || 0), 0))}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => navigate(`/delivery-challan/${currentSelectedDC.id}`)}
                              title="Print Delivery Challan"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                            >
                              <FileText className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeletingDC({
                                  id: currentSelectedDC.id,
                                  dc_number: currentSelectedDC.dc_number,
                                })
                              }
                              title="Delete Delivery Challan"
                              className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-400 flex items-center justify-center transition-all hover:bg-red-500/10 active:scale-95 shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => navigate(`/delivery-challan/${currentSelectedDC.id}`)}
                            className="flex-1 sm:flex-initial px-5 sm:px-6 py-2.5 rounded-full bg-[#0187DE] hover:bg-[#c2e32b] text-white font-extrabold text-xs tracking-wide shadow-lg shadow-lime-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                          >
                            <span>Print / View DC</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-slate-800 flex items-center justify-center text-slate-500 text-sm">
                      Select a delivery challan from the list to preview details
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
                      <TableHead className="text-slate-400">DC #</TableHead>
                      <TableHead className="text-slate-400">DC Date</TableHead>
                      <TableHead className="text-slate-400">Invoice #</TableHead>
                      <TableHead className="text-slate-400">Customer</TableHead>
                      <TableHead className="text-slate-400">Vehicle No</TableHead>
                      <TableHead className="text-slate-400 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-12 text-slate-400">
                          <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#0187DE]" />
                        </TableCell>
                      </TableRow>
                    ) : filteredChallans.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-12 text-slate-400">
                          No delivery challans found
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredChallans.map((dc) => (
                        <TableRow key={dc.id} className="border-white/5 hover:bg-white/5">
                          <TableCell className="font-mono text-xs font-bold text-white">{dc.dc_number}</TableCell>
                          <TableCell className="text-slate-300 text-xs">{format(new Date(dc.dc_date), 'dd/MM/yyyy')}</TableCell>
                          <TableCell className="font-mono text-xs text-slate-300">{dc.sales?.invoice_number || '-'}</TableCell>
                          <TableCell className="font-semibold text-slate-200 text-xs">{dc.sales?.buyers?.company_name || '-'}</TableCell>
                          <TableCell className="text-slate-300 text-xs font-mono">{dc.vehicle_no || '-'}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => navigate(`/delivery-challan/${dc.id}`)}
                                className="h-8 w-8 text-slate-300 hover:text-white hover:bg-white/10"
                                title="Print Delivery Challan"
                              >
                                <FileText className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() =>
                                  setDeletingDC({
                                    id: dc.id,
                                    dc_number: dc.dc_number,
                                  })
                                }
                                className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-white/10"
                                title="Delete"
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

      {/* Generate New DC Dialog */}
        <Dialog open={showNewDCDialog} onOpenChange={setShowNewDCDialog}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Generate Delivery Challan</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="text-sm font-medium text-muted-foreground">DC Number</label>
                <p className="text-lg font-mono font-bold mt-1">{nextDCNumber || 'Loading...'}</p>
              </div>

              <div>
                <label className="text-sm font-medium">DC Date</label>
                <Input
                  type="date"
                  value={dcDate}
                  onChange={(e) => setDcDate(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <label className="text-sm font-medium">Select Sale Invoice *</label>
                <Select value={selectedSaleId} onValueChange={setSelectedSaleId}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select a sale invoice..." />
                  </SelectTrigger>
                  <SelectContent>
                    {sales?.map((sale) => (
                      <SelectItem key={sale.id} value={sale.id}>
                        <span className="font-mono">{sale.invoice_number}</span>
                        <span className="text-muted-foreground ml-2">
                          — {sale.buyers?.company_name || 'Unknown'}
                        </span>
                        <span className="text-muted-foreground ml-2">
                          ({format(new Date(sale.sale_date), 'dd/MM/yyyy')})
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowNewDCDialog(false);
                    setSelectedSaleId('');
                  }}
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleCreateDC}
                  disabled={!selectedSaleId || !nextDCNumber || createDC.isPending}
                >
                  {createDC.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Generate DC
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation */}
        <AlertDialog open={!!deletingDC} onOpenChange={() => setDeletingDC(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete Delivery Challan</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to delete DC "{deletingDC?.dc_number}"? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={handleDelete}
                disabled={deleteDC.isPending}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                {deleteDC.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
      );
}
