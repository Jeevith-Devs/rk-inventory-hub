import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

// ─── Linked Purchase & Per-Item Cost Helpers ─────────────────────────────────
// Hidden metadata tags embedded in the notes field so multi-supplier costs
// work per-item without requiring database schema migrations.
// Formats:
//   [LINKED_PURCHASE:purchase-uuid]
//   [ITEM_COSTS:{"product-uuid":7.0}]
const LINK_TAG_REGEX = /\n?\[LINKED_PURCHASE:([^\]]+)\]/;
const ITEM_COSTS_REGEX = /\n?\[ITEM_COSTS:([^\]]+)\]/;

/** Extract the linked purchase ID from a sale's notes field, or null. */
export function extractLinkedPurchaseId(notes: string | null): string | null {
  if (!notes) return null;
  const match = notes.match(LINK_TAG_REGEX);
  return match ? match[1] : null;
}

/** Extract per-product unit cost overrides from a sale's notes field. */
export function extractItemCosts(notes: string | null): Record<string, number> {
  if (!notes) return {};
  const match = notes.match(ITEM_COSTS_REGEX);
  if (!match) return {};
  try {
    const parsed = JSON.parse(match[1]);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/** Return notes with all hidden metadata tags stripped (for display). */
export function stripLinkedPurchaseTag(notes: string | null): string {
  if (!notes) return '';
  return notes.replace(LINK_TAG_REGEX, '').replace(ITEM_COSTS_REGEX, '').trim();
}

/** Append the hidden link tag to notes. Pass purchaseId=null to clear. */
export function embedLinkedPurchaseTag(notes: string, purchaseId: string | null): string {
  const existingCosts = extractItemCosts(notes);
  const cleaned = stripLinkedPurchaseTag(notes);
  let result = cleaned;
  if (purchaseId) {
    result = result ? `${result}\n[LINKED_PURCHASE:${purchaseId}]` : `[LINKED_PURCHASE:${purchaseId}]`;
  }
  if (Object.keys(existingCosts).length > 0) {
    const tag = `[ITEM_COSTS:${JSON.stringify(existingCosts)}]`;
    result = result ? `${result}\n${tag}` : tag;
  }
  return result;
}

/** Append per-product cost overrides to notes. */
export function embedItemCosts(notes: string, costs: Record<string, number>): string {
  const linkedPurchaseId = extractLinkedPurchaseId(notes);
  const cleaned = stripLinkedPurchaseTag(notes);
  let result = cleaned;
  if (linkedPurchaseId) {
    result = result ? `${result}\n[LINKED_PURCHASE:${linkedPurchaseId}]` : `[LINKED_PURCHASE:${linkedPurchaseId}]`;
  }
  const filtered: Record<string, number> = {};
  Object.entries(costs).forEach(([pid, val]) => {
    if (typeof val === 'number' && !Number.isNaN(val) && val >= 0) {
      filtered[pid] = val;
    }
  });
  if (Object.keys(filtered).length > 0) {
    const tag = `[ITEM_COSTS:${JSON.stringify(filtered)}]`;
    result = result ? `${result}\n${tag}` : tag;
  }
  return result;
}

export interface SupplierProductRate {
  supplierId: string;
  supplierName: string;
  unitPrice: number;
  effectiveUnitCost: number;
  purchaseDate: string;
  purchaseId: string;
  purchaseNumber: string;
}

/** Collect latest purchase rate per supplier for a given product. */
export function getSupplierRatesForProduct(productId: string, purchases: any[] = []): SupplierProductRate[] {
  const bySupplier = new Map<string, SupplierProductRate>();
  const sorted = [...purchases].sort((a, b) =>
    (b.purchase_date || b.created_at || '').localeCompare(a.purchase_date || a.created_at || '')
  );

  for (const p of sorted) {
    const match = (p.purchase_items || []).find((pi: any) => pi.product_id === productId);
    if (!match) continue;
    const sid = p.supplier_id || 'unknown';
    if (bySupplier.has(sid)) continue;

    const totalQty = (p.purchase_items || []).reduce((s: number, i: any) => s + (i.quantity || 0), 0);
    const transportMatch = (p.notes || '').match(/\[TRANSPORT:([0-9.]+)\]/);
    const transport = transportMatch ? parseFloat(transportMatch[1]) || 0 : 0;
    const transportPerUnit = totalQty > 0 ? transport / totalQty : 0;
    const effective =
      match.quantity > 0 ? (match.total_amount || 0) / match.quantity + transportPerUnit : Number(match.unit_price || 0);

    bySupplier.set(sid, {
      supplierId: sid,
      supplierName: p.suppliers?.company_name || 'Supplier',
      unitPrice: Number(match.unit_price || 0),
      effectiveUnitCost: Number(effective.toFixed(2)),
      purchaseDate: p.purchase_date || '',
      purchaseId: p.id,
      purchaseNumber: p.purchase_number || '',
    });
  }

  return Array.from(bySupplier.values());
}

/** Compute weighted average purchase cost for a product across all purchases. */
export function getProductWeightedAvgCost(
  productId: string,
  purchases: any[] = [],
  fallbackPrice: number = 0
): number {
  let totalCost = 0;
  let totalQty = 0;

  for (const p of purchases) {
    const pQty = (p.purchase_items || []).reduce((s: number, i: any) => s + (i.quantity || 0), 0);
    const transportMatch = (p.notes || '').match(/\[TRANSPORT:([0-9.]+)\]/);
    const transport = transportMatch ? parseFloat(transportMatch[1]) || 0 : 0;
    const transportPerUnit = pQty > 0 ? transport / pQty : 0;

    for (const pi of p.purchase_items || []) {
      if (pi.product_id === productId && (pi.quantity || 0) > 0) {
        totalCost += (pi.total_amount || pi.unit_price * pi.quantity) + transportPerUnit * pi.quantity;
        totalQty += pi.quantity;
      }
    }
  }

  if (totalQty > 0) return totalCost / totalQty;
  return fallbackPrice;
}

/** Resolve accurate COGS for a sale supporting per-item supplier costs, linked purchase, and weighted avg fallback. */
export function calculateSaleCostBreakdown(sale: any, purchases: any[] = []) {
  const itemCosts = extractItemCosts(sale?.notes || null);
  const linkedPurchaseId = extractLinkedPurchaseId(sale?.notes || null);
  const linkedPurchase = linkedPurchaseId ? purchases.find((p) => p.id === linkedPurchaseId) : null;

  const totalTransport = (() => {
    if (!linkedPurchase?.notes) return 0;
    const m = linkedPurchase.notes.match(/\[TRANSPORT:([0-9.]+)\]/);
    return m ? parseFloat(m[1]) || 0 : 0;
  })();
  const totalPurchaseQty = linkedPurchase
    ? (linkedPurchase.purchase_items || []).reduce((sum: number, item: any) => sum + (item.quantity || 0), 0)
    : 0;
  const transportCostPerUnit = totalPurchaseQty > 0 ? totalTransport / totalPurchaseQty : 0;

  let totalCost = 0;
  let hasExplicitCost = !!linkedPurchase || Object.keys(itemCosts).length > 0;

  (sale?.sale_items || []).forEach((saleItem: any) => {
    const pid = saleItem.product_id;
    let unitCost = 0;

    if (typeof itemCosts[pid] === 'number') {
      unitCost = itemCosts[pid];
    } else if (linkedPurchase) {
      const match = (linkedPurchase.purchase_items || []).find((pi: any) => pi.product_id === pid);
      if (match && match.quantity > 0) {
        unitCost = (match.total_amount || 0) / match.quantity + transportCostPerUnit;
      } else {
        unitCost = getProductWeightedAvgCost(pid, purchases, saleItem.products?.purchase_price || 0);
      }
    } else {
      unitCost = getProductWeightedAvgCost(pid, purchases, saleItem.products?.purchase_price || 0);
    }

    totalCost += unitCost * (saleItem.quantity || 0);
  });

  return { totalCost, hasExplicitCost };
}

export function getSaleProfit(sale: any, purchases: any[] = []): number {
  const saleAmount = sale?.grand_total || 0;
  const { totalCost } = calculateSaleCostBreakdown(sale, purchases);
  return saleAmount - totalCost;
}
// ──────────────────────────────────────────────────────────────────────────

export type PaymentMode = 'Cash' | 'UPI' | 'NEFT' | 'Credit' | 'Cheque';
export type TransportMode = 'Road' | 'Courier' | 'Pickup' | 'Rail' | 'Air';
export type PaymentStatus = 'Unpaid' | 'Partial' | 'Paid' | 'Overdue';

export interface Sale {
  id: string;
  invoice_number: string;
  buyer_id: string;
  sale_date: string;
  dispatch_date: string | null;
  vehicle_no: string | null;
  lr_no: string | null;
  purchase_order_no: string | null;
  purchase_order_date: string | null;
  transport_mode: TransportMode | null;
  transport_charges: number | null;
  payment_mode: PaymentMode | null;
  subtotal: number | null;
  cgst_amount: number | null;
  sgst_amount: number | null;
  igst_amount: number | null;
  discount_amount: number | null;
  total_amount: number | null;
  round_off: number | null;
  grand_total: number | null;
  payment_status: PaymentStatus | null;
  paid_amount: number | null;
  due_date: string | null;
  payment_reference: string | null;
  notes: string | null;
  is_gst_invoice: boolean | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface SaleItem {
  id: string;
  sale_id: string;
  product_id: string;
  quantity: number;
  unit_price: number;
  tax_percent: number | null;
  tax_amount: number | null;
  discount_percent: number | null;
  discount_amount: number | null;
  total_amount: number;
  created_at: string;
}

export interface SaleWithItems extends Sale {
  buyers?: {
    company_name: string;
    billing_address: string | null;
    delivery_address: string | null;
    gst_no: string | null;
    contact_person: string | null;
    phone: string | null;
  };
  sale_items?: (SaleItem & { products?: { name: string; product_code: string; hsn_code: string | null; unit: string | null; purchase_price?: number | null } })[];
}

export const useSales = () => {
  return useQuery({
    queryKey: ['sales'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales')
        .select('*, buyers(company_name), sale_items(*, products(name, product_code, purchase_price))')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as SaleWithItems[];
    },
  });
};

export const useSale = (id: string) => {
  return useQuery({
    queryKey: ['sales', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('sales')
        .select('*, buyers(*), sale_items(*, products(*))')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      return data as SaleWithItems | null;
    },
    enabled: !!id,
  });
};

interface CreateSaleInput {
  sale: Omit<Sale, 'id' | 'created_at' | 'updated_at'>;
  items: Omit<SaleItem, 'id' | 'sale_id' | 'created_at'>[];
}

export const useCreateSale = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ sale, items }: CreateSaleInput) => {
      // Create sale
      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .insert(sale)
        .select()
        .single();

      if (saleError) throw saleError;

      // Create sale items
      const itemsWithSaleId = items.map(item => ({
        ...item,
        sale_id: saleData.id,
      }));

      const { error: itemsError } = await supabase
        .from('sale_items')
        .insert(itemsWithSaleId);

      if (itemsError) throw itemsError;

      return saleData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast({ title: 'Sale created successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error creating sale', description: error.message, variant: 'destructive' });
    },
  });
};

