import { useParams, useNavigate } from 'react-router-dom';
import { usePurchaseOrder } from '@/hooks/usePurchaseOrders';
import { POTemplate } from '@/components/POTemplate';
import { PrintFloatingBar } from '@/components/layout/PrintFloatingBar';

export default function PurchaseOrderView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: po } = usePurchaseOrder(id || '');

  if (!id) {
    return (
      <div className="flex h-full items-center justify-center p-8 bg-[#0B0F14]">
        <p className="text-lg text-slate-400">Invalid Purchase Order ID</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F14] print:bg-white">
      {/* PO Template */}
      <div className="print:p-0 p-2 sm:p-4 md:p-6 lg:p-8 pb-56 print:pb-0 overflow-x-auto">
        <div className="max-w-[210mm] mx-auto shadow-lg bg-white rounded-sm overflow-hidden">
          <POTemplate poId={id} />
        </div>
      </div>

      {/* Floating Bottom Action Dock */}
      <PrintFloatingBar
        docType="Purchase Order"
        docNumber={po?.po_number}
        status={po?.payment_term || 'Standard'}
        fromName="RK Enterprises"
        toName={po?.suppliers?.company_name || 'Vendor'}
        amount={po?.grand_total}
        issuedDate={po?.po_date}
        onBack={() => navigate('/purchase-orders')}
        onEdit={() => navigate(`/purchase-orders/edit/${id}`)}
        onPrint={() => window.print()}
      />
    </div>
  );
}
