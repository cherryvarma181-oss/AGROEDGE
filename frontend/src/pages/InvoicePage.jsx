import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/auth';
import { ArrowLeft, Printer, ShieldCheck } from 'lucide-react';
import { usePlatformSettings } from '../context/PlatformSettingsContext';
import logo from '../assets/vaman-logo.jpg';

const InvoicePage = () => {
    const { orderId } = useParams();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const { getSettingNumber } = usePlatformSettings();
    const navigate = useNavigate();

    useEffect(() => {
        const fetchOrder = async () => {
            try {
                const response = await api.get(`/orders/${orderId}`);
                setOrder(response.data);
            } catch (err) {
                console.error(err);
                setError('Failed to load invoice details.');
            } finally {
                setLoading(false);
            }
        };
        fetchOrder();
    }, [orderId]);

    if (loading) return <div className="flex h-screen items-center justify-center font-medium text-slate-500 bg-slate-50">Loading Invoice...</div>;
    if (error) return <div className="flex h-screen items-center justify-center font-semibold text-red-500 bg-slate-50">{error}</div>;
    if (!order) return <div className="flex h-screen items-center justify-center font-medium text-slate-500 bg-slate-50">Invoice not found.</div>;

    // --- Dynamic Tax Calculations (Exclusive - Added on Top) ---
    const deliveryFee = Number(order.delivery_fee || 0);
    const productSubtotal = Number(order.total_price || 0);

    // Dynamic settings from backend AppSetting
    const platformFeePercent = Number(order.platform_fee_percent || getSettingNumber('commission_fee_percent', 1.0));
    const platformGstPercent = Number(order.platform_gst_percent || 18.0);
    const logisticsGstPercent = Number(order.logistics_gst_percent || 5.0);

    // Platform fee (calculated as commission on product subtotal)
    const platformFee = productSubtotal * (platformFeePercent / 100);
    const productNetPrice = productSubtotal - platformFee;

    // Calculate exclusive GST (added on top of the base fee)
    const rawLogisticsGst = deliveryFee * (logisticsGstPercent / 100);
    const logisticsGst = Math.round(rawLogisticsGst * 100) / 100;

    const rawPlatformGst = platformFee * (platformGstPercent / 100);
    const platformGst = Math.round(rawPlatformGst * 100) / 100;

    const totalGst = logisticsGst + platformGst;

    // Grand total is the sum of product price + platform fee + delivery fee + GST
    const grandTotal = productSubtotal + platformFee + deliveryFee + totalGst;

    // Determine whether to use IGST or CGST + SGST
    const isInterState = order.seller_state && order.buyer_state &&
        order.seller_state.trim().toLowerCase() !== order.buyer_state.trim().toLowerCase();

    // Exact split for CGST & SGST (ensuring no fraction cents mismatch)
    const cgstPlatform = Math.round((platformGst / 2) * 100) / 100;
    const sgstPlatform = Math.round((platformGst - cgstPlatform) * 100) / 100;

    const cgstLogistics = Math.round((logisticsGst / 2) * 100) / 100;
    const sgstLogistics = Math.round((logisticsGst - cgstLogistics) * 100) / 100;

    const isPaid = order.status && [
        'paid', 
        'awaiting_seller_confirmation', 
        'accepted', 
        'packed', 
        'shipped', 
        'delivered', 
        'completed', 
        'confirmed'
    ].includes(order.status.toLowerCase());

    const handlePrint = () => {
        const originalTitle = document.title;
        document.title = 'vaman_invoice';
        window.print();
        setTimeout(() => {
            document.title = originalTitle;
        }, 500);
    };

    return (
        <div className="min-h-screen bg-slate-50 py-8 md:py-12 font-sans antialiased text-slate-800 invoice-global-font">
            {/* Action Bar (Hidden when printing) */}
            <div className="max-w-5xl mx-auto mb-6 flex justify-between items-center no-print px-6">
                <button onClick={() => window.history.length > 1 ? navigate(-1) : navigate('/dashboard/buyer')} className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition-colors font-medium text-sm">
                    <ArrowLeft size={16} />
                    <span>Back to Orders</span>
                </button>
                <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 bg-white px-3.5 py-1.5 rounded-full border border-slate-200/60 shadow-sm">
                    <ShieldCheck size={14} className="text-[#0b522e]" />

                </div>
                <button
                    onClick={handlePrint}
                    className="bg-[#0b522e] hover:bg-[#084023] text-white font-medium text-sm py-2 px-4.5 rounded-lg shadow-sm hover:shadow transition-all duration-150 flex items-center gap-2"
                >
                    <Printer size={16} />
                    Print / Save PDF
                </button>
            </div>

            {/* Printable Invoice Container */}
            <div className="print-container max-w-4xl mx-auto bg-white p-8 md:p-16 shadow-sm rounded-xl border border-slate-200">
                
                {/* Stripe-style Header */}
                <div className="flex justify-between items-start mb-16 printable-header">
                    <div>
                        <img
                            src={logo}
                            alt="Vaman"
                            className="h-32 w-auto object-contain mb-3"
                            onError={(e) => {
                                e.target.onerror = null;
                                e.target.src = "https://via.placeholder.com/150x60.png?text=VAMAN";
                            }}
                        />
                        <p className="text-xs text-slate-400 font-bold tracking-wider uppercase mb-8">Small Steps • Big Impact</p>
                        <h1 className="text-5xl font-semibold text-slate-900 tracking-tight mb-2">
                            {order.is_proforma ? 'Proforma Invoice' : 'Tax Invoice'}
                        </h1>
                        <p className="text-slate-500 text-base">#{order.id.split('-')[0].toUpperCase()}</p>
                    </div>
                    
                    <div className="text-right text-xs text-slate-500 space-y-1.5 mt-2">
                        <p className="font-semibold text-slate-900 text-lg">Vaman Platform Services</p>
                        <p>GSTIN: 36ABCDE1234F1Z5</p>
                        <p>Hyderabad, Telangana, India</p>
                        <p>support@vaman.com</p>
                    </div>
                </div>

                {order.is_proforma && (
                    <div className="mb-8 p-4 bg-amber-50 border-l-4 border-amber-500 text-amber-900 rounded-r-lg text-xs font-medium">
                        <span className="font-bold uppercase tracking-wider block mb-1">Advisory Notice: Proforma Invoice</span>
                        This invoice is a proforma estimate. A final tax invoice will be generated once a transporter is assigned to the delivery. The total logistics charges and associated GST are subject to change.
                    </div>
                )}

                {/* Stripe-style Meta grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16 printable-addresses">
                    <div>
                        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Billed to</h3>
                        <p className="font-medium text-slate-900 text-sm mb-1">{order.buyer_full_name || order.buyer_username || 'Registered Buyer'}</p>
                        <div className="text-[11px] text-slate-500 space-y-0.5">
                            <p>{order.delivery_address || 'Delivery Address Not Specified'}</p>
                            {order.buyer_state && <p>{order.buyer_state} {order.delivery_pincode || ''}</p>}
                            <p className="pt-2 text-slate-400">Mobile: {order.delivery_mobile || order.buyer_mobile || 'N/A'}</p>
                        </div>
                    </div>
                    
                    <div>
                        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Supplied by</h3>
                        <p className="font-medium text-slate-900 text-sm mb-1">{order.seller_full_name || order.seller_username || 'Registered Seller'}</p>
                        <div className="text-[11px] text-slate-500 space-y-0.5">
                            <p>{[order.seller_address, order.seller_village, order.seller_district].filter(Boolean).join(', ') || 'Address Not Specified'}</p>
                            {order.seller_state && <p>{order.seller_state} {order.seller_pincode || ''}</p>}
                            <p className="pt-2 text-slate-400">Mobile: {order.seller_mobile || 'N/A'}</p>
                        </div>
                    </div>

                    <div className="flex flex-col justify-between items-end text-right">
                        <div>
                            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Date of issue</h3>
                            <p className="font-medium text-slate-900 text-sm">{new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                        </div>
                        <div className="flex flex-col items-end">
                            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Amount due</h3>
                            {isPaid ? (
                                <div className="flex items-center gap-3">
                                    <span className="px-2 py-0.5 bg-green-50 text-green-700 font-bold uppercase rounded text-[10px] tracking-wide border border-green-200/50">Paid</span>
                                    <p className="text-2xl font-semibold text-slate-900 tracking-tight">₹0.00</p>
                                </div>
                            ) : (
                                <p className="text-2xl font-semibold text-slate-900 tracking-tight">₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                            )}
                        </div>
                    </div>
                </div>

                {/* Stripe-style Table */}
                <div className="mb-8 printable-table">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-y border-slate-200 bg-slate-50/50">
                                <th className="py-3 px-4 text-xs font-semibold text-slate-500 w-1/2">Description</th>
                                <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right">Qty</th>
                                <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right">Unit price</th>
                                <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right">Amount</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm text-slate-700 divide-y divide-slate-100">
                            <tr>
                                <td className="py-4 px-4">
                                    <p className="font-medium text-slate-900">{order.listing_title || 'Agricultural Produce'}</p>
                                </td>
                                <td className="py-4 px-4 text-right">{Number(order.quantity).toLocaleString('en-IN', { maximumFractionDigits: 2 })} KG</td>
                                <td className="py-4 px-4 text-right">₹{Number(order.unit_price).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                <td className="py-4 px-4 text-right font-medium text-slate-900">₹{productSubtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                            <tr>
                                <td className="py-4 px-4">
                                    <p className="font-medium text-slate-900">Vaman Platform Service Fee</p>
                                </td>
                                <td className="py-4 px-4 text-right">1</td>
                                <td className="py-4 px-4 text-right">₹{platformFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                <td className="py-4 px-4 text-right font-medium text-slate-900">₹{platformFee.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                            <tr>
                                <td className="py-4 px-4">
                                    <p className="font-medium text-slate-900">Logistics & Delivery</p>
                                </td>
                                <td className="py-4 px-4 text-right">1</td>
                                <td className="py-4 px-4 text-right">₹{deliveryFee.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                                <td className="py-4 px-4 text-right font-medium text-slate-900">₹{deliveryFee.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                {/* Stripe-style Totals */}
                <div className="flex justify-end mb-16 printable-totals">
                    <div className="w-80">
                        <div className="space-y-3 text-sm text-slate-500 pb-4 border-b border-slate-200">
                            <div className="flex justify-between">
                                <span>Subtotal</span>
                                <span className="font-medium text-slate-900">₹{(productSubtotal + platformFee + deliveryFee).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                            
                            {isInterState ? (
                                <>
                                    <div className="flex justify-between">
                                        <span>IGST ({platformGstPercent}%)</span>
                                        <span>₹{platformGst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>IGST ({logisticsGstPercent}%)</span>
                                        <span>₹{logisticsGst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="flex justify-between">
                                        <span>CGST</span>
                                        <span>₹{(cgstPlatform + cgstLogistics).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span>SGST</span>
                                        <span>₹{(sgstPlatform + sgstLogistics).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                </>
                            )}
                            
                            <div className="flex justify-between font-medium pt-1">
                                <span>Total tax</span>
                                <span>₹{totalGst.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        </div>
                        <div className="flex justify-between items-center py-4 border-b border-slate-200">
                            <span className="text-base font-semibold text-slate-900">Total</span>
                            <span className="text-xl font-semibold text-slate-900 tracking-tight">₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                        {isPaid && (
                            <div className="flex justify-between items-center py-3 text-slate-500">
                                <span className="text-sm font-medium">Amount paid</span>
                                <span className="text-sm font-medium">-₹{grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                            </div>
                        )}
                        <div className="flex justify-between items-center pt-2">
                            <span className="text-base font-semibold text-slate-900">Amount due</span>
                            <span className="text-2xl font-semibold text-slate-900 tracking-tight">₹{isPaid ? '0.00' : grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                    </div>
                </div>

                {/* Stripe-style Footer */}
                <div className="pt-8 border-t border-slate-200 text-xs text-slate-400 leading-relaxed printable-footer">
                    <p className="font-semibold text-slate-500 mb-1">Vaman Escrow Payment Platform</p>
                    <p>Funds are held securely and released upon successful delivery verification.</p>
                    <p className="mt-2">This is a computer-generated tax invoice issued in compliance with the CGST Act 2017. No signature is required. Questions? Contact support@vaman.com</p>
                </div>
            </div>

            {/* Premium Print Specific Engine Stylesheet */}
            <style jsx="true">{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
                
                .invoice-global-font {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
                }
                
                @media print {
                    @page {
                        margin: 5mm !important;
                    }
                    
                    html, body {
                        height: 100vh;
                        margin: 0 !important;
                        padding: 0 !important;
                        overflow: hidden !important;
                    }
                    
                    body { 
                        background-color: white !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        zoom: 0.75;
                    }
                    
                    .no-print { display: none !important; }
                    
                    .print-container { 
                        box-shadow: none !important; 
                        margin: 0 !important; 
                        padding: 0 !important; 
                        width: 100% !important;
                        max-width: 100% !important;
                        border: none !important;
                        page-break-inside: avoid !important;
                    }

                    .printable-header, .printable-addresses, .printable-table, .printable-totals, .printable-footer {
                        page-break-inside: avoid !important;
                        break-inside: avoid !important;
                    }

                    .printable-header {
                        padding-bottom: 8px !important;
                        margin-bottom: 8px !important;
                        gap: 10px !important;
                    }

                    .printable-addresses {
                        margin-bottom: 10px !important;
                        gap: 10px !important;
                    }

                    .printable-table {
                        margin-bottom: 10px !important;
                    }

                    .printable-table table th {
                        padding-top: 4px !important;
                        padding-bottom: 4px !important;
                        padding-left: 6px !important;
                        padding-right: 6px !important;
                    }

                    .printable-table table td {
                        padding-top: 5px !important;
                        padding-bottom: 5px !important;
                        padding-left: 6px !important;
                        padding-right: 6px !important;
                    }

                    .printable-totals {
                        padding-top: 8px !important;
                        gap: 10px !important;
                    }

                    .printable-footer {
                        margin-top: 10px !important;
                        padding-top: 8px !important;
                    }
                }

                @media print and (orientation: landscape) {
                    @page {
                        margin: 5mm !important;
                    }

                    body {
                        zoom: 0.65;
                        font-size: 10px !important;
                    }

                    .printable-header {
                        padding-bottom: 6px !important;
                        margin-bottom: 6px !important;
                    }

                    .printable-footer .h-14 {
                        height: 32px !important;
                    }
                }
            `}</style>
        </div>
    );
};

export default InvoicePage;
