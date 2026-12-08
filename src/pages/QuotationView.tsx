import { useParams, useNavigate } from 'react-router-dom';
import { useQuotation } from '@/hooks/useQuotations';
import { QuotationTemplate } from '@/components/QuotationTemplate';
import { PrintFloatingBar } from '@/components/layout/PrintFloatingBar';

export function QuotationView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: quotation } = useQuotation(id || '');

  if (!id) {
    return (
      <div className="flex h-full items-center justify-center p-8 bg-[#0B0F14]">
        <p className="text-lg text-slate-400">Quotation ID not found</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen print:min-h-0 bg-[#0B0F14] print:bg-white">
      {/* Document Preview */}
      <div className="print:p-0 p-2 sm:p-4 md:p-6 lg:p-8 pb-56 print:pb-0 overflow-x-auto">
        <div className="w-fit max-w-[210mm] print:max-w-none mx-auto shadow-lg print:shadow-none bg-white rounded-sm print:rounded-none overflow-hidden">
          <QuotationTemplate quotationId={id} />
        </div>
      </div>

      {/* Floating Bottom Action Dock */}
      <PrintFloatingBar
        docType="Quotation"
        docNumber={quotation?.quotation_number}
        status={quotation?.status || 'Draft'}
        fromName="RK Enterprises"
        toName={quotation?.buyers?.company_name || 'Customer'}
        amount={quotation?.grand_total}
        issuedDate={quotation?.quotation_date}
        dueDate={quotation?.valid_until}
        dueLabel="VALID UNTIL"
        onBack={() => navigate('/quotations')}
        onEdit={() => navigate(`/quotations/edit/${id}`)}
        onPrint={() => window.print()}
      />
    </div>
  );
}
