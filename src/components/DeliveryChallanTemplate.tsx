import { useDeliveryChallan } from '@/hooks/useDeliveryChallans';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { useEffect, useRef } from 'react';
import { format } from 'date-fns';

interface DeliveryChallanTemplateProps {
  dcId: string;
}

interface ChallanCopyProps {
  copyType: 'original' | 'duplicate' | 'triplicate';
  dcNumber: string;
  dcDate: string;
  sale: any;
  buyer: any;
  company: any;
}

function ChallanCopy({ copyType, dcNumber, dcDate, sale, buyer, company }: ChallanCopyProps) {
  const copyLabels = {
    original: 'ORIGINAL COPY',
    duplicate: 'DUPLICATE COPY',
    triplicate: 'TRIPLICATE COPY',
  };

  return (
    <div
      className="w-full bg-white text-black mx-auto print:scale-100 print:bg-white print:text-black page-break-after"
      style={{
        width: '210mm',
        minHeight: '297mm',
        padding: '8mm',
        boxSizing: 'border-box',
      }}
    >
      {/* Outer Border */}
      <div className="border-2 border-black flex flex-col" style={{ minHeight: '279mm' }}>

        {/* ═══════════════════════ HEADER ═══════════════════════ */}
        <div className="flex items-start border-b-2 border-black">
          {/* Left: Logo */}
          <div className="flex items-center justify-center p-2 border-r-2 border-black" style={{ width: '120px' }}>
            <img
              src="/rk-logo.svg"
              alt="Company Logo"
              className="h-16 w-auto object-contain print:h-[70px]"
            />
          </div>

          {/* Center: Company Name & Address */}
          <div className="flex-1 text-center p-2 border-r-2 border-black">
            <h1 className="text-sm font-bold tracking-wide">
              {company?.company_name?.toUpperCase() || 'RK ENTERPRISES'}
            </h1>
            {company?.address && (
              <p className="text-[9px] leading-tight mt-0.5">{company.address}</p>
            )}
            {(company?.city || company?.state || company?.pincode) && (
              <p className="text-[9px] leading-tight">
                {[company?.city, company?.state, company?.pincode].filter(Boolean).join(', ')}
              </p>
            )}
            {company?.email && (
              <p className="text-[9px] leading-tight">{company.email}</p>
            )}
          </div>

          {/* Right: GSTIN, Phone, Copy Label */}
          <div className="p-2 text-right space-y-0" style={{ minWidth: '180px' }}>
            <p className="text-[9px] font-bold">{copyLabels[copyType]}</p>
            {company?.gst_no && (
              <p className="text-[9px]">
                <span className="font-bold">GSTIN NO :</span> {company.gst_no}
              </p>
            )}
            {company?.phone && (
              <p className="text-[9px]">
                <span className="font-bold">Phone :</span> {company.phone}
              </p>
            )}
          </div>
        </div>

        {/* ═══════════════════════ DELIVERY CHALLAN TITLE ═══════════════════════ */}
        <div className="text-center border-b-2 border-black py-1">
          <h2 className="text-base font-bold tracking-wider">DELIVERY CHALLAN</h2>
        </div>

        {/* ═══════════════════════ DETAILS GRID (3 cols) ═══════════════════════ */}
        <div className="border-b-2 border-black">
          <div className="grid grid-cols-3 print:grid-cols-3">
            {/* Left: TO Address */}
            <div className="border-r-2 border-black p-2">
              <p className="text-[10px] font-bold">To.</p>
              <p className="text-[10px] font-semibold mt-1">{buyer.company_name}</p>
              {buyer.billing_address && (
                <p className="text-[9px] leading-tight mt-0.5 break-words">{buyer.billing_address}</p>
              )}
              {(buyer.city || buyer.state || buyer.pincode) && (
                <p className="text-[9px] leading-tight">
                  {[buyer.city, buyer.state, buyer.pincode].filter(Boolean).join(', ')}
                </p>
              )}
            </div>

            {/* Center: DC Details */}
            <div className="border-r-2 border-black p-0">
              <div className="grid grid-cols-2 text-[10px]">
                <div className="border-b border-black px-2 py-1 font-bold">DC No</div>
                <div className="border-b border-black px-2 py-1 text-right">{dcNumber}</div>

                <div className="border-b border-black px-2 py-1 font-bold">DC Date Purchase</div>
                <div className="border-b border-black px-2 py-1 text-right">
                  {format(new Date(dcDate), 'dd/MM/yyyy')}
                </div>

                <div className="border-b border-black px-2 py-1 font-bold">Order No. Purchase</div>
                <div className="border-b border-black px-2 py-1 text-right">
                  {sale.purchase_order_no || 'Verbal'}
                </div>

                <div className="border-b border-black px-2 py-1 font-bold">Order Date:</div>
                <div className="border-b border-black px-2 py-1 text-right">
                  {sale.purchase_order_date
                    ? format(new Date(sale.purchase_order_date), 'dd/MM/yyyy')
                    : '-'}
                </div>

                <div className="border-b border-black px-2 py-1 font-bold">Transport Mode :</div>
                <div className="border-b border-black px-2 py-1 text-right">
                  {sale.transport_mode || 'Road'}
                </div>
              </div>
            </div>

            {/* Right: Vehicle & Contact */}
            <div className="p-0">
              <div className="grid grid-cols-2 text-[10px]">
                <div className="border-b border-black px-2 py-1 font-bold">Vehicle No:</div>
                <div className="border-b border-black px-2 py-1 text-right">
                  {sale.vehicle_no || '-'}
                </div>

                <div className="border-b border-black px-2 py-1 font-bold">Contact Person:</div>
                <div className="border-b border-black px-2 py-1 text-right">
                  {buyer.contact_person ? `Mr ${buyer.contact_person}` : '-'}
                </div>

                <div className="border-b border-black px-2 py-1 font-bold">Contact Number:</div>
                <div className="border-b border-black px-2 py-1 text-right">
                  {buyer.phone || '-'}
                </div>
              </div>
            </div>
          </div>

          {/* Party GSTIN */}
          <div className="border-t-2 border-black px-2 py-1 text-[10px]">
            <span className="font-bold">Party's GSTIN No:</span> {buyer.gst_no || '-'}
          </div>
        </div>

        {/* ═══════════════════════ ITEMS TABLE ═══════════════════════ */}
        <div className="border-b-2 border-black flex-1">
          <table className="w-full border-collapse h-full">
            <thead>
              <tr className="border-b-2 border-black">
                <th className="border-r-2 border-black p-1 text-[9px] font-bold text-left w-10">S.NO.</th>
                <th className="border-r-2 border-black p-1 text-[9px] font-bold text-left">DESCRIPTION</th>
                <th className="border-r-2 border-black p-1 text-[9px] font-bold text-center w-16">HSN Code</th>
                <th className="border-r-2 border-black p-1 text-[9px] font-bold text-center w-12">UOM</th>
                <th className="p-1 text-[9px] font-bold text-center w-12">QTY</th>
              </tr>
            </thead>
            <tbody>
              {sale.sale_items && sale.sale_items.length > 0 ? (
                sale.sale_items.map((item: any, index: number) => {
                  const product = item.products;
                  return (
                    <tr key={item.id} className="border-b border-black">
                      <td className="border-r-2 border-black p-1 text-[9px] text-center">{index + 1}</td>
                      <td className="border-r-2 border-black p-1 text-[9px] break-words">
                        {product?.name || 'N/A'}
                      </td>
                      <td className="border-r-2 border-black p-1 text-[9px] text-center">
                        {product?.hsn_code || '-'}
                      </td>
                      <td className="border-r-2 border-black p-1 text-[9px] text-center">
                        {product?.unit || 'PCS'}
                      </td>
                      <td className="p-1 text-[9px] text-center">{item.quantity}</td>
                    </tr>
                  );
                })
              ) : (
                <tr className="border-b border-black">
                  <td colSpan={5} className="p-2 text-center text-[9px]">
                    No items
                  </td>
                </tr>
              )}
              {/* Empty rows to fill the table */}
              {Array.from({ length: Math.max(0, 18 - (sale.sale_items?.length || 0)) }).map(
                (_, i) => (
                  <tr key={`empty-${i}`} className="border-b border-black">
                    <td className="border-r-2 border-black p-1 text-[9px]">&nbsp;</td>
                    <td className="border-r-2 border-black p-1 text-[9px]">&nbsp;</td>
                    <td className="border-r-2 border-black p-1 text-[9px]">&nbsp;</td>
                    <td className="border-r-2 border-black p-1 text-[9px]">&nbsp;</td>
                    <td className="p-1 text-[9px]">&nbsp;</td>
                  </tr>
                )
              )}
            </tbody>
          </table>
        </div>

        {/* ═══════════════════════ TERMS OF SALES ═══════════════════════ */}
        <div className="border-b-2 border-black p-2">
          <p className="text-[10px] font-bold mb-1">Terms of Sales :</p>
          <div className="text-[9px] space-y-0">
            <p>1&nbsp;&nbsp;&nbsp;&nbsp;Goods Once Sold Will Not be Taken Back</p>
            <p>2&nbsp;&nbsp;&nbsp;&nbsp;Credit Period : 30 Days</p>
            <p>3&nbsp;&nbsp;&nbsp;&nbsp;Subject to TamilNadu Jurisdiction Only</p>
          </div>
        </div>

        {/* ═══════════════════════ FOOTER: Signature + Bank ═══════════════════════ */}
        <div className="grid grid-cols-3 print:grid-cols-3">
          {/* Receiver's Signature */}
          <div className="border-r-2 border-black p-2 flex flex-col justify-between">
            <p className="text-[10px] font-bold">Receiver's Signature</p>
            <div className="h-16 border-b border-black mt-auto"></div>
          </div>

          {/* Bank Details */}
          <div className="border-r-2 border-black p-2">
            <p className="text-[10px] font-bold mb-0.5">Bank Name</p>
            <p className="text-[9px] mb-1">{company?.bank_name || 'Federal Bank'}</p>
            <p className="text-[10px] font-bold mb-0.5">Ac.No</p>
            <p className="text-[9px] mb-1">{company?.bank_account_no || '18170200008879'}</p>
            <p className="text-[10px] font-bold mb-0.5">IFSC Code</p>
            <p className="text-[9px] mb-1">{company?.bank_ifsc || 'FDRL0001817'}</p>
            <p className="text-[10px] font-bold mb-0.5">Branch</p>
            <p className="text-[9px]">{company?.bank_branch || 'Oragadam'}</p>
          </div>

          {/* Company Signature */}
          <div className="p-2 flex flex-col justify-between">
            <p className="text-[10px] font-bold text-right">
              for {company?.company_name?.toUpperCase() || 'RK ENTERPRISES'}
            </p>
            <div className="h-16 border-b border-black mt-auto"></div>
            <p className="text-[10px] text-right font-bold mt-1">Authorized Signature</p>
          </div>
        </div>
      </div>

      {/* Print Styles */}
      <style>{`
        @page {
          page-break-after: always;
        }
        @media print {
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            background: white !important;
            color: black !important;
          }
          .page-break-after {
            page-break-after: always;
            break-after: page;
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            background: white !important;
            color: black !important;
          }
          .no-print {
            display: none !important;
          }
          @page {
            size: A4;
            margin: 0;
          }
          .print\\:scale-100 {
            transform: scale(1) !important;
            width: 210mm !important;
            min-height: 297mm !important;
          }
          .print\\:grid-cols-3 {
            grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
          }
          .print\\:bg-white {
            background-color: white !important;
          }
          .print\\:text-black {
            color: black !important;
          }
          .print\\:h-\\[70px\\] {
            height: 70px !important;
          }
          table, thead, tbody, tr, td, th {
            background: white !important;
            color: black !important;
          }
          * {
            box-sizing: border-box !important;
          }
        }
      `}</style>
    </div>
  );
}