export const useUpdateSale = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ saleId, sale, items }: { saleId: string; sale: any, items: any[] }) => {
      // Update sale
      const { data: saleData, error: saleError } = await supabase
        .from('sales')
        .update(sale)
        .eq('id', saleId)
        .select()
        .single();

      if (saleError) throw saleError;

      // Delete existing sale items
      await supabase.from('sale_items').delete().eq('sale_id', saleId);

      // Create new sale items
      const itemsWithSaleId = items.map(item => ({
        ...item,
        sale_id: saleId,
      }));

      const { error: itemsError } = await supabase
        .from('sale_items')
        .insert(itemsWithSaleId);

      if (itemsError) throw itemsError;

      return saleData;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      // toast({ title: 'Sale updated successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error updating sale', description: error.message, variant: 'destructive' });
    },
  });
};

export const useUpdateSalePayment = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, paid_amount, payment_status, payment_reference }: { id: string; paid_amount: number; payment_status: any; payment_reference?: string | null }) => {
      const { data, error } = await supabase
        .from('sales')
        .update({ paid_amount, payment_status, payment_reference })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      toast({ title: 'Payment updated successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error updating payment', description: error.message, variant: 'destructive' });
    },
  });
};

export const useDeleteSale = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      // Delete sale items first
      await supabase.from('sale_items').delete().eq('sale_id', id);
      // Then delete the sale
      const { error } = await supabase.from('sales').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sales'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      toast({ title: 'Sale deleted successfully' });
    },
    onError: (error: Error) => {
      toast({ title: 'Error deleting sale', description: error.message, variant: 'destructive' });
    },
  });
};
