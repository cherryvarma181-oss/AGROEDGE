import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../services/auth';
import { ArrowLeft, Printer, ShieldCheck } from 'lucide-react';
import logo from '../assets/vaman-logo.jpg';

const CreditNotePage = () => {
    const { orderId } = useParams();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    useEffect(() => {
        const fetchOrder = async () => {
            try {
                const response = await api.get(`/orders/${orderId}`);
                if (!response.data.credit_note_amount) {
                    setError('No Credit Note exists for this order.');
                } else {
                    setOrder(response.data);
                }
            } catch (err) {
                console.error(err);
                setError('Failed to load credit note details.');
            } finally {
                setLoading(false);
            }
        };
        fetchOrder();
    }, [orderId]);

    if (loading) return <div className="flex h-screen items-center justify-center font-medium text-slate-500 bg-slate-50">Loading Credit Note...</div>;
    if (error) return <div className="flex h-screen items-center justify-center font-semibold text-red-500 bg-slate-50">{error}</div>;
    if (!order) return <div className="flex h-screen items-center justify-center font-medium text-slate-500 bg-slate-50">Credit note not found.</div>;

    const refundAmount = Number(order.credit_note_amount || 0);

    const handlePrint = () => {
        const originalTitle = document.title;
        document.title = `vaman_credit_note_${order.credit_note_id}`;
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
                    <ShieldCheck size={14} className="text-red-700" />
                    <span>Verified Refund Document</span>
                </div>
                <button
                    onClick={handlePrint}
                    className="bg-[#0b522e] hover:bg-[#084023] text-white font-medium text-sm py-2 px-4.5 rounded-lg shadow-sm hover:shadow transition-all duration-150 flex items-center gap-2"
                >
                    <Printer size={16} />
                    Print / Save PDF
                </button>
            </div>

            {/* Printable Container */}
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
                        <p className="text-xs text-red-500 font-bold tracking-wider uppercase mb-8">Accounting Adjustment</p>
                        <h1 className="text-5xl font-semibold text-slate-900 tracking-tight mb-2">Credit Note</h1>
                        <p className="text-slate-500 text-base">#{order.credit_note_id}</p>
                    </div>
                    
                    <div className="text-right text-xs text-slate-500 space-y-1.5 mt-2">
                        <p className="font-semibold text-slate-900 text-lg">Vaman Platform Services</p>
                        <p>GSTIN: 36ABCDE1234F1Z5</p>
                        <p>Hyderabad, Telangana, India</p>
                        <p>support@vaman.com</p>
                    </div>
                </div>

                {/* Stripe-style Meta grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16 printable-addresses">
                    <div>
                        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Issued To</h3>
                        <p className="font-medium text-slate-900 text-sm mb-1">{order.buyer_full_name || order.buyer_username || 'Registered Buyer'}</p>
                        <div className="text-[11px] text-slate-500 space-y-0.5">
                            <p>{order.delivery_address || 'Address Not Specified'}</p>
                            {order.buyer_state && <p>{order.buyer_state} {order.delivery_pincode || ''}</p>}
                        </div>
                    </div>
                    
                    <div>
                        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Reference</h3>
                        <p className="font-medium text-slate-900 text-sm mb-1">Original Invoice</p>
                        <div className="text-[11px] text-slate-500 space-y-0.5">
                            <p className="text-slate-700 font-medium">#{order.id.split('-')[0].toUpperCase()}</p>
                            <p>Date: {new Date(order.created_at).toLocaleDateString('en-US')}</p>
                        </div>
                    </div>

                    <div className="flex flex-col justify-between items-end text-right">
                        <div>
                            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Date of Issue</h3>
                            <p className="font-medium text-slate-900 text-sm">{new Date(order.credit_note_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                        </div>
                        <div className="flex flex-col items-end">
                            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Total Credit</h3>
                            <p className="text-2xl font-semibold text-red-600 tracking-tight">-₹{refundAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
                        </div>
                    </div>
                </div>

                {/* Stripe-style Table */}
                <div className="mb-8 printable-table">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-y border-slate-200 bg-slate-50/50">
                                <th className="py-3 px-4 text-xs font-semibold text-slate-500 w-3/4">Reason for Credit</th>
                                <th className="py-3 px-4 text-xs font-semibold text-slate-500 text-right">Amount Refunded</th>
                            </tr>
                        </thead>
                        <tbody className="text-sm text-slate-700 divide-y divide-slate-100">
                            <tr>
                                <td className="py-4 px-4">
                                    <p className="font-medium text-slate-900 mb-1">Dispute Resolution Refund</p>
                                    <p className="text-xs text-slate-500">"{order.credit_note_reason}"</p>
                                </td>
                                <td className="py-4 px-4 text-right font-medium text-red-600">-₹{refundAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                {/* Stripe-style Totals */}
                <div className="flex justify-end mb-16 printable-totals">
                    <div className="w-80">
                        <div className="flex justify-between items-center py-4 border-b border-slate-200">
                            <span className="text-base font-semibold text-slate-900">Total Credit</span>
                            <span className="text-xl font-semibold text-red-600 tracking-tight">-₹{refundAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                        </div>
                    </div>
                </div>

                {/* Stripe-style Footer */}
                <div className="pt-8 border-t border-slate-200 text-xs text-slate-400 leading-relaxed printable-footer">
                    <p className="font-semibold text-slate-500 mb-1">Vaman Escrow Payment Platform</p>
                    <p>This document verifies that the above amount has been credited back to the buyer's wallet.</p>
                    <p className="mt-2">This is a computer-generated credit note. No signature is required. Questions? Contact support@vaman.com</p>
                </div>
            </div>

            {/* Premium Print Specific Engine Stylesheet */}
            <style jsx="true">{`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
                
                .invoice-global-font {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif !important;
                }
                
                @media print {
                    @page { margin: 5mm !important; }
                    html, body { height: 100vh; margin: 0 !important; padding: 0 !important; overflow: hidden !important; }
                    body { background-color: white !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; zoom: 0.75; }
                    .no-print { display: none !important; }
                    .print-container { box-shadow: none !important; margin: 0 !important; padding: 0 !important; width: 100% !important; max-width: 100% !important; border: none !important; }
                }
            `}</style>
        </div>
    );
};

export default CreditNotePage;
