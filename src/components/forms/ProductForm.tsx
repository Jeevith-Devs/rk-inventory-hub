import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Product, ProductInput, useCategories } from '@/hooks/useProducts';
import { useSuppliers, useCreateSupplier, type SupplierInput } from '@/hooks/useSuppliers';
import { useNextProductCode } from '@/hooks/useInvoiceSequence';
import { SupplierForm } from '@/components/forms/SupplierForm';
import { Loader2, Plus, UserPlus } from 'lucide-react';
import { Constants } from '@/integrations/supabase/types';
import { cn } from '@/lib/utils';

const productSchema = z.object({
  product_code: z.string().min(1, 'Product code is required'),
  name: z.string().min(1, 'Product name is required'),
  description: z.string().optional(),
  category_id: z.string().optional(),
  default_supplier_id: z.string().optional(),
  unit: z.enum(['PCS', 'BOX', 'KG', 'MTR', 'LTR', 'SET', 'PAIR']).default('PCS'),
  hsn_code: z.string().optional(),
  purchase_price: z.number().min(0).default(0),
  selling_price: z.number().min(0).default(0),
  tax_percent: z.number().min(0).max(100).default(18),
  cgst_percent: z.number().min(0).max(100).default(9),
  sgst_percent: z.number().min(0).max(100).default(9),
  discount_percent: z.number().min(0).max(100).default(0),
  current_stock: z.number().default(0),
  reorder_level: z.number().default(0),
  status: z.enum(['active', 'inactive']).default('active'),
});

type ProductFormData = z.infer<typeof productSchema>;

interface ProductFormProps {
  product?: Product;
  onSubmit: (data: ProductInput) => void;
  isLoading?: boolean;
  onCancel: () => void;
}

const STEP_SUBTITLES = [
  'Enter product SKU code, name and specifications.',
  'Assign category, default supplier, unit and stock levels.',
  'Configure purchase/selling rates and GST percentages.',
];

