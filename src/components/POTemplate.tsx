import { usePurchaseOrder } from '@/hooks/usePurchaseOrders';
import { useCompanySettings } from '@/hooks/useCompanySettings';
import { useEffect } from 'react';
import { format } from 'date-fns';

interface POTemplateProps {
    poId: string;
}

export function POTemplate({ poId }: POTemplateProps) {
    const { data: po, isLoading } = usePurchaseOrder(poId);
    const { data: company } = useCompanySettings();

    useEffect(() => {
        if (po) {
            document.title = `PO ${po.po_number}`;
        }
        return () => {
            document.title = 'RK Inventory Hub';
        };
    }, [po]);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
            </div>
        );
    }

    if (!po) {
        return (
            <div className="flex items-center justify-center min-h-screen">
                <p className="text-lg text-muted-foreground">Purchase Order not found</p>
            </div>
        );
    }

    const vendor = po.suppliers;
    const items = po.purchase_order_items || [];

    return (
        <div className="bg-white min-h-screen print:min-h-0" style={{ fontFamily: "'Segoe UI', sans-serif" }}>
            <style>{`
        @media print {
          @page {
            size: A4;
            margin: 0;
          }
          body {
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
            background-color: white !important;
            font-family: 'Segoe UI', sans-serif !important;
          }
          .no-print {
            display: none !important;
          }
          .min-h-screen {
            min-height: 0 !important;
            height: auto !important;
          }
        }
      `}</style>

            <div className="w-[210mm] min-h-[297mm] mx-auto bg-white text-black p-[8mm] box-border" style={{ fontFamily: "'Segoe UI', sans-serif" }}>
                {/* Outer Invoice-Style Frame */}
                <div className="border-4 border-black flex flex-col min-h-[280mm] h-full">

                    {/* Top Company Info Header (Matching InvoiceTemplate) */}
                    <div className="flex justify-between items-start p-2 border-b-2 border-black gap-2">
                        <div className="flex-1">
                            <img src="/rk-logo.svg" alt="Company Logo" className="h-24 print:h-[95px] object-contain" />
                        </div>
                        <div className="flex-1 text-center">
                            <h2 className="text-sm font-bold">{company?.company_name?.toUpperCase() || 'R.K ENTERPRISES'}</h2>
                            {company?.address && <p className="text-[10px] leading-tight">{company.address}</p>}
                            {(company?.city || company?.state || company?.pincode) && (
                                <p className="text-[10px] leading-tight">
                                    {[company?.city, company?.state, company?.pincode].filter(Boolean).join(', ')}
                                </p>
                            )}
                            {company?.email && <p className="text-[10px] leading-tight">{company.email}</p>}
                        </div>
                        <div className="flex-1 text-right space-y-0.5">
                            <p className="text-[10px] font-bold">ORIGINAL FOR VENDOR</p>
                            {company?.gst_no && (
                                <p className="text-[10px]"><span className="font-bold">GSTIN NO :</span> {company.gst_no}</p>
                            )}
                            {company?.phone && (
                                <p className="text-[10px]"><span className="font-bold">Phone :</span> {company.phone}</p>
                            )}
                        </div>
                    </div>

                    {/* PURCHASE ORDER Title Banner */}
                    <div className="text-center border-b-2 border-black py-1 font-bold text-sm tracking-wide">
                        PURCHASE ORDER
                    </div>

                    {/* 2-Column Parties & PO Metadata Grid */}
                    <div className="grid grid-cols-2 border-b-2 border-black text-[10px]">
                        {/* Left: Vendor Details + Ship To */}
                        <div className="border-r-2 border-black divide-y-2 divide-black">
                            <div className="p-2">
                                <p className="font-bold underline mb-0.5">VENDOR DETAILS (TO):</p>
                                <p className="font-bold text-xs">{vendor?.company_name || 'N/A'}</p>
                                <p className="leading-tight">
                                    {vendor?.address ? (
                                        <>
                                            {vendor.address}<br />
                                            {[vendor.city, vendor.state, vendor.pincode].filter(Boolean).join(', ')}
                                        </>
                                    ) : 'Address not available'}
                                </p>
                                <p className="mt-1">
                                    <span className="font-bold">Contact:</span> {vendor?.contact_person || '—'} {vendor?.phone ? `| ${vendor.phone}` : ''}
                                </p>
                                {vendor?.gst_no && <p><span className="font-bold">GSTIN NO:</span> {vendor.gst_no}</p>}
                            </div>
                            <div className="p-2">
                                <p className="font-bold underline mb-0.5">SHIP TO / BILL TO:</p>
                                <p className="font-bold text-xs">{company?.company_name || 'R.K ENTERPRISES'}</p>
                                <p className="leading-tight">
                                    {company?.address || 'No:23/2, 2nd layout, Green Acres, Mathur, Vallakkottai'}<br />
                                    {[company?.city || 'Kanchipuram', company?.state || 'Tamil Nadu', company?.pincode || '602105'].filter(Boolean).join(', ')}
                                </p>
                            </div>
                        </div>

                        {/* Right: PO Key-Value Table */}
                        <div className="p-2 space-y-1">
                            <div className="grid grid-cols-2 border-b border-black pb-0.5">
                                <span className="font-bold">PO NO.</span>
                                <span className="text-right font-bold">{po.po_number}</span>
                            </div>
                            <div className="grid grid-cols-2 border-b border-black pb-0.5">
                                <span className="font-bold">PO DATE</span>
                                <span className="text-right">{format(new Date(po.po_date), 'dd-MM-yyyy')}</span>
                            </div>
                            <div className="grid grid-cols-2 border-b border-black pb-0.5">
                                <span className="font-bold">REVISION NO.</span>
                                <span className="text-right">{po.revision_no || 'R1'}</span>
                            </div>
                            <div className="grid grid-cols-2 border-b border-black pb-0.5">
                                <span className="font-bold">QUOTATION REF.</span>
                                <span className="text-right">{po.quotation_ref || 'N/A'}</span>
                            </div>
                            <div className="grid grid-cols-2 border-b border-black pb-0.5">
                                <span className="font-bold">PAYMENT TERM</span>
                                <span className="text-right">{po.payment_term || '30 Days'}</span>
                            </div>
                            <div className="grid grid-cols-2 border-b border-black pb-0.5">
                                <span className="font-bold">TRANSPORTATION</span>
                                <span className="text-right">{po.transportation || 'Own Scope'}</span>
                            </div>
                            <div className="grid grid-cols-2">
                                <span className="font-bold">DELIVERY TERM</span>
                                <span className="text-right">{po.delivery_term || '3 Days'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Products Table */}
                    <div className="flex-1 flex flex-col">
                        <table className="w-full border-collapse text-[9.5px] text-black">
                            <thead>
                                <tr className="border-b-2 border-black bg-gray-100 font-bold">
                                    <th className="border-r border-black px-1 py-1.5 text-center w-6">#</th>
                                    <th className="border-r border-black px-1 py-1.5 text-left w-16">PART NO.</th>
                                    <th className="border-r border-black px-1.5 py-1.5 text-left">PRODUCT DESCRIPTION</th>
                                    <th className="border-r border-black px-1 py-1.5 text-center w-14">HSN</th>
                                    <th className="border-r border-black px-1 py-1.5 text-center w-12">QTY</th>
                                    <th className="border-r border-black px-1 py-1.5 text-center w-10">UOM</th>
                                    <th className="border-r border-black px-1 py-1.5 text-right w-14">RATE</th>
                                    <th className="border-r border-black px-1 py-1.5 text-right w-16">BASIC</th>
                                    <th className="border-r border-black px-1 py-1.5 text-center w-10">SGST%</th>
                                    <th className="border-r border-black px-1 py-1.5 text-center w-10">CGST%</th>
                                    <th className="border-r border-black px-1 py-1.5 text-right w-14">SGST</th>
                                    <th className="border-r border-black px-1 py-1.5 text-right w-14">CGST</th>
                                    <th className="px-1.5 py-1.5 text-right w-20">AMOUNT</th>
                                </tr>
                            </thead>
                            <tbody>
                                {items.map((item, index) => {
                                    const product = item.products;
                                    const taxHalf = (item.tax_percent || 0) / 2;

                                    return (
                                        <tr key={item.id} className="border-b border-black">
                                            <td className="border-r border-black px-1 py-1.5 text-center font-semibold">{index + 1}</td>
                                            <td className="border-r border-black px-1 py-1.5">{product?.product_code || 'N/A'}</td>
                                            <td className="border-r border-black px-1.5 py-1.5 font-medium">{product?.name || 'N/A'}</td>
                                            <td className="border-r border-black px-1 py-1.5 text-center">{product?.hsn_code || 'N/A'}</td>
                                            <td className="border-r border-black px-1 py-1.5 text-center">{item.order_quantity}</td>
                                            <td className="border-r border-black px-1 py-1.5 text-center">{product?.unit || 'Nos'}</td>
                                            <td className="border-r border-black px-1 py-1.5 text-right">{item.unit_rate.toFixed(2)}</td>
                                            <td className="border-r border-black px-1 py-1.5 text-right font-bold">{item.total_basic.toFixed(2)}</td>
                                            <td className="border-r border-black px-1 py-1.5 text-center">{taxHalf}%</td>
                                            <td className="border-r border-black px-1 py-1.5 text-center">{taxHalf}%</td>
                                            <td className="border-r border-black px-1 py-1.5 text-right">{(item.sgst_amount || 0).toFixed(2)}</td>
                                            <td className="border-r border-black px-1 py-1.5 text-right">{(item.cgst_amount || 0).toFixed(2)}</td>
                                            <td className="px-1.5 py-1.5 text-right font-bold">{item.order_value.toFixed(2)}</td>
                                        </tr>
                                    );
                                })}

                                {/* Empty filler rows */}
                                {[...Array(Math.max(0, 14 - items.length))].map((_, i) => (
                                    <tr key={`empty-${i}`} className="border-b border-black">
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="border-r border-black px-1 py-2">&nbsp;</td>
                                        <td className="px-1 py-2">&nbsp;</td>
                                    </tr>
                                ))}

                                {/* Total Summary Row */}
                                <tr className="border-t-2 border-b-2 border-black bg-gray-100 font-bold text-[10px]">
                                    <td colSpan={4} className="border-r border-black px-1.5 py-1.5 text-right">
                                        TOTAL QTY: {items.reduce((sum, item) => sum + item.order_quantity, 0).toFixed(2)}
                                    </td>
                                    <td colSpan={3} className="border-r border-black px-1.5 py-1.5 text-right">BASIC AMOUNT</td>
                                    <td className="border-r border-black px-1.5 py-1.5 text-right">₹{po.subtotal?.toFixed(2) || '0.00'}</td>
                                    <td colSpan={2} className="border-r border-black px-1.5 py-1.5 text-right">GST</td>
                                    <td className="border-r border-black px-1 py-1.5 text-right">₹{po.sgst_amount?.toFixed(2) || '0.00'}</td>
                                    <td className="border-r border-black px-1 py-1.5 text-right">₹{po.cgst_amount?.toFixed(2) || '0.00'}</td>
                                    <td className="px-1.5 py-1.5 text-right">₹{po.grand_total?.toFixed(2) || '0.00'}</td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* Grand Total Bar */}
                    <div className="border-t-2 border-black px-3 py-1.5 flex justify-between items-center text-xs font-bold">
                        <span>GRAND TOTAL</span>
                        <span className="text-sm">₹{po.grand_total?.toFixed(2) || '0.00'}</span>
                    </div>

                    {/* Footer: Terms & Conditions + Signature (Matching InvoiceTemplate) */}
                    <div className="mt-auto border-t-2 border-black grid grid-cols-[1.6fr_1fr]">
                        <div className="p-2 border-r-2 border-black text-[9px] space-y-0.5">
                            <p className="font-bold text-[10px] underline mb-1">Terms & Conditions :</p>
                            {po.terms_conditions ? (
                                po.terms_conditions.split('\n').map((line, i) => (
                                    <p key={i}>{line}</p>
                                ))
                            ) : (
                                <>
                                    <p>1. Delivery within 3 to 5 days from purchase order.</p>
                                    <p>2. <strong>Payment within 30 days from date of invoice.</strong></p>
                                    <p>3. Price revision applicable whenever there is increase/decrease in raw material price (intimated in advance).</p>
                                    <p>4. Kindly supply the materials as per specification / drawing.</p>
                                </>
                            )}
                        </div>

                        <div className="p-2 flex flex-col justify-between text-right">
                            <p className="text-[10px] font-bold">
                                for {company?.company_name?.toUpperCase() || 'R.K ENTERPRISES'}
                            </p>
                            <img
                                src="/sign.png"
                                alt="Signature"
                                className="h-14 ml-auto object-contain my-1"
                            />
                            <p className="text-[10px] font-bold border-t border-black pt-0.5">Authorized Signature</p>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
}
