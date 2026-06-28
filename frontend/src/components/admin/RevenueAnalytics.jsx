import React, { useState, useEffect } from 'react';
import { 
    DollarSign, 
    Users, 
    ShoppingBag, 
    ArrowUpRight, 
    Calendar,
    Search,
    Filter,
    FileText,
    TrendingUp,
    CreditCard
} from 'lucide-react';
import { motion } from 'framer-motion';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import adminService from '../../services/admin';

const RevenueAnalytics = () => {
    const [revenueData, setRevenueData] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('participation'); // participation or commission
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        const fetchRevenue = async () => {
            try {
                const data = await adminService.getRevenue();
                setRevenueData(data);
            } catch (err) {
                console.error("Failed to fetch revenue data", err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchRevenue();
    }, []);

    const { trendData, currentMonthRevenue, previousMonthRevenue, growthPercentage, targetRevenue } = React.useMemo(() => {
        if (!revenueData) return { trendData: [], currentMonthRevenue: 0, previousMonthRevenue: 0, growthPercentage: 0, targetRevenue: 100000 };
        
        const monthlyData = {};
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const now = new Date();
        const currentMonthIdx = now.getMonth();
        const currentYear = now.getFullYear();
        
        // Pre-fill last 6 months
        for (let i = 5; i >= 0; i--) {
            let m = currentMonthIdx - i;
            let y = currentYear;
            if (m < 0) {
                m += 12;
                y -= 1;
            }
            monthlyData[`${y}-${m}`] = { name: months[m], participation: 0, commission: 0 };
        }

        let currentRev = 0;
        let prevRev = 0;

        const processFee = (fee, type) => {
            const date = new Date(fee.created_at);
            const m = date.getMonth();
            const y = date.getFullYear();
            const key = `${y}-${m}`;
            
            if (monthlyData[key]) {
                monthlyData[key][type] += fee.amount;
            }
            
            // Calculate current vs previous month total revenue
            if (y === currentYear && m === currentMonthIdx) {
                currentRev += fee.amount;
            } else if (
                (y === currentYear && m === currentMonthIdx - 1) ||
                (y === currentYear - 1 && currentMonthIdx === 0 && m === 11)
            ) {
                prevRev += fee.amount;
            }
        };

        revenueData.participation_fees.forEach(fee => processFee(fee, 'participation'));
        revenueData.commission_fees.forEach(fee => processFee(fee, 'commission'));

        let growth = 0;
        if (prevRev > 0) {
            growth = ((currentRev - prevRev) / prevRev) * 100;
        } else if (currentRev > 0) {
            growth = 100; // 100% growth if previous was 0 but current is > 0
        }

        const target = Math.max(100000, prevRev * 1.5);

        return {
            trendData: Object.values(monthlyData),
            currentMonthRevenue: currentRev,
            previousMonthRevenue: prevRev,
            growthPercentage: growth,
            targetRevenue: target
        };
    }, [revenueData]);

    if (isLoading || !revenueData) return (
        <div className="animate-pulse space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[1, 2, 3].map(i => <div key={i} className="h-32 bg-white rounded-[2.5rem]" />)}
            </div>
            <div className="h-[400px] bg-white rounded-[3rem]" />
            <div className="h-[600px] bg-white rounded-[3rem]" />
        </div>
    );



    const stats = [
        { 
            label: 'Total Platform Revenue', 
            value: `₹${revenueData.total_revenue.toLocaleString()}`, 
            icon: DollarSign, 
            color: 'text-emerald-600', 
            bg: 'bg-emerald-50' 
        },
        { 
            label: 'Participation Fees', 
            value: `₹${revenueData.total_participation.toLocaleString()}`, 
            icon: Users, 
            color: 'text-blue-600', 
            bg: 'bg-blue-50' 
        },
        { 
            label: 'Commission Fees', 
            value: `₹${revenueData.total_commission.toLocaleString()}`, 
            icon: ShoppingBag, 
            color: 'text-indigo-600', 
            bg: 'bg-indigo-50' 
        },
    ];

    const filteredParticipation = revenueData?.participation_fees.filter(pf => 
        (pf.farmer_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (pf.buyer_username || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (pf.product_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (pf.transaction_id || '').toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const filteredCommission = revenueData?.commission_fees.filter(cf => 
        (cf.farmer_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (cf.buyer_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (cf.product_name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (cf.transaction_id || '').toLowerCase().includes(searchTerm.toLowerCase())
    ) || [];

    const formatDate = (dateStr) => {
        return new Intl.DateTimeFormat('en-IN', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        }).format(new Date(dateStr));
    };

    return (
        <div className="space-y-10">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-stone-200 pb-10">
                <div>
                    <div className="flex items-center gap-2 text-[10px] font-bold text-primary tracking-[0.3em] mb-3">
                        <span className="size-2 bg-primary rounded-full animate-pulse" />
                        Financial Intelligence
                    </div>
                    <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight font-sans">Revenue Analysis</h2>
                    <p className="text-slate-400 font-medium mt-1">Detailed breakdown of platform fees and commissions.</p>
                </div>
                <div className="flex items-center gap-3">
                    <button className="flex items-center gap-2.5 px-6 py-3 bg-white border border-slate-200 rounded-2xl text-slate-500 text-xs font-bold hover:bg-slate-50 transition-all shadow-sm">
                        <Calendar size={16} />
                        Select Period
                    </button>
                    <button className="px-6 py-3 bg-slate-900 text-white rounded-2xl text-xs font-bold shadow-xl shadow-slate-900/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center gap-2">
                        <FileText size={16} />
                        Export Ledger
                    </button>
                </div>
            </div>

            {/* Stats and Message Block */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-12 flex flex-col gap-8">
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {stats.map((card, idx) => (
                            <div key={idx} className="glass-card p-6 md:p-8 rounded-[2rem] border-white shadow-lg shadow-stone-900/5 flex flex-col justify-between group hover:shadow-xl hover:shadow-primary/5 transition-all duration-500 relative overflow-hidden bg-white">
                                <div className="absolute top-0 right-0 size-24 bg-primary/5 rounded-full blur-2xl translate-x-1/2 -translate-y-1/2 group-hover:bg-primary/10 transition-colors" />
                                <div className="flex items-center justify-between mb-4 relative z-10">
                                    <div className={`${card.bg} p-3 rounded-xl shadow-inner group-hover:scale-110 transition-transform duration-500`}>
                                        <card.icon className={card.color} size={20} />
                                    </div>
                                    <div className="p-1.5 bg-slate-50 rounded-lg text-slate-300 group-hover:bg-primary/10 group-hover:text-primary transition-all">
                                        <ArrowUpRight size={14} />
                                    </div>
                                </div>
                                <div className="relative z-10">
                                    <p className="text-slate-400 text-[10px] font-bold tracking-[0.2em] mb-1 uppercase">{card.label}</p>
                                    <h4 className="text-xl font-bold text-slate-900 tracking-tight">{card.value}</h4>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="glass-card p-10 rounded-[2.5rem] border-white shadow-lg shadow-stone-900/5 bg-gradient-to-br from-primary/5 via-transparent to-primary/5 relative overflow-hidden flex flex-col justify-center">
                        <div className="absolute top-0 left-0 size-full bg-[radial-gradient(circle_at_50%_-20%,rgba(21,128,61,0.05),transparent)] opacity-50" />
                        <div className="relative z-10 flex items-start gap-5">
                            <div className="p-4 bg-white rounded-2xl shadow-sm">
                                <TrendingUp size={24} className="text-primary" />
                            </div>
                            <div>
                                <h4 className="text-sm font-bold text-primary mb-2 tracking-wide uppercase">Strategic Revenue Optimization</h4>
                                <p className="text-xs text-slate-500 leading-relaxed max-w-lg font-medium">
                                    Your current settings directly impact farmer profitability and platform growth. We recommend auditing these rates quarterly based on market volume and user feedback.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Revenue Trend Chart */}
            <div className="glass-card p-6 md:p-10 rounded-[2rem] md:rounded-[3rem] border-white shadow-xl shadow-stone-900/5 bg-white relative overflow-hidden">
                <div className="absolute top-0 right-0 size-64 bg-primary/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8 relative z-10">
                    <div>
                        <h3 className="text-xl font-bold text-slate-900 tracking-tight">Revenue Trajectory</h3>
                        <p className="text-xs text-slate-400 font-medium mt-1">Monthly progression of platform fees</p>
                    </div>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <div className="size-3 rounded-full bg-[#15803d]" />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Participation</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="size-3 rounded-full bg-[#4f46e5]" />
                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Commission</span>
                        </div>
                    </div>
                </div>
                <div className="h-[350px] w-full relative z-10">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                            <defs>
                                <linearGradient id="colorPart" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#15803d" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="#15803d" stopOpacity={0}/>
                                </linearGradient>
                                <linearGradient id="colorComm" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                            <XAxis 
                                dataKey="name" 
                                axisLine={false} 
                                tickLine={false} 
                                tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 600}} 
                                dy={10}
                            />
                            <YAxis 
                                axisLine={false} 
                                tickLine={false} 
                                tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 600}}
                                tickFormatter={(value) => `₹${value}`}
                                dx={-10}
                            />
                            <Tooltip 
                                contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 20px 25px -5px rgb(0 0 0 / 0.1)' }}
                                itemStyle={{ fontWeight: 600 }}
                            />
                            <Area type="monotone" dataKey="participation" stroke="#15803d" strokeWidth={3} fillOpacity={1} fill="url(#colorPart)" />
                            <Area type="monotone" dataKey="commission" stroke="#4f46e5" strokeWidth={3} fillOpacity={1} fill="url(#colorComm)" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="glass-card rounded-[2rem] md:rounded-[3rem] border-white shadow-xl shadow-stone-900/5 bg-white relative overflow-hidden">
                {/* Tabs */}
                <div className="flex overflow-x-auto border-b border-slate-100 custom-scrollbar">
                    <button 
                        onClick={() => setActiveTab('participation')}
                        className={`flex-1 min-w-[200px] flex items-center justify-center gap-3 py-6 md:py-8 text-sm font-bold transition-all relative ${activeTab === 'participation' ? 'text-primary' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <Users size={18} />
                        Participation Fees (Buyers)
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'participation' ? 'bg-primary/10 text-primary' : 'bg-slate-100 text-slate-500'}`}>
                            {revenueData.participation_fees.length}
                        </span>
                        {activeTab === 'participation' && (
                            <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-full mx-10" />
                        )}
                    </button>
                    <button 
                        onClick={() => setActiveTab('commission')}
                        className={`flex-1 min-w-[200px] flex items-center justify-center gap-3 py-6 md:py-8 text-sm font-bold transition-all relative ${activeTab === 'commission' ? 'text-primary' : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <CreditCard size={18} />
                        Commission Fees (Sellers)
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${activeTab === 'commission' ? 'bg-primary/10 text-primary' : 'bg-slate-100 text-slate-500'}`}>
                            {revenueData.commission_fees.length}
                        </span>
                        {activeTab === 'commission' && (
                            <motion.div layoutId="activeTab" className="absolute bottom-0 left-0 right-0 h-1 bg-primary rounded-full mx-10" />
                        )}
                    </button>
                </div>

                <div className="p-6 md:p-10">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                        <div className="relative w-full sm:w-72">
                            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                            <input 
                                type="text" 
                                placeholder="Search by name, product, or ID..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 transition-all"
                            />
                        </div>
                        <div className="flex gap-4">
                             <span className="text-[11px] font-bold text-slate-400 self-center">Showing {activeTab === 'participation' ? filteredParticipation.length : filteredCommission.length} entries</span>
                             <button className="p-3 bg-slate-50 text-slate-500 rounded-xl hover:bg-slate-100 transition-all">
                                <Filter size={18} />
                             </button>
                        </div>
                    </div>

                    <div className="overflow-x-auto custom-scrollbar">
                        {activeTab === 'participation' ? (
                            <table className="w-full">
                                <thead>
                                    <tr className="text-left border-b border-slate-100">
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-4">Farmer/Seller</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Buyer Username</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Product / Bid</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Amount</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center pl-8">Date & Time</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Status</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest pr-4 text-right">Transaction ID</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filteredParticipation.map((pf, idx) => (
                                        <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                                            <td className="py-6 pl-4">
                                                <div className="font-bold text-slate-900 text-xs">{pf.farmer_name}</div>
                                            </td>
                                            <td className="py-6">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-slate-900 text-xs">@{pf.buyer_username}</span>
                                                    <span className="text-[10px] text-slate-400">{pf.buyer_full_name}</span>
                                                </div>
                                            </td>
                                            <td className="py-6">
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-slate-900 text-xs">{pf.product_name}</span>
                                                    <span className="text-[10px] text-slate-400 line-clamp-1">{pf.listing_title}</span>
                                                </div>
                                            </td>
                                            <td className="py-6 text-right">
                                                <span className="text-sm font-black text-emerald-600">₹{pf.amount.toLocaleString()}</span>
                                            </td>
                                            <td className="py-6 text-center pl-8">
                                                <div className="flex flex-col items-center">
                                                    <span className="text-xs text-slate-600 font-bold">{formatDate(pf.created_at)}</span>
                                                    <span className="text-[9px] text-slate-400">{new Date(pf.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </td>
                                            <td className="py-6 text-center">
                                                <span className={`text-[9px] font-black px-2 py-1 rounded-md uppercase tracking-widest border ${pf.status === 'PAID' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-orange-50 text-orange-600 border-orange-100'}`}>
                                                    {pf.status}
                                                </span>
                                            </td>
                                            <td className="py-6 pr-4 text-right">
                                                <span className="font-mono text-[9px] text-slate-400 bg-slate-100 px-2 py-1 rounded-md">{pf.transaction_id || 'N/A'}</span>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredParticipation.length === 0 && (
                                        <tr>
                                            <td colSpan="7" className="py-20 text-center">
                                                <div className="flex flex-col items-center gap-3 text-slate-300">
                                                    <Search size={40} className="text-slate-200" />
                                                    <span className="text-sm font-bold text-slate-400">No participation records found matching "{searchTerm}"</span>
                                                    {searchTerm && (
                                                        <button onClick={() => setSearchTerm('')} className="mt-2 text-xs font-bold text-primary hover:text-emerald-700">Clear Search</button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        ) : (
                            <table className="w-full">
                                <thead>
                                    <tr className="text-left border-b border-slate-100">
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-4">Seller/Farmer</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Product</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">Comm. Fee</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest pl-8">Buyer</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-center">Date & Time</th>
                                        <th className="pb-6 text-[10px] font-bold text-slate-400 uppercase tracking-widest pr-4 text-right">Order ID</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {filteredCommission.map((cf, idx) => (
                                        <tr key={idx} className="group hover:bg-slate-50/50 transition-colors">
                                            <td className="py-6 pl-4">
                                                <div className="font-bold text-slate-900 text-xs">{cf.farmer_name}</div>
                                            </td>
                                            <td className="py-6">
                                                <span className={`text-[8px] font-black px-2 py-1 rounded-md uppercase tracking-tighter ${cf.type === 'AUCTION' ? 'bg-orange-50 text-orange-600 border border-orange-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'}`}>
                                                    {cf.type}
                                                </span>
                                            </td>
                                            <td className="py-6">
                                                <div className="font-bold text-slate-900 text-xs">{cf.product_name}</div>
                                            </td>
                                            <td className="py-6 text-right">
                                                <span className="text-sm font-black text-indigo-600">₹{cf.amount.toLocaleString()}</span>
                                            </td>
                                            <td className="py-6 pl-8">
                                                <div className="font-bold text-slate-900 text-xs">{cf.buyer_name}</div>
                                            </td>
                                            <td className="py-6 text-center">
                                                <div className="flex flex-col items-center">
                                                    <span className="text-xs text-slate-600 font-bold">{formatDate(cf.created_at)}</span>
                                                    <span className="text-[9px] text-slate-400">{new Date(cf.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
                                                </div>
                                            </td>
                                            <td className="py-6 pr-4 text-right">
                                                <span className="font-mono text-[9px] text-slate-400 bg-slate-100 px-2 py-1 rounded-md">{cf.transaction_id || 'N/A'}</span>
                                            </td>
                                        </tr>
                                    ))}
                                    {filteredCommission.length === 0 && (
                                        <tr>
                                            <td colSpan="7" className="py-20 text-center">
                                                <div className="flex flex-col items-center gap-3 text-slate-300">
                                                    <Search size={40} className="text-slate-200" />
                                                    <span className="text-sm font-bold text-slate-400">No commission records found matching "{searchTerm}"</span>
                                                    {searchTerm && (
                                                        <button onClick={() => setSearchTerm('')} className="mt-2 text-xs font-bold text-primary hover:text-emerald-700">Clear Search</button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            </div>
            
            {/* Context Insights */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 md:gap-10">
                <div className="glass-card rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-10 bg-slate-900 text-white shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 size-64 bg-primary/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
                    <div className="relative z-10">
                        <TrendingUp className="text-primary mb-6" size={32} />
                        <h3 className="text-2xl font-bold tracking-tight mb-4">Growth Snapshot</h3>
                        <p className="text-slate-400 text-sm leading-relaxed mb-8">
                            Platform-wide revenue has {growthPercentage >= 0 ? 'increased' : 'decreased'} by {Math.abs(growthPercentage).toFixed(1)}% this month compared to last month.
                        </p>
                        <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden mb-4">
                            <div 
                                className="h-full bg-primary transition-all duration-1000" 
                                style={{ width: `${Math.min(100, (currentMonthRevenue / targetRevenue) * 100)}%` }}
                            />
                        </div>
                        <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-slate-500">
                            <span>Target: ₹{targetRevenue.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
                            <span className="text-primary">Current: ₹{currentMonthRevenue.toLocaleString(undefined, {maximumFractionDigits: 0})}</span>
                        </div>
                    </div>
                </div>
                
                <div className="glass-card rounded-[2rem] md:rounded-[2.5rem] p-6 md:p-10 bg-white border border-slate-100 shadow-xl flex flex-col sm:flex-row items-start sm:items-center gap-6 md:gap-8 group hover:border-primary/20 transition-all cursor-pointer" onClick={() => window.location.href='/admin/settings'}>
                     <div className="bg-primary/10 p-5 md:p-6 rounded-3xl group-hover:scale-110 transition-transform flex-shrink-0">
                        <CreditCard size={40} className="text-primary md:w-12 md:h-12" />
                     </div>
                     <div>
                        <h4 className="text-lg font-bold text-slate-900 mb-2">Global System Settings</h4>
                        <p className="text-xs text-slate-400 font-medium mb-6">Manage commission rates, participation fees, and global operational timeouts.</p>
                        <div className="px-6 py-3 bg-slate-100 text-slate-900 rounded-2xl text-[10px] font-bold group-hover:bg-primary group-hover:text-white transition-all uppercase tracking-widest inline-flex items-center gap-2">
                            Configure Settings <ArrowUpRight size={14} />
                        </div>
                     </div>
                </div>
            </div>
        </div>
    );
};

export default RevenueAnalytics;
