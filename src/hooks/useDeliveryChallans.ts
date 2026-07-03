import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export interface DeliveryChallan {
  id: string;
  dc_number: string;
  sale_id: string;
  dc_date: string;
  vehicle_no: string | null;
  transport_mode: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface DeliveryChallanWithSale extends DeliveryChallan {
  sales?: {
    invoice_number: string;
    sale_date: string;
    buyer_id: string;
    vehicle_no: string | null;
    transport_mode: string | null;
    purchase_order_no: string | null;
    purchase_order_date: string | null;
    buyers?: {
      company_name: string;
      billing_address: string | null;
      delivery_address: string | null;
      gst_no: string | null;
      contact_person: string | null;
      phone: string | null;
      city: string | null;
      state: string | null;
      pincode: string | null;
    };
    sale_items?: {
      id: string;
      product_id: string;
      quantity: number;
      unit_price: number;
      tax_percent: number | null;
      tax_amount: number | null;
      discount_percent: number | null;
      discount_amount: number | null;
      total_amount: number;
      products?: {
        name: string;
        product_code: string;
        hsn_code: string | null;
        unit: string | null;
      };
    }[];
  };
}

export const useDeliveryChallans = () => {
  return useQuery({
    queryKey: ['delivery-challans'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('delivery_challans')
        .select('*, sales(invoice_number, sale_date, buyer_id, buyers(company_name))')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return data as DeliveryChallanWithSale[];
    },
  });
};

export const useDeliveryChallan = (id: string) => {
  return useQuery({
    queryKey: ['delivery-challans', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('delivery_challans')
        .select('*, sales(*, buyers(*), sale_items(*, products(*)))')
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      return data as DeliveryChallanWithSale | null;
    },
    enabled: !!id,
  });
};

interface CreateDCInput {
  dc_number: string;
  sale_id: string;
  dc_date: string;
  vehicle_no?: string | null;
  transport_mode?: string | null;
  notes?: string | null;
}

export const useCreateDeliveryChallan = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: CreateDCInput) => {
      const { data, error } = await supabase
        .from('delivery_challans')
        .insert(input)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery-challans'] });
      queryClient.invalidateQueries({ queryKey: ['nextDCNumber'] });
      toast({ title: 'Delivery Challan created successfully' });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error creating Delivery Challan',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
};

export const useDeleteDeliveryChallan = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('delivery_challans').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['delivery-challans'] });
      queryClient.invalidateQueries({ queryKey: ['nextDCNumber'] });
      toast({ title: 'Delivery Challan deleted successfully' });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error deleting Delivery Challan',
        description: error.message,
        variant: 'destructive',
      });
    },
  });
};
