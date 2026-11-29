import { useState, useCallback } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { MainLayout } from "@/components/layout/MainLayout";
import Auth from "@/pages/Auth";
import Dashboard from "@/pages/Dashboard";
import Suppliers from "@/pages/Suppliers";
import Buyers from "@/pages/Buyers";
import Products from "@/pages/Products";
import Purchases from "@/pages/Purchases";
import Sales from "@/pages/Sales";
import Quotations from "@/pages/Quotations";
import { QuotationFormPage } from "@/pages/NewQuotation";
import { QuotationView } from "@/pages/QuotationView";
import PurchaseOrders from "@/pages/PurchaseOrders";
import PurchaseOrderFormPage from "@/pages/NewPurchaseOrder";
import PurchaseOrderView from "@/pages/PurchaseOrderView";
import { Invoice } from "@/pages/Invoice";
import { DeliveryChallanView } from "@/pages/DeliveryChallanView";
import DeliveryChallans from "@/pages/DeliveryChallans";
import Reports from "@/pages/Reports";
import MISReport from "@/pages/MISReport";
import Settings from "@/pages/Settings";
import StockInFormPage from "@/pages/StockInFormPage";
import StockOutFormPage from "@/pages/StockOutFormPage";
import Expenses from "@/pages/Expenses";
import NotFound from "@/pages/NotFound";
import { AppLoader } from "@/components/AppLoader";

const queryClient = new QueryClient();

const App = () => {
  const [loaderDone, setLoaderDone] = useState(false);
  const handleLoaderComplete = useCallback(() => setLoaderDone(true), []);

  return (
    <>
      {!loaderDone && <AppLoader onComplete={handleLoaderComplete} />}
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
                <Routes>
                  {/* Automatically redirect from root directly to /dashboard */}
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/auth" element={<Auth />} />
                  <Route path="/login" element={<Auth />} />
                  <Route path="/signup" element={<Auth />} />

                  <Route element={<MainLayout />}>
                    <Route path="/dashboard" element={<Dashboard />} />
                    <Route path="/suppliers" element={<Suppliers />} />
                    <Route path="/customers" element={<Buyers />} />
                    <Route path="/products" element={<Products />} />
                    <Route path="/purchases" element={<Purchases />} />
                    <Route path="/purchases/new" element={<StockInFormPage />} />
                    <Route path="/purchases/edit/:id" element={<StockInFormPage />} />

                    <Route path="/sales" element={<Sales />} />
                    <Route path="/sales/new" element={<StockOutFormPage />} />
                    <Route path="/sales/edit/:id" element={<StockOutFormPage />} />
                    <Route path="/delivery-challans" element={<DeliveryChallans />} />
                    <Route path="/quotations" element={<Quotations />} />
                    <Route path="/reports" element={<Reports />} />
                    <Route path="/expenses" element={<Expenses />} />
                    <Route path="/mis-report" element={<MISReport />} />
                    <Route path="/settings" element={<Settings />} />

                    {/* Purchase Orders Routes */}
                    <Route path="/purchase-orders" element={<PurchaseOrders />} />
                    <Route path="/purchase-orders/new" element={<PurchaseOrderFormPage />} />
                    <Route path="/purchase-orders/edit/:id" element={<PurchaseOrderFormPage />} />

                    <Route path="/quotations/new" element={<QuotationFormPage />} />
                    <Route path="/quotations/edit/:id" element={<QuotationFormPage />} />
                  </Route>

                  <Route path="/invoice/:id" element={<Invoice />} />
                  <Route path="/delivery-challan/:id" element={<DeliveryChallanView />} />
                  <Route path="/quotations/:id" element={<QuotationView />} />

                  <Route path="/purchase-orders/:id" element={<PurchaseOrderView />} />

                  <Route path="*" element={<NotFound />} />
                </Routes>
              </BrowserRouter>
            </TooltipProvider>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </>
  );
};

export default App;
