import { useState, useMemo } from 'react';
import { useSales, useUpdateSalePayment } from '@/hooks/useSales';
import { usePurchases, useUpdatePurchasePayment } from '@/hooks/usePurchases';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Search,
  Pencil,
  CreditCard,
  Table as TableIcon,
  LayoutList,
  ArrowLeft,
  ArrowUpRight,
  Building2,
  Loader2,
  FileText,
} from 'lucide-react';
import { format, isAfter, parseISO } from 'date-fns';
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

export default function MISReport() {
  const { data: sales, isLoading: salesLoading } = useSales();
  const { data: purchases, isLoading: purchasesLoading } = usePurchases();
  const updateSalePayment = useUpdateSalePayment();
  const updatePurchasePayment = useUpdatePurchasePayment();

  const [searchTerm, setSearchTerm] = useState('');
  const [activeTab, setActiveTab] = useState<'receivables' | 'payables'>('receivables');
  const [filterOverdue, setFilterOverdue] = useState(false);
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [selectedRowId, setSelectedRowId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  const [selectedItem, setSelectedItem] = useState<any>(null);
  const [editType, setEditType] = useState<'sale' | 'purchase' | null>(null);
  const [paidAmount, setPaidAmount] = useState<number>(0);
  const [paymentStatus, setPaymentStatus] = useState<string>('Unpaid');
  const [paymentReference, setPaymentReference] = useState<string>('');

  const totalReceivable = sales?.reduce((acc, s) => acc + (s.grand_total || 0) - (s.paid_amount || 0), 0) || 0;
  const totalPayable = purchases?.reduce((acc, p) => acc + (p.total_amount || 0) - (p.paid_amount || 0), 0) || 0;

  const overdueSales = sales?.filter((s) => s.payment_status !== 'Paid' && s.due_date && isAfter(new Date(), parseISO(s.due_date))).length || 0;
  const overduePurchases = purchases?.filter((p) => p.payment_status !== 'Paid' && p.due_date && isAfter(new Date(), parseISO(p.due_date))).length || 0;

  const openPaymentModal = (item: any, type: 'sale' | 'purchase') => {
    setSelectedItem(item);
    setEditType(type);
    setPaidAmount(item.paid_amount || 0);
    setPaymentStatus(item.payment_status || 'Unpaid');
    setPaymentReference(item.payment_reference || '');
  };

  const handleUpdatePayment = () => {
    if (!selectedItem || !editType) return;
    if (editType === 'sale') {
      updateSalePayment.mutate(
        {
          id: selectedItem.id,
          paid_amount: Number(paidAmount),
          payment_status: paymentStatus as any,
          payment_reference: paymentReference,
        },
        { onSuccess: () => setSelectedItem(null) }
      );
    } else {
      updatePurchasePayment.mutate(
        {
          id: selectedItem.id,
          paid_amount: Number(paidAmount),
          payment_status: paymentStatus as any,
          payment_reference: paymentReference,
        },
        { onSuccess: () => setSelectedItem(null) }
      );
    }
  };

  const filteredList = useMemo(() => {
    const source = activeTab === 'receivables' ? sales || [] : purchases || [];
    const q = searchTerm.toLowerCase();
    return source.filter((item: any) => {
      const matchSearch =
        !searchTerm ||
        (item.invoice_number || item.purchase_number || '').toLowerCase().includes(q) ||
        (item.buyers?.company_name || item.suppliers?.company_name || '').toLowerCase().includes(q) ||
        (item.payment_reference || '').toLowerCase().includes(q);

      if (!matchSearch) return false;
      if (filterOverdue) {
        return item.payment_status !== 'Paid' && item.due_date && isAfter(new Date(), parseISO(item.due_date));
      }
      return true;
    });
  }, [activeTab, sales, purchases, searchTerm, filterOverdue]);

  const currentSelected = useMemo(() => {
    if (!filteredList.length) return undefined;
    if (selectedRowId) {
      const found = filteredList.find((r: any) => r.id === selectedRowId);
      if (found) return found;
    }
    return filteredList[0];
  }, [filteredList, selectedRowId]);

  const isLoading = salesLoading || purchasesLoading;

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      <AppHeader title="Payment Status" />

      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Search & View Toggle */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search party, invoice #, or ref..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-[#121826] border border-white/10 hover:border-white/20 focus:border-[#D4F53C] text-white rounded-full pl-10 pr-4 py-2 text-xs placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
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

        {/* Interactive Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => {
              setActiveTab('receivables');
              setFilterOverdue(false);
              setSelectedRowId(null);
            }}
            className={cn(
              'text-left rounded-2xl bg-[#0D152B] border p-4 transition-all',
              !filterOverdue && activeTab === 'receivables' ? 'border-[#D4F53C]' : 'border-white/10 hover:border-white/25'
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Receivables (Sales)</span>
            <span className="text-lg sm:text-xl font-extrabold font-mono text-[#D4F53C] mt-0.5 block">{formatINR(totalReceivable)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('payables');
              setFilterOverdue(false);
              setSelectedRowId(null);
            }}
            className={cn(
              'text-left rounded-2xl bg-[#0D152B] border p-4 transition-all',
              !filterOverdue && activeTab === 'payables' ? 'border-[#D4F53C]' : 'border-white/10 hover:border-white/25'
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Payables (Purchases)</span>
            <span className="text-lg sm:text-xl font-extrabold font-mono text-white mt-0.5 block">{formatINR(totalPayable)}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('receivables');
              setFilterOverdue(true);
              setSelectedRowId(null);
            }}
            className={cn(
              'text-left rounded-2xl bg-[#0D152B] border p-4 transition-all',
              filterOverdue && activeTab === 'receivables' ? 'border-[#D4F53C]' : 'border-white/10 hover:border-white/25'
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Overdue Sales</span>
            <span className="text-lg sm:text-xl font-extrabold font-mono text-amber-400 mt-0.5 block">{overdueSales}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('payables');
              setFilterOverdue(true);
              setSelectedRowId(null);
            }}
            className={cn(
              'text-left rounded-2xl bg-[#0D152B] border p-4 transition-all',
              filterOverdue && activeTab === 'payables' ? 'border-[#D4F53C]' : 'border-white/10 hover:border-white/25'
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Overdue Purchases</span>
            <span className="text-lg sm:text-xl font-extrabold font-mono text-amber-400 mt-0.5 block">{overduePurchases}</span>
          </button>
        </div>

        {/* Split View */}
        {viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {activeTab === 'receivables' ? 'Customer Receivables' : 'Supplier Payables'}
                  {filterOverdue && ' (Overdue)'}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({filteredList.length})</span>
                </h2>

                <div className="flex items-center bg-[#0B1437] p-1 rounded-full shadow-md overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('receivables');
                      setFilterOverdue(false);
                      setSelectedRowId(null);
                    }}
                    className={cn(
                      'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                      activeTab === 'receivables' && !filterOverdue ? 'bg-[#D4F53C] text-slate-950 font-extrabold' : 'text-slate-400 hover:text-white'
                    )}
                  >
                    Receivables
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('payables');
                      setFilterOverdue(false);
                      setSelectedRowId(null);
                    }}
                    className={cn(
                      'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                      activeTab === 'payables' && !filterOverdue ? 'bg-[#D4F53C] text-slate-950 font-extrabold' : 'text-slate-400 hover:text-white'
                    )}
                  >
                    Payables
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterOverdue((v) => !v)}
                    className={cn(
                      'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                      filterOverdue ? 'bg-[#D4F53C] text-slate-950 font-extrabold' : 'text-slate-400 hover:text-white'
                    )}
                  >
                    Overdue Only
                  </button>
                </div>
              </div>

              <div className="lg:hidden flex items-center p-1 bg-slate-100 rounded-2xl w-full">
                <button
                  type="button"
                  onClick={() => setMobileTab('list')}
                  className={cn(
                    'flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5',
                    mobileTab === 'list' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600'
                  )}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  <span>List ({filteredList.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('detail')}
                  className={cn(
                    'flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5',
                    mobileTab === 'detail' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600'
                  )}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Details</span>
                </button>
              </div>
            </div>

            <div className="pt-5 sm:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
              {/* Left List */}
              <div className={cn('lg:col-span-5 space-y-2 sm:space-y-2.5 max-h-[580px] overflow-y-auto pr-1', mobileTab === 'detail' ? 'hidden lg:block' : 'block')}>
                {isLoading ? (
                  <div className="py-16 text-center text-slate-400">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#0187DE]" />
                  </div>
                ) : filteredList.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                    <p className="text-sm font-medium text-slate-600">No matching records found</p>
                  </div>
                ) : (
                  filteredList.map((item: any) => {
                    const isSelected = currentSelected?.id === item.id;
                    const docNum = item.invoice_number || item.purchase_number;
                    const party = item.buyers?.company_name || item.suppliers?.company_name || 'Party';
                    const total = item.grand_total ?? item.total_amount ?? 0;
                    const balance = total - (item.paid_amount || 0);

                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSelectedRowId(item.id);
                          setMobileTab('detail');
                        }}
                        className={cn(
                          'p-3 sm:p-3.5 px-4 rounded-full flex items-center justify-between gap-3 transition-all cursor-pointer select-none',
                          isSelected ? 'bg-[#161922] text-white shadow-xl scale-[1.01] ring-1 ring-white/10' : 'bg-transparent hover:bg-slate-50 text-slate-800'
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-xs sm:text-sm font-bold truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                            {party}
                          </p>
                          <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            #{docNum} • {item.due_date ? `Due ${format(parseISO(item.due_date), 'dd MMM yy')}` : 'No due date'}
                          </p>
                        </div>

                        <div className="shrink-0">
                          <span className={cn('px-2.5 py-0.5 rounded-full text-[10px] font-bold', isSelected ? 'bg-white text-slate-950' : 'text-slate-600')}>
                            {item.payment_status || 'Unpaid'}
                          </span>
                        </div>

                        <div className="text-right shrink-0">
                          <p className={cn('text-xs sm:text-sm font-extrabold font-mono', isSelected ? 'text-[#D4F53C]' : 'text-slate-900')}>
                            {formatINR(balance)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Right Detail Card */}
              <div className={cn('lg:col-span-7', mobileTab === 'list' ? 'hidden lg:block' : 'block')}>
                {currentSelected ? (
                  (() => {
                    const total = currentSelected.grand_total ?? currentSelected.total_amount ?? 0;
                    const paid = currentSelected.paid_amount || 0;
                    const balance = total - paid;
                    const docNum = currentSelected.invoice_number || currentSelected.purchase_number;
                    const party = currentSelected.buyers?.company_name || currentSelected.suppliers?.company_name || 'Party';
                    const type: 'sale' | 'purchase' = activeTab === 'receivables' ? 'sale' : 'purchase';

                    return (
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
                          <span className="text-xs text-slate-400 font-mono">#{docNum}</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-5 border-b border-white/10">
                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                              {type === 'sale' ? 'Invoice #' : 'Purchase #'}
                            </span>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-lg font-extrabold font-mono text-white"># {docNum}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-slate-300">
                                {currentSelected.payment_status || 'Unpaid'}
                              </span>
                            </div>
                          </div>

                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Party</span>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="text-sm font-bold text-white truncate">{party}</span>
                              <Building2 className="h-4 w-4 text-[#D4F53C] shrink-0" />
                            </div>
                          </div>

                          <div>
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Reference / Txn</span>
                            <p className="text-sm font-bold font-mono text-white mt-1 truncate">
                              {currentSelected.payment_reference || 'Not recorded'}
                            </p>
                          </div>
                        </div>

                        <div className="py-6 grid grid-cols-2 sm:grid-cols-3 gap-3">
                          <div className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-extrabold text-white">{formatINR(total)}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                            <span className="text-[11px] text-slate-400 mt-2">Total Bill Value</span>
                          </div>
                          <div className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-extrabold text-emerald-400">{formatINR(paid)}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                            </div>
                            <span className="text-[11px] text-slate-400 mt-2">Paid Amount</span>
                          </div>
                          <div className="bg-[#131926] border border-white/5 rounded-2xl p-3.5 flex flex-col justify-between min-h-[95px]">
                            <div className="flex items-center justify-between">
                              <span className="text-sm font-extrabold text-[#D4F53C]">{formatINR(balance)}</span>
                              <ArrowUpRight className="h-3.5 w-3.5 text-[#D4F53C]" />
                            </div>
                            <span className="text-[11px] text-slate-400 mt-2">
                              Due: {currentSelected.due_date ? format(parseISO(currentSelected.due_date), 'dd MMM yy') : 'N/A'}
                            </span>
                          </div>
                        </div>

                        <div className="pt-5 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                          <div>
                            <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Balance Due</span>
                            <span className="text-lg font-extrabold font-mono text-white">{formatINR(balance)}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => openPaymentModal(currentSelected, type)}
                            className="px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide flex items-center gap-1.5"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span>Update Payment</span>
                          </button>
                        </div>
                      </div>
                    );
                  })()
                ) : (
                  <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-white/10 flex items-center justify-center text-slate-500 text-sm">
                    Select a record to update payment status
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
                    <TableHead className="text-slate-400">{activeTab === 'receivables' ? 'Invoice #' : 'Purchase #'}</TableHead>
                    <TableHead className="text-slate-400">{activeTab === 'receivables' ? 'Customer' : 'Supplier'}</TableHead>
                    <TableHead className="text-slate-400">Due Date</TableHead>
                    <TableHead className="text-slate-400 text-right">Total</TableHead>
                    <TableHead className="text-slate-400 text-right">Balance</TableHead>
                    <TableHead className="text-slate-400">Reference/Txn</TableHead>
                    <TableHead className="text-slate-400">Status</TableHead>
                    <TableHead className="text-slate-400 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredList.map((item: any) => {
                    const total = item.grand_total ?? item.total_amount ?? 0;
                    const balance = total - (item.paid_amount || 0);
                    return (
                      <TableRow key={item.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="font-mono text-xs font-bold text-white">{item.invoice_number || item.purchase_number}</TableCell>
                        <TableCell className="text-xs text-slate-200 max-w-[160px] truncate">{item.buyers?.company_name || item.suppliers?.company_name}</TableCell>
                        <TableCell className="text-xs text-slate-300">{item.due_date ? format(parseISO(item.due_date), 'dd MMM yy') : '-'}</TableCell>
                        <TableCell className="text-right text-xs font-mono text-slate-200">{formatINR(total)}</TableCell>
                        <TableCell className="text-right text-xs font-extrabold font-mono text-[#D4F53C]">{formatINR(balance)}</TableCell>
                        <TableCell className="text-xs text-slate-400 max-w-[120px] truncate">{item.payment_reference || '-'}</TableCell>
                        <TableCell>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-200">
                            {item.payment_status || 'Unpaid'}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-300 hover:text-white hover:bg-white/10"
                            onClick={() => openPaymentModal(item, activeTab === 'receivables' ? 'sale' : 'purchase')}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Payment Update Dialog */}
      <Dialog open={!!selectedItem} onOpenChange={() => setSelectedItem(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Payment Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3 bg-white/[0.05] rounded-xl text-center border border-white/10">
                <p className="text-zinc-400 mb-1 text-[11px]">Total Bill Value</p>
                <p className="font-bold text-base font-mono text-white">
                  {formatINR(selectedItem?.grand_total || selectedItem?.total_amount)}
                </p>
              </div>
              <div className="p-3 bg-[#0187DE]/15 rounded-xl text-center border border-[#0187DE]/30">
                <p className="text-zinc-300 mb-1 text-[11px]">Current Balance</p>
                <p className="font-bold text-base font-mono text-[#D4F53C]">
                  {formatINR((selectedItem?.grand_total || selectedItem?.total_amount || 0) - (selectedItem?.paid_amount || 0))}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-200">Paid Amount (₹)</label>
              <Input
                type="number"
                className="font-mono"
                value={paidAmount}
                onChange={(e) => setPaidAmount(Number(e.target.value))}
                placeholder="Enter amount received"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-200">Transaction / Cheque Details</label>
              <div className="relative">
                <CreditCard className="absolute left-3.5 top-3.5 h-4 w-4 text-zinc-400" />
                <Input
                  className="pl-10"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="e.g. UPI ID, Cheque No, Bank Ref"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-200">New Status</label>
              <div className="grid grid-cols-3 gap-2">
                {['Unpaid', 'Partial', 'Paid'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setPaymentStatus(st)}
                    className={cn(
                      'h-10 rounded-xl text-xs font-bold border transition-all',
                      paymentStatus === st
                        ? 'bg-[#D4F53C] text-black border-[#D4F53C]'
                        : 'bg-white/[0.05] text-zinc-300 border-white/10 hover:bg-white/10'
                    )}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="h-11 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white font-semibold text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleUpdatePayment}
                className="h-11 rounded-xl bg-[#D4F53C] hover:bg-[#c2e32b] text-black font-bold text-sm transition-colors"
              >
                Save Payment
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
