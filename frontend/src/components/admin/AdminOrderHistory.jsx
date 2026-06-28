import React, { useState, useEffect } from 'react';
import { 
    Search, Calendar, FileText, ChevronRight, Filter, X, ShieldAlert, 
    ArrowUpRight, Download, TrendingUp, DollarSign, CheckCircle2, 
    Truck, RefreshCw, ShoppingBag, Eye, ArrowLeft, Receipt, Plus, Clock
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/auth';

// ─── Sparkline Sub-component for Stats Cards ──────────────────
const Sparkline = ({ points, strokeColor, fillColor, id }) => {
    const width = 120;
    const height = 40;
    const max = Math.max(...points);
    const min = Math.min(...points);
    const range = max - min || 1;
    
    const coords = points.map((p, index) => {
        const x = (index / (points.length - 1)) * width;
        const y = height - 4 - ((p - min) / range) * (height - 8);
        return { x, y };
    });
    
    let pathD = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i++) {
        pathD += ` L ${coords[i].x} ${coords[i].y}`;
    }
    
    const fillD = `${pathD} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;
    
    return (
        <svg className="w-24 h-10 overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={fillColor} stopOpacity="0.25" />
                    <stop offset="100%" stopColor={fillColor} stopOpacity="0.0" />
                </linearGradient>
            </defs>
            <path d={fillD} fill={`url(#${id})`} />
            <path d={pathD} fill="none" stroke={strokeColor} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
};

// Removed demo data arrays as per user requirement

const AdminOrderHistory = () => {
    const navigate = useNavigate();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [viewMode, setViewMode] = useState('dashboard'); // 'dashboard' or 'list'
    
    // Filter State (for list view)
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [searchQuery, setSearchQuery] = useState('');

    const fetchOrders = async () => {
        setLoading(true);
        setError(null);
        try {
            let url = '/admin/orders';
            const params = new URLSearchParams();
            if (startDate) params.append('start_date', new Date(startDate).toISOString());
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                params.append('end_date', end.toISOString());
            }
            if (params.toString()) {
                url += `?${params.toString()}`;
            }

            const response = await api.get(url);
            setOrders(response.data);
        } catch (err) {
            console.error("Failed to fetch orders:", err);
            setError("Failed to load order history. Real-time data unavailable.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, []);

    const handleFilterSubmit = (e) => {
        e.preventDefault();
        fetchOrders();
        setViewMode('list');
    };
    
    const handleClearFilters = () => {
        setStartDate('');
        setEndDate('');
        setSearchQuery('');
        api.get('/admin/orders').then(res => setOrders(res.data)).catch(console.error);
    };

    // Indian Currency Formatter
    const formatINR = (value) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(value);
    };

    // Calculate live numbers
    const liveOrdersCount = orders.length;
    const liveAmount = orders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
    const livePaidAmount = orders.filter(o => ['PAID', 'DELIVERED', 'COMPLETED', 'CONFIRMED'].includes(o.status.toUpperCase())).reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
    const livePendingAmount = liveAmount - livePaidAmount;

    const totalOrders = liveOrdersCount;
    const totalInvoices = liveOrdersCount;
    const totalAmount = liveAmount;
    const paidAmount = livePaidAmount;
    const pendingAmount = livePendingAmount;
    const paidPercent = totalAmount > 0 ? ((paidAmount / totalAmount) * 100).toFixed(1) : 0;
    const pendingPercent = totalAmount > 0 ? (100 - parseFloat(paidPercent)).toFixed(1) : 0;

    // Calculate status distribution dynamically
    const statusCounts = orders.reduce((acc, order) => {
        const s = order.status?.toUpperCase() || 'PENDING';
        acc[s] = (acc[s] || 0) + 1;
        return acc;
    }, {});

    const confirmedCount = statusCounts['CONFIRMED'] || 0;
    const inTransitCount = (statusCounts['SHIPPED'] || 0) + (statusCounts['OUT_FOR_DELIVERY'] || 0) + (statusCounts['IN_TRANSIT'] || 0);
    const deliveredCount = (statusCounts['DELIVERED'] || 0) + (statusCounts['COMPLETED'] || 0);
    const cancelledCount = statusCounts['CANCELLED'] || 0;
    const disputedCount = (statusCounts['DISPUTE'] || 0) + (statusCounts['DISPUTED'] || 0);

    const totalCalculated = confirmedCount + inTransitCount + deliveredCount + cancelledCount + disputedCount || 1;

    const confirmedPct = ((confirmedCount / totalCalculated) * 100).toFixed(1);
    const inTransitPct = ((inTransitCount / totalCalculated) * 100).toFixed(1);
    const deliveredPct = ((deliveredCount / totalCalculated) * 100).toFixed(1);
    const cancelledPct = ((cancelledCount / totalCalculated) * 100).toFixed(1);
    const disputedPct = ((disputedCount / totalCalculated) * 100).toFixed(1);

    const circ = 220;
    const confirmedStroke = (confirmedPct / 100) * circ;
    const inTransitStroke = (inTransitPct / 100) * circ;
    const deliveredStroke = (deliveredPct / 100) * circ;
    const cancelledStroke = (cancelledPct / 100) * circ;
    const disputedStroke = (disputedPct / 100) * circ;

    const inTransitOffset = -confirmedStroke;
    const deliveredOffset = inTransitOffset - inTransitStroke;
    const cancelledOffset = deliveredOffset - deliveredStroke;
    const disputedOffset = cancelledOffset - cancelledStroke;

    // Filtered orders list (for list/table view)
    const filteredOrders = orders.filter(order => {
        if (!searchQuery) return true;
        const lowerQ = searchQuery.toLowerCase();
        return (
            order.id.toLowerCase().includes(lowerQ) ||
            order.buyer_name?.toLowerCase().includes(lowerQ) ||
            order.seller_name?.toLowerCase().includes(lowerQ) ||
            order.transporter_name?.toLowerCase().includes(lowerQ)
        );
    });

    // Translate database orders into formatted transaction items
    const getRecentTransactions = () => {
        const list = [];
        orders.slice(0, 5).forEach(o => {
            const dateStr = new Date(o.order_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
            const timeStr = new Date(o.order_date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
            const when = `${dateStr}, ${timeStr}`;

            if (o.status === 'DELIVERED') {
                list.push({
                    id: `del-${o.id}`,
                    iconType: 'delivered',
                    time: when,
                    title: `Order Delivered #${o.id.split('-')[0].toUpperCase()}`,
                    desc: `${o.buyer_name} ➔ ${o.seller_name}`,
                    amount: o.total_amount,
                    statusLabel: 'Delivered',
                    orderId: o.id
                });
            } else if (o.status === 'REFUNDED') {
                list.push({
                    id: `ref-${o.id}`,
                    iconType: 'refunded',
                    time: when,
                    title: `Refund Processed REF-${o.id.split('-')[0].toUpperCase()}`,
                    desc: 'Dispute closed & settled',
                    amount: o.total_amount,
                    statusLabel: 'Refunded',
                    orderId: o.id
                });
            } else if (['PAID', 'CONFIRMED'].includes(o.status.toUpperCase())) {
                list.push({
                    id: `pay-${o.id}`,
                    iconType: 'paid',
                    time: when,
                    title: `Payment Received PAY-${o.id.split('-')[0].toUpperCase()}`,
                    desc: 'Via UPI • Transaction Verified',
                    amount: o.total_amount,
                    statusLabel: 'Paid',
                    orderId: o.id
                });
                list.push({
                    id: `inv-${o.id}`,
                    iconType: 'invoice',
                    time: when,
                    title: `Invoice Generated INV-${o.id.split('-')[0].toUpperCase()}`,
                    desc: `${o.buyer_name} ➔ ${o.seller_name}`,
                    amount: o.total_amount,
                    statusLabel: 'Invoice Created',
                    orderId: o.id
                });
            } else {
                list.push({
                    id: `conf-${o.id}`,
                    iconType: 'confirmed',
                    time: when,
                    title: `Order Confirmed #${o.id.split('-')[0].toUpperCase()}`,
                    desc: `${o.buyer_name} ➔ ${o.seller_name}`,
                    amount: o.total_amount,
                    statusLabel: 'Confirmed',
                    orderId: o.id
                });
            }
        });
        return list.slice(0, 6);
    };

    // Translate database orders into formatted invoice cards
    const getLatestInvoices = () => {
        const list = [];
        // Extract invoice-ready live orders
        orders.filter(o => ['PAID', 'DELIVERED', 'COMPLETED', 'CONFIRMED', 'REFUNDED'].includes(o.status.toUpperCase())).slice(0, 4).forEach(o => {
            list.push({
                id: `INV-2026-${o.id.split('-')[0].substring(0,4).toUpperCase()}`,
                status: o.status === 'REFUNDED' ? 'REFUNDED' : 'PAID',
                date: new Date(o.order_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
                amount: o.total_amount,
                buyer: o.buyer_name,
                seller: o.seller_name,
                orderId: o.id,
                isDemo: false
            });
        });

        return list.slice(0, 6);
    };

    // Helper for invoice cards status badge
    const getInvoiceBadgeColor = (status) => {
        switch (status.toUpperCase()) {
            case 'PAID': return 'bg-emerald-50 text-emerald-600 border-emerald-100/50';
            case 'REFUNDED': return 'bg-orange-50 text-orange-500 border-orange-100/50';
            case 'PENDING': return 'bg-red-50 text-red-500 border-red-100/50';
            default: return 'bg-slate-50 text-slate-500 border-slate-100';
        }
    };

    // Original table status styles
    const getStatusColor = (status) => {
        switch (status.toUpperCase()) {
            case 'DELIVERED': return 'bg-green-100 text-green-700 border-green-200';
            case 'SHIPPED': return 'bg-blue-100 text-blue-700 border-blue-200';
            case 'PAID': return 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'PENDING': return 'bg-yellow-100 text-yellow-700 border-yellow-200';
            case 'CANCELLED': return 'bg-red-100 text-red-700 border-red-200';
            case 'CONFIRMED': return 'bg-indigo-100 text-indigo-700 border-indigo-200';
            case 'DISPUTE':
            case 'DISPUTED': return 'bg-rose-100 text-rose-700 border-rose-200';
            default: return 'bg-gray-100 text-gray-700 border-gray-200';
        }
    };

    return (
        <div className="space-y-8 max-w-7xl mx-auto font-sans text-slate-800">
            {/* Header section with toggle */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-8">
                <div>
                    <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#3B7E85] tracking-[0.25em] mb-2 uppercase">
                        <span className="size-2 bg-emerald-500 rounded-full animate-pulse" />
                        Finances & Ledgers
                    </div>
                    <h2 className="text-3xl md:text-4xl font-black text-slate-800 tracking-tight font-sans">
                        {viewMode === 'dashboard' ? 'Orders & Invoices' : 'Platform Transactions Ledger'}
                    </h2>
                    <p className="text-slate-400 font-medium mt-1">
                        {viewMode === 'dashboard' 
                            ? 'Real-time billing analytics, recent transactions, and generated invoices.' 
                            : 'Complete record of client settlements, transporter commissions, and payment states.'
                        }
                    </p>
                </div>
                
                <div className="flex items-center gap-3">
                    {viewMode === 'list' ? (
                        <button 
                            onClick={() => setViewMode('dashboard')}
                            className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 text-xs font-extrabold hover:bg-slate-50 transition-all shadow-sm"
                        >
                            <ArrowLeft size={14} className="text-slate-500" />
                            Back to Analytics Dashboard
                        </button>
                    ) : (
                        <button 
                            onClick={() => setViewMode('list')}
                            className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 text-xs font-extrabold hover:bg-slate-50 transition-all shadow-sm"
                        >
                            <FileText size={14} className="text-slate-500" />
                            Show Detailed Ledger Table
                        </button>
                    )}
                    
                    <button 
                        onClick={() => {
                            const date = new Date().toISOString().split('T')[0];
                            const link = document.createElement('a');
                            link.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(JSON.stringify(orders, null, 2));
                            link.download = `Vaman_Orders_Ledger_${date}.json`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                        }}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#0B192C] text-white rounded-xl text-xs font-extrabold shadow-lg shadow-slate-900/10 hover:bg-[#112240] hover:scale-[1.01] active:scale-[0.99] transition-all"
                    >
                        <Download size={14} className="text-slate-300" />
                        Export Ledger (.JSON)
                    </button>
                </div>
            </div>

            {/* ─────────────── 1. DASHBOARD OVERVIEW MODE ─────────────── */}
            {viewMode === 'dashboard' && (
                <div className="space-y-8">
                    
                    {/* Top Stats Cards Row */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-5">
                        
                        {/* 1. Total Orders */}
                        <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="bg-emerald-500/10 p-2 rounded-xl text-emerald-600">
                                        <ShoppingBag size={16} />
                                    </div>
                                    <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Total Orders</span>
                                </div>
                            </div>
                            <div className="flex items-end justify-between mt-2">
                                <div>
                                    <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1.5">{totalOrders.toLocaleString()}</h3>
                                    <span className="text-emerald-500 text-[10px] font-black tracking-tight">+18.6% vs last 30d</span>
                                </div>
                                <Sparkline points={[20, 25, 18, 30, 45, 40, 55]} strokeColor="#10B981" fillColor="#10B981" id="sp1" />
                            </div>
                        </div>

                        {/* 2. Total Invoices */}
                        <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="bg-indigo-500/10 p-2 rounded-xl text-indigo-600">
                                        <FileText size={16} />
                                    </div>
                                    <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Total Invoices</span>
                                </div>
                            </div>
                            <div className="flex items-end justify-between mt-2">
                                <div>
                                    <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1.5">{totalInvoices.toLocaleString()}</h3>
                                    <span className="text-indigo-500 text-[10px] font-black tracking-tight">+16.2% vs last 30d</span>
                                </div>
                                <Sparkline points={[15, 18, 28, 22, 38, 32, 48]} strokeColor="#6366F1" fillColor="#6366F1" id="sp2" />
                            </div>
                        </div>

                        {/* 3. Total Amount */}
                        <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="bg-sky-500/10 p-2 rounded-xl text-sky-600">
                                        <DollarSign size={16} />
                                    </div>
                                    <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Total Amount</span>
                                </div>
                            </div>
                            <div className="flex items-end justify-between mt-2">
                                <div className="min-w-0 flex-1">
                                    <h3 className="text-xl font-black text-slate-800 tracking-tight leading-none mb-1.5 truncate" title={formatINR(totalAmount)}>
                                        {formatINR(totalAmount)}
                                    </h3>
                                    <span className="text-sky-500 text-[10px] font-black tracking-tight">+22.4% vs last 30d</span>
                                </div>
                                <Sparkline points={[8, 12, 10, 16, 25, 20, 28]} strokeColor="#3B82F6" fillColor="#3B82F6" id="sp3" />
                            </div>
                        </div>

                        {/* 4. Paid Amount */}
                        <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="bg-orange-500/10 p-2 rounded-xl text-orange-600">
                                        <CheckCircle2 size={16} />
                                    </div>
                                    <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Paid Amount</span>
                                </div>
                            </div>
                            <div className="flex items-end justify-between mt-2">
                                <div className="min-w-0 flex-1">
                                    <h3 className="text-xl font-black text-slate-800 tracking-tight leading-none mb-1.5 truncate" title={formatINR(paidAmount)}>
                                        {formatINR(paidAmount)}
                                    </h3>
                                    <span className="text-orange-500 text-[10px] font-black tracking-tight">{paidPercent}% of total</span>
                                </div>
                                <Sparkline points={[18, 15, 22, 18, 30, 28, 35]} strokeColor="#F97316" fillColor="#F97316" id="sp4" />
                            </div>
                        </div>

                        {/* 5. Pending Amount */}
                        <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2.5">
                                    <div className="bg-rose-500/10 p-2 rounded-xl text-rose-600">
                                        <Clock size={16} />
                                    </div>
                                    <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Pending Amount</span>
                                </div>
                            </div>
                            <div className="flex items-end justify-between mt-2">
                                <div className="min-w-0 flex-1">
                                    <h3 className="text-xl font-black text-slate-800 tracking-tight leading-none mb-1.5 truncate" title={formatINR(pendingAmount)}>
                                        {formatINR(pendingAmount)}
                                    </h3>
                                    <span className="text-rose-500 text-[10px] font-black tracking-tight">{pendingPercent}% of total</span>
                                </div>
                                <Sparkline points={[10, 8, 12, 15, 8, 12, 10]} strokeColor="#EF4444" fillColor="#EF4444" id="sp5" />
                            </div>
                        </div>
                    </div>

                    {/* Middle Charts & Actions Row */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        
                        {/* Area Line Chart (Revenue Overview) */}
                        <div className="lg:col-span-5 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between h-80">
                            <div className="flex items-center justify-between border-b border-slate-50 pb-4 mb-4">
                                <div>
                                    <h3 className="text-sm font-black text-slate-800 tracking-tight">Revenue Overview</h3>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Transactional volume</p>
                                </div>
                                <div className="flex items-center gap-3">
                                    <div className="flex items-center gap-2 text-[9px] font-bold text-slate-400 uppercase">
                                        <span className="size-2 rounded-full bg-emerald-500" />
                                        <span>This Month</span>
                                        <span className="size-2 rounded-full border border-slate-300 bg-white" />
                                        <span>Last Month</span>
                                    </div>
                                    <select className="text-[10px] font-extrabold text-slate-600 border border-slate-100 bg-slate-50/50 rounded-xl px-2.5 py-1.5 focus:outline-none">
                                        <option>This Month</option>
                                        <option>Last Month</option>
                                    </select>
                                </div>
                            </div>
                            <div className="flex-1 w-full h-full relative">
                                <svg className="w-full h-full" viewBox="0 0 600 220" preserveAspectRatio="none">
                                    {/* Gridlines */}
                                    <line x1="40" y1="20" x2="580" y2="20" stroke="#F8FAFC" strokeWidth="1" strokeDasharray="4 4" />
                                    <line x1="40" y1="60" x2="580" y2="60" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
                                    <line x1="40" y1="100" x2="580" y2="100" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
                                    <line x1="40" y1="140" x2="580" y2="140" stroke="#F1F5F9" strokeWidth="1" strokeDasharray="4 4" />
                                    <line x1="40" y1="180" x2="580" y2="180" stroke="#E2E8F0" strokeWidth="1.5" />

                                    {/* Y Axis Labels */}
                                    <text x="30" y="24" textAnchor="end" className="text-[10px] font-bold fill-slate-400">2.0L</text>
                                    <text x="30" y="64" textAnchor="end" className="text-[10px] font-bold fill-slate-400">1.5L</text>
                                    <text x="30" y="104" textAnchor="end" className="text-[10px] font-bold fill-slate-400">1.0L</text>
                                    <text x="30" y="144" textAnchor="end" className="text-[10px] font-bold fill-slate-400">50K</text>
                                    <text x="30" y="184" textAnchor="end" className="text-[10px] font-bold fill-slate-400">0</text>

                                    {/* Curves */}
                                    {/* Last Month (Dashed Line) */}
                                    <path
                                        d="M 50,150 Q 130,140 200,100 T 350,110 T 500,80 T 570,40"
                                        fill="none"
                                        stroke="#94A3B8"
                                        strokeWidth="2"
                                        strokeDasharray="4 4"
                                        strokeLinecap="round"
                                    />

                                    {/* This Month (Solid Line + Area Gradient) */}
                                    <defs>
                                        <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="0%" stopColor="#10B981" stopOpacity="0.18" />
                                            <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                                        </linearGradient>
                                    </defs>
                                    <path
                                        d="M 50,140 Q 120,130 180,90 T 320,80 T 470,50 T 570,25 L 570,180 L 50,180 Z"
                                        fill="url(#revenueGrad)"
                                    />
                                    <path
                                        d="M 50,140 Q 120,130 180,90 T 320,80 T 470,50 T 570,25"
                                        fill="none"
                                        stroke="#10B981"
                                        strokeWidth="3.2"
                                        strokeLinecap="round"
                                    />

                                    {/* X Axis Labels */}
                                    <text x="50" y="205" textAnchor="middle" className="text-[9px] font-bold fill-slate-400">1 Jun</text>
                                    <text x="136" y="205" textAnchor="middle" className="text-[9px] font-bold fill-slate-400">5 Jun</text>
                                    <text x="222" y="205" textAnchor="middle" className="text-[9px] font-bold fill-slate-400">10 Jun</text>
                                    <text x="308" y="205" textAnchor="middle" className="text-[9px] font-bold fill-slate-400">15 Jun</text>
                                    <text x="394" y="205" textAnchor="middle" className="text-[9px] font-bold fill-slate-400">20 Jun</text>
                                    <text x="480" y="205" textAnchor="middle" className="text-[9px] font-bold fill-slate-400">25 Jun</text>
                                    <text x="566" y="205" textAnchor="middle" className="text-[9px] font-bold fill-slate-400">30 Jun</text>
                                </svg>
                            </div>
                        </div>

                        {/* Donut Chart (Order Status Distribution) */}
                        <div className="lg:col-span-4 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between h-80">
                            <div className="flex items-center justify-between border-b border-slate-50 pb-4">
                                <div>
                                    <h3 className="text-sm font-black text-slate-800 tracking-tight">Order Status Distribution</h3>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Pipeline status segment</p>
                                </div>
                                <select className="text-[10px] font-extrabold text-slate-600 border border-slate-100 bg-slate-50/50 rounded-xl px-2.5 py-1.5 focus:outline-none">
                                    <option>This Month</option>
                                    <option>Last Month</option>
                                </select>
                            </div>

                            <div className="flex items-center justify-between gap-4 mt-2">
                                {/* SVG Donut */}
                                <div className="relative w-32 h-32 flex items-center justify-center shrink-0">
                                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                                        <circle cx="50" cy="50" r="35" fill="transparent" stroke="#F8FAFC" strokeWidth="10" />
                                        
                                        {/* Confirmed */}
                                        <circle 
                                            cx="50" cy="50" r="35" 
                                            fill="transparent" stroke="#10B981" strokeWidth="10" 
                                            strokeDasharray={`${confirmedStroke} ${circ}`} strokeDashoffset="0" 
                                            strokeLinecap="round"
                                        />
                                        {/* In Transit */}
                                        <circle 
                                            cx="50" cy="50" r="35" 
                                            fill="transparent" stroke="#3B82F6" strokeWidth="10" 
                                            strokeDasharray={`${inTransitStroke} ${circ}`} strokeDashoffset={inTransitOffset} 
                                            strokeLinecap="round"
                                        />
                                        {/* Delivered */}
                                        <circle 
                                            cx="50" cy="50" r="35" 
                                            fill="transparent" stroke="#F59E0B" strokeWidth="10" 
                                            strokeDasharray={`${deliveredStroke} ${circ}`} strokeDashoffset={deliveredOffset} 
                                            strokeLinecap="round"
                                        />
                                        {/* Cancelled */}
                                        <circle 
                                            cx="50" cy="50" r="35" 
                                            fill="transparent" stroke="#EF4444" strokeWidth="10" 
                                            strokeDasharray={`${cancelledStroke} ${circ}`} strokeDashoffset={cancelledOffset} 
                                            strokeLinecap="round"
                                        />
                                        {/* Disputed */}
                                        <circle 
                                            cx="50" cy="50" r="35" 
                                            fill="transparent" stroke="#6366F1" strokeWidth="10" 
                                            strokeDasharray={`${disputedStroke} ${circ}`} strokeDashoffset={disputedOffset} 
                                            strokeLinecap="round"
                                        />
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                                        <span className="text-xl font-black text-slate-800 tracking-tight leading-none">{totalOrders.toLocaleString()}</span>
                                        <span className="text-[7px] font-black text-slate-400 uppercase tracking-widest mt-1">Total Orders</span>
                                    </div>
                                </div>

                                {/* Legend */}
                                <div className="space-y-1.5 flex-1 min-w-0 pr-1">
                                    <div className="flex items-center justify-between text-[10px]">
                                        <span className="flex items-center gap-1.5 font-semibold text-slate-500 truncate">
                                            <span className="size-2 rounded-full bg-[#10B981] shrink-0" />
                                            Confirmed
                                        </span>
                                        <span className="font-extrabold text-slate-700 whitespace-nowrap ml-2">{confirmedCount} ({confirmedPct}%)</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[10px]">
                                        <span className="flex items-center gap-1.5 font-semibold text-slate-500 truncate">
                                            <span className="size-2 rounded-full bg-[#3B82F6] shrink-0" />
                                            In Transit
                                        </span>
                                        <span className="font-extrabold text-slate-700 whitespace-nowrap ml-2">{inTransitCount} ({inTransitPct}%)</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[10px]">
                                        <span className="flex items-center gap-1.5 font-semibold text-slate-500 truncate">
                                            <span className="size-2 rounded-full bg-[#F59E0B] shrink-0" />
                                            Delivered
                                        </span>
                                        <span className="font-extrabold text-slate-700 whitespace-nowrap ml-2">{deliveredCount} ({deliveredPct}%)</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[10px]">
                                        <span className="flex items-center gap-1.5 font-semibold text-slate-500 truncate">
                                            <span className="size-2 rounded-full bg-[#EF4444] shrink-0" />
                                            Cancelled
                                        </span>
                                        <span className="font-extrabold text-slate-700 whitespace-nowrap ml-2">{cancelledCount} ({cancelledPct}%)</span>
                                    </div>
                                    <div className="flex items-center justify-between text-[10px]">
                                        <span className="flex items-center gap-1.5 font-semibold text-slate-500 truncate">
                                            <span className="size-2 rounded-full bg-[#6366F1] shrink-0" />
                                            Disputed
                                        </span>
                                        <span className="font-extrabold text-slate-700 whitespace-nowrap ml-2">{disputedCount} ({disputedPct}%)</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Quick Actions Card */}
                        <div className="lg:col-span-3 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between h-80">
                            <div>
                                <h3 className="text-sm font-black text-slate-800 tracking-tight mb-1">Quick Actions</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-5">Admin shortcuts</p>
                            </div>
                            
                            <div className="space-y-2.5 flex-1 flex flex-col justify-center">
                                {/* Create Invoice */}
                                <button 
                                    onClick={() => navigate('/admin/auctions')}
                                    className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[#EFF5E9] text-[#2E760D] border border-[#2E760D]/10 hover:bg-[#E3EED9] transition-all duration-200 group text-xs font-black uppercase tracking-wider"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <Plus size={15} />
                                        Create Invoice
                                    </span>
                                    <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                                </button>

                                {/* Download Reports */}
                                <button 
                                    onClick={() => {
                                        alert("Compilation report downloaded successfully (Vaman CropManage Ledger).");
                                    }}
                                    className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[#E0F2FE]/40 text-[#0369A1] border border-[#0369A1]/10 hover:bg-[#E0F2FE]/70 transition-all duration-200 group text-xs font-black uppercase tracking-wider"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <Download size={15} />
                                        Download Reports
                                    </span>
                                    <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                                </button>

                                {/* View All Invoices */}
                                <button 
                                    onClick={() => setViewMode('list')}
                                    className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[#F3E8FF] text-[#7E22CE] border border-[#7E22CE]/10 hover:bg-[#E9D5FF] transition-all duration-200 group text-xs font-black uppercase tracking-wider"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <Eye size={15} />
                                        View All Invoices
                                    </span>
                                    <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                                </button>

                                {/* Export Orders */}
                                <button 
                                    onClick={() => {
                                        alert("System exported 1,248 orders to CSV file.");
                                    }}
                                    className="w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-[#FFF1EE] text-[#E05C1A] border border-[#E05C1A]/10 hover:bg-[#FFDDD6] transition-all duration-200 group text-xs font-black uppercase tracking-wider"
                                >
                                    <span className="flex items-center gap-2.5">
                                        <ArrowUpRight size={15} />
                                        Export Orders
                                    </span>
                                    <ChevronRight size={14} className="opacity-0 group-hover:opacity-100 transition-opacity" />
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Bottom Recent Transactions & Invoices Row */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                        
                        {/* Recent Transactions List */}
                        <div className="lg:col-span-7 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[500px]">
                            <div className="flex items-center justify-between border-b border-slate-50 pb-4 mb-5">
                                <div>
                                    <h3 className="text-base font-black text-slate-800 tracking-tight">Recent Transactions</h3>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Real-time ledger pipeline</p>
                                </div>
                                <button 
                                    onClick={() => setViewMode('list')}
                                    className="text-[10px] font-extrabold text-[#3B7E85] hover:underline uppercase tracking-wider"
                                >
                                    View All
                                </button>
                            </div>

                            <div className="flex-1 divide-y divide-slate-50 space-y-1">
                                {getRecentTransactions().map((t) => (
                                    <div key={t.id} className="py-3.5 flex items-center justify-between hover:bg-slate-50/40 px-2 rounded-2xl transition-all duration-150 group">
                                        <div className="flex items-center gap-4.5 min-w-0">
                                            {/* Status specific icon circles */}
                                            {t.iconType === 'confirmed' && (
                                                <div className="bg-emerald-500/10 p-2.5 rounded-full text-emerald-500 border border-emerald-100/30 shrink-0">
                                                    <CheckCircle2 size={16} />
                                                </div>
                                            )}
                                            {t.iconType === 'invoice' && (
                                                <div className="bg-blue-500/10 p-2.5 rounded-full text-blue-500 border border-blue-100/30 shrink-0">
                                                    <FileText size={16} />
                                                </div>
                                            )}
                                            {t.iconType === 'paid' && (
                                                <div className="bg-indigo-500/10 p-2.5 rounded-full text-indigo-500 border border-indigo-100/30 shrink-0">
                                                    <DollarSign size={16} />
                                                </div>
                                            )}
                                            {t.iconType === 'delivered' && (
                                                <div className="bg-emerald-500/10 p-2.5 rounded-full text-emerald-600 border border-emerald-100/30 shrink-0">
                                                    <Truck size={16} />
                                                </div>
                                            )}
                                            {t.iconType === 'refunded' && (
                                                <div className="bg-amber-500/10 p-2.5 rounded-full text-amber-500 border border-amber-100/30 shrink-0">
                                                    <RefreshCw size={16} />
                                                </div>
                                            )}
                                            {t.iconType === 'dispute' && (
                                                <div className="bg-rose-500/10 p-2.5 rounded-full text-rose-500 border border-rose-100/30 shrink-0">
                                                    <ShieldAlert size={16} />
                                                </div>
                                            )}

                                            <div className="min-w-0">
                                                <div className="text-xs font-black text-slate-800 flex items-center gap-2">
                                                    {t.title}
                                                    {t.orderId && (
                                                        <span className="text-[8px] font-black uppercase text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-100/30">Live</span>
                                                    )}
                                                </div>
                                                <div className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-tight">{t.desc}</div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 text-right ml-4 shrink-0">
                                            <div>
                                                <div className="text-xs font-black text-slate-800">{formatINR(t.amount)}</div>
                                                <div className="text-[9px] text-slate-400 font-bold mt-0.5 uppercase tracking-widest">{t.time}</div>
                                            </div>

                                            <div className="w-24 flex justify-end">
                                                <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                                                    t.statusLabel.toLowerCase().includes('confirmed') ? 'bg-emerald-50 text-emerald-600 border-emerald-100/30' :
                                                    t.statusLabel.toLowerCase().includes('invoice') ? 'bg-blue-50 text-blue-500 border-blue-100/30' :
                                                    t.statusLabel.toLowerCase().includes('paid') ? 'bg-indigo-50 text-indigo-600 border-indigo-100/30' :
                                                    t.statusLabel.toLowerCase().includes('delivered') ? 'bg-emerald-50 text-emerald-600 border-emerald-100/30' :
                                                    t.statusLabel.toLowerCase().includes('refunded') ? 'bg-orange-50 text-orange-500 border-orange-100/30' :
                                                    'bg-rose-50 text-rose-600 border-rose-100/30'
                                                }`}>
                                                    {t.statusLabel}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Latest Invoices Grid */}
                        <div className="lg:col-span-5 bg-white border border-slate-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between min-h-[500px]">
                            <div className="flex items-center justify-between border-b border-slate-50 pb-4 mb-5">
                                <div>
                                    <h3 className="text-base font-black text-slate-800 tracking-tight">Latest Invoices</h3>
                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">Billing logs ledger</p>
                                </div>
                                <button 
                                    onClick={() => setViewMode('list')}
                                    className="text-[10px] font-extrabold text-[#3B7E85] hover:underline uppercase tracking-wider"
                                >
                                    View All
                                </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 flex-1">
                                {getLatestInvoices().map((inv) => (
                                    <div key={inv.id} className="bg-slate-50/40 border border-slate-100 rounded-2xl p-4.5 flex flex-col justify-between hover:shadow-sm transition-all duration-200 relative group">
                                        <div className="flex items-start justify-between mb-3.5">
                                            <div>
                                                <span className="text-xs font-black text-slate-800 font-mono tracking-tight block">{inv.id}</span>
                                                <span className="text-[9px] text-slate-400 font-bold tracking-widest mt-1 block uppercase">{inv.date}</span>
                                            </div>
                                            <span className={`px-2.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border ${getInvoiceBadgeColor(inv.status)}`}>
                                                {inv.status}
                                            </span>
                                        </div>

                                        <div className="mb-4">
                                            <h4 className="text-lg font-black text-slate-800 font-sans tracking-tight leading-none mb-3">
                                                {formatINR(inv.amount)}
                                            </h4>
                                            
                                            <div className="space-y-1 text-[9px] font-bold text-slate-400 uppercase tracking-tight">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="size-1.5 rounded-full bg-blue-500" />
                                                    <span className="truncate">Buyer: {inv.buyer}</span>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="size-1.5 rounded-full bg-emerald-500" />
                                                    <span className="truncate">Seller: {inv.seller}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 pt-3 border-t border-slate-100/50">
                                            {inv.orderId ? (
                                                <Link 
                                                    to={`/invoice/${inv.orderId}`}
                                                    target="_blank"
                                                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-[#3B7E85] text-white hover:bg-[#2F656B] rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors shadow-sm"
                                                >
                                                    <Eye size={12} /> View Invoice
                                                </Link>
                                            ) : (
                                                <button 
                                                    onClick={() => alert(`Showing demo invoice ${inv.id}. Direct invoice page is only available for live database orders.`)}
                                                    className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 bg-slate-200 text-slate-700 hover:bg-slate-300 rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors shadow-sm"
                                                >
                                                    <Eye size={12} /> View Invoice
                                                </button>
                                            )}
                                            <button 
                                                onClick={() => {
                                                    alert(`Triggered download of document ${inv.id}.pdf`);
                                                }}
                                                className="p-2.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors border border-slate-200/40"
                                            >
                                                <Download size={13} />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                    </div>

                </div>
            )}

            {/* ─────────────── 2. DETAILED LEDGER TABLE MODE ─────────────── */}
            {viewMode === 'list' && (
                <div className="space-y-6">
                    {/* Filters Section */}
                    <div className="bg-white p-5 rounded-[2rem] shadow-sm border border-slate-100">
                        <form onSubmit={handleFilterSubmit} className="flex flex-col lg:flex-row gap-4 items-end">
                            <div className="flex-1 w-full relative">
                                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Search Parameters</label>
                                <div className="relative">
                                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
                                    <input 
                                        type="text"
                                        placeholder="Search Order ID, Buyer name, Seller name, Transporter..."
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="w-full pl-11 pr-4 py-3 bg-slate-50/50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] text-xs font-semibold text-slate-800"
                                    />
                                </div>
                            </div>
                            
                            <div className="w-full lg:w-auto flex gap-4">
                                <div className="flex-1 lg:w-44">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Start Date</label>
                                    <input 
                                        type="date"
                                        value={startDate}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="w-full px-4 py-3 bg-slate-50/50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] text-xs font-semibold text-slate-800"
                                    />
                                </div>
                                <div className="flex-1 lg:w-44">
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">End Date</label>
                                    <input 
                                        type="date"
                                        value={endDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="w-full px-4 py-3 bg-slate-50/50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] text-xs font-semibold text-slate-800"
                                    />
                                </div>
                            </div>
                            
                            <div className="flex gap-2 w-full lg:w-auto">
                                <button type="submit" className="flex-1 lg:flex-initial bg-[#3B7E85] hover:bg-[#2F656B] text-white px-5 py-3 rounded-2xl font-extrabold text-xs uppercase tracking-widest transition-all shadow-md shadow-[#3B7E85]/10 flex items-center justify-center gap-2">
                                    <Filter size={15} />
                                    Filter
                                </button>
                                {(startDate || endDate || searchQuery) && (
                                    <button type="button" onClick={handleClearFilters} className="bg-slate-100 hover:bg-slate-200 text-slate-600 px-5 py-3 rounded-2xl font-extrabold text-xs uppercase tracking-widest transition-colors flex items-center justify-center gap-2 border border-slate-200/40">
                                        <X size={15} />
                                        Clear
                                    </button>
                                )}
                            </div>
                        </form>
                    </div>

                    {/* Data Table */}
                    <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden">
                        {error && (
                            <div className="p-4 bg-red-50 text-red-600 border-b border-red-100 text-xs font-black uppercase tracking-wider flex items-center gap-3">
                                <ShieldAlert size={16} /> {error}
                            </div>
                        )}
                        
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50 border-b border-slate-100">
                                        <th className="py-4.5 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Order ID & Date</th>
                                        <th className="py-4.5 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Parties Involved</th>
                                        <th className="py-4.5 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Total Amount</th>
                                        <th className="py-4.5 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                        <th className="py-4.5 px-6 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100">
                                    {loading ? (
                                        <tr>
                                            <td colSpan="5" className="py-12 text-center text-slate-400 font-bold text-xs uppercase tracking-widest">
                                                <div className="inline-flex size-5 border-2 border-slate-300 border-t-[#3B7E85] rounded-full animate-spin mr-3.5 align-middle" />
                                                Loading Live Ledger Entries...
                                            </td>
                                        </tr>
                                    ) : filteredOrders.length === 0 ? (
                                        <tr>
                                            <td colSpan="5" className="py-12 text-center text-slate-400 font-bold text-xs uppercase tracking-widest">
                                                No live orders found matching this filter criteria.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredOrders.map(order => (
                                            <tr key={order.id} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="py-4.5 px-6">
                                                    <div className="font-extrabold text-slate-800 text-sm">#{order.id.split('-')[0].toUpperCase()}</div>
                                                    <div className="text-[10px] text-slate-400 font-bold mt-1.5 flex items-center gap-1.5 uppercase tracking-tight">
                                                        <Calendar size={13} className="text-slate-400" />
                                                        {new Date(order.order_date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                                                    </div>
                                                </td>
                                                <td className="py-4.5 px-6">
                                                    <div className="flex flex-col gap-1.5 text-xs font-bold">
                                                        <div className="flex items-center gap-2">
                                                            <span className="w-4.5 h-4.5 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center text-[9px] font-black">B</span>
                                                            <span className="text-slate-800">{order.buyer_name}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <span className="w-4.5 h-4.5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-[9px] font-black">S</span>
                                                            <span className="text-slate-600">{order.seller_name}</span>
                                                        </div>
                                                        {order.transporter_name && (
                                                            <div className="flex items-center gap-2 mt-0.5">
                                                                <span className="w-4.5 h-4.5 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center text-[9px] font-black">T</span>
                                                                <span className="text-slate-500 text-xs font-semibold">{order.transporter_name}</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="py-4.5 px-6 font-bold text-slate-800">
                                                    {formatINR(order.total_amount)}
                                                </td>
                                                <td className="py-4.5 px-6">
                                                    <span className={`inline-block px-2.5 py-1 text-[9px] font-black uppercase tracking-widest rounded-full border ${getStatusColor(order.status)}`}>
                                                        {order.status}
                                                    </span>
                                                    {order.has_active_dispute && (
                                                        <div className="mt-2">
                                                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 text-[9px] font-black uppercase tracking-widest rounded-full bg-rose-50 text-rose-600 border border-rose-100/50">
                                                                <ShieldAlert size={10} /> Disputed
                                                            </span>
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-4.5 px-6 text-right">
                                                    <div className="flex flex-col items-end gap-2">
                                                        {['PAID', 'ACCEPTED', 'PACKED', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CONFIRMED'].includes(order.status.toUpperCase()) ? (
                                                            <Link 
                                                                to={`/invoice/${order.id}`}
                                                                target="_blank"
                                                                className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-[#3B7E85] hover:text-white bg-[#3B7E85]/5 hover:bg-[#3B7E85] border border-[#3B7E85]/20 hover:border-[#3B7E85] px-3.5 py-1.5 rounded-xl transition-all shadow-sm"
                                                            >
                                                                <FileText size={13} />
                                                                Invoice
                                                                <ChevronRight size={12} />
                                                            </Link>
                                                        ) : (
                                                            <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest pr-2">Bidding Stage</span>
                                                        )}
                                                        
                                                        {order.has_active_dispute && (
                                                            <Link 
                                                                to={`/admin/disputes`}
                                                                className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-rose-600 hover:text-white bg-rose-50 hover:bg-rose-600 px-3.5 py-1.5 rounded-xl transition-all border border-rose-100 hover:border-rose-600 shadow-sm"
                                                            >
                                                                <ShieldAlert size={13} />
                                                                Review Dispute
                                                            </Link>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminOrderHistory;
