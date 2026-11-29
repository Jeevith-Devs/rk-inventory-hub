import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  useProducts,
  useCategories,
  useCreateProduct,
  useUpdateProduct,
  useDeleteProduct,
  useCreateCategory,
  Product,
  ProductInput,
} from '@/hooks/useProducts';
import { ProductForm } from '@/components/forms/ProductForm';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Loader2,
  FolderPlus,
  ArrowLeft,
  ArrowUpRight,
  Package,
  Table as TableIcon,
  LayoutList,
  Database,
  MoreVertical,
  Building2,
} from 'lucide-react';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';
import { AppHeader } from '@/components/layout/AppHeader';

const categorySchema = z.object({
  name: z.string().min(1, 'Category name is required'),
  description: z.string().optional(),
});

function formatINR(amount: number | null | undefined): string {
  const val = amount || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(val);
}

type ProductWithRelations = Product & {
  categories?: { name: string } | null;
  suppliers?: { company_name: string } | null;
};

export default function Products() {
  const { data: products, isLoading } = useProducts();
  const { data: categories } = useCategories();
  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();
  const createCategory = useCreateCategory();

  const [search, setSearch] = useState('');
  const [statusTab, setStatusTab] = useState<'all' | 'active' | 'low-stock' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'master-detail' | 'table'>('master-detail');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<'list' | 'detail'>('list');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isCategoryFormOpen, setIsCategoryFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | undefined>();
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);

  const categoryForm = useForm<z.infer<typeof categorySchema>>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: '', description: '' },
  });

  const getCategoryName = (categoryId: string | null) => {
    if (!categoryId) return '-';
    return categories?.find((c) => c.id === categoryId)?.name || '-';
  };

  const statusCounts = useMemo(() => {
    const list = (products || []) as ProductWithRelations[];
    return {
      all: list.length,
      active: list.filter((p) => p.status === 'active').length,
      lowStock: list.filter((p) => (p.current_stock ?? 0) <= (p.reorder_level ?? 0)).length,
      inactive: list.filter((p) => p.status !== 'active').length,
    };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const list = (products || []) as ProductWithRelations[];
    const q = search.toLowerCase();
    return list.filter((product) => {
      const catName = product.categories?.name || getCategoryName(product.category_id);
      const matchSearch =
        !search ||
        product.name.toLowerCase().includes(q) ||
        product.product_code.toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q);

      let matchStatus = true;
      if (statusTab === 'active') matchStatus = product.status === 'active';
      else if (statusTab === 'low-stock') matchStatus = (product.current_stock ?? 0) <= (product.reorder_level ?? 0);
      else if (statusTab === 'inactive') matchStatus = product.status !== 'active';

      return matchSearch && matchStatus;
    });
  }, [products, search, statusTab, categories]);

  const currentSelectedProduct: ProductWithRelations | undefined = useMemo(() => {
    if (!filteredProducts.length) return undefined;
    if (selectedProductId) {
      const found = filteredProducts.find((p) => p.id === selectedProductId);
      if (found) return found;
    }
    return filteredProducts[0];
  }, [filteredProducts, selectedProductId]);

  const handleSubmit = (data: ProductInput) => {
    if (editingProduct) {
      updateProduct.mutate(
        { id: editingProduct.id, ...data },
        {
          onSuccess: () => {
            setIsFormOpen(false);
            setEditingProduct(undefined);
          },
        }
      );
    } else {
      createProduct.mutate(data, {
        onSuccess: () => {
          setIsFormOpen(false);
        },
      });
    }
  };

  const handleCategorySubmit = (data: z.infer<typeof categorySchema>) => {
    createCategory.mutate(
      { name: data.name, description: data.description || null },
      {
        onSuccess: () => {
          setIsCategoryFormOpen(false);
          categoryForm.reset();
        },
      }
    );
  };

  const handleEdit = (product: Product) => {
    setEditingProduct(product);
    setIsFormOpen(true);
  };

  const handleDelete = () => {
    if (deletingProduct) {
      deleteProduct.mutate(deletingProduct.id, {
        onSuccess: () => setDeletingProduct(null),
      });
    }
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingProduct(undefined);
  };

  return (
    <div className="min-h-screen bg-[#0B0F14] text-slate-100 flex flex-col font-sans pb-16">
      <AppHeader title="Products" />

      <div className="flex-1 max-w-[1750px] w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 space-y-6">
        {/* Top Search & Actions Bar */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder="Search products, code or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-[#121826] border border-white/10 hover:border-white/20 focus:border-[#D4F53C] text-white rounded-full pl-10 pr-4 py-2 text-xs placeholder:text-slate-500 outline-none transition-colors"
            />
          </div>

          <div className="flex items-center gap-2 flex-wrap ml-auto">
            <button
              type="button"
              onClick={() => setIsCategoryFormOpen(true)}
              className="h-9 px-3.5 rounded-full bg-[#121826] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all hover:bg-white/5 shrink-0"
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Add Category</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'master-detail' ? 'table' : 'master-detail')}
              title={viewMode === 'master-detail' ? 'Switch to Table View' : 'Switch to Split View'}
              className="h-9 px-3.5 rounded-full bg-[#121826] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-all hover:bg-white/5 shrink-0"
            >
              {viewMode === 'master-detail' ? <TableIcon className="h-3.5 w-3.5" /> : <LayoutList className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{viewMode === 'master-detail' ? 'Table View' : 'Split View'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFormOpen(true)}
              className="h-9 px-4 sm:px-5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-bold text-xs tracking-wide flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Add Product</span>
            </button>
          </div>
        </div>

        {/* Split View (Master-Detail) */}
        {viewMode === 'master-detail' ? (
          <div className="bg-white text-slate-900 rounded-[28px] sm:rounded-[32px] p-4 sm:p-7 shadow-2xl border border-slate-200">
            {/* Header */}
            <div className="flex flex-col gap-3 pb-5 sm:pb-6 border-b border-slate-100">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <h2 className="text-lg sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                  {statusTab === 'all'
                    ? 'All Products'
                    : statusTab === 'active'
                    ? 'Active Products'
                    : statusTab === 'low-stock'
                    ? 'Low Stock Products'
                    : 'Inactive Products'}
                  <span className="ml-2 text-xs sm:text-sm font-semibold text-slate-400">({filteredProducts.length})</span>
                </h2>

                <div className="flex items-center gap-2.5 sm:gap-3">
                  <div className="flex items-center bg-[#0D152B] p-1 rounded-full shadow-md overflow-x-auto no-scrollbar">
                    <button
                      type="button"
                      onClick={() => setStatusTab('all')}
                      className={cn(
                        'px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'all'
                          ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      All ({statusCounts.all})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('active')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'active'
                          ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      Active ({statusCounts.active})
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('low-stock')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5',
                        statusTab === 'low-stock'
                          ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      <span>Low Stock</span>
                      <span className={cn(
                        'h-4 min-w-4 px-1 rounded-full text-[10px] flex items-center justify-center font-bold',
                        statusTab === 'low-stock' ? 'bg-black text-white' : 'bg-white/10 text-slate-300'
                      )}>
                        {statusCounts.lowStock}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setStatusTab('inactive')}
                      className={cn(
                        'px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all shrink-0',
                        statusTab === 'inactive'
                          ? 'bg-[#D4F53C] text-slate-950 shadow-sm font-extrabold'
                          : 'text-slate-400 hover:text-white'
                      )}
                    >
                      Inactive ({statusCounts.inactive})
                    </button>
                  </div>

                  <div className="hidden sm:flex items-center gap-1.5">
                    <button
                      type="button"
                      title="Catalog sync"
                      onClick={() => toast({ title: 'Product catalog synced' })}
                      className="h-9 w-9 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all active:scale-95 shadow-sm"
                    >
                      <Database className="h-4 w-4" />
                    </button>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button
                          type="button"
                          title="More options"
                          className="h-9 w-9 rounded-full bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-900 flex items-center justify-center transition-all active:scale-95 shadow-sm"
                        >
                          <MoreVertical className="h-4 w-4" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48 bg-[#0D152B] border border-white/10 text-slate-200 rounded-2xl p-1 shadow-2xl">
                        <DropdownMenuItem onClick={() => setViewMode('table')} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2">
                          Switch to Table View
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setIsCategoryFormOpen(true)} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2">
                          Add New Category
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => setIsFormOpen(true)} className="cursor-pointer rounded-xl text-xs hover:bg-white/5 px-3 py-2 text-[#D4F53C] font-semibold">
                          Add New Product
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              </div>

              {/* Mobile View Switcher */}
              <div className="lg:hidden flex items-center p-1 bg-slate-100 rounded-2xl w-full">
                <button
                  type="button"
                  onClick={() => setMobileTab('list')}
                  className={cn(
                    'flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5',
                    mobileTab === 'list' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  <LayoutList className="h-3.5 w-3.5" />
                  <span>Products ({filteredProducts.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileTab('detail')}
                  className={cn(
                    'flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5',
                    mobileTab === 'detail' ? 'bg-[#0D152B] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  )}
                >
                  <Package className="h-3.5 w-3.5" />
                  <span>Details {currentSelectedProduct ? `(${currentSelectedProduct.product_code})` : ''}</span>
                </button>
              </div>
            </div>

            {/* Split Content */}
            <div className="pt-5 sm:pt-6 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
              {/* Left Column: Products List */}
              <div className={cn(
                'lg:col-span-5 space-y-2 sm:space-y-2.5 max-h-[580px] overflow-y-auto pr-1',
                mobileTab === 'detail' ? 'hidden lg:block' : 'block'
              )}>
                {isLoading ? (
                  <div className="py-16 text-center text-slate-400">
                    <Loader2 className="h-8 w-8 animate-spin mx-auto text-[#0187DE]" />
                    <p className="mt-2 text-xs">Loading products...</p>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className="py-16 text-center text-slate-400 border border-dashed rounded-3xl p-8">
                    <p className="text-sm font-medium text-slate-600">No products match your criteria</p>
                    <button
                      type="button"
                      onClick={() => setIsFormOpen(true)}
                      className="mt-4 px-4 py-2 rounded-full bg-[#0187DE] text-white font-bold text-xs"
                    >
                      Add First Product
                    </button>
                  </div>
                ) : (
                  filteredProducts.map((product, idx) => {
                    const isSelected = currentSelectedProduct?.id === product.id;
                    const catName = product.categories?.name || getCategoryName(product.category_id);

                    return (
                      <div
                        key={product.id}
                        onClick={() => {
                          setSelectedProductId(product.id);
                          setMobileTab('detail');
                        }}
                        className={cn(
                          'p-3 sm:p-3.5 px-3.5 sm:px-4 rounded-full flex items-center justify-between gap-2.5 sm:gap-3 transition-all cursor-pointer select-none',
                          isSelected
                            ? 'bg-[#161922] text-white shadow-xl scale-[1.01] ring-1 ring-white/10'
                            : 'bg-transparent hover:bg-slate-50 text-slate-800'
                        )}
                      >

                        <div className="flex-1 min-w-0">
                          <p className={cn('text-xs sm:text-sm font-bold tracking-tight truncate', isSelected ? 'text-white' : 'text-slate-900')}>
                            {product.name}
                          </p>
                          <p className={cn('text-[11px] font-mono truncate mt-0.5', isSelected ? 'text-slate-300' : 'text-slate-500')}>
                            {product.product_code} <span className="font-sans text-[10px] opacity-70">• {catName}</span>
                          </p>
                        </div>

                        <div className="shrink-0">
                          <span className={cn(
                            'px-2.5 sm:px-3 py-0.5 rounded-full text-[10px] font-bold tracking-wide transition-all',
                            isSelected ? 'bg-white text-slate-950 shadow-sm' : 'text-slate-600'
                          )}>
                            {product.current_stock ?? 0} {product.unit || 'PCS'}
                          </span>
                        </div>

                        <div className="text-right shrink-0">
                          <p className={cn('text-xs sm:text-sm font-extrabold font-mono tracking-tight', isSelected ? 'text-white' : 'text-slate-900')}>
                            {formatINR(product.selling_price)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Right Column: Product Detail Card */}
              <div className={cn(
                'lg:col-span-7',
                mobileTab === 'list' ? 'hidden lg:block' : 'block'
              )}>
                {currentSelectedProduct ? (
                  <div className="card-inner-glow text-white rounded-[28px] p-5 sm:p-7 border border-white/15 shadow-2xl flex flex-col justify-between min-h-[520px]">
                    {/* Mobile Back */}
                    <div className="lg:hidden flex items-center justify-between pb-3.5 border-b border-white/10 mb-3">
                      <button
                        type="button"
                        onClick={() => setMobileTab('list')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 text-white text-xs font-semibold hover:bg-white/20 transition-all active:scale-95"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>Back to list</span>
                      </button>
                      <span className="text-xs text-slate-400 font-mono font-bold">
                        {currentSelectedProduct.product_code}
                      </span>
                    </div>

                    {/* Top Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-5 sm:pb-6 border-b border-white/10">
                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Product Code
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-lg sm:text-xl font-extrabold font-mono tracking-tight text-white">
                            {currentSelectedProduct.product_code}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/10 text-slate-300 capitalize">
                            {currentSelectedProduct.status || 'active'}
                          </span>
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Category & HSN
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span className="text-sm sm:text-base font-bold text-white truncate">
                            {currentSelectedProduct.categories?.name || getCategoryName(currentSelectedProduct.category_id)}
                          </span>
                          <Building2 className="h-4 w-4 text-[#D4F53C] shrink-0" />
                        </div>
                        <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                          HSN: {currentSelectedProduct.hsn_code || 'N/A'}
                        </p>
                      </div>

                      <div>
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                          Product & Supplier
                        </span>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="truncate">
                            <p className="text-xs font-bold text-white leading-tight truncate">
                              {currentSelectedProduct.name}
                            </p>
                            <p className="text-[10px] text-slate-400 truncate">
                              {currentSelectedProduct.suppliers?.company_name || 'No default supplier'}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Middle: Metric Breakdown Cards */}
                    <div className="py-5 sm:py-6">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                        <div className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group">
                          <div className="flex items-center justify-between">
                            <span className="text-xs sm:text-sm font-extrabold text-white">
                              {formatINR(currentSelectedProduct.purchase_price)}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">Purchase Price</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 block">Per {currentSelectedProduct.unit || 'PCS'}</span>
                          </div>
                        </div>

                        <div className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group">
                          <div className="flex items-center justify-between">
                            <span className="text-xs sm:text-sm font-extrabold text-white">
                              {formatINR(currentSelectedProduct.selling_price)}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">Selling Price</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 block">
                              GST {currentSelectedProduct.tax_percent ?? 0}%
                            </span>
                          </div>
                        </div>

                        <div className="bg-[#131926] border border-white/5 hover:border-[#D4F53C]/40 rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between min-h-[90px] sm:min-h-[95px] transition-colors group">
                          <div className="flex items-center justify-between">
                            <span className="text-xs sm:text-sm font-extrabold text-white">
                              {currentSelectedProduct.current_stock ?? 0} {currentSelectedProduct.unit || 'PCS'}
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                          </div>
                          <div className="mt-2">
                            <span className="text-[11px] font-medium text-slate-400 truncate block">Current Stock</span>
                            <span className="text-[10px] text-slate-500 mt-0.5 block">
                              Reorder at {currentSelectedProduct.reorder_level ?? 0}
                            </span>
                          </div>
                        </div>

                        <div
                          onClick={() => handleEdit(currentSelectedProduct)}
                          className="border border-dashed border-white/20 hover:border-[#D4F53C] hover:bg-white/5 rounded-2xl p-3 sm:p-3.5 flex flex-col items-center justify-center text-slate-400 hover:text-white cursor-pointer min-h-[90px] sm:min-h-[95px] transition-all group"
                        >
                          <Pencil className="h-5 w-5 text-slate-400 group-hover:text-[#D4F53C] transition-colors" />
                          <span className="text-[10px] mt-1 font-medium">Edit Product</span>
                        </div>
                      </div>

                      {currentSelectedProduct.description && (
                        <div className="mt-4 p-3.5 rounded-2xl bg-[#131926]/60 border border-white/5 text-xs text-slate-300">
                          <span className="text-[10px] uppercase tracking-wider text-slate-500 block mb-1">Description</span>
                          {currentSelectedProduct.description}
                        </div>
                      )}
                    </div>

                    {/* Bottom Summary & Actions */}
                    <div className="pt-5 sm:pt-6 border-t border-white/10 flex items-center justify-between flex-wrap gap-4">
                      <div className="flex items-center gap-4 sm:gap-8 flex-wrap">
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Margin / Unit</span>
                          <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                            {formatINR((currentSelectedProduct.selling_price || 0) - (currentSelectedProduct.purchase_price || 0))}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-semibold text-slate-400 block">Tax Rate</span>
                          <span className="text-xs sm:text-sm font-bold font-mono tracking-tight text-slate-200">
                            {currentSelectedProduct.tax_percent ?? 0}%
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase font-bold text-[#D4F53C] block">Stock Value</span>
                          <span className="text-sm sm:text-lg font-extrabold font-mono tracking-tight text-white">
                            {formatINR((currentSelectedProduct.current_stock || 0) * (currentSelectedProduct.purchase_price || 0))}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(currentSelectedProduct)}
                            title="Edit Product"
                            className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-white/30 text-slate-300 hover:text-white flex items-center justify-center transition-all hover:bg-white/10 active:scale-95 shrink-0"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingProduct(currentSelectedProduct)}
                            title="Delete Product"
                            className="h-9 sm:h-10 w-9 sm:w-10 rounded-full bg-[#181D29] border border-white/10 hover:border-red-500/40 text-slate-400 hover:text-red-400 flex items-center justify-center transition-all hover:bg-red-500/10 active:scale-95 shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleEdit(currentSelectedProduct)}
                          className="flex-1 sm:flex-initial px-5 sm:px-6 py-2.5 rounded-full bg-[#D4F53C] hover:bg-[#c2e32b] text-slate-950 font-extrabold text-xs tracking-wide shadow-lg shadow-lime-500/20 active:scale-95 transition-all flex items-center justify-center gap-1.5 shrink-0"
                        >
                          <span>Edit product</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="h-[480px] rounded-[28px] bg-[#0D152B] border border-slate-800 flex items-center justify-center text-slate-500 text-sm">
                    Select a product from the list to preview details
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
                    <TableHead className="text-slate-400">Code</TableHead>
                    <TableHead className="text-slate-400">Name</TableHead>
                    <TableHead className="text-slate-400">Category</TableHead>
                    <TableHead className="text-slate-400">Unit</TableHead>
                    <TableHead className="text-slate-400 text-right">Stock</TableHead>
                    <TableHead className="text-slate-400 text-right">Purchase Price</TableHead>
                    <TableHead className="text-slate-400 text-right">Selling Price</TableHead>
                    <TableHead className="text-slate-400">Status</TableHead>
                    <TableHead className="text-slate-400 text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-12 text-slate-400">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto text-[#0187DE]" />
                      </TableCell>
                    </TableRow>
                  ) : filteredProducts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-12 text-slate-400">
                        No products found
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredProducts.map((product) => (
                      <TableRow key={product.id} className="border-white/5 hover:bg-white/5">
                        <TableCell className="font-mono text-xs font-bold text-white">{product.product_code}</TableCell>
                        <TableCell className="font-semibold text-slate-200 text-xs">{product.name}</TableCell>
                        <TableCell className="text-slate-300 text-xs">{product.categories?.name || getCategoryName(product.category_id)}</TableCell>
                        <TableCell className="text-slate-300 text-xs">{product.unit}</TableCell>
                        <TableCell className="text-right text-xs text-slate-300 font-mono">{product.current_stock ?? 0}</TableCell>
                        <TableCell className="text-right text-xs text-slate-300 font-mono">{formatINR(product.purchase_price)}</TableCell>
                        <TableCell className="text-right font-extrabold text-[#D4F53C] text-xs font-mono">{formatINR(product.selling_price)}</TableCell>
                        <TableCell>
                          <span className={cn(
                            'px-2.5 py-0.5 rounded-full text-[10px] font-bold capitalize',
                            product.status === 'active' ? 'bg-[#D4F53C]/20 text-[#D4F53C]' : 'bg-white/10 text-slate-400'
                          )}>
                            {product.status}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleEdit(product)}
                              className="h-8 w-8 text-blue-400 hover:text-blue-300 hover:bg-white/10"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => setDeletingProduct(product)}
                              className="h-8 w-8 text-red-400 hover:text-red-300 hover:bg-white/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Product Form Dialog */}
      <Dialog open={isFormOpen} onOpenChange={handleCloseForm}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingProduct ? 'Edit Product' : 'Add New Product'}
            </DialogTitle>
          </DialogHeader>
          <ProductForm
            product={editingProduct}
            onSubmit={handleSubmit}
            isLoading={createProduct.isPending || updateProduct.isPending}
            onCancel={handleCloseForm}
          />
        </DialogContent>
      </Dialog>

      {/* Category Form Dialog */}
      <Dialog open={isCategoryFormOpen} onOpenChange={setIsCategoryFormOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Category</DialogTitle>
          </DialogHeader>
          <Form {...categoryForm}>
            <form onSubmit={categoryForm.handleSubmit(handleCategorySubmit)} className="space-y-4">
              <FormField
                control={categoryForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Category Name *</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={categoryForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => setIsCategoryFormOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createCategory.isPending}>
                  {createCategory.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create Category
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingProduct} onOpenChange={() => setDeletingProduct(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingProduct?.name}"? This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