export function DeliveryChallanTemplate({ dcId }: DeliveryChallanTemplateProps) {
  const { data: dc, isLoading: isDCLoading } = useDeliveryChallan(dcId);
  const { data: company, isLoading: isCompanyLoading } = useCompanySettings();

  const sale = dc?.sales;
  const buyer = sale?.buyers;
  const hasPrinted = useRef(false);

  useEffect(() => {
    if (!dc || !sale || !buyer || !company) return;
    if (hasPrinted.current) return;

    hasPrinted.current = true;
    const timer = setTimeout(() => {
      window.print();
    }, 500);
    return () => clearTimeout(timer);
  }, [dc, sale, buyer, company]);

  useEffect(() => {
    if (dc && buyer) {
      document.title = `DC ${dc.dc_number} | ${buyer.company_name}`;
    }
    return () => {
      document.title = 'RK Inventory Hub';
    };
  }, [dc, buyer]);

  if (isDCLoading || isCompanyLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!dc || !sale || !buyer) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-lg text-muted-foreground">Delivery Challan not found</p>
      </div>
    );
  }

  const copyTypes: Array<'original' | 'duplicate' | 'triplicate'> = [
    'original',
    'duplicate',
    'triplicate',
  ];

  return (
    <>
      {copyTypes.map((copyType) => (
        <ChallanCopy
          key={copyType}
          copyType={copyType}
          dcNumber={dc.dc_number}
          dcDate={dc.dc_date}
          sale={sale}
          buyer={buyer}
          company={company}
        />
      ))}
    </>
  );
}
