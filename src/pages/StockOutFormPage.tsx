import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format, differenceInDays, addDays, parseISO } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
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
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  useSales,
  useCreateSale,
  useUpdateSale,
  useSale,
  embedLinkedPurchaseTag,
  extractLinkedPurchaseId,
  embedItemCosts,
  extractItemCosts,
  getSupplierRatesForProduct,
  getProductWeightedAvgCost,
} from '@/hooks/useSales';
import { useBuyers, useCreateBuyer } from '@/hooks/useBuyers';
import { useProducts, useCreateProduct } from '@/hooks/useProducts';
import { usePurchases } from '@/hooks/usePurchases';
import { useNextInvoiceNumber } from '@/hooks/useInvoiceSequence';
import { Loader2, Plus, Trash2, UserPlus, PackagePlus } from 'lucide-react';
import { BuyerForm } from '@/components/forms/BuyerForm';
import { ProductForm } from '@/components/forms/ProductForm';
import { Constants } from '@/integrations/supabase/types';
import { AppHeader } from '@/components/layout/AppHeader';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

const saleSchema = z.object({
  buyer_id: z.string().min(1, 'Customer is required'),
  sale_date: z.string().min(1, 'Sale date is required'),
  is_gst_invoice: z.boolean().default(true),
  payment_mode: z.enum(['Cash', 'UPI', 'NEFT', 'Credit', 'Cheque']).default('Credit'),
  credit_days: z.number().min(0).optional(),
  transport_mode: z.enum(['Road', 'Courier', 'Pickup', 'Rail', 'Air']).default('Road'),
  vehicle_no: z.string().optional(),
  lr_no: z.string().optional(),
  dispatch_date: z.string().optional(),
  purchase_order_no: z.string().optional(),
  purchase_order_date: z.string().optional(),
  transport_charges: z.number().min(0).default(0),
  notes: z.string().optional(),
});

type SaleFormData = z.infer<typeof saleSchema>;

interface SaleItem {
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
  'Select customer, payment mode and GST invoice settings.',
  'Add invoice SKUs, quantities and review tax breakdown.',
  'Configure dispatch logistics, PO references and remarks.',
];

