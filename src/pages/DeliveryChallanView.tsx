import { useParams, useNavigate } from 'react-router-dom';
import { useDeliveryChallan } from '@/hooks/useDeliveryChallans';
import { DeliveryChallanTemplate } from '@/components/DeliveryChallanTemplate';
import { PrintFloatingBar } from '@/components/layout/PrintFloatingBar';

export function DeliveryChallanView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: dc } = useDeliveryChallan(id || '');

  if (!id) {
    return <div className="p-8 text-white">Delivery Challan ID not found</div>;
  }

  const totalAmount = (dc?.sales?.sale_items || []).reduce(
    (sum, item) => sum + (item.total_amount || 0),
    0
  );

  return (
    <div className="min-h-screen print:min-h-0 bg-[#0B0F14] print:bg-white">
      {/* Printable Delivery Challan */}
      <div className="print:p-0 p-2 sm:p-4 md:p-6 lg:p-8 pb-56 print:pb-0 overflow-x-auto">
        <DeliveryChallanTemplate dcId={id} />
      </div>

      {/* Floating Bottom Action Dock */}
      <PrintFloatingBar
        docType="Delivery Challan"
        docNumber={dc?.dc_number}
        status={dc?.transport_mode || 'Road'}
        fromName="RK Enterprises"
        toName={dc?.sales?.buyers?.company_name || 'Customer'}
        amount={totalAmount}
        amountLabel="VALUE"
        issuedDate={dc?.dc_date}
        onBack={() => navigate('/delivery-challans')}
        onPrint={() => window.print()}
      />
    </div>
  );
}
