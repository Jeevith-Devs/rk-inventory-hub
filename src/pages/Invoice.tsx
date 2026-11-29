import { useParams, useNavigate } from 'react-router-dom';
import { useSale } from '@/hooks/useSales';
import { InvoiceTemplate } from '@/components/InvoiceTemplate';
import { PrintFloatingBar } from '@/components/layout/PrintFloatingBar';

export function Invoice() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: sale } = useSale(id || '');

  if (!id) {
    return <div className="p-8 text-white">Invoice ID not found</div>;
  }

  return (
    <div className="min-h-screen print:min-h-0 bg-[#0B0F14] print:bg-white">
      {/* Printable Invoice */}
      <div className="print:p-0 p-2 sm:p-4 md:p-6 lg:p-8 pb-56 print:pb-0 overflow-x-auto">
        <InvoiceTemplate saleId={id} />
      </div>

      {/* Floating Bottom Action Dock */}
      <PrintFloatingBar
        docType="Invoice"
        docNumber={sale?.invoice_number}
        status={sale?.payment_status || 'Unpaid'}
        fromName="RK Enterprises"
        toName={sale?.buyers?.company_name || 'Customer'}
        amount={sale?.grand_total}
        issuedDate={sale?.sale_date}
        dueDate={sale?.due_date}
        dueLabel="DUE"
        onBack={() => navigate('/sales')}
        onEdit={() => navigate(`/sales/edit/${id}`)}
        onPrint={() => window.print()}
      />
    </div>
  );
}
