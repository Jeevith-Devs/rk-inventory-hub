import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';

export interface DashboardStats {
  totalProducts: number;
  totalSuppliers: number;
  totalBuyers: number;
  totalStockValue: number;
  lowStockCount: number;
  monthlyPurchases: number;
  monthlySales: number;
  recentPurchases: any[];
  recentSales: any[];
}

export const useDashboardStats = () => {
  return useQuery({
    queryKey: ['dashboard-stats'],
    queryFn: async (): Promise<DashboardStats> => {
      const now = new Date();
      const startOfMonthDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;

      // Get counts
      const [
        { count: totalProducts },
        { count: totalSuppliers },
        { count: totalBuyers },
        { data: products },
        { data: monthlyPurchasesData },
        { data: monthlySalesData },
        { data: recentPurchases },
        { data: recentSales },
      ] = await Promise.all([
        supabase.from('products').select('*', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('suppliers').select('*', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('buyers').select('*', { count: 'exact', head: true }).eq('is_active', true),
        supabase.from('products').select('current_stock, purchase_price, reorder_level').eq('status', 'active'),
        supabase.from('purchases').select('total_amount, purchase_date').gte('purchase_date', startOfMonthDate),
        supabase.from('sales').select('grand_total, sale_date').gte('sale_date', startOfMonthDate),
        supabase.from('purchases').select('*, suppliers(company_name)').order('purchase_date', { ascending: false }).limit(5),
        supabase.from('sales').select('*, buyers(company_name)').order('sale_date', { ascending: false }).limit(5),
      ]);

      // Calculate total stock value and low stock count
      let lowStockCount = 0;
      const totalStockValue = products?.reduce((acc, p) => {
        if ((p.current_stock || 0) <= (p.reorder_level || 0)) {
          lowStockCount++;
        }
        return acc + ((p.current_stock || 0) * (p.purchase_price || 0));
      }, 0) || 0;

      // Calculate monthly totals
      const monthlyPurchases = monthlyPurchasesData?.reduce((acc, p) => acc + (p.total_amount || 0), 0) || 0;
      const monthlySales = monthlySalesData?.reduce((acc, s) => acc + (s.grand_total || 0), 0) || 0;

      return {
        totalProducts: totalProducts || 0,
        totalSuppliers: totalSuppliers || 0,
        totalBuyers: totalBuyers || 0,
        totalStockValue,
        lowStockCount: lowStockCount || 0,
        monthlyPurchases,
        monthlySales,
        recentPurchases: recentPurchases || [],
        recentSales: recentSales || [],
      };
    },
  });
};

export const useCompanySettings = () => {
  return useQuery({
    queryKey: ['company-settings'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('company_settings')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error) throw error;
      return data;
    },
  });
};

export const useUpdateCompanySettings = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (settings: any) => {
      const { data, error } = await supabase
        .from('company_settings')
        .update(settings)
        .eq('id', settings.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['company-settings'] });
    },
  });
};
