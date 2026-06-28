import React, { useState, useEffect } from 'react';
import {
    Users,
    UserCheck,
    Clock,
    ShieldAlert,
    TrendingUp,
    TrendingDown,
    Activity,
    DollarSign,
    ShoppingBag,
    Package,
    Truck,
    AlertCircle,
    CheckCircle2,
    Settings,
    FileText,
    Gavel,
    BarChart3,
    ArrowUpRight,
    ShoppingCart,
    Store
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import adminService from '../services/admin';
import { useNavigate } from 'react-router-dom';

const AdminDashboard = () => {
    const navigate = useNavigate();
    const [stats, setStats] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchStats = async () => {
            try {
                const data = await adminService.getStats();
                setStats(data);
            } catch (err) {
                console.error("Failed to fetch admin stats:", err);
                // Mock data fallback if API fails
                setStats({
                    total_revenue: 1364000,
                    total_farmers: 12450,
                    total_buyers: 5230,
                    total_sellers: 840,
                    total_transporters: 420,
                    verified_farmers: 11000,
                    verified_buyers: 4800,
                    verified_sellers: 790,
                    pending_kyc: 12,
                    total_orders: 2456,
                    active_listings: 1234
                });
            } finally {
                setIsLoading(false);
            }
        };
        fetchStats();
    }, []);

    // Use revenue chart data from DB if available, else empty array
    const revenueData = stats?.revenue_chart || [];

    if (isLoading || !stats) {
        return (
            <div className="animate-pulse space-y-8 w-full max-w-[1600px] mx-auto">
                <div className="h-12 w-1/3 bg-slate-200 rounded-lg"></div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-white rounded-2xl shadow-sm" />)}
                </div>
                <div className="h-96 bg-white rounded-2xl shadow-sm" />
            </div>
        );
    }

    // Derived Stats
    const totalFarmers = stats.total_farmers ?? 0;
    const totalBuyers = stats.total_buyers ?? 0;
    const totalSellers = stats.total_sellers ?? 0;
    const totalTransporters = stats.total_transporters ?? 0;
    const totalOrders = stats.total_orders ?? 0;
    const activeListings = stats.active_listings ?? 0;
    const totalRevenue = stats.total_revenue ?? 0;
    const totalPendingKyc = (stats.pending_kyc || 0) + (stats.pending_buyer_kyc || 0) + (stats.pending_seller_kyc || 0) + (stats.pending_transporter_kyc || 0);

    return (
        <div className="space-y-6 md:space-y-8 w-full max-w-[1600px] mx-auto pb-10 pt-4 md:pt-0">
            {/* ── Page Header ── */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 md:gap-6 pb-2">
                <div>
                    <h2 className="text-3xl md:text-[32px] font-black text-slate-900 tracking-tight font-sans">
                        Good Morning, Admin <span className="inline-block animate-wave">👋</span>
                    </h2>
                    <p className="text-slate-500 font-medium mt-1.5 text-sm">Here's what's happening across your platform today.</p>
                </div>
                <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
                        <span className="size-2 bg-emerald-500 rounded-full animate-pulse" />
                        <span className="text-[11px] font-bold text-slate-600 uppercase tracking-widest">Live Sync</span>
                    </div>
                </div>
            </div>

            {/* ── ROW 1: Executive KPIs ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {/* KPI 1: Revenue */}
                <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] border border-slate-100 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <DollarSign size={80} className="text-emerald-500 -mr-4 -mt-4 transform rotate-12" />
                    </div>
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                            <DollarSign size={20} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-slate-500 text-sm font-semibold mb-1">Total Revenue</h3>
                        <div className="text-3xl font-black text-slate-900 tracking-tight">
                            ₹{totalRevenue >= 100000 ? `${(totalRevenue / 100000).toFixed(2)}L` : totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </div>
                    </div>
                </div>

                {/* KPI 2: Orders */}
                <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] border border-slate-100 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <ShoppingBag size={80} className="text-blue-500 -mr-4 -mt-4 transform -rotate-12" />
                    </div>
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
                            <ShoppingBag size={20} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-slate-500 text-sm font-semibold mb-1">Total Orders</h3>
                        <div className="text-3xl font-black text-slate-900 tracking-tight">
                            {totalOrders.toLocaleString()}
                        </div>
                    </div>
                </div>

                {/* KPI 3: Active Listings */}
                <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] border border-slate-100 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Package size={80} className="text-amber-500 -mr-4 -mt-4 transform -rotate-6" />
                    </div>
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2.5 bg-amber-50 text-amber-600 rounded-xl">
                            <Package size={20} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-slate-500 text-sm font-semibold mb-1">Active Listings</h3>
                        <div className="text-3xl font-black text-slate-900 tracking-tight">
                            {activeListings.toLocaleString()}
                        </div>
                    </div>
                </div>

                {/* KPI 4: Farmers */}
                <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] border border-slate-100 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Users size={80} className="text-indigo-500 -mr-4 -mt-4 transform rotate-6" />
                    </div>
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
                            <Users size={20} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-slate-500 text-sm font-semibold mb-1">Farmers</h3>
                        <div className="text-3xl font-black text-slate-900 tracking-tight">
                            {totalFarmers.toLocaleString()}
                        </div>
                    </div>
                </div>

                {/* KPI 5: Buyers */}
                <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] border border-slate-100 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <ShoppingCart size={80} className="text-pink-500 -mr-4 -mt-4 transform -rotate-6" />
                    </div>
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2.5 bg-pink-50 text-pink-600 rounded-xl">
                            <ShoppingCart size={20} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-slate-500 text-sm font-semibold mb-1">Buyers</h3>
                        <div className="text-3xl font-black text-slate-900 tracking-tight">
                            {totalBuyers.toLocaleString()}
                        </div>
                    </div>
                </div>

                {/* KPI 6: Sellers */}
                <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] border border-slate-100 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Store size={80} className="text-purple-500 -mr-4 -mt-4 transform rotate-6" />
                    </div>
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl">
                            <Store size={20} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-slate-500 text-sm font-semibold mb-1">Sellers</h3>
                        <div className="text-3xl font-black text-slate-900 tracking-tight">
                            {totalSellers.toLocaleString()}
                        </div>
                    </div>
                </div>

                {/* KPI 7: Transporters */}
                <div className="bg-white rounded-2xl p-6 shadow-[0_2px_10px_-3px_rgba(6,81,237,0.05)] border border-slate-100 hover:shadow-lg hover:-translate-y-0.5 transition-all duration-300 relative overflow-hidden group">
                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                        <Truck size={80} className="text-orange-500 -mr-4 -mt-4 transform -rotate-12" />
                    </div>
                    <div className="flex justify-between items-start mb-4">
                        <div className="p-2.5 bg-orange-50 text-orange-600 rounded-xl">
                            <Truck size={20} strokeWidth={2.5} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-slate-500 text-sm font-semibold mb-1">Transporters</h3>
                        <div className="text-3xl font-black text-slate-900 tracking-tight">
                            {totalTransporters.toLocaleString()}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── ROW 2: Attention, Health, Activity ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Attention Center */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-base font-black text-slate-900 tracking-tight">Attention Center</h3>
                        <span className="flex items-center gap-1.5 text-xs font-bold text-red-600 bg-red-50 px-2.5 py-1 rounded-lg">
                            <AlertCircle size={14} />
                            Action Req.
                        </span>
                    </div>
                    <div className="space-y-3 flex-1">
                        <div className="group cursor-pointer flex items-center justify-between p-3.5 rounded-xl border border-slate-100 hover:border-slate-300 hover:shadow-sm transition-all bg-slate-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-orange-100/50 text-orange-600 rounded-lg">
                                    <Clock size={16} />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Pending KYC</p>
                                    <p className="text-xs text-slate-500 font-medium">Verifications waiting</p>
                                </div>
                            </div>
                            <span className="text-lg font-black text-slate-900">{totalPendingKyc}</span>
                        </div>
                        <div className="group cursor-pointer flex items-center justify-between p-3.5 rounded-xl border border-slate-100 hover:border-slate-300 hover:shadow-sm transition-all bg-slate-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-red-100/50 text-red-600 rounded-lg">
                                    <ShieldAlert size={16} />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Open Disputes</p>
                                    <p className="text-xs text-slate-500 font-medium">Require moderation</p>
                                </div>
                            </div>
                            <span className="text-lg font-black text-slate-900">{stats.open_disputes || 0}</span>
                        </div>
                        <div className="group cursor-pointer flex items-center justify-between p-3.5 rounded-xl border border-slate-100 hover:border-slate-300 hover:shadow-sm transition-all bg-slate-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-amber-100/50 text-amber-600 rounded-lg">
                                    <Truck size={16} />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Delayed Deliveries</p>
                                    <p className="text-xs text-slate-500 font-medium">Past ETA</p>
                                </div>
                            </div>
                            <span className="text-lg font-black text-slate-900">{stats.delayed_deliveries || 0}</span>
                        </div>
                        <div className="group cursor-pointer flex items-center justify-between p-3.5 rounded-xl border border-slate-100 hover:border-slate-300 hover:shadow-sm transition-all bg-slate-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-100/50 text-purple-600 rounded-lg">
                                    <Activity size={16} />
                                </div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Fraud Alerts</p>
                                    <p className="text-xs text-slate-500 font-medium">Suspicious activity</p>
                                </div>
                            </div>
                            <span className="text-lg font-black text-slate-900">{stats.fraud_alerts || 0}</span>
                        </div>
                    </div>
                </div>

                {/* Platform Health */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-base font-black text-slate-900 tracking-tight">Platform Health</h3>
                        <Activity size={18} className="text-slate-400" />
                    </div>
                    <div className="space-y-5 flex-1">
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm font-bold text-slate-800">Marketplace Core</span>
                                <span className="text-xs font-bold text-emerald-600">Operational</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2">
                                <div className="bg-emerald-500 h-2 rounded-full w-full"></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm font-bold text-slate-800">Payment Gateway</span>
                                <span className="text-xs font-bold text-emerald-600">Operational</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2">
                                <div className="bg-emerald-500 h-2 rounded-full w-[99%]"></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm font-bold text-slate-800">Logistics Engine</span>
                                <span className="text-xs font-bold text-emerald-600">Operational</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2">
                                <div className="bg-emerald-500 h-2 rounded-full w-[98%]"></div>
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between items-center mb-2">
                                <span className="text-sm font-bold text-slate-800">Verification Queue</span>
                                <span className="text-xs font-bold text-amber-600">{totalPendingKyc} Pending</span>
                            </div>
                            <div className="w-full bg-slate-100 rounded-full h-2">
                                <div className="bg-amber-500 h-2 rounded-full" style={{ width: `${Math.min(100, Math.max(5, totalPendingKyc * 5))}%` }}></div>
                            </div>
                        </div>
                    </div>
                    <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-emerald-600">
                        <CheckCircle2 size={16} />
                        <span className="text-sm font-bold">All Systems Operational</span>
                    </div>
                </div>

                {/* Live Activity Feed */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-base font-black text-slate-900 tracking-tight">Live Activity</h3>
                        <div className="size-2 bg-emerald-500 rounded-full animate-pulse" />
                    </div>
                    <div className="flex-1 relative overflow-y-auto max-h-[250px] pr-2">
                        {/* Timeline Line */}
                        <div className="absolute left-2.5 top-2 bottom-2 w-[2px] bg-slate-100 rounded-full"></div>
                        
                        <div className="space-y-5 relative">
                            {stats.recent_activities?.length > 0 ? stats.recent_activities.map((activity, idx) => (
                                <div key={idx} className="flex gap-4">
                                    <div className="relative z-10 size-5 rounded-full bg-indigo-100 border-2 border-white flex items-center justify-center mt-0.5">
                                        <div className="size-2 rounded-full bg-indigo-500"></div>
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-slate-800">{activity.title}</p>
                                        <p className="text-xs font-medium text-slate-400 mt-0.5">{new Date(activity.time).toLocaleTimeString()} • {activity.actor}</p>
                                    </div>
                                </div>
                            )) : (
                                <p className="text-sm text-slate-500 italic pl-8">No recent activities.</p>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── ROW 3: Revenue Analytics Section ── */}
            <div className="bg-white rounded-[2rem] md:rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100 flex flex-col xl:flex-row gap-8 overflow-hidden">
                <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
                        <div>
                            <h3 className="text-xl font-black text-slate-900 tracking-tight">Revenue Analytics</h3>
                            <p className="text-sm text-slate-500 font-medium mt-1">Platform transaction volume across all regional hubs.</p>
                        </div>
                        <div className="flex items-center bg-slate-50 rounded-xl p-1 border border-slate-100">
                            <button className="px-4 py-1.5 text-xs font-bold bg-white text-slate-800 rounded-lg shadow-sm">Week</button>
                            <button className="px-4 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors">Month</button>
                            <button className="px-4 py-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors">Year</button>
                        </div>
                    </div>
                    
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={revenueData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                <defs>
                                    <linearGradient id="colorCurrent" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.3}/>
                                        <stop offset="95%" stopColor="#10B981" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B', fontWeight: 600 }} dy={10} />
                                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B', fontWeight: 600 }} tickFormatter={(val) => `₹${val / 1000}k`} />
                                <Tooltip 
                                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)', padding: '12px' }}
                                    itemStyle={{ fontSize: '13px', fontWeight: 700 }}
                                    labelStyle={{ fontSize: '12px', color: '#64748B', marginBottom: '4px' }}
                                />
                                <Area type="monotone" dataKey="current" name="This Week" stroke="#10B981" strokeWidth={4} fillOpacity={1} fill="url(#colorCurrent)" />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Right Summary Panel */}
                <div className="w-full xl:w-[320px] bg-slate-50/50 rounded-2xl p-6 border border-slate-100 flex flex-col justify-center">
                    <h4 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-6">Performance Snapshot</h4>
                    
                    <div className="space-y-6">
                        <div>
                            <p className="text-sm font-semibold text-slate-600 mb-1">Today Revenue</p>
                            <div className="flex items-end gap-3">
                                <h3 className="text-3xl font-black text-slate-900 tracking-tight">₹{stats.revenue_today?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "0.00"}</h3>
                            </div>
                        </div>

                        <div className="w-full h-px bg-slate-200/60"></div>

                        <div>
                            <p className="text-sm font-semibold text-slate-600 mb-1">This Week</p>
                            <div className="flex items-end gap-3">
                                <h3 className="text-3xl font-black text-slate-900 tracking-tight">₹{stats.revenue_week?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "0.00"}</h3>
                            </div>
                        </div>

                        <div className="w-full h-px bg-slate-200/60"></div>

                        <div>
                            <p className="text-sm font-semibold text-slate-600 mb-1">This Month</p>
                            <div className="flex items-end gap-3">
                                <h3 className="text-3xl font-black text-emerald-600 tracking-tight">₹{stats.revenue_month?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) || "0.00"}</h3>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── ROW 4: Verification, Regions, Quick Actions ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                
                {/* Verification Health */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                    <h3 className="text-base font-black text-slate-900 tracking-tight mb-6">Verification Health</h3>
                    <div className="space-y-5">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Users size={16} /></div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Farmers KYC</p>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">92% Verified</p>
                                </div>
                            </div>
                            <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden">
                                <div className="bg-indigo-500 h-full rounded-full" style={{ width: '92%' }}></div>
                            </div>
                        </div>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-50 text-blue-600 rounded-lg"><ShoppingBag size={16} /></div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Buyers KYC</p>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">87% Verified</p>
                                </div>
                            </div>
                            <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden">
                                <div className="bg-blue-500 h-full rounded-full" style={{ width: '87%' }}></div>
                            </div>
                        </div>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-50 text-purple-600 rounded-lg"><UserCheck size={16} /></div>
                                <div>
                                    <p className="text-sm font-bold text-slate-800">Sellers KYC</p>
                                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-widest">90% Verified</p>
                                </div>
                            </div>
                            <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden">
                                <div className="bg-purple-500 h-full rounded-full" style={{ width: '90%' }}></div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Regional Performance */}
                <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100">
                    <h3 className="text-base font-black text-slate-900 tracking-tight mb-6">Regional Performance</h3>
                    <div className="space-y-4">
                        {stats.regional_performance?.length > 0 ? stats.regional_performance.map((region, i) => (
                            <div key={region.state} className="flex items-center justify-between group">
                                <div className="flex items-center gap-3">
                                    <span className="text-xs font-black text-slate-300 w-4 group-hover:text-emerald-500 transition-colors">{i + 1}</span>
                                    <span className="text-sm font-bold text-slate-700">{region.state}</span>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className="text-xs font-semibold text-slate-500">{region.percentage}%</span>
                                    <div className="w-16 bg-slate-100 h-1.5 rounded-full overflow-hidden hidden sm:block">
                                        <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${region.percentage}%` }}></div>
                                    </div>
                                </div>
                            </div>
                        )) : (
                            <p className="text-sm text-slate-500 italic pl-8">No regional data available.</p>
                        )}
                    </div>
                </div>

                {/* Quick Actions */}
                <div className="bg-[#0B192C] rounded-2xl p-6 shadow-xl border border-slate-800 text-white relative overflow-hidden">
                    {/* Background Pattern */}
                    <div className="absolute top-0 right-0 opacity-10 translate-x-1/4 -translate-y-1/4">
                        <svg width="200" height="200" viewBox="0 0 200 200" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <circle cx="100" cy="100" r="99.5" stroke="white"/>
                            <circle cx="100" cy="100" r="79.5" stroke="white"/>
                            <circle cx="100" cy="100" r="59.5" stroke="white"/>
                        </svg>
                    </div>

                    <h3 className="text-base font-black text-white tracking-tight mb-6 relative z-10">Quick Actions</h3>
                    <div className="grid grid-cols-2 gap-3 relative z-10">
                        <button onClick={() => navigate('/admin/pending-kyc')} className="flex flex-col items-start p-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl transition-all group">
                            <UserCheck size={18} className="mb-2 text-emerald-400 group-hover:scale-110 transition-transform" />
                            <span className="text-xs font-bold">Verify KYC</span>
                        </button>
                        <button onClick={() => navigate('/admin/disputes')} className="flex flex-col items-start p-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl transition-all group">
                            <Gavel size={18} className="mb-2 text-red-400 group-hover:scale-110 transition-transform" />
                            <span className="text-xs font-bold">Disputes</span>
                        </button>
                        <button onClick={() => navigate('/admin/orders')} className="flex flex-col items-start p-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl transition-all group">
                            <Package size={18} className="mb-2 text-blue-400 group-hover:scale-110 transition-transform" />
                            <span className="text-xs font-bold">View Orders</span>
                        </button>
                        <button onClick={() => navigate('/admin/revenue')} className="flex flex-col items-start p-3 bg-white/10 hover:bg-white/20 border border-white/10 rounded-xl transition-all group">
                            <BarChart3 size={18} className="mb-2 text-purple-400 group-hover:scale-110 transition-transform" />
                            <span className="text-xs font-bold">Revenue</span>
                        </button>
                        <button onClick={() => navigate('/admin/settings')} className="col-span-2 flex items-center justify-between p-3 bg-[#10B981] hover:bg-[#059669] rounded-xl transition-all shadow-lg shadow-emerald-900/20">
                            <div className="flex items-center gap-2">
                                <Settings size={18} className="text-white" />
                                <span className="text-xs font-bold text-white">System Settings</span>
                            </div>
                            <ArrowUpRight size={16} className="text-white/70" />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AdminDashboard;
