import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useCreateQuotation, useQuotation, useUpdateQuotation } from '@/hooks/useQuotations';
import { useBuyers, useCreateBuyer } from '@/hooks/useBuyers';
import { useProducts, useCreateProduct } from '@/hooks/useProducts';
import { useNextQuotationNumber } from '@/hooks/useInvoiceSequence';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Plus, Trash2, Loader2, UserPlus, PackagePlus } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { BuyerForm } from '@/components/forms/BuyerForm';
import { ProductForm } from '@/components/forms/ProductForm';
import { format, addDays } from 'date-fns';
import { AppHeader } from '@/components/layout/AppHeader';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface QuotationItem {
  product_id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  tax_percent: number;
  sgst_percent?: number;
  cgst_percent?: number;
  discount_percent: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
}

const STEP_SUBTITLES = [
  'Select customer, quotation validity period and GST settings.',
  'Add quoted products, quantities and review tax breakdown.',
  'Review internal notes and customer terms & conditions.',
];

export function QuotationFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const isEditMode = !!id;

  const { data: buyers } = useBuyers();
  const { data: products } = useProducts();
  const { data: quotationNumber } = useNextQuotationNumber();
  const { data: existingQuotation, isLoading: isLoadingQuotation } = useQuotation(id || '');
  const createQuotation = useCreateQuotation();
  const updateQuotation = useUpdateQuotation();
  const createBuyer = useCreateBuyer();
  const createProduct = useCreateProduct();

  const [step, setStep] = useState(0);
  const [buyerId, setBuyerId] = useState('');
  const [quotationDate, setQuotationDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [validUntil, setValidUntil] = useState(format(addDays(new Date(), 30), 'yyyy-MM-dd'));
  const [referenceNo, setReferenceNo] = useState('');
  const [isGst, setIsGst] = useState(true);
  const [notes, setNotes] = useState('');
  const [termsConditions, setTermsConditions] = useState(`1. Validity: 30 days from the date of quotation.
2. Delivery: Within 3-7 days after receipt of confirmed PO.
3. Payment: Within 30 days from date of invoice.
4. GST: Extra as applicable at the time of supply.
5. F.O.R: Destination / Ex-works as agreed.`);
  const [items, setItems] = useState<QuotationItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState('');

  const [showNewBuyerDialog, setShowNewBuyerDialog] = useState(false);
  const [showNewProductDialog, setShowNewProductDialog] = useState(false);

  useEffect(() => {
    if (isEditMode && existingQuotation) {
      setBuyerId(existingQuotation.buyer_id);
      setQuotationDate(existingQuotation.quotation_date);
      setValidUntil(existingQuotation.valid_until);
      setReferenceNo(existingQuotation.reference_no || '');
      setIsGst(existingQuotation.is_gst_quotation ?? true);
      setNotes(existingQuotation.notes || '');
      setTermsConditions(existingQuotation.terms_conditions || '');

      if (existingQuotation.quotation_items) {
        const mappedItems = existingQuotation.quotation_items.map((item: any) => ({
          product_id: item.product_id,
          product_name: item.products?.name || 'Unknown Product',
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          tax_percent: Number(item.tax_percent || 0),
          discount_percent: Number(item.discount_percent || 0),
          tax_amount: Number(item.tax_amount || 0),
          discount_amount: Number(item.discount_amount || 0),
          total_amount: Number(item.total_amount || 0),
        }));
        setItems(mappedItems);
      }
    }
  }, [isEditMode, existingQuotation]);

  const addItem = () => {
    const product = products?.find((p) => p.id === selectedProduct);
    const qty = Number(quantity);
    if (!product || !quantity || qty <= 0) return;

    const unitPrice = product.selling_price || 0;
    const taxPercent = product.tax_percent || 0;
    const discountPercent = product.discount_percent || 0;

    const subtotal = qty * unitPrice;
    const discountAmount = subtotal * (discountPercent / 100);
    const taxableAmount = subtotal - discountAmount;
    const taxAmount = taxableAmount * (taxPercent / 100);
    const totalAmount = taxableAmount + taxAmount;

    setItems([
      ...items,
      {
        product_id: product.id,
        product_name: product.name,
        quantity: qty,
        unit_price: unitPrice,
        tax_percent: taxPercent,
        discount_percent: discountPercent,
        tax_amount: taxAmount,
        discount_amount: discountAmount,
        total_amount: totalAmount,
      },
    ]);
    setSelectedProduct('');
    setQuantity('');
  };

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const updateItemTaxSplit = (index: number, part: 'sgst' | 'cgst', newVal: number) => {
    const safeVal = Number.isNaN(newVal) || newVal < 0 ? 0 : newVal;
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const currentSgst = item.sgst_percent ?? item.tax_percent / 2;
        const currentCgst = item.cgst_percent ?? item.tax_percent / 2;
        const nextSgst = part === 'sgst' ? safeVal : currentSgst;
        const nextCgst = part === 'cgst' ? safeVal : currentCgst;
        const nextTaxPercent = nextSgst + nextCgst;

        const subtotal = item.quantity * item.unit_price;
        const discountAmount = subtotal * (item.discount_percent / 100);
        const taxableAmount = subtotal - discountAmount;
        const taxAmount = taxableAmount * (nextTaxPercent / 100);
        return {
          ...item,
          sgst_percent: nextSgst,
          cgst_percent: nextCgst,
          tax_percent: nextTaxPercent,
          discount_amount: discountAmount,
          tax_amount: taxAmount,
          total_amount: taxableAmount + taxAmount,
        };
      })
    );
  };

  const totals = items.reduce(
    (acc, item) => ({
      subtotal: acc.subtotal + item.quantity * item.unit_price,
      discount: acc.discount + item.discount_amount,
      tax: acc.tax + item.tax_amount,
      total: acc.total + item.total_amount,
    }),
    { subtotal: 0, discount: 0, tax: 0, total: 0 }
  );

  const handleNext = () => {
    if (step === 0 && !buyerId) {
      toast({
        title: 'Customer Required',
        description: 'Please select a customer before continuing.',
        variant: 'destructive',
      });
      return;
    }
    if (step === 1 && items.length === 0) {
      toast({
        title: 'Add at least one item',
        description: 'Select a product and quantity before continuing.',
        variant: 'destructive',
      });
      return;
    }
    setStep((s) => Math.min(2, s + 1));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerId) {
      setStep(0);
      toast({ title: 'Customer Required', variant: 'destructive' });
      return;
    }
    if (items.length === 0) {
      setStep(1);
      toast({ title: 'Add at least one item', variant: 'destructive' });
      return;
    }

    const halfTax = totals.tax / 2;

    const quotationData = {
      quotation_number: isEditMode ? existingQuotation!.quotation_number : quotationNumber!,
      buyer_id: buyerId,
      quotation_date: quotationDate,
      valid_until: validUntil,
      reference_no: referenceNo || null,
      status: 'Draft' as const,
      subtotal: totals.subtotal,
      discount_amount: totals.discount,
      cgst_amount: isGst ? halfTax : 0,
      sgst_amount: isGst ? halfTax : 0,
      igst_amount: isGst ? 0 : totals.tax,
      total_amount: totals.total,
      round_off: 0,
      grand_total: totals.total,
      notes: notes || null,
      terms_conditions: termsConditions || null,
      is_gst_quotation: isGst,
      created_by: user?.id || null,
    };

    const itemsData = items.map((item) => ({
      product_id: item.product_id,
      quantity: item.quantity,
      unit_price: item.unit_price,
      tax_percent: item.tax_percent,
      discount_percent: item.discount_percent,
      tax_amount: item.tax_amount,
      discount_amount: item.discount_amount,
      total_amount: item.total_amount,
    }));

    if (isEditMode) {
      updateQuotation.mutate(
        { quotationId: id!, quotation: quotationData, items: itemsData },
        { onSuccess: () => navigate('/quotations') }
      );
    } else {
      if (!quotationNumber) {
        toast({ title: 'Generating quotation number, please wait...' });
        return;
      }
      createQuotation.mutate(
        { quotation: quotationData, items: itemsData },
        { onSuccess: () => navigate('/quotations') }
      );
    }
  };

  if (isEditMode && isLoadingQuotation) {
    return (
      <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col">
        <AppHeader title="Edit Quotation" />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0187DE]" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16 overflow-x-hidden">
      <AppHeader title={isEditMode ? `Edit Quotation: ${existingQuotation?.quotation_number}` : 'New Quotation'} />

      <div className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 pt-8 relative">
        {/* Ambient background orbs for frosted glassmorphism refraction */}
        <div className="pointer-events-none absolute -top-6 -left-16 h-64 w-64 rounded-full bg-[#0187DE]/25 blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-10 -right-16 h-72 w-72 rounded-full bg-[#0B1A5C]/45 blur-[100px]" />

        <div className="relative z-10 rounded-3xl border border-white/20 form-glass p-6 sm:p-8 shadow-2xl">
          {/* Segmented Neon-Lime Progress Bar */}
          <div className="grid grid-cols-3 gap-2 mb-6">
            {[0, 1, 2].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Step ${idx + 1}`}
                className={cn(
                  'h-1 rounded-full transition-all',
                  idx <= step ? 'bg-[#0187DE]' : 'bg-white/15 hover:bg-white/25'
                )}
              />
            ))}
          </div>

          {/* Centered Bold Uppercase Title */}
          <div className="text-center mb-6">
            <h1 className="text-xl sm:text-2xl font-extrabold uppercase tracking-wide text-white">
              {isEditMode ? `Edit Quotation ${existingQuotation?.quotation_number || ''}` : 'New Quotation'}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">{STEP_SUBTITLES[step]}</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Step 1: Customer & Period */}
            {step === 0 && (
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="text-xs font-medium text-zinc-200">
                      Customer<span className="text-rose-400">*</span>
                    </label>
                    <Dialog open={showNewBuyerDialog} onOpenChange={setShowNewBuyerDialog}>
                      <DialogTrigger asChild>
                        <button
                          type="button"
                          className="text-xs font-semibold text-[#0187DE] hover:underline flex items-center gap-1"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          New Customer
                        </button>
                      </DialogTrigger>
                      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle>Add New Customer</DialogTitle>
                        </DialogHeader>
                        <BuyerForm
                          onSubmit={(data) =>
                            createBuyer.mutate(data, {
                              onSuccess: (newBuyer) => {
                                setBuyerId(newBuyer.id);
                                setShowNewBuyerDialog(false);
                              },
                            })
                          }
                          onCancel={() => setShowNewBuyerDialog(false)}
                          isLoading={createBuyer.isPending}
                        />
                      </DialogContent>
                    </Dialog>
                  </div>
                  <Select value={buyerId} onValueChange={setBuyerId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select customer" />
                    </SelectTrigger>
                    <SelectContent>
                      {buyers?.filter((b) => b.is_active).map((buyer) => (
                        <SelectItem key={buyer.id} value={buyer.id}>
                          {buyer.company_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-200 block">
                      Quotation Date<span className="text-rose-400">*</span>
                    </label>
                    <Input type="date" value={quotationDate} onChange={(e) => setQuotationDate(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-200 block">
                      Valid Until<span className="text-rose-400">*</span>
                    </label>
                    <Input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-zinc-200 block">
                      Reference No <span className="text-zinc-500">(Optional)</span>
                    </label>
                    <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} placeholder="e.g. Inquiry #123" />
                  </div>
                  <div className="flex items-center justify-between rounded-xl border border-white/[0.12] bg-white/[0.06] backdrop-blur-md px-3.5 py-2.5 self-end h-11">
                    <label className="text-xs font-medium text-zinc-200">GST Quotation</label>
                    <Switch checked={isGst} onCheckedChange={setIsGst} />
                  </div>
                </div>
              </div>
            )}

            {/* Step 2: Line Items */}
            {step === 1 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-zinc-200">
                    Line Items<span className="text-rose-400">*</span>
                  </span>
                  <Dialog open={showNewProductDialog} onOpenChange={setShowNewProductDialog}>
                    <DialogTrigger asChild>
                      <button
                        type="button"
                        className="text-xs font-semibold text-[#0187DE] hover:underline flex items-center gap-1"
                      >
                        <PackagePlus className="h-3.5 w-3.5" />
                        New Product
                      </button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                      <DialogHeader>
                        <DialogTitle>Add New Product</DialogTitle>
                      </DialogHeader>
                      <ProductForm
                        onSubmit={(data) =>
                          createProduct.mutate(data, {
                            onSuccess: (newProduct) => {
                              setSelectedProduct(newProduct.id);
                              setShowNewProductDialog(false);
                            },
                          })
                        }
                        onCancel={() => setShowNewProductDialog(false)}
                        isLoading={createProduct.isPending}
                      />
                    </DialogContent>
                  </Dialog>
                </div>

                <div className="flex gap-3 items-end flex-wrap p-4 rounded-2xl bg-[#0B1437]/45 border border-white/15">
                  <div className="flex-1 min-w-[200px]">
                    <label className="text-xs font-medium text-zinc-300 mb-1.5 block">Select Product</label>
                    <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                      <SelectTrigger>
                        <SelectValue placeholder="Search item to quote..." />
                      </SelectTrigger>
                      <SelectContent>
                        {products?.filter((p) => p.status === 'active').map((product) => (
                          <SelectItem key={product.id} value={product.id}>
                            {product.name} - ₹{product.selling_price}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="w-28">
                    <label className="text-xs font-medium text-zinc-300 mb-1.5 block">Qty</label>
                    <Input
                      type="number"
                      min="1"
                      placeholder="0"
                      className="font-mono"
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addItem}
                    disabled={!selectedProduct || !quantity}
                    className="h-11 px-5 rounded-xl bg-[#0187DE] hover:bg-[#c2e32b] text-white font-bold text-xs flex items-center gap-1.5 disabled:bg-white/10 disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors"
                  >
                    <Plus className="h-4 w-4" />
                    Add
                  </button>
                </div>

                {items.length > 0 ? (
                  <>
                    {/* Mobile Stacked Cards */}
                    <div className="md:hidden space-y-3">
                      {items.map((item, index) => (
                        <div
                          key={index}
                          className="rounded-2xl border border-white/15 bg-[#0B1437]/45 p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/10">
                            <p className="text-xs font-bold text-white leading-snug">{item.product_name}</p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeItem(index)}
                              className="text-rose-400 h-7 w-7 shrink-0 hover:bg-rose-500/10"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>

                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-[11px] text-zinc-400 block mb-1">Qty</span>
                              <p className="font-mono font-semibold text-white h-9 flex items-center px-3 rounded-xl bg-white/5 border border-white/10">
                                {item.quantity}
                              </p>
                            </div>
                            <div>
                              <span className="text-[11px] text-zinc-400 block mb-1">Rate</span>
                              <p className="font-mono font-semibold text-white h-9 flex items-center justify-end px-3 rounded-xl bg-white/5 border border-white/10">
                                ₹{item.unit_price.toFixed(2)}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-[11px] text-zinc-400 block mb-1">SGST %</span>
                              <Input
                                type="number"
                                min="0"
                                step="0.5"
                                value={item.sgst_percent ?? item.tax_percent / 2}
                                onChange={(e) => updateItemTaxSplit(index, 'sgst', parseFloat(e.target.value))}
                                className="h-9 text-right font-mono text-xs"
                              />
                            </div>
                            <div>
                              <span className="text-[11px] text-zinc-400 block mb-1">CGST %</span>
                              <Input
                                type="number"
                                min="0"
                                step="0.5"
                                value={item.cgst_percent ?? item.tax_percent / 2}
                                onChange={(e) => updateItemTaxSplit(index, 'cgst', parseFloat(e.target.value))}
                                className="h-9 text-right font-mono text-xs"
                              />
                            </div>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                            <span className="text-zinc-400">
                              Tax: <span className="font-mono text-zinc-200">₹{item.tax_amount.toFixed(2)}</span>
                            </span>
                            <span className="font-bold font-mono text-[#0187DE]">
                              Total: ₹{item.total_amount.toFixed(2)}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Table */}
                    <div className="hidden md:block rounded-xl border border-white/15 bg-[#0B1437]/45 overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="border-white/10 hover:bg-transparent">
                            <TableHead className="text-zinc-400 text-xs">Description</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Qty</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Rate</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">SGST %</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">CGST %</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Total</TableHead>
                            <TableHead className="w-[44px]"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item, index) => (
                            <TableRow key={index} className="border-white/5 hover:bg-white/5">
                              <TableCell className="text-xs font-medium text-white">{item.product_name}</TableCell>
                              <TableCell className="text-xs text-right font-mono text-zinc-300">{item.quantity}</TableCell>
                              <TableCell className="text-xs text-right font-mono text-zinc-300">₹{item.unit_price.toFixed(2)}</TableCell>
                              <TableCell className="text-xs text-right font-mono text-zinc-300">
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={item.sgst_percent ?? item.tax_percent / 2}
                                  onChange={(e) => updateItemTaxSplit(index, 'sgst', parseFloat(e.target.value))}
                                  className="h-8 w-16 ml-auto text-right font-mono text-xs"
                                />
                              </TableCell>
                              <TableCell className="text-xs text-right font-mono text-zinc-300">
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={item.cgst_percent ?? item.tax_percent / 2}
                                  onChange={(e) => updateItemTaxSplit(index, 'cgst', parseFloat(e.target.value))}
                                  className="h-8 w-16 ml-auto text-right font-mono text-xs"
                                />
                              </TableCell>
                              <TableCell className="text-xs text-right font-bold font-mono text-[#0187DE]">₹{item.total_amount.toFixed(2)}</TableCell>
                              <TableCell>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => removeItem(index)}
                                  className="text-rose-400 h-7 w-7 hover:bg-rose-500/10"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </>
                ) : (
                  <div className="py-8 text-center rounded-xl border border-dashed border-white/15 text-xs text-zinc-500">
                    No items added. Choose a product above to build your quotation.
                  </div>
                )}

                {items.length > 0 && (
                  <div className="rounded-xl bg-[#0B1437]/45 border border-white/15 p-4 space-y-2 text-xs">
                    <div className="flex justify-between text-zinc-400">
                      <span>Subtotal</span>
                      <span className="font-mono text-zinc-200">₹{totals.subtotal.toFixed(2)}</span>
                    </div>
                    {isGst ? (
                      <div className="flex justify-between text-zinc-400">
                        <span>Estimated CGST + SGST</span>
                        <span className="font-mono text-zinc-200">₹{totals.tax.toFixed(2)}</span>
                      </div>
                    ) : (
                      <div className="flex justify-between text-zinc-400">
                        <span>Estimated IGST</span>
                        <span className="font-mono text-zinc-200">₹{totals.tax.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-white/10 text-sm font-bold text-white">
                      <span>Quotation Total</span>
                      <span className="font-mono text-[#0187DE]">₹{totals.total.toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Step 3: Notes & Terms */}
            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-200 block">
                    Notes & Remarks <span className="text-zinc-500">(Optional)</span>
                  </label>
                  <Textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="min-h-[84px]"
                    placeholder="Internal notes or specific remarks..."
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-zinc-200 block">Terms & Conditions</label>
                  <Textarea
                    value={termsConditions}
                    onChange={(e) => setTermsConditions(e.target.value)}
                    className="min-h-[120px]"
                    placeholder="Standard terms for the customer..."
                  />
                </div>
              </div>
            )}

            {/* 50/50 Bottom Action Row */}
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => (step > 0 ? setStep((s) => s - 1) : navigate('/quotations'))}
                className="h-11 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white backdrop-blur-md font-semibold text-sm transition-colors"
              >
                {step > 0 ? 'Go Back' : 'Cancel'}
              </button>

              {step < 2 ? (
                <button
                  key="wizard-next"
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleNext();
                  }}
                  className="h-11 rounded-xl bg-[#0187DE] hover:bg-[#0277C5] text-white font-bold text-sm transition-colors"
                >
                  Continue
                </button>
              ) : (
                <button
                  key="wizard-submit"
                  type="submit"
                  disabled={createQuotation.isPending || updateQuotation.isPending}
                  className="h-11 rounded-xl bg-[#0187DE] hover:bg-[#0277C5] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {(createQuotation.isPending || updateQuotation.isPending) && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  <span>{isEditMode ? 'Update Quotation' : 'Submit Quotation'}</span>
                </button>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
export default QuotationFormPage;
