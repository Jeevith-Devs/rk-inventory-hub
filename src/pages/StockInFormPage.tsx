import { useEffect, useState, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
import { useCreatePurchase, useUpdatePurchase, usePurchase, usePurchases, embedTransportTag, extractTransportCharges } from '@/hooks/usePurchases';
import { useSuppliers, useCreateSupplier } from '@/hooks/useSuppliers';
import { useProducts, useCreateProduct } from '@/hooks/useProducts';
import { useNextPurchaseNumber } from '@/hooks/useInvoiceSequence';
import { Loader2, Plus, Trash2, UserPlus, PackagePlus, Upload, FileText, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { SupplierForm } from '@/components/forms/SupplierForm';
import { ProductForm } from '@/components/forms/ProductForm';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { AppHeader } from '@/components/layout/AppHeader';
import { cn } from '@/lib/utils';

const purchaseSchema = z.object({
  supplier_id: z.string().min(1, 'Supplier is required'),
  purchase_date: z.string().min(1, 'Purchase date is required'),
  invoice_number: z.string().optional(),
  invoice_date: z.string().optional(),
  transport_charges: z.number().min(0).default(0),
  notes: z.string().optional(),
});

type PurchaseFormData = z.infer<typeof purchaseSchema>;

interface PurchaseItem {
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
  'Select supplier, purchase date and supplier invoice details.',
  'Add purchased products, quantities and review GST totals.',
  'Attach supplier invoice document and add transport or notes.',
];

export default function StockInFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const navigate = useNavigate();
  const { user } = useAuth();

  const { data: suppliers } = useSuppliers();
  const { data: products } = useProducts();
  const { data: allPurchases = [] } = usePurchases();
  const createPurchase = useCreatePurchase();
  const updatePurchase = useUpdatePurchase();
  const createSupplier = useCreateSupplier();
  const createProduct = useCreateProduct();
  const { data: purchaseNumber } = useNextPurchaseNumber();
  const { data: existingPurchase, isLoading: isLoadingFullPurchase } = usePurchase(id || '');

  const [step, setStep] = useState(0);
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unitPriceInput, setUnitPriceInput] = useState('');
  const [showNewSupplierDialog, setShowNewSupplierDialog] = useState(false);
  const [showNewProductDialog, setShowNewProductDialog] = useState(false);

  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [existingDriveLink, setExistingDriveLink] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const form = useForm<PurchaseFormData>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: {
      supplier_id: '',
      purchase_date: format(new Date(), 'yyyy-MM-dd'),
      invoice_number: '',
      invoice_date: '',
      transport_charges: 0,
      notes: '',
    },
  });

  useEffect(() => {
    if (isEditMode && existingPurchase) {
      form.reset({
        supplier_id: existingPurchase.supplier_id,
        purchase_date: existingPurchase.purchase_date,
        invoice_number: existingPurchase.invoice_number || '',
        invoice_date: existingPurchase.invoice_date || '',
        transport_charges: extractTransportCharges(existingPurchase.notes),
        notes: existingPurchase.notes || '',
      });

      if (existingPurchase.purchase_items) {
        setItems(existingPurchase.purchase_items.map((item) => ({
          product_id: item.product_id,
          product_name: item.products?.name || 'Unknown Product',
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          tax_percent: Number(item.tax_percent || 0),
          discount_percent: Number(item.discount_percent || 0),
          tax_amount: Number(item.tax_amount || 0),
          discount_amount: Number(item.discount_amount || 0),
          total_amount: Number(item.total_amount),
        })));
      }
      if (existingPurchase.bill_image_url) {
        setExistingDriveLink(existingPurchase.bill_image_url);
      }
    }
  }, [isEditMode, existingPurchase, form]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      setExistingDriveLink(null);
    }
  };

  const uploadFileToDrive = async (file: File, pNumber: string): Promise<string | null> => {
    try {
      setIsUploading(true);
      const formData = new FormData();
      formData.append('file', file);
      const safePNumber = pNumber.replace(/[^a-zA-Z0-9-]/g, '_');
      const safeFileName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
      formData.append('fileName', `${safePNumber}_${safeFileName}`);

      const { data, error } = await supabase.functions.invoke('upload-to-drive', {
        body: formData,
      });

      if (error) {
        let msg = error.message || 'Unknown error';
        try {
          const parsed = JSON.parse(msg);
          if (parsed.error) msg = parsed.error;
        } catch {
          // ignore
        }
        throw new Error(`Upload failed: ${msg}`);
      }

      if (!data?.webViewLink) {
        throw new Error('Upload succeeded but returned no Google Drive link');
      }

      return data.webViewLink;
    } catch (error: any) {
      toast({
        title: 'Upload Failed',
        description: error.message || 'Could not upload invoice to Google Drive.',
        variant: 'destructive',
      });
      return null;
    } finally {
      setIsUploading(false);
    }
  };

  const selectedSupplierId = form.watch('supplier_id');

  const getSuggestedPriceForSupplier = (productId: string, supplierId?: string) => {
    const product = products?.find((p) => p.id === productId);
    const basePrice = Number(product?.purchase_price || 0);
    if (!supplierId || !allPurchases.length) {
      return { price: basePrice, fromSupplier: false };
    }
    const sorted = [...allPurchases].sort((a, b) =>
      (b.purchase_date || b.created_at || '').localeCompare(a.purchase_date || a.created_at || '')
    );
    for (const p of sorted) {
      if (p.supplier_id !== supplierId) continue;
      const match = (p.purchase_items || []).find((pi) => pi.product_id === productId);
      if (match) {
        return { price: Number(match.unit_price || basePrice), fromSupplier: true };
      }
    }
    return { price: basePrice, fromSupplier: false };
  };

  useEffect(() => {
    if (!selectedProduct) {
      setUnitPriceInput('');
      return;
    }
    const { price } = getSuggestedPriceForSupplier(selectedProduct, selectedSupplierId);
    setUnitPriceInput(String(price));
  }, [selectedProduct, selectedSupplierId, products, allPurchases]);

  const addItem = () => {
    const product = products?.find((p) => p.id === selectedProduct);
    const qty = Number(quantity);
    if (!product || !quantity || qty <= 0) return;

    const parsedRate = Number(unitPriceInput);
    const unitPrice = !Number.isNaN(parsedRate) && unitPriceInput !== '' && parsedRate >= 0
      ? parsedRate
      : (product.purchase_price || 0);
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
    setUnitPriceInput('');
  };

  const updateItemRate = (index: number, newRate: number) => {
    const safeRate = Number.isNaN(newRate) || newRate < 0 ? 0 : newRate;
    setItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        const subtotal = item.quantity * safeRate;
        const discountAmount = subtotal * (item.discount_percent / 100);
        const taxableAmount = subtotal - discountAmount;
        const taxAmount = taxableAmount * (item.tax_percent / 100);
        return {
          ...item,
          unit_price: safeRate,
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
      const valid = await form.trigger(['supplier_id', 'purchase_date']);
      if (!valid) return;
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

  const onSubmit = async (data: PurchaseFormData) => {
    if (items.length === 0) {
      toast({
        title: 'No items added',
        description: 'Please add at least one item in Step 2.',
        variant: 'destructive',
      });
      setStep(1);
      return;
    }

    const pNumber = isEditMode ? existingPurchase!.purchase_number : purchaseNumber;
    if (!pNumber) {
      toast({ title: 'Generating purchase number, please wait...' });
      return;
    }

    let driveLink = existingDriveLink;
    if (selectedFile) {
      driveLink = await uploadFileToDrive(selectedFile, pNumber);
      if (!driveLink) return;
    }

    const notesWithTransport = embedTransportTag(data.notes || '', transportCharges);

    const purchasePayload = {
      purchase_number: pNumber,
      supplier_id: data.supplier_id,
      purchase_date: data.purchase_date,
      invoice_number: data.invoice_number || null,
      invoice_date: data.invoice_date || null,
      subtotal: totals.subtotal,
      discount_amount: totals.discount,
      tax_amount: totals.tax,
      total_amount: grandTotal,
      notes: notesWithTransport || null,
      bill_image_url: driveLink,
      created_by: existingPurchase?.created_by || user?.id || null,
      payment_status: existingPurchase?.payment_status || 'Unpaid',
      paid_amount: existingPurchase?.paid_amount || 0,
      due_date: existingPurchase?.due_date || null,
      payment_reference: existingPurchase?.payment_reference || null,
    };

    const itemsPayload = items.map((item) => ({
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
      updatePurchase.mutate(
        { id: id!, purchase: purchasePayload as any, items: itemsPayload },
        { onSuccess: () => navigate('/purchases') }
      );
    } else {
      createPurchase.mutate(
        { purchase: purchasePayload as any, items: itemsPayload },
        { onSuccess: () => navigate('/purchases') }
      );
    }
  };

  if (isEditMode && isLoadingFullPurchase) {
    return (
      <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col">
        <AppHeader title="Edit Purchase" />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#0187DE]" />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16 overflow-x-hidden">
      <AppHeader title={isEditMode ? `Edit Purchase: ${existingPurchase?.purchase_number}` : 'New Purchase'} />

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
              {isEditMode ? `Edit Purchase ${existingPurchase?.purchase_number || ''}` : 'New Purchase Entry'}
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">{STEP_SUBTITLES[step]}</p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Step 1: Supplier & Invoice Info */}
              {step === 0 && (
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="supplier_id"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex justify-between items-center">
                          <FormLabel className="mb-0">Supplier<span className="text-rose-400">*</span></FormLabel>
                          <Dialog open={showNewSupplierDialog} onOpenChange={setShowNewSupplierDialog}>
                            <DialogTrigger asChild>
                              <button
                                type="button"
                                className="text-xs font-semibold text-[#0187DE] hover:underline flex items-center gap-1"
                              >
                                <UserPlus className="h-3.5 w-3.5" />
                                New Supplier
                              </button>
                            </DialogTrigger>
                            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
                              <DialogHeader>
                                <DialogTitle>Add New Supplier</DialogTitle>
                              </DialogHeader>
                              <SupplierForm
                                onSubmit={(data) =>
                                  createSupplier.mutate(data, {
                                    onSuccess: (newSupplier) => {
                                      form.setValue('supplier_id', newSupplier.id);
                                      setShowNewSupplierDialog(false);
                                    },
                                  })
                                }
                                onCancel={() => setShowNewSupplierDialog(false)}
                                isLoading={createSupplier.isPending}
                              />
                            </DialogContent>
                          </Dialog>
                        </div>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select supplier" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {suppliers?.filter((s) => s.is_active).map((supplier) => (
                              <SelectItem key={supplier.id} value={supplier.id}>
                                {supplier.company_name}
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
                      name="purchase_date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Purchase Date<span className="text-rose-400">*</span></FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="invoice_number"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Supplier Invoice No. <span className="text-zinc-500">(Optional)</span></FormLabel>
                          <FormControl>
                            <Input {...field} placeholder="Supplier's invoice no." />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="invoice_date"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Invoice Date <span className="text-zinc-500">(Optional)</span></FormLabel>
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
                              min="0"
                              step="0.01"
                              placeholder="0.00"
                              className="font-mono"
                              {...field}
                              onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                            />
                          </FormControl>
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
              )}

              {/* Step 2: Items & Totals */}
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
                          Create Product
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
                          <SelectValue placeholder="Choose a product to add..." />
                        </SelectTrigger>
                        <SelectContent>
                          {products?.filter((p) => p.status === 'active').map((product) => {
                            const suggested = getSuggestedPriceForSupplier(product.id, selectedSupplierId);
                            return (
                              <SelectItem key={product.id} value={product.id}>
                                {product.name} ({suggested.fromSupplier ? `Supplier: ₹${suggested.price}` : `Base: ₹${product.purchase_price}`})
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
                      <label className="text-xs font-medium text-zinc-300 mb-1.5 block">Rate (₹)</label>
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
                      className="h-11 px-5 rounded-xl bg-[#0187DE] hover:bg-[#c2e32b] text-white font-bold text-xs flex items-center gap-1.5 disabled:bg-white/10 disabled:text-zinc-400 disabled:cursor-not-allowed transition-colors"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </div>

                  {items.length > 0 ? (
                    <>
                      {/* Mobile Stacked Cards (md:hidden) */}
                      <div className="md:hidden space-y-3">
                        {items.map((item, index) => (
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
                                <span className="text-[11px] text-zinc-400 block mb-1">Rate (₹)</span>
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.unit_price}
                                  onChange={(e) => updateItemRate(index, parseFloat(e.target.value))}
                                  className="h-9 text-right font-mono text-xs"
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
                        ))}
                      </div>

                      {/* Desktop Table (hidden md:block) */}
                      <div className="hidden md:block rounded-xl border border-white/15 bg-[#0B1437]/45 overflow-x-auto">
                        <Table>
                        <TableHeader>
                          <TableRow className="border-white/10 hover:bg-transparent">
                            <TableHead className="text-zinc-400 text-xs">Product</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Qty</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Rate</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">SGST %</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">CGST %</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Tax</TableHead>
                            <TableHead className="text-zinc-400 text-xs text-right">Total</TableHead>
                            <TableHead className="w-[44px]"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {items.map((item, index) => (
                            <TableRow key={index} className="border-white/5 hover:bg-white/5">
                              <TableCell className="text-xs font-medium text-white">{item.product_name}</TableCell>
                              <TableCell className="text-xs text-right font-mono text-zinc-300">{item.quantity}</TableCell>
                              <TableCell className="text-xs text-right font-mono text-zinc-300">
                                <Input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  value={item.unit_price}
                                  onChange={(e) => updateItemRate(index, parseFloat(e.target.value))}
                                  className="h-8 w-24 ml-auto text-right font-mono text-xs"
                                />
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
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    </>
                  ) : (
                    <div className="py-8 text-center rounded-xl border border-dashed border-white/15 text-xs text-zinc-500">
                      No items added yet. Select a product above to get started.
                    </div>
                  )}

                  {items.length > 0 && (
                    <div className="rounded-xl bg-[#1A1A1D] border border-white/[0.08] p-4 space-y-2 text-xs">
                      <div className="flex justify-between text-zinc-400">
                        <span>Subtotal</span>
                        <span className="font-mono text-zinc-200">₹{totals.subtotal.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-zinc-400">
                        <span>Total GST</span>
                        <span className="font-mono text-zinc-200">₹{totals.tax.toFixed(2)}</span>
                      </div>
                      {transportCharges > 0 && (
                        <div className="flex justify-between text-zinc-400">
                          <span>Transport Charges</span>
                          <span className="font-mono text-zinc-200">₹{transportCharges.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-2 border-t border-white/10 text-sm font-bold text-white">
                        <span>Net Payable</span>
                        <span className="font-mono text-[#0187DE]">₹{grandTotal.toFixed(2)}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Step 3: Invoice Upload & Notes */}
              {step === 2 && (
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-medium text-zinc-200 mb-1.5 block">
                      Invoice Upload (Google Drive) <span className="text-zinc-500">(Optional)</span>
                    </label>
                    <div className="border border-dashed border-white/15 rounded-xl p-5 bg-[#222225] flex flex-col items-center justify-center gap-2.5 min-h-[120px]">
                      {!selectedFile && !existingDriveLink ? (
                        <>
                          <Upload className="h-6 w-6 text-[#0187DE]" />
                          <div className="text-center">
                            <p className="text-xs font-medium text-zinc-200">Upload Supplier Invoice</p>
                            <p className="text-[11px] text-zinc-500">PDF, JPG, or PNG</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="h-9 px-4 rounded-lg bg-[#0B1A5C] hover:bg-[#132985] text-xs font-semibold text-zinc-200 transition-colors"
                          >
                            Choose File
                          </button>
                        </>
                      ) : selectedFile ? (
                        <div className="flex items-center gap-3 w-full p-2.5 bg-[#0E1422] border border-white/10 rounded-lg">
                          <FileText className="h-6 w-6 text-[#0187DE]" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-white truncate">{selectedFile.name}</p>
                            <p className="text-[11px] text-zinc-400">{(selectedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSelectedFile(null)}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 w-full p-2.5 bg-[#0E1422] border border-white/10 rounded-lg">
                          <FileText className="h-6 w-6 text-[#0187DE]" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-zinc-200 truncate">Invoice Linked</p>
                            <a href={existingDriveLink!} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#0187DE] hover:underline">
                              View on Google Drive
                            </a>
                          </div>
                          <button
                            type="button"
                            onClick={() => setExistingDriveLink(null)}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                      <input
                        type="file"
                        ref={fileInputRef}
                        className="hidden"
                        onChange={handleFileChange}
                        accept="image/*,.pdf"
                      />
                    </div>
                  </div>

                  <FormField
                    control={form.control}
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes & Remarks <span className="text-zinc-500">(Optional)</span></FormLabel>
                        <FormControl>
                          <Textarea {...field} className="min-h-[100px]" placeholder="Add any special instructions or remarks..." />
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
                  onClick={() => (step > 0 ? setStep((s) => s - 1) : navigate('/purchases'))}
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
                    disabled={createPurchase.isPending || updatePurchase.isPending || isUploading}
                    className="h-11 rounded-xl bg-[#0187DE] hover:bg-[#0277C5] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    {(createPurchase.isPending || updatePurchase.isPending || isUploading) && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    <span>{isUploading ? 'Uploading...' : isEditMode ? 'Update Purchase' : 'Submit Purchase'}</span>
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
