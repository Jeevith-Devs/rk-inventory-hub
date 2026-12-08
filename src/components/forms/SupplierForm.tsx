import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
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
import { Supplier, SupplierInput } from '@/hooks/useSuppliers';
import { useNextSupplierCode } from '@/hooks/useInvoiceSequence';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const supplierSchema = z.object({
  supplier_code: z.string().min(1, 'Supplier code is required'),
  company_name: z.string().min(1, 'Company name is required'),
  contact_person: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  gst_no: z.string().optional(),
  pan_no: z.string().optional(),
  bank_name: z.string().optional(),
  bank_account_no: z.string().optional(),
  bank_ifsc: z.string().optional(),
  bank_branch: z.string().optional(),
  notes: z.string().optional(),
  is_active: z.boolean().default(true),
});

type SupplierFormData = z.infer<typeof supplierSchema>;

interface SupplierFormProps {
  supplier?: Supplier;
  onSubmit: (data: SupplierInput) => void;
  isLoading?: boolean;
  onCancel: () => void;
}

const STEP_SUBTITLES = [
  'Enter supplier identity and primary contact details.',
  'Add registered location, GSTIN and PAN information.',
  'Configure bank settlement details and supplier status.',
];

export function SupplierForm({ supplier, onSubmit, isLoading, onCancel }: SupplierFormProps) {
  const { data: nextSupplierCode } = useNextSupplierCode();
  const [step, setStep] = useState(0);

  const form = useForm<SupplierFormData>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      supplier_code: supplier?.supplier_code || '',
      company_name: supplier?.company_name || '',
      contact_person: supplier?.contact_person || '',
      address: supplier?.address || '',
      city: supplier?.city || '',
      state: supplier?.state || '',
      pincode: supplier?.pincode || '',
      phone: supplier?.phone || '',
      email: supplier?.email || '',
      gst_no: supplier?.gst_no || '',
      pan_no: supplier?.pan_no || '',
      bank_name: supplier?.bank_name || '',
      bank_account_no: supplier?.bank_account_no || '',
      bank_ifsc: supplier?.bank_ifsc || '',
      bank_branch: supplier?.bank_branch || '',
      notes: supplier?.notes || '',
      is_active: supplier?.is_active ?? true,
    },
  });

  useEffect(() => {
    if (!supplier && nextSupplierCode) {
      form.setValue('supplier_code', nextSupplierCode);
    }
  }, [supplier, nextSupplierCode, form]);

  const handleNext = async () => {
    if (step === 0) {
      const valid = await form.trigger(['supplier_code', 'company_name', 'email']);
      if (!valid) return;
    }
    setStep((s) => Math.min(2, s + 1));
  };

  const handleSubmit = (data: SupplierFormData) => {
    onSubmit({
      supplier_code: data.supplier_code,
      company_name: data.company_name,
      is_active: data.is_active,
      contact_person: data.contact_person || null,
      address: data.address || null,
      city: data.city || null,
      state: data.state || null,
      pincode: data.pincode || null,
      phone: data.phone || null,
      email: data.email || null,
      gst_no: data.gst_no || null,
      pan_no: data.pan_no || null,
      bank_name: data.bank_name || null,
      bank_account_no: data.bank_account_no || null,
      bank_ifsc: data.bank_ifsc || null,
      bank_branch: data.bank_branch || null,
      notes: data.notes || null,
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

        {/* Step 1: Identity & Contact */}
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <FormField
                control={form.control}
                name="supplier_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Supplier Code<span className="text-rose-400">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="SUP-001" className="font-mono" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="company_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company Name<span className="text-rose-400">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. SMR Packaging Solutions" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <FormField
                control={form.control}
                name="contact_person"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Contact Person</FormLabel>
                    <FormControl>
                      <Input placeholder="Primary contact name" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input placeholder="+91 98765 43210" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email Address <span className="text-zinc-500">(Optional)</span></FormLabel>
                  <FormControl>
                    <Input type="email" placeholder="vendor@company.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {/* Step 2: Address & Tax */}
        {step === 1 && (
          <div className="space-y-4">
            <FormField
              control={form.control}
              name="address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Street Address</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Full registered address" className="min-h-[80px]" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <FormField
                control={form.control}
                name="city"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>City</FormLabel>
                    <FormControl>
                      <Input placeholder="City" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="state"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>State</FormLabel>
                    <FormControl>
                      <Input placeholder="State" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pincode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pincode</FormLabel>
                    <FormControl>
                      <Input placeholder="600001" className="font-mono" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <FormField
                control={form.control}
                name="gst_no"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>GST Number</FormLabel>
                    <FormControl>
                      <Input placeholder="33AAAAA0000A1Z5" className="font-mono uppercase" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="pan_no"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>PAN Number</FormLabel>
                    <FormControl>
                      <Input placeholder="AAAAA0000A" className="font-mono uppercase" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
            </div>
          </div>
        )}

        {/* Step 3: Bank & Status */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <FormField
                control={form.control}
                name="bank_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bank Name</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g. HDFC Bank" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="bank_account_no"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Account Number</FormLabel>
                    <FormControl>
                      <Input placeholder="Account number" className="font-mono" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="bank_ifsc"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>IFSC Code</FormLabel>
                    <FormControl>
                      <Input placeholder="HDFC0001234" className="font-mono uppercase" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="bank_branch"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Branch</FormLabel>
                    <FormControl>
                      <Input placeholder="Branch name" {...field} />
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
                  <FormLabel>Notes <span className="text-zinc-500">(Optional)</span></FormLabel>
                  <FormControl>
                    <Textarea placeholder="Any remarks or terms..." className="min-h-[68px]" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-xl border border-white/[0.12] bg-white/[0.06] backdrop-blur-md p-3.5">
                  <div>
                    <FormLabel className="mb-0.5">Active Supplier</FormLabel>
                    <p className="text-[11px] text-zinc-400">
                      Inactive suppliers won't appear in purchase selections
                    </p>
                  </div>
                  <FormControl>
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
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
              <span>{supplier ? 'Update Supplier' : 'Submit Supplier'}</span>
            </button>
          )}
        </div>
      </form>
    </Form>
  );
}
