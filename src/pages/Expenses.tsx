import { useState, useEffect, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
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
  DialogTrigger,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { usePurchases } from '@/hooks/usePurchases';
import { useSales } from '@/hooks/useSales';
import { format, startOfMonth, endOfMonth, isWithinInterval, parseISO } from 'date-fns';
import {
  Plus,
  Trash2,
  FileSpreadsheet,
  Download,
  Search,
  Table as TableIcon,
  LayoutList,
  ArrowLeft,
  ArrowUpRight,
  Loader2,
  FileText,
} from 'lucide-react';
import { exportFinancialYearToExcel } from '@/lib/excelExport';
import { cn } from '@/lib/utils';
import { AppHeader } from '@/components/layout/AppHeader';

interface OtherExpense {
  id: string;
  date: string;
  category: string;
  description: string;
  amount: number;
  paymentMode: string;
}

const CATEGORIES = [
  'Rent',
  'Salary',
  'Utilities (Electricity/Water/Internet)',
  'Transport & Logistics',
  'Office Supplies',
  'Tea & Snacking',
  'Taxes & Duties',
  'Miscellaneous',
];

const PAYMENT_MODES = ['Cash', 'UPI', 'NEFT / Bank Transfer', 'Credit Card', 'Cheque'];

function formatINR(amount: number | null | undefined): string {
  const val = amount || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val);
}