export default function StockOutFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const navigate = useNavigate();
  const { toast } = useToast();

  const { data: buyers } = useBuyers();
  const { data: products } = useProducts();
  const { data: purchases } = usePurchases();
  const { data: allSales = [] } = useSales();
  const createSale = useCreateSale();
  const updateSale = useUpdateSale();
  const createBuyer = useCreateBuyer();
  const createProduct = useCreateProduct();
  const { data: invoiceNumber } = useNextInvoiceNumber();
  const { data: existingSale, isLoading: isLoadingSale } = useSale(id || '');

  const [step, setStep] = useState(0);
  const [items, setItems] = useState<SaleItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPriceInput, setUnitPriceInput] = useState('');
  const [showNewBuyerDialog, setShowNewBuyerDialog] = useState(false);
  const [showNewProductDialog, setShowNewProductDialog] = useState(false);
  const [linkedPurchaseId, setLinkedPurchaseId] = useState<string>('');
  const [itemCosts, setItemCosts] = useState<Record<string, number>>({});

  const form = useForm<SaleFormData>({
    resolver: zodResolver(saleSchema),
    defaultValues: {
      buyer_id: '',
      sale_date: format(new Date(), 'yyyy-MM-dd'),
      is_gst_invoice: true,
      payment_mode: 'Credit',
      credit_days: 30,
      transport_mode: 'Road',
      vehicle_no: '',
      lr_no: '',
      dispatch_date: '',
      purchase_order_no: '',
      purchase_order_date: '',
      transport_charges: 0,
      notes: '',
    },
  });

  useEffect(() => {
    if (isEditMode && existingSale) {
      let crDays = 0;
      if (existingSale.payment_mode === 'Credit' && existingSale.due_date && existingSale.sale_date) {
        crDays = differenceInDays(parseISO(existingSale.due_date), parseISO(existingSale.sale_date));
      }

      form.reset({
        buyer_id: existingSale.buyer_id,
        sale_date: existingSale.sale_date,
        is_gst_invoice: existingSale.is_gst_invoice ?? true,
        payment_mode: (existingSale.payment_mode as any) || 'Credit',
        credit_days: crDays,
        transport_mode: (existingSale.transport_mode as any) || 'Road',
        vehicle_no: existingSale.vehicle_no || '',
        lr_no: existingSale.lr_no || '',
        dispatch_date: existingSale.dispatch_date || '',
        purchase_order_no: existingSale.purchase_order_no || '',
        purchase_order_date: existingSale.purchase_order_date || '',
        transport_charges: Number(existingSale.transport_charges || 0),
        notes: existingSale.notes || '',
      });

      if (existingSale.sale_items) {
        setItems(existingSale.sale_items.map((item) => ({
          product_id: item.product_id,
          product_name: item.products?.name || '',
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          tax_percent: Number(item.tax_percent || 0),
          discount_percent: Number(item.discount_percent || 0),
          tax_amount: Number(item.tax_amount || 0),
          discount_amount: Number(item.discount_amount || 0),
          total_amount: Number(item.total_amount),
        })));
      }
      const linked = extractLinkedPurchaseId(existingSale.notes);
      if (linked) setLinkedPurchaseId(linked);
      const parsedCosts = extractItemCosts(existingSale.notes);
      if (Object.keys(parsedCosts).length > 0) setItemCosts(parsedCosts);
    }
  }, [isEditMode, existingSale, form]);

  const selectedBuyerId = form.watch('buyer_id');

  const getSuggestedSellingPriceForBuyer = (productId: string, buyerId?: string) => {
    const product = products?.find((p) => p.id === productId);
    const basePrice = Number(product?.selling_price || 0);
    if (!buyerId || !allSales.length) {
      return { price: basePrice, fromCustomer: false };
    }
    const sorted = [...allSales].sort((a, b) =>
      (b.sale_date || b.created_at || '').localeCompare(a.sale_date || a.created_at || '')
    );
    for (const s of sorted) {
      if (s.buyer_id !== buyerId) continue;
      const match = (s.sale_items || []).find((si) => si.product_id === productId);
      if (match) {
        return { price: Number(match.unit_price || basePrice), fromCustomer: true };
      }
    }
    return { price: basePrice, fromCustomer: false };
  };

  useEffect(() => {
    if (!selectedProduct) {
      setUnitPriceInput('');
      return;
    }
    const { price } = getSuggestedSellingPriceForBuyer(selectedProduct, selectedBuyerId);
    setUnitPriceInput(String(price));
  }, [selectedProduct, selectedBuyerId, products, allSales]);

  const addItem = () => {
    const product = products?.find((p) => p.id === selectedProduct);
    const qty = Number(quantity);
    if (!product || !quantity || qty <= 0) return;

    const parsedPrice = Number(unitPriceInput);
    const unitPrice = !Number.isNaN(parsedPrice) && unitPriceInput !== '' && parsedPrice >= 0
      ? parsedPrice
      : (product.selling_price || 0);
    const taxPercent = product.tax_percent || 0;
    const discountPercent = product.discount_percent || 0;

    const subtotal = qty * unitPrice;
    const discountAmount = subtotal * (discountPercent / 100);
    const taxableAmount = subtotal - discountAmount;
    const taxAmount = taxableAmount * (taxPercent / 100);
    const totalAmount = taxableAmount + taxAmount;

    if (itemCosts[product.id] === undefined) {
      let defaultCost = getProductWeightedAvgCost(
        product.id,
        purchases || [],
        product.purchase_price || 0
      );
      if (linkedPurchaseId) {
        const lp = purchases?.find((p) => p.id === linkedPurchaseId);
        const match = lp?.purchase_items?.find((pi) => pi.product_id === product.id);
        if (match && match.quantity > 0) {
          defaultCost = Number(((match.total_amount || 0) / match.quantity).toFixed(2));
        }
      }
      setItemCosts((prev) => ({
        ...prev,
        [product.id]: Number(defaultCost.toFixed(2)),
      }));
    }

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
    setUnitPriceInput('');
  };

  const updateItemSellingPrice = (index: number, newPrice: number) => {
    const safePrice = Number.isNaN(newPrice) || newPrice < 0 ? 0 : newPrice;
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const subtotal = item.quantity * safePrice;
        const discountAmount = subtotal * (item.discount_percent / 100);
        const taxableAmount = subtotal - discountAmount;
        const taxAmount = taxableAmount * (item.tax_percent / 100);
        return {
          ...item,
          unit_price: safePrice,
          discount_amount: discountAmount,
          tax_amount: taxAmount,
          total_amount: taxableAmount + taxAmount,
        };
      })
    );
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

  const removeItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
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

  const transportCharges = form.watch('transport_charges') || 0;
  const grandTotal = totals.total + transportCharges;

  const handleNext = async () => {
    if (step === 0) {
      const valid = await form.trigger(['buyer_id', 'sale_date']);
      if (!valid) return;
    }
    if (step === 1 && items.length === 0) {
      toast({
        title: 'Add at least one SKU',
        description: 'Select a product and quantity before continuing.',
        variant: 'destructive',
      });
      return;
    }
    setStep((s) => Math.min(2, s + 1));
  };

  const onSubmit = (data: SaleFormData) => {
    if (items.length === 0) {
      toast({
        title: 'No items added',
        description: 'Please add at least one SKU in Step 2.',
        variant: 'destructive',
      });
      setStep(1);
      return;
    }

    const halfTax = totals.tax / 2;
    const notesWithLink = embedLinkedPurchaseTag(data.notes || '', linkedPurchaseId || null);
    const notesWithTag = embedItemCosts(notesWithLink, itemCosts);

    let calculatedDueDate: string | null = null;
    if (data.payment_mode === 'Credit') {
      const days = data.credit_days ?? 30;
      calculatedDueDate = format(addDays(parseISO(data.sale_date), days), 'yyyy-MM-dd');
    }

    const saleData = {
      invoice_number: isEditMode ? existingSale!.invoice_number : invoiceNumber!,
      buyer_id: data.buyer_id,
      sale_date: data.sale_date,
      is_gst_invoice: data.is_gst_invoice,
      payment_mode: data.payment_mode,
      transport_mode: data.transport_mode,
      vehicle_no: data.vehicle_no || null,
      lr_no: data.lr_no || null,
      dispatch_date: data.dispatch_date || null,
      purchase_order_no: data.purchase_order_no || null,
      purchase_order_date: data.purchase_order_date || null,
      transport_charges: transportCharges,
      subtotal: totals.subtotal,
      discount_amount: totals.discount,
      cgst_amount: data.is_gst_invoice ? halfTax : 0,
      sgst_amount: data.is_gst_invoice ? halfTax : 0,
      igst_amount: data.is_gst_invoice ? 0 : totals.tax,
      total_amount: totals.total,
      round_off: 0,
      created_by: null,
      grand_total: grandTotal,
      notes: notesWithTag || null,
      payment_status: existingSale?.payment_status || 'Unpaid',
      paid_amount: existingSale?.paid_amount || 0,
      due_date: calculatedDueDate,
      payment_reference: existingSale?.payment_reference || null,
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
      updateSale.mutate(
        { saleId: id!, sale: saleData, items: itemsData },
        { onSuccess: () => navigate('/sales') }
      );
    } else {
      if (!invoiceNumber) {
        toast({ title: 'Generating invoice number, please wait...' });
        return;
      }
      createSale.mutate(
        { sale: saleData, items: itemsData },
        { onSuccess: () => navigate('/sales') }
      );
    }
  };

  if (isEditMode && isLoadingSale) {
    return (
      <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col">
        <AppHeader title="Edit Invoice" />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0187DE]" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16 overflow-x-hidden">
      <AppHeader title={isEditMode ? `Edit Invoice: ${existingSale?.invoice_number}` : 'New Sales Invoice'} />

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
              {isEditMode ? `Edit Invoice ${existingSale?.invoice_number || ''}` : 'New Sales Invoice'}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">{STEP_SUBTITLES[step]}</p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Step 1: Customer & Payment */}
              {step === 0 && (
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="buyer_id"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex justify-between items-center">
                          <FormLabel className="mb-0">Customer<span className="text-rose-400">*</span></FormLabel>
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
                                      form.setValue('buyer_id', newBuyer.id);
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
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select customer" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {buyers?.filter((b) => b.is_active).map((buyer) => (
                              <SelectItem key={buyer.id} value={buyer.id}>
                                {buyer.company_name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="sale_date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Sale Date<span className="text-rose-400">*</span></FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormItem>
                      <FormLabel>Link Purchase <span className="text-zinc-500">(Optional)</span></FormLabel>
                      <Select
                        value={linkedPurchaseId || '__none__'}
                        onValueChange={(val) => setLinkedPurchaseId(val === '__none__' ? '' : val)}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select Purchase..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__none__">— None / Not linked —</SelectItem>
                          {(purchases || []).map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {p.purchase_number} ({p.suppliers?.company_name || '—'}) - ₹{(p.total_amount || 0).toLocaleString()}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormItem>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="payment_mode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Payment Mode</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value} defaultValue="Credit">
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {Constants.public.Enums.payment_mode.map((mode) => (
                                <SelectItem key={mode} value={mode}>
                                  {mode}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />

                    {form.watch('payment_mode') === 'Credit' && (
                      <FormField
                        control={form.control}
                        name="credit_days"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Credit Days</FormLabel>
                            <FormControl>
                              <Input
                                type="number"
                                min="0"
                                className="font-mono"
                                {...field}
                                onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />
                    )}

                    <FormField
                      control={form.control}
                      name="is_gst_invoice"
                      render={({ field }) => (
                        <FormItem className="flex items-center justify-between rounded-xl border border-white/[0.08] bg-[#222225] px-3.5 py-2.5 self-end h-11">
                          <FormLabel className="mb-0">GST Invoice</FormLabel>
                          <FormControl>
                            <Switch checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              )}

              {/* Step 2: Invoice Items */}
              {step === 1 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-200">
                      Invoice Items<span className="text-rose-400">*</span>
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
                      <label className="text-xs font-medium text-zinc-300 mb-1.5 block">Select SKU</label>
                      <Select value={selectedProduct} onValueChange={setSelectedProduct}>
                        <SelectTrigger>
                          <SelectValue placeholder="Search SKU to add..." />
                        </SelectTrigger>
                        <SelectContent>
                          {products?.filter((p) => p.status === 'active').map((product) => {
                            const suggested = getSuggestedSellingPriceForBuyer(product.id, selectedBuyerId);
                            return (
                              <SelectItem key={product.id} value={product.id}>
                                {product.name} ({suggested.fromCustomer ? `Customer: ₹${suggested.price}` : `Base: ₹${product.selling_price}`})
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="w-24">
                      <label className="text-xs font-medium text-zinc-300 mb-1.5 block">Qty</label>
                      <Input
                        type="number"
                        min="1"
                        placeholder="0"
                        className="font-mono"
                        value={quantity}
                        onChange={(e) => setQuantity(e.target.value === '' ? '' : e.target.value)}
                      />
                    </div>
                    <div className="w-28">
                      <label className="text-xs font-medium text-zinc-300 mb-1.5 block">Price (₹)</label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        className="font-mono"
                        value={unitPriceInput}
                        onChange={(e) => setUnitPriceInput(e.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={addItem}
                      disabled={!selectedProduct || !quantity}
                      className="h-11 px-5 rounded-xl bg-[#0187DE] hover:bg-[#0277C5] text-white font-bold text-xs flex items-center gap-1.5 disabled:bg-white/10 disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>

                  {items.length > 0 ? (
                    <>
                      {/* Mobile Stacked Cards (md:hidden) */}
                      <div className="md:hidden space-y-3">
                        {items.map((item, index) => {
                          const supplierRates = getSupplierRatesForProduct(item.product_id, purchases || []);
                          const currentCost =
                            itemCosts[item.product_id] ??
                            getProductWeightedAvgCost(
                              item.product_id,
                              purchases || [],
                              products?.find((p) => p.id === item.product_id)?.purchase_price || 0
                            );
                          return (
                            <div
                              key={index}
                              className="rounded-2xl border border-white/15 bg-[#0B1437]/45 p-4 space-y-3"
                            >
                              <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/10">
                                <p className="text-xs font-bold text-white leading-snug">
                                  {item.product_name}
                                </p>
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
                                  <span className="text-[11px] text-zinc-400 block mb-1">Selling Price (₹)</span>
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={item.unit_price}
                                    onChange={(e) => updateItemSellingPrice(index, parseFloat(e.target.value))}
                                    className="h-9 text-right font-mono text-xs"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1.5">
                                <span className="text-[11px] text-zinc-400 block">Cost / Supplier (₹)</span>
                                <div className="flex flex-col gap-2">
                                  {supplierRates.length > 0 && (
                                    <Select
                                      value={
                                        supplierRates.some((r) => Math.abs(r.effectiveUnitCost - currentCost) < 0.01)
                                          ? String(
                                              supplierRates.find((r) => Math.abs(r.effectiveUnitCost - currentCost) < 0.01)!
                                                .effectiveUnitCost
                                            )
                                          : 'custom'
                                      }
                                      onValueChange={(val) => {
                                        if (val !== 'custom') {
                                          setItemCosts((prev) => ({
                                            ...prev,
                                            [item.product_id]: Number(val),
                                          }));
                                        }
                                      }}
                                    >
                                      <SelectTrigger className="h-9 text-xs bg-[#0B1437]/70 border-white/15">
                                        <SelectValue placeholder="Pick supplier rate" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {supplierRates.map((sr) => (
                                          <SelectItem key={sr.supplierId} value={String(sr.effectiveUnitCost)}>
                                            {sr.supplierName} — ₹{sr.effectiveUnitCost.toFixed(2)}
                                          </SelectItem>
                                        ))}
                                        <SelectItem value="custom">Custom rate</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  )}
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={currentCost}
                                    onChange={(e) => {
                                      const v = parseFloat(e.target.value);
                                      setItemCosts((prev) => ({
                                        ...prev,
                                        [item.product_id]: Number.isNaN(v) ? 0 : v,
                                      }));
                                    }}
                                    className="h-9 text-right font-mono text-xs"
                                    placeholder="Unit cost"
                                  />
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
                          );
                        })}
                      </div>

                      {/* Desktop Table (hidden md:block) */}
                      <div className="hidden md:block rounded-xl border border-white/15 bg-[#0B1437]/45 overflow-x-auto">
                        <Table>
                        <TableHeader>
                          <TableRow className="border-white/10 hover:bg-transparent">
                            <TableHead className="text-zinc-400 text-xs">Product</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Qty</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Price</TableHead>
                            <TableHead className="text-zinc-400 text-xs">Cost / Supplier</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">SGST %</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">CGST %</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Tax</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Total</TableHead>
                            <TableHead className="w-[44px]"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item, index) => {
                            const supplierRates = getSupplierRatesForProduct(item.product_id, purchases || []);
                            const currentCost =
                              itemCosts[item.product_id] ??
                              getProductWeightedAvgCost(
                                item.product_id,
                                purchases || [],
                                products?.find((p) => p.id === item.product_id)?.purchase_price || 0
                              );
                            return (
                            <TableRow key={index} className="border-white/5 hover:bg-white/5">
                              <TableCell className="text-xs font-medium text-white">{item.product_name}</TableCell>
                              <TableCell className="text-xs text-right font-mono text-zinc-300">{item.quantity}</TableCell>
                              <TableCell className="text-xs text-right font-mono text-zinc-300">
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.unit_price}
                                  onChange={(e) => updateItemSellingPrice(index, parseFloat(e.target.value))}
                                  className="h-8 w-24 ml-auto text-right font-mono text-xs"
                                />
                              </TableCell>
                              <TableCell className="min-w-[170px]">
                                <div className="flex items-center gap-1.5">
                                  {supplierRates.length > 0 && (
                                    <Select
                                      value={
                                        supplierRates.some((r) => Math.abs(r.effectiveUnitCost - currentCost) < 0.01)
                                          ? String(
                                              supplierRates.find((r) => Math.abs(r.effectiveUnitCost - currentCost) < 0.01)!
                                                .effectiveUnitCost
                                            )
                                          : 'custom'
                                      }
                                      onValueChange={(val) => {
                                        if (val !== 'custom') {
                                          setItemCosts((prev) => ({
                                            ...prev,
                                            [item.product_id]: Number(val),
                                          }));
                                        }
                                      }}
                                    >
                                      <SelectTrigger className="h-8 text-[11px] bg-[#0B1437]/70 border-white/15">
                                        <SelectValue placeholder="Pick rate" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {supplierRates.map((sr) => (
                                          <SelectItem key={sr.supplierId} value={String(sr.effectiveUnitCost)}>
                                            {sr.supplierName} — ₹{sr.effectiveUnitCost.toFixed(2)}
                                          </SelectItem>
                                        ))}
                                        <SelectItem value="custom">Custom rate</SelectItem>
                                      </SelectContent>
                                    </Select>
                                  )}
                                  <Input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={currentCost}
                                    onChange={(e) => {
                                      const v = parseFloat(e.target.value);
                                      setItemCosts((prev) => ({
                                        ...prev,
                                        [item.product_id]: Number.isNaN(v) ? 0 : v,
                                      }));
                                    }}
                                    className="h-8 w-20 text-right font-mono text-xs"
                                    title="Purchase cost per unit for profit calculation"
                                  />
                                </div>
                              </TableCell>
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
                              <TableCell className="text-xs text-right font-mono text-zinc-400">₹{item.tax_amount.toFixed(2)}</TableCell>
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
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                    </>
                  ) : (
                    <div className="py-8 text-center rounded-xl border border-dashed border-white/15 text-xs text-zinc-500">
                      No items added to invoice. Start by selecting an SKU above.
                    </div>
                  )}

                  {items.length > 0 && (
                    <div className="rounded-xl bg-[#1A1A1D] border border-white/[0.08] p-4 space-y-2 text-xs">
                      <div className="flex justify-between text-zinc-400">
                        <span>Gross Amount</span>
                        <span className="font-mono text-zinc-200">₹{totals.subtotal.toFixed(2)}</span>
                      </div>
                      {form.watch('is_gst_invoice') ? (
                        <div className="flex justify-between text-zinc-400">
                          <span>CGST + SGST</span>
                          <span className="font-mono text-zinc-200">₹{totals.tax.toFixed(2)}</span>
                        </div>
                      ) : (
                        <div className="flex justify-between text-zinc-400">
                          <span>Output IGST</span>
                          <span className="font-mono text-zinc-200">₹{totals.tax.toFixed(2)}</span>
                        </div>
                      )}
                      {transportCharges > 0 && (
                        <div className="flex justify-between text-zinc-400">
                          <span>Shipping/Freight</span>
                          <span className="font-mono text-zinc-200">₹{transportCharges.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-2 border-t border-white/10 text-sm font-bold text-white">
                        <span>Grand Total</span>
                        <span className="font-mono text-[#0187DE]">₹{grandTotal.toFixed(2)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Logistics & Notes */}
              {step === 2 && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <FormField
                      control={form.control}
                      name="transport_mode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Transport Mode</FormLabel>
                          <Select onValueChange={field.onChange} value={field.value}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {Constants.public.Enums.transport_mode.map((mode) => (
                                <SelectItem key={mode} value={mode}>
                                  {mode}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="vehicle_no"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Vehicle No</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="TN-01-XX-0000" className="font-mono uppercase" />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="lr_no"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>LR No</FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Lorry Receipt No." />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="dispatch_date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Dispatch Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="transport_charges"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Transport Charges (₹)</FormLabel>
                          <FormControl>
                            <Input
                              type="number"
                              className="font-mono"
                              {...field}
                              onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="purchase_order_no"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Customer PO No. <span className="text-zinc-500">(Optional)</span></FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Reference PO Number" />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="purchase_order_date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Customer PO Date</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes & Remarks <span className="text-zinc-500">(Optional)</span></FormLabel>
                        <FormControl>
                          <Textarea {...field} className="min-h-[84px]" placeholder="Add any specific delivery instructions or invoice notes..." />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                </div>
              )}

              {/* 50/50 Bottom Action Row */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => (step > 0 ? setStep((s) => s - 1) : navigate('/sales'))}
                  className="h-11 rounded-xl bg-[#0B1A5C] hover:bg-[#132985] text-zinc-200 font-semibold text-sm transition-colors"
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
                    disabled={createSale.isPending || updateSale.isPending}
                    className="h-11 rounded-xl bg-[#0187DE] hover:bg-[#0277C5] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {(createSale.isPending || updateSale.isPending) && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    <span>{isEditMode ? 'Update Invoice' : 'Submit Invoice'}</span>
                  </button>
                )}
              </div>
            </form>
          </Form>
        </div>
      </div>
    </div>
  );
}
