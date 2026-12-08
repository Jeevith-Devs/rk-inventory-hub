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
import { Buyer, BuyerInput } from '@/hooks/useBuyers';
import { useNextBuyerCode } from '@/hooks/useInvoiceSequence';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

const buyerSchema = z.object({
  buyer_code: z.string().min(1, 'Buyer code is required'),
  company_name: z.string().min(1, 'Company name is required'),
  contact_person: z.string().optional(),
  billing_address: z.string().optional(),
  delivery_address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  gst_no: z.string().optional(),
  payment_terms: z.string().optional(),
  credit_limit: z.number().min(0).optional(),
  is_active: z.boolean().default(true),
});

type BuyerFormData = z.infer<typeof buyerSchema>;

interface BuyerFormProps {
  buyer?: Buyer;
  onSubmit: (data: BuyerInput) => void;
  isLoading?: boolean;
  onCancel: () => void;
}

const STEP_SUBTITLES = [
  'Enter customer company details and primary contact.',
  'Set billing, delivery addresses and city location.',
  'Configure payment terms, credit limit and visibility.',
];

export function BuyerForm({ buyer, onSubmit, isLoading, onCancel }: BuyerFormProps) {
  const { data: nextBuyerCode } = useNextBuyerCode();
  const [step, setStep] = useState(0);

  const form = useForm<BuyerFormData>({
    resolver: zodResolver(buyerSchema),
    defaultValues: {
      buyer_code: buyer?.buyer_code || '',
      company_name: buyer?.company_name || '',
      contact_person: buyer?.contact_person || '',
      billing_address: buyer?.billing_address || '',
      delivery_address: buyer?.delivery_address || '',
      city: buyer?.city || '',
      state: buyer?.state || '',
      pincode: buyer?.pincode || '',
      phone: buyer?.phone || '',
      email: buyer?.email || '',
      gst_no: buyer?.gst_no || '',
      payment_terms: buyer?.payment_terms || '',
      credit_limit: buyer?.credit_limit ?? 0,
      is_active: buyer?.is_active ?? true,
    },
  });

  useEffect(() => {
    if (!buyer && nextBuyerCode) {
      form.setValue('buyer_code', nextBuyerCode);
    }
  }, [buyer, nextBuyerCode, form]);

  const handleNext = async () => {
    if (step === 0) {
      const valid = await form.trigger(['buyer_code', 'company_name', 'email']);
      if (!valid) return;
    }
    setStep((s) => Math.min(2, s + 1));
  };

  const handleSubmit = (data: BuyerFormData) => {
    onSubmit({
      buyer_code: data.buyer_code,
      company_name: data.company_name,
      is_active: data.is_active,
      contact_person: data.contact_person || null,
      billing_address: data.billing_address || null,
      delivery_address: data.delivery_address || null,
      city: data.city || null,
      state: data.state || null,
      pincode: data.pincode || null,
      phone: data.phone || null,
      email: data.email || null,
      gst_no: data.gst_no || null,
      payment_terms: data.payment_terms || null,
      credit_limit: data.credit_limit || null,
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
                name="buyer_code"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Code<span className="text-rose-400">*</span></FormLabel>
                    <FormControl>
                      <Input placeholder="CUS-001" className="font-mono" {...field} disabled={!!buyer} />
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
                      <Input placeholder="e.g. Kumar Industries" {...field} />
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email <span className="text-zinc-500">(Optional)</span></FormLabel>
                    <FormControl>
                      <Input type="email" placeholder="accounts@company.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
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
            </div>
          </div>
        )}

        {/* Step 2: Addresses */}
        {step === 1 && (
          <div className="space-y-4">
            <FormField
              control={form.control}
              name="billing_address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Billing Address</FormLabel>
                  <FormControl>
                    <Textarea placeholder="Registered billing address" className="min-h-[76px]" {...field} />
                  </FormControl>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="delivery_address"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Delivery Address <span className="text-zinc-500">(Optional)</span></FormLabel>
                  <FormControl>
                    <Textarea placeholder="Shipping address (if different)" className="min-h-[76px]" {...field} />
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
          </div>
        )}

        {/* Step 3: Credit & Status */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <FormField
                control={form.control}
                name="payment_terms"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Terms</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Net 30" {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="credit_limit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Credit Limit (₹)</FormLabel>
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

            <FormField
              control={form.control}
              name="is_active"
              render={({ field }) => (
                <FormItem className="flex items-center justify-between rounded-xl border border-white/[0.12] bg-white/[0.06] backdrop-blur-md p-3.5">
                  <div>
                    <FormLabel className="mb-0.5">Active Customer</FormLabel>
                    <p className="text-[11px] text-zinc-400">
                      Inactive customers won't appear in invoice selections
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
              <span>{buyer ? 'Update Customer' : 'Submit Customer'}</span>
            </button>
          )}
        </div>
      </form>
    </Form>
  );
}