export default function Expenses() {
  const { toast } = useToast();
  const { data: purchases, isLoading: isLoadingPurchases } = usePurchases();
  const { data: sales, isLoading: isLoadingSales } = useSales();

  const [startDate, setStartDate] = useState(format(startOfMonth(new Date()), 'yyyy-MM-dd'));
  const [endDate, setEndDate] = useState(format(endOfMonth(new Date()), 'yyyy-MM-dd'));
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'sale' | 'purchase' | 'other'>('all');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  const [otherExpenses, setOtherExpenses] = useState<OtherExpense[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isExportDialogOpen, setIsExportDialogOpen] = useState(false);
  const [selectedFY, setSelectedFY] = useState('FY 2026-27');

  const [expenseDate, setExpenseDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [expenseCategory, setExpenseCategory] = useState('');
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expensePaymentMode, setExpensePaymentMode] = useState('Cash');

  useEffect(() => {
    const stored = localStorage.getItem('rk_other_expenses');
    if (stored) {
      try {
        setOtherExpenses(JSON.parse(stored));
      } catch (e) {
        console.error('Failed to parse other expenses from localStorage', e);
      }
    }
  }, []);

  const saveExpenses = (updated: OtherExpense[]) => {
    setOtherExpenses(updated);
    localStorage.setItem('rk_other_expenses', JSON.stringify(updated));
  };

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const amountNum = parseFloat(expenseAmount);
    if (!expenseDate || !expenseCategory || !expenseDescription || isNaN(amountNum) || amountNum <= 0) {
      toast({
        title: 'Validation Error',
        description: 'Please fill out all fields with valid information.',
        variant: 'destructive',
      });
      return;
    }

    const newExpense: OtherExpense = {
      id: crypto.randomUUID(),
      date: expenseDate,
      category: expenseCategory,
      description: expenseDescription,
      amount: amountNum,
      paymentMode: expensePaymentMode,
    };

    saveExpenses([newExpense, ...otherExpenses]);
    setIsDialogOpen(false);
    setExpenseDate(format(new Date(), 'yyyy-MM-dd'));
    setExpenseCategory('');
    setExpenseDescription('');
    setExpenseAmount('');
    setExpensePaymentMode('Cash');

    toast({ title: 'Expense Added', description: 'The expense has been successfully logged.' });
  };

  const handleDeleteExpense = (id: string) => {
    if (window.confirm('Are you sure you want to delete this expense?')) {
      saveExpenses(otherExpenses.filter((exp) => exp.id !== id));
      toast({ title: 'Expense Deleted', description: 'The expense entry has been removed.' });
    }
  };

  const handleExportExcel = () => {
    let startStr = '';
    let endStr = '';
    switch (selectedFY) {
      case 'FY 2026-27':
        startStr = '2026-04-01';
        endStr = '2027-03-31';
        break;
      case 'FY 2025-26':
        startStr = '2025-04-01';
        endStr = '2026-03-31';
        break;
      case 'FY 2024-25':
        startStr = '2024-04-01';
        endStr = '2025-03-31';
        break;
    }

    exportFinancialYearToExcel(selectedFY, startStr, endStr, sales || [], purchases || [], otherExpenses);
    setIsExportDialogOpen(false);
    toast({ title: 'Excel Exported', description: `Successfully exported report for ${selectedFY}.` });
  };

  const filteredPurchases = (purchases || []).filter((p) =>
    isWithinInterval(parseISO(p.purchase_date), { start: parseISO(startDate), end: parseISO(endDate) })
  );

  const filteredSales = (sales || []).filter((s) =>
    isWithinInterval(parseISO(s.sale_date), { start: parseISO(startDate), end: parseISO(endDate) })
  );

  const filteredOtherExpenses = otherExpenses.filter((exp) =>
    isWithinInterval(parseISO(exp.date), { start: parseISO(startDate), end: parseISO(endDate) })
  );

  const totalSales = filteredSales.reduce((sum, s) => sum + (s.grand_total || 0), 0);
  const totalPurchases = filteredPurchases.reduce((sum, p) => sum + (p.total_amount || 0), 0);
  const totalOther = filteredOtherExpenses.reduce((sum, exp) => sum + exp.amount, 0);
  const netBalance = totalSales - totalPurchases - totalOther;

  const sortedLedger = useMemo(() => {
    const entries = [
      ...filteredSales.map((s) => ({
        id: `sale-${s.id}`,
        rawId: s.id,
        date: s.sale_date,
        type: 'sale' as const,
        reference: s.invoice_number,
        description: `Sale to ${s.buyers?.company_name || 'Customer'}`,
        category: 'Inventory Sale',
        paymentMode: s.payment_mode || 'Credit',
        amount: s.grand_total || 0,
      })),
      ...filteredPurchases.map((p) => ({
        id: `purchase-${p.id}`,
        rawId: p.id,
        date: p.purchase_date,
        type: 'purchase' as const,
        reference: p.purchase_number,
        description: `Purchase from ${p.suppliers?.company_name || 'Supplier'}`,
        category: 'Inventory Purchase',
        paymentMode: 'Credit',
        amount: -(p.total_amount || 0),
      })),
      ...filteredOtherExpenses.map((exp) => ({
        id: `other-${exp.id}`,
        rawId: exp.id,
        date: exp.date,
        type: 'other' as const,
        reference: 'EXP-' + exp.id.slice(0, 4).toUpperCase(),
        description: exp.description,
        category: exp.category,
        paymentMode: exp.paymentMode,
        amount: -exp.amount,
      })),
    ];

    const q = search.toLowerCase();
    return entries
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((entry) => {
        if (filterType !== 'all' && entry.type !== filterType) return false;
        if (
          search &&
          !entry.reference.toLowerCase().includes(q) &&
          !entry.description.toLowerCase().includes(q) &&
          !entry.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [filteredSales, filteredPurchases, filteredOtherExpenses, filterType, search]);

  const currentSelected = useMemo(() => {
    if (!sortedLedger.length) return undefined;
    if (selectedEntryId) {
      const found = sortedLedger.find((e) => e.id === selectedEntryId);
      if (found) return found;
    }
    return sortedLedger[0];
  }, [sortedLedger, selectedEntryId]);

  const isLoading = isLoadingPurchases || isLoadingSales;

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      <AppHeader title="Expense Calculator" />

      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Search, Date Range & Action Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search reference, party, or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#121826] border border-white/10 hover:border-white/20 focus:border-[#0187DE] text-white rounded-full pl-10 pr-4 py-2 text-xs placeholder:text-slate-500 outline-none transition-colors"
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

            <Dialog open={isExportDialogOpen} onOpenChange={setIsExportDialogOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="h-9 px-3.5 rounded-full bg-[#121826] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all hover:bg-white/5 shrink-0"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5 text-[#0187DE]" />
                  <span className="hidden sm:inline">Export FY</span>
                </button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Export Financial Year</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-200">Select Financial Year</label>
                    <Select value={selectedFY} onValueChange={setSelectedFY}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="FY 2026-27">FY 2026-27 (Apr 2026 - Mar 2027)</SelectItem>
                        <SelectItem value="FY 2025-26">FY 2025-26 (Apr 2025 - Mar 2026)</SelectItem>
                        <SelectItem value="FY 2024-25">FY 2024-25 (Apr 2024 - Mar 2025)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <p className="text-xs text-zinc-400">
                    Generates an Excel spreadsheet containing a financial summary and chronological ledger.
                  </p>
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsExportDialogOpen(false)}
                      className="h-11 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white font-semibold text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleExportExcel}
                      className="h-11 rounded-xl bg-[#0187DE] hover:bg-[#c2e32b] text-white font-bold text-sm flex items-center justify-center gap-1.5"
                    >
                      <Download className="h-4 w-4" />
                      Download
                    </button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'master-detail' ? 'table' : 'master-detail')}
              className="h-9 px-3.5 rounded-full bg-[#121826] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all hover:bg-white/5 shrink-0"
            >
              {viewMode === 'master-detail' ? <TableIcon className="h-3.5 w-3.5" /> : <LayoutList className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{viewMode === 'master-detail' ? 'Table View' : 'Split View'}</span>
            </button>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <button
                  type="button"
                  className="h-9 px-4 sm:px-5 rounded-full bg-[#0187DE] hover:bg-[#c2e32b] text-white font-bold text-xs tracking-wide flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0"
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Expense</span>
                </button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[440px]">
                <DialogHeader>
                  <DialogTitle>Add Other Expense</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleAddExpense} className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-200">Date</label>
                    <Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-200">Category</label>
                    <Select value={expenseCategory} onValueChange={setExpenseCategory}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map((cat) => (
                          <SelectItem key={cat} value={cat}>
                            {cat}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-200">Description</label>
                    <Input
                      value={expenseDescription}
                      onChange={(e) => setExpenseDescription(e.target.value)}
                      placeholder="e.g. Monthly office rent"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-zinc-200">Amount (₹)</label>
                      <Input
                        type="number"
                        step="0.01"
                        className="font-mono"
                        value={expenseAmount}
                        onChange={(e) => setExpenseAmount(e.target.value)}
                        placeholder="0.00"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-zinc-200">Payment Mode</label>
                      <Select value={expensePaymentMode} onValueChange={setExpensePaymentMode}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PAYMENT_MODES.map((m) => (
                            <SelectItem key={m} value={m}>
                              {m}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsDialogOpen(false)}
                      className="h-11 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white font-semibold text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="h-11 rounded-xl bg-[#0187DE] hover:bg-[#c2e32b] text-white font-bold text-sm"
                    >
                      Save Expense
                    </button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#0D152B] border border-white/10 p-4">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Sales Income</span>
            <span className="text-lg sm:text-xl font-extrabold font-mono text-emerald-400 mt-0.5 block">{formatINR(totalSales)}</span>
          </div>
          <div className="rounded-2xl bg-[#0D152B] border border-white/10 p-4">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Purchases Cost</span>
            <span className="text-lg sm:text-xl font-extrabold font-mono text-white mt-0.5 block">{formatINR(totalPurchases)}</span>
          </div>
          <div className="rounded-2xl bg-[#0D152B] border border-white/10 p-4">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Other Expenses</span>
            <span className="text-lg sm:text-xl font-extrabold font-mono text-amber-400 mt-0.5 block">{formatINR(totalOther)}</span>
          </div>
          <div className="rounded-2xl bg-[#0D152B] border border-white/10 p-4">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#0187DE] block">Net Cashflow</span>
            <span className={cn('text-lg sm:text-xl font-extrabold font-mono mt-0.5 block', netBalance >= 0 ? 'text-[#0187DE]' : 'text-rose-400')}>
              {formatINR(netBalance)}
            </span>
          </div>
        </div>

        {/* Split View */}
        {viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  Cashflow & Expense Ledger
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({sortedLedger.length})</span>
                </h2>

                <div className="flex items-center bg-[#0B1437] p-1 rounded-full shadow-md overflow-x-auto no-scrollbar">
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'sale', label: 'Sales' },
                    { key: 'purchase', label: 'Purchases' },
                    { key: 'other', label: 'Other Expenses' },
                  ].map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => {
                        setFilterType(t.key as any);
                        setSelectedEntryId(null);
                      }}
                      className={cn(
                        'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        filterType === t.key ? 'bg-[#0187DE] text-white font-extrabold' : 'text-slate-400 hover:text-white'
                      )}
                    >
                      {t.label}
                    </button>
                  ))}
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
                  <span>Entries ({sortedLedger.length})</span>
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
              <div className={cn('lg:col-span-5 space-y-2 sm:space-y-2.5 max-h-[580px] overflow-y-auto overflow-x-hidden px-1.5 py-1', mobileTab === 'detail' ? 'hidden lg:block' : 'block')}>
                {isLoading ? (
                  <div className="py-16 text-center text-slate-400">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#0187DE]" />
                  </div>
                ) : sortedLedger.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                    <p className="text-sm font-medium text-slate-600">No entries in this period</p>
                  </div>
                ) : (
                  sortedLedger.map((entry) => {
                    const isSelected = currentSelected?.id === entry.id;
                    return (
                      <div
                        key={entry.id}
                        onClick={() => {
                          setSelectedEntryId(entry.id);
                          setMobileTab('detail');
                        }}
                        className={cn(
                          'p-3 sm:p-3.5 px-4 rounded-full flex items-center justify-between gap-3 transition-all cursor-pointer select-none',
                          isSelected ? 'bg-[#161922] text-white shadow-xl ring-1 ring-white/10' : 'bg-transparent hover:bg-slate-50 text-slate-800'
                        )}
                      >
                        <div className="flex-1 min-w-0">
                          <p className={cn('text-xs sm:text-sm font-bold truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                            {entry.description}
                          </p>
                          <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            {entry.reference} • {format(parseISO(entry.date), 'dd MMM yyyy')}
                          </p>
                        </div>

                        <div className="shrink-0">
                          <span className={cn('px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize', isSelected ? 'bg-white text-slate-950' : 'text-slate-600')}>
                            {entry.type}
                          </span>
                        </div>

                        <div className="text-right shrink-0">
                          <p className={cn(
                            'text-xs sm:text-sm font-extrabold font-mono',
                            entry.amount >= 0
                              ? isSelected ? 'text-[#0187DE]' : 'text-emerald-600'
                              : isSelected ? 'text-rose-400' : 'text-rose-600'
                          )}>
                            {entry.amount >= 0 ? '+' : '-'}{formatINR(Math.abs(entry.amount))}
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
                      <span className="text-xs text-slate-400 font-mono">{currentSelected.reference}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-5 border-b border-white/10">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Reference</span>
                        <p className="text-lg font-extrabold font-mono text-white mt-1">{currentSelected.reference}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">{format(parseISO(currentSelected.date), 'dd MMM yyyy')}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Category</span>
                        <p className="text-sm font-bold text-white mt-1 truncate">{currentSelected.category}</p>
                      </div>
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">Payment Mode</span>
                        <p className="text-sm font-bold text-white mt-1">{currentSelected.paymentMode}</p>
                      </div>
                    </div>

                    <div className="py-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="bg-[#131926] border border-white/5 rounded-2xl p-4 flex flex-col justify-between min-h-[100px]">
                        <div className="flex items-center justify-between">
                          <span className={cn('text-lg font-extrabold font-mono', currentSelected.amount >= 0 ? 'text-[#0187DE]' : 'text-rose-400')}>
                            {currentSelected.amount >= 0 ? '+' : '-'}{formatINR(Math.abs(currentSelected.amount))}
                          </span>
                          <ArrowUpRight className="h-4 w-4 text-slate-400" />
                        </div>
                        <span className="text-xs text-slate-400 mt-2">
                          {currentSelected.amount >= 0 ? 'Cash Inflow' : 'Cash Outflow'}
                        </span>
                      </div>

                      <div className="bg-[#131926] border border-white/5 rounded-2xl p-4 flex flex-col justify-between min-h-[100px]">
                        <span className="text-xs font-semibold text-white">{currentSelected.description}</span>
                        <span className="text-[11px] text-slate-400 mt-2 capitalize">Type: {currentSelected.type}</span>
                      </div>
                    </div>

                    <div className="pt-5 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-[#0187DE] block">Period Net Cashflow</span>
                        <span className="text-lg font-extrabold font-mono text-white">{formatINR(netBalance)}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {currentSelected.type === 'other' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteExpense(currentSelected.rawId)}
                            className="h-10 w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-400 flex items-center justify-center"
                            title="Delete Expense"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setIsDialogOpen(true)}
                          className="px-6 py-2.5 rounded-full bg-[#0187DE] hover:bg-[#c2e32b] text-white font-extrabold text-xs tracking-wide flex items-center gap-1.5"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add Expense</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-white/10 flex items-center justify-center text-slate-500 text-sm">
                    Select an entry from the list to preview details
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
                    <TableHead className="text-slate-400">Date</TableHead>
                    <TableHead className="text-slate-400">Reference</TableHead>
                    <TableHead className="text-slate-400">Description</TableHead>
                    <TableHead className="text-slate-400">Category</TableHead>
                    <TableHead className="text-slate-400">Mode</TableHead>
                    <TableHead className="text-slate-400 text-right">Amount</TableHead>
                    <TableHead className="text-slate-400 text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedLedger.map((entry) => (
                    <TableRow key={entry.id} className="border-white/5 hover:bg-white/5">
                      <TableCell className="text-xs text-slate-300">{format(parseISO(entry.date), 'dd/MM/yyyy')}</TableCell>
                      <TableCell className="font-mono text-xs font-bold text-white">{entry.reference}</TableCell>
                      <TableCell className="text-xs text-slate-200">{entry.description}</TableCell>
                      <TableCell className="text-xs text-slate-300">{entry.category}</TableCell>
                      <TableCell className="text-xs text-slate-300">{entry.paymentMode}</TableCell>
                      <TableCell className={cn('text-right text-xs font-extrabold font-mono', entry.amount >= 0 ? 'text-[#0187DE]' : 'text-rose-400')}>
                        {entry.amount >= 0 ? '+' : '-'}{formatINR(Math.abs(entry.amount))}
                      </TableCell>
                      <TableCell className="text-right">
                        {entry.type === 'other' && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-white/10"
                            onClick={() => handleDeleteExpense(entry.rawId)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