export function ProductForm({ product, onSubmit, isLoading, onCancel }: ProductFormProps) {
  const { data: categories } = useCategories();
  const { data: suppliers } = useSuppliers();
  const createSupplier = useCreateSupplier();
  const { data: nextProductCode } = useNextProductCode();

  const [step, setStep] = useState(0);
  const [showNewSupplierDialog, setShowNewSupplierDialog] = useState(false);

  const form = useForm<ProductFormData>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      product_code: product?.product_code || '',
      name: product?.name || '',
      description: product?.description || '',
      category_id: product?.category_id || '',
      default_supplier_id: product?.default_supplier_id || '',
      unit: product?.unit || 'PCS',
      hsn_code: product?.hsn_code || '',
      purchase_price: product?.purchase_price ?? 0,
      selling_price: product?.selling_price ?? 0,
      tax_percent: product?.tax_percent ?? 18,
      cgst_percent: product?.cgst_percent ?? 9,
      sgst_percent: product?.sgst_percent ?? 9,
      discount_percent: product?.discount_percent ?? 0,
      current_stock: product?.current_stock ?? 0,
      reorder_level: product?.reorder_level ?? 0,
      status: product?.status || 'active',
    },
  });

  useEffect(() => {
    if (!product && nextProductCode) {
      form.setValue('product_code', nextProductCode);
    }
  }, [product, nextProductCode, form]);

  const handleNext = async () => {
    if (step === 0) {
      const valid = await form.trigger(['product_code', 'name']);
      if (!valid) return;
    }
    setStep((s) => Math.min(2, s + 1));
  };

  const handleSubmit = (data: ProductFormData) => {
    onSubmit({
      product_code: data.product_code,
      name: data.name,
      description: data.description || null,
      category_id: data.category_id || null,
      default_supplier_id: data.default_supplier_id || null,
      unit: data.unit,
      hsn_code: data.hsn_code || null,
      purchase_price: data.purchase_price,
      selling_price: data.selling_price,
      tax_percent: data.tax_percent,
      cgst_percent: data.cgst_percent,
      sgst_percent: data.sgst_percent,
      discount_percent: data.discount_percent,
      current_stock: data.current_stock,
      reorder_level: data.reorder_level,
      status: data.status,
    });
  };

  const watchCgst = form.watch('cgst_percent');
  const watchSgst = form.watch('sgst_percent');

  useEffect(() => {
    const totalTax = (watchCgst || 0) + (watchSgst || 0);
    if (totalTax !== form.getValues('tax_percent')) {
      form.setValue('tax_percent', totalTax);
    }
  }, [watchCgst, watchSgst, form]);

  const handleCreateSupplier = (data: SupplierInput) => {
    createSupplier.mutate(data, {
      onSuccess: (newSupplier) => {
        form.setValue('default_supplier_id', newSupplier.id);
        setShowNewSupplierDialog(false);
      },
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-5">
        {/* Segmented Neon-Lime Progress Bar */}
        <div className="grid grid-cols-3 gap-2">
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

        <p className="text-xs text-zinc-400 text-center">{STEP_SUBTITLES[step]}</p>

        {/* Step 1: Identity */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <FormField
                control={form.control}
                name="product_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product Code<span className="text-rose-400">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="PRD-001" className="font-mono" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product Name<span className="text-rose-400">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder='e.g. 3" Brown Tape 50 Mtr' {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description <span className="text-zinc-500">(Optional)</span></FormLabel>
                  <FormControl>
                    <Textarea placeholder="Specifications, dimensions, or notes..." className="min-h-[96px]" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>
        )}

        {/* Step 2: Classification & Stock */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <FormField
                control={form.control}
                name="category_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {categories?.map((cat) => (
                          <SelectItem key={cat.id} value={cat.id}>
                            {cat.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="unit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Unit</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {Constants.public.Enums.unit_type.map((unit) => (
                          <SelectItem key={unit} value={unit}>
                            {unit}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="default_supplier_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Default Supplier</FormLabel>
                  <div className="flex gap-2">
                    <div className="flex-1 min-w-0">
                      <Select
                        onValueChange={(value) => {
                          if (value === '__new__') {
                            setShowNewSupplierDialog(true);
                          } else {
                            field.onChange(value);
                          }
                        }}
                        value={field.value}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select supplier" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="__new__" className="text-[#0187DE] font-semibold">
                            <div className="flex items-center gap-2">
                              <UserPlus className="h-4 w-4" />
                              Add New Supplier
                            </div>
                          </SelectItem>
                          {suppliers?.map((sup) => (
                            <SelectItem key={sup.id} value={sup.id}>
                              {sup.company_name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-11 w-11 rounded-xl border-white/[0.12] bg-white/[0.06] backdrop-blur-md hover:bg-white/10 shrink-0"
                      onClick={() => setShowNewSupplierDialog(true)}
                      title="Add New Supplier"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <FormField
                control={form.control}
                name="current_stock"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current Stock</FormLabel>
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
              <FormField
                control={form.control}
                name="reorder_level"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Reorder Level</FormLabel>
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
              <FormField
                control={form.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="active">Active</SelectItem>
                        <SelectItem value="inactive">Inactive</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormItem>
                )}
              />
            </div>
          </div>
        )}

        {/* Step 3: Pricing & Tax */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FormField
                control={form.control}
                name="hsn_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>HSN Code</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. 3919" className="font-mono" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="purchase_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Purchase Price (₹)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        className="font-mono"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="selling_price"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Selling Price (₹)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        className="font-mono"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <FormField
                control={form.control}
                name="cgst_percent"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>CGST %</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        className="font-mono"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="sgst_percent"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>SGST %</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        className="font-mono"
                        {...field}
                        onChange={(e) => field.onChange(parseFloat(e.target.value) || 0)}
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="tax_percent"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Total Tax %</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        {...field}
                        disabled
                        className="font-mono text-[#0187DE] font-bold"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </div>
        )}

        {/* 50/50 Bottom Action Row */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => (step > 0 ? setStep((s) => s - 1) : onCancel())}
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
              disabled={isLoading}
              className="h-11 rounded-xl bg-[#0187DE] hover:bg-[#0277C5] text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{product ? 'Update Product' : 'Submit Product'}</span>
            </button>
          )}
        </div>

        {/* Inline New Supplier Dialog */}
        <Dialog open={showNewSupplierDialog} onOpenChange={setShowNewSupplierDialog}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Add New Supplier</DialogTitle>
            </DialogHeader>
            <SupplierForm
              onSubmit={handleCreateSupplier}
              isLoading={createSupplier.isPending}
              onCancel={() => setShowNewSupplierDialog(false)}
            />
          </DialogContent>
        </Dialog>
      </form>
    </Form>
  );
}
