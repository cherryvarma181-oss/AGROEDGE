import React, { useState, useEffect } from 'react';
import { 
    ShieldAlert, Clock, Filter, Search, ChevronRight, 
    AlertTriangle, RefreshCw, FileText, Calendar, DollarSign,
    Copy, ExternalLink, ShieldCheck, Scale, CheckCircle2, UserCheck
} from 'lucide-react';
import disputeService from '../../services/dispute';
import DisputeDetailModal from './DisputeDetailModal';

// ─── Sparkline Sub-component for KPI Cards ────────────────────
const Sparkline = ({ points, strokeColor, fillColor, id }) => {
    const width = 100;
    const height = 30;
    const validPoints = points && points.length > 1 ? points : [0, 0];
    const max = Math.max(...validPoints);
    const min = Math.min(...validPoints);
    const range = max - min || 1;
    
    const coords = validPoints.map((p, index) => {
        const x = (index / (validPoints.length - 1)) * width;
        const y = height - 3 - ((p - min) / range) * (height - 6);
        return { x, y };
    });
    
    let pathD = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i++) {
        pathD += ` L ${coords[i].x} ${coords[i].y}`;
    }
    
    const fillD = `${pathD} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;
    
    return (
        <svg className="w-20 h-8 overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={fillColor} stopOpacity="0.25" />
                    <stop offset="100%" stopColor={fillColor} stopOpacity="0.0" />
                </linearGradient>
            </defs>
            <path d={fillD} fill={`url(#${id})`} />
            <path d={pathD} fill="none" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
};

const AdminDisputesCenter = () => {
    const [disputes, setDisputes] = useState([]);
    const [stats, setStats] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    
    // Filters
    const [statusFilter, setStatusFilter] = useState('');
    const [tierFilter, setTierFilter] = useState('');
    const [searchTerm, setSearchTerm] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    
    // Selected Dispute
    const [selectedDisputeId, setSelectedDisputeId] = useState(null);

    const fetchData = async () => {
        try {
            setIsLoading(true);
            const [disputesData, statsData] = await Promise.all([
                disputeService.adminGetAll({ status: statusFilter, tier: tierFilter }),
                disputeService.adminGetStats()
            ]);
            setDisputes(disputesData.disputes || []);
            setStats(statsData);
        } catch (err) {
            console.error("Failed to fetch disputes:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [statusFilter, tierFilter]);

    // Map database disputes to standardized structure
    const getStandardizedDisputes = () => {
        const list = [];
        
        // Map live database disputes
        disputes.forEach(d => {
            const mappedSeverity = d.severity || 'MEDIUM';
            const raisedByUsername = d.raised_by?.username || 'Unknown';
            const againstUsername = d.against_user?.username || 'Unknown';
            const pName = d.product_name || 'Crop Product';
            
            // Map product name to dynamic emoji
            let emoji = '🌾';
            const lowerP = pName.toLowerCase();
            if (lowerP.includes('chilli') || lowerP.includes('chili') || lowerP.includes('spic')) emoji = '🌶️';
            else if (lowerP.includes('pea') || lowerP.includes('chick')) emoji = '🧆';
            else if (lowerP.includes('basil') || lowerP.includes('herb')) emoji = '🌿';
            else if (lowerP.includes('tomato')) emoji = '🍅';
            else if (lowerP.includes('maize') || lowerP.includes('corn')) emoji = '🌽';
            else if (lowerP.includes('rice') || lowerP.includes('grain')) emoji = '🌾';
            else if (lowerP.includes('onion') || lowerP.includes('garlic')) emoji = '🧄';

            list.push({
                id: d.id,
                order_id: d.order_id ? `ORD-${d.order_id.split('-')[0].toUpperCase()}` : 'N/A',
                product_name: pName,
                buyer_name: raisedByUsername,
                seller_name: againstUsername,
                issue_type: d.issue_type,
                severity: mappedSeverity,
                claimant_summary: d.claimant_summary || 'No summary description provided.',
                locked_amount: d.locked_amount || 0.0,
                refund_amount: d.refund_amount || null,
                tier: d.tier || 1,
                status: d.status,
                created_at: d.created_at,
                resolved_at: d.resolved_at || d.updated_at,
                sla_deadline: d.sla_deadline,
                isDemo: false,
                emoji: emoji
            });
        });

        // Client-side search and date filtering for the live list
        return list.filter(item => {
            // Search filter
            const matchesSearch = 
                item.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.product_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.buyer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                item.seller_name.toLowerCase().includes(searchTerm.toLowerCase());
                
            // Date filter
            let matchesDate = true;
            if (startDate || endDate) {
                const logDate = new Date(item.created_at);
                if (startDate) {
                    matchesDate = matchesDate && logDate >= new Date(startDate);
                }
                if (endDate) {
                    const end = new Date(endDate);
                    end.setHours(23, 59, 59, 999);
                    matchesDate = matchesDate && logDate <= end;
                }
            }
            
            // Status filter
            let matchesStatus = true;
            if (statusFilter) {
                matchesStatus = item.status === statusFilter;
            }

            // Tier filter
            let matchesTier = true;
            if (tierFilter) {
                matchesTier = String(item.tier) === String(tierFilter);
            }

            return matchesSearch && matchesDate && matchesStatus && matchesTier;
        });
    };

    // Indian Currency Formatter
    const formatINR = (value) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        }).format(value);
    };

    // Format Dates nicely
    const formatDisplayDate = (dateString) => {
        if (!dateString) return '-';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US') + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text);
        alert(`Copied Case ID: ${text}`);
    };

    // Calculate dynamic stats based on list
    const activeDisputesList = getStandardizedDisputes();
    const liveStats = {
        total_open: stats?.total_open ?? 0,
        under_review: stats?.under_review ?? 0,
        sla_breached: stats?.sla_breached ?? 0,
        resolved_today: stats?.resolved_today ?? 0,
        appeals_pending: stats?.appeals_pending ?? 0,
        total_refunded: stats?.total_refunded ?? 0
    };

    const statusColors = {
        OPEN: 'text-blue-600 bg-blue-50 border-blue-100/50',
        COUNTER_EVIDENCE_PENDING: 'text-amber-600 bg-amber-50 border-amber-100/50',
        UNDER_REVIEW: 'text-purple-600 bg-purple-50 border-purple-100/50',
        APPEAL: 'text-orange-600 bg-orange-50 border-orange-100/50',
        RESOLVED_REFUNDED: 'text-emerald-600 bg-emerald-50 border-emerald-100/50',
        RESOLVED_REJECTED: 'text-rose-600 bg-rose-50 border-rose-100/50',
        RESOLVED_PARTIAL: 'text-teal-600 bg-teal-50 border-teal-100/50',
        ESCALATED: 'text-red-600 bg-rose-50 border-rose-100/50',
    };

    const statusLabels = {
        OPEN: 'OPEN',
        COUNTER_EVIDENCE_PENDING: 'AWAITING EVIDENCE',
        UNDER_REVIEW: 'UNDER REVIEW',
        APPEAL: 'APPEAL PENDING',
        RESOLVED_REFUNDED: 'RESOLVED REFUNDED',
        RESOLVED_REJECTED: 'RESOLVED REJECTED',
        RESOLVED_PARTIAL: 'RESOLVED PARTIAL',
        ESCALATED: 'ESCALATED',
    };

    return (
        <div className="space-y-8 max-w-7xl mx-auto font-sans text-slate-800">
            {/* Header section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-8">
                <div>
                    <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#3B7E85] tracking-[0.25em] mb-2 uppercase">
                        <span className="size-2 bg-emerald-500 rounded-full animate-pulse" />
                        Platform Mediation
                    </div>
                    <div className="flex items-center gap-4">
                        <h2 className="text-3xl md:text-4xl font-black text-slate-800 tracking-tight font-sans">Disputes</h2>
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-full text-slate-400 text-[10px] font-black tracking-widest uppercase">
                            <Calendar size={13} className="text-slate-400" />
                            {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
                        </div>
                    </div>
                    <p className="text-slate-400 font-medium mt-1">Review disputes, audit claims, and coordinate resolutions between buyers and sellers.</p>
                </div>
                
                <div className="flex items-center gap-3">
                    <button 
                        onClick={fetchData}
                        className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 text-xs font-extrabold hover:bg-slate-50 transition-all shadow-sm"
                    >
                        <RefreshCw size={14} className={`text-slate-500 ${isLoading ? 'animate-spin' : ''}`} />
                        Refresh Records
                    </button>
                    <button 
                        onClick={() => {
                            const date = new Date().toISOString().split('T')[0];
                            const link = document.createElement('a');
                            link.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(JSON.stringify(disputes, null, 2));
                            link.download = `Vaman_Disputes_Logs_${date}.json`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                        }}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#0B192C] text-white rounded-xl text-xs font-extrabold shadow-lg shadow-slate-900/10 hover:bg-[#112240] hover:scale-[1.01] active:scale-[0.99] transition-all"
                    >
                        <FileText size={14} className="text-slate-300" />
                        Export Dispute Audit
                    </button>
                </div>
            </div>

            {/* Top KPI Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-5">
                
                {/* 1. Total Open */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-[#E6F3F4] p-1.5 rounded-lg text-[#3B7E85]">
                            <ShieldAlert size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Total Open</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">{liveStats.total_open}</h3>
                            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-tight">All disputes</span>
                        </div>
                        <Sparkline points={[liveStats.total_open * 0.4, liveStats.total_open * 0.6, liveStats.total_open * 0.5, liveStats.total_open * 0.8, liveStats.total_open]} strokeColor="#3B7E85" fillColor="#3B7E85" id="ds1" />
                    </div>
                </div>

                {/* 2. Under Review */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-indigo-500/10 p-1.5 rounded-lg text-indigo-600">
                            <Clock size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Under Review</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">{liveStats.under_review}</h3>
                            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-tight">Needs attention</span>
                        </div>
                        <Sparkline points={[liveStats.under_review * 0.5, liveStats.under_review * 0.8, liveStats.under_review * 0.4, liveStats.under_review * 0.9, liveStats.under_review]} strokeColor="#6366F1" fillColor="#6366F1" id="ds2" />
                    </div>
                </div>

                {/* 3. SLA Breached */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-rose-500/10 p-1.5 rounded-lg text-rose-600">
                            <AlertTriangle size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">SLA Breached</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-rose-600 tracking-tight leading-none mb-1">{liveStats.sla_breached}</h3>
                            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-tight">Action required</span>
                        </div>
                        <Sparkline points={[liveStats.sla_breached * 0.3, liveStats.sla_breached * 0.1, liveStats.sla_breached * 0.6, liveStats.sla_breached * 0.5, liveStats.sla_breached]} strokeColor="#EF4444" fillColor="#EF4444" id="ds3" />
                    </div>
                </div>

                {/* 4. Resolved Today */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-emerald-500/10 p-1.5 rounded-lg text-emerald-600">
                            <UserCheck size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Resolved Today</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-emerald-600 tracking-tight leading-none mb-1">{liveStats.resolved_today}</h3>
                            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-tight">Completed</span>
                        </div>
                        <Sparkline points={[liveStats.resolved_today * 0.5, liveStats.resolved_today * 0.7, liveStats.resolved_today * 0.6, liveStats.resolved_today * 0.8, liveStats.resolved_today]} strokeColor="#10B981" fillColor="#10B981" id="ds4" />
                    </div>
                </div>

                {/* 5. Appeals Pending */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-orange-500/10 p-1.5 rounded-lg text-orange-600">
                            <Scale size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Appeals Pending</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-orange-500 tracking-tight leading-none mb-1">{liveStats.appeals_pending}</h3>
                            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-tight">Awaiting decision</span>
                        </div>
                        <Sparkline points={[liveStats.appeals_pending * 0.4, liveStats.appeals_pending * 0.8, liveStats.appeals_pending * 0.5, liveStats.appeals_pending * 0.9, liveStats.appeals_pending]} strokeColor="#F97316" fillColor="#F97316" id="ds5" />
                    </div>
                </div>

                {/* 6. Total Refunded */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-teal-500/10 p-1.5 rounded-lg text-teal-600">
                            <DollarSign size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Total Refunded</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div className="min-w-0 flex-1">
                            <h3 className="text-xl font-black text-slate-800 tracking-tight leading-none mb-1 truncate" title={formatINR(liveStats.total_refunded)}>
                                {formatINR(liveStats.total_refunded)}
                            </h3>
                            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-tight">All time</span>
                        </div>
                        <Sparkline points={[liveStats.total_refunded * 0.3, liveStats.total_refunded * 0.5, liveStats.total_refunded * 0.6, liveStats.total_refunded * 0.8, liveStats.total_refunded]} strokeColor="#14B8A6" fillColor="#14B8A6" id="ds6" />
                    </div>
                </div>
            </div>

            {/* Main Table Area */}
            <div className="bg-white border border-slate-100 rounded-[2.5rem] shadow-sm overflow-hidden flex flex-col min-h-[500px]">
                
                {/* Header & Filters */}
                <div className="p-6 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-5 bg-slate-50/20">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-indigo-500/10 text-indigo-600 rounded-2xl border border-indigo-100/30">
                            <ShieldAlert size={20} />
                        </div>
                        <div>
                            <h2 className="text-base font-black text-slate-800 tracking-tight leading-tight">Mediation Queue</h2>
                            <p className="text-[11px] text-slate-400 font-bold uppercase tracking-wider mt-0.5">All active disputes requiring admin attention.</p>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 justify-start xl:justify-end">
                        <div className="flex gap-2">
                            <input 
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="px-3.5 py-2.5 border border-slate-100 rounded-xl text-xs font-semibold outline-none text-slate-700 bg-slate-50/50 focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85]"
                            />
                            <input 
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="px-3.5 py-2.5 border border-slate-100 rounded-xl text-xs font-semibold outline-none text-slate-700 bg-slate-50/50 focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85]"
                            />
                        </div>
                        <div className="relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                            <input 
                                type="text" 
                                placeholder="Search Case ID or user..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="pl-9 pr-4 py-2.5 border border-slate-100 rounded-xl text-xs font-semibold outline-none text-slate-700 bg-slate-50/50 focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] w-52 transition-shadow"
                            />
                        </div>
                        <select 
                            value={statusFilter} 
                            onChange={e => setStatusFilter(e.target.value)}
                            className="px-3.5 py-2.5 border border-slate-100 rounded-xl text-xs font-bold outline-none cursor-pointer bg-slate-50/50 text-slate-600"
                        >
                            <option value="">All Statuses</option>
                            <option value="OPEN">Open</option>
                            <option value="COUNTER_EVIDENCE_PENDING">Awaiting Evidence</option>
                            <option value="UNDER_REVIEW">Under Review</option>
                            <option value="APPEAL">Appeal Pending</option>
                            <option value="RESOLVED_REFUNDED">Resolved Refunded</option>
                            <option value="RESOLVED_REJECTED">Resolved Rejected</option>
                            <option value="RESOLVED_PARTIAL">Resolved Partial</option>
                            <option value="ESCALATED">Escalated</option>
                        </select>
                        
                        <select 
                            value={tierFilter} 
                            onChange={e => setTierFilter(e.target.value)}
                            className="px-3.5 py-2.5 border border-slate-100 rounded-xl text-xs font-bold outline-none cursor-pointer bg-slate-50/50 text-slate-600"
                        >
                            <option value="">All Tiers</option>
                            <option value="1">Tier 1 (Standard)</option>
                            <option value="2">Tier 2 (Senior)</option>
                        </select>
                    </div>
                </div>

                {/* Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/60 border-b border-slate-100 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                <th className="py-4.5 px-6">Case ID & Due Date</th>
                                <th className="py-4.5 px-6">Parties & Product</th>
                                <th className="py-4.5 px-6">Issue & Severity</th>
                                <th className="py-4.5 px-6">Amount Froze / Refunded</th>
                                <th className="py-4.5 px-6">Tier</th>
                                <th className="py-4.5 px-6">Status</th>
                                <th className="py-4.5 px-6 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                            {isLoading && activeDisputesList.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="p-12 text-center text-slate-400 font-bold text-xs uppercase tracking-widest">
                                        <div className="flex flex-col items-center justify-center">
                                            <div className="w-8 h-8 border-4 border-slate-200 border-t-[#3B7E85] rounded-full animate-spin mb-4"></div>
                                            Loading mediation queue...
                                        </div>
                                    </td>
                                </tr>
                            ) : activeDisputesList.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="p-12 text-center text-slate-400 font-bold text-xs uppercase tracking-widest">
                                        <FileText size={32} className="mx-auto mb-3 opacity-20 text-slate-400" />
                                        No disputes found matching your criteria.
                                    </td>
                                </tr>
                            ) : (
                                activeDisputesList.map(dispute => {
                                    const hasSla = !!dispute.sla_deadline;
                                    const slaDate = hasSla ? new Date(dispute.sla_deadline) : null;
                                    const isBreached = hasSla && slaDate < new Date() && !dispute.status.startsWith('RESOLVED');
                                    const displayId = dispute.id.length > 10 ? dispute.id.substring(0, 8).toUpperCase() : dispute.id.toUpperCase();
                                    
                                    return (
                                        <tr key={dispute.id} className="hover:bg-slate-50/40 transition-colors group">
                                            
                                            {/* Case ID & Due Date */}
                                            <td className="py-4.5 px-6">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="font-mono text-xs font-black text-slate-800">
                                                        #{displayId}
                                                    </span>
                                                    <button 
                                                        onClick={() => copyToClipboard(dispute.id)}
                                                        className="text-slate-400 hover:text-slate-600 transition-colors"
                                                        title="Copy Case ID"
                                                    >
                                                        <Copy size={11} />
                                                    </button>
                                                </div>
                                                
                                                <div className="flex items-center gap-2 mt-2">
                                                    <div className={`flex items-center gap-1 text-[10px] font-bold uppercase tracking-tight ${isBreached ? 'text-rose-500' : 'text-slate-400'}`}>
                                                        <Clock size={11} />
                                                        {!hasSla ? 'NO SLA (PRE-DELIVERY)' : `Due: ${slaDate.toLocaleDateString()} ${slaDate.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}`}
                                                    </div>
                                                    
                                                    {isBreached && (
                                                        <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase bg-rose-50 border border-rose-100/50 text-rose-500 tracking-wider">
                                                            SLA Breached
                                                        </span>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Parties & Product */}
                                            <td className="py-4.5 px-6">
                                                <div className="flex items-center gap-3">
                                                    {/* Avatar / Crop Icon circle */}
                                                    <div className="size-10 bg-slate-100 border border-slate-200/50 rounded-full flex items-center justify-center text-xl shadow-sm">
                                                        {dispute.emoji}
                                                    </div>
                                                    
                                                    <div>
                                                        <span className="text-xs font-black text-slate-800 uppercase tracking-wide block">
                                                            {dispute.product_name}
                                                        </span>
                                                        <span className="text-[10px] font-bold text-slate-400 mt-1 uppercase block">
                                                            <span className="text-blue-500 font-extrabold">{dispute.buyer_name}</span>
                                                            <span className="mx-1 text-slate-300 font-medium">vs</span>
                                                            <span className="text-emerald-500 font-extrabold">{dispute.seller_name}</span>
                                                        </span>
                                                        <span className="text-[9px] font-bold text-slate-400/80 font-mono mt-0.5 block">
                                                            Order: #{dispute.order_id}
                                                        </span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Issue & Severity */}
                                            <td className="py-4.5 px-6">
                                                <span className="text-xs font-black text-slate-800 uppercase tracking-wide block">
                                                    {dispute.issue_type.replace(/_/g, ' ')}
                                                </span>
                                                <div className="flex items-center gap-2 mt-1.5">
                                                    <span className={`text-[8px] px-2 py-0.5 rounded-md font-black uppercase tracking-widest border ${
                                                        dispute.severity === 'HIGH' ? 'bg-rose-50 text-rose-600 border-rose-100/50' : 
                                                        dispute.severity === 'MEDIUM' ? 'bg-orange-50 text-orange-500 border-orange-100/50' : 
                                                        'bg-emerald-50 text-emerald-600 border-emerald-100/50'
                                                    }`}>
                                                        {dispute.severity}
                                                    </span>
                                                    <span className="text-[10px] text-slate-400 font-semibold truncate max-w-[170px]" title={dispute.claimant_summary}>
                                                        {dispute.claimant_summary}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* Amount Froze / Refunded */}
                                            <td className="py-4.5 px-6">
                                                <span className="text-xs font-black text-rose-500 block">
                                                    {formatINR(dispute.locked_amount)}
                                                </span>
                                                {dispute.refund_amount !== null && dispute.refund_amount !== undefined ? (
                                                    <span className="text-[10px] font-bold text-emerald-600 mt-1 block">
                                                        Refunded: {formatINR(dispute.refund_amount)}
                                                    </span>
                                                ) : (
                                                    <span className="text-[10px] font-bold text-slate-400 mt-1 block">-</span>
                                                )}
                                            </td>

                                            {/* Tier */}
                                            <td className="py-4.5 px-6">
                                                <span className="inline-flex items-center justify-center w-7 h-6 rounded bg-[#0B192C] text-white text-[10px] font-black tracking-widest">
                                                    T{dispute.tier}
                                                </span>
                                            </td>

                                            {/* Status */}
                                            <td className="py-4.5 px-6">
                                                <span className={`inline-block px-2.5 py-1 text-[9px] font-black uppercase tracking-widest rounded-full border ${statusColors[dispute.status] || 'bg-slate-100 text-slate-600'}`}>
                                                    {statusLabels[dispute.status] || dispute.status.replace(/_/g, ' ')}
                                                </span>
                                                {dispute.resolved_at && (
                                                    <span className="text-[9px] text-slate-400 font-bold block mt-1.5">
                                                        {formatDisplayDate(dispute.resolved_at)}
                                                    </span>
                                                )}
                                            </td>

                                            {/* Action Button */}
                                            <td className="py-4.5 px-6 text-right">
                                                <button 
                                                    onClick={() => setSelectedDisputeId(dispute.id)}
                                                    className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-[#3B7E85] hover:text-white hover:border-[#3B7E85] transition-all duration-200 shadow-sm group-hover:shadow-md"
                                                >
                                                    <ChevronRight size={15} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Footer Policy info block */}
            <div className="bg-white border border-slate-100 rounded-3xl p-5 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 text-center md:text-left">
                    <div className="bg-emerald-500/10 p-3 rounded-2xl text-emerald-600 border border-emerald-100/30">
                        <ShieldCheck size={20} />
                    </div>
                    <div>
                        <h4 className="text-xs font-black text-slate-800 uppercase tracking-wider">Fair & Transparent Resolution</h4>
                        <p className="text-[11px] text-slate-400 font-bold uppercase tracking-tight mt-0.5">We ensure every dispute is handled fairly with complete transparency and seller-buyer protection.</p>
                    </div>
                </div>
                <button 
                    onClick={() => {
                        window.open('https://vaman-groups.github.io/dispute-policy', '_blank');
                    }}
                    className="w-full md:w-auto px-5 py-3 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-all font-extrabold text-xs uppercase tracking-widest flex items-center justify-center gap-2 shrink-0 shadow-sm"
                >
                    <FileText size={15} className="text-slate-400" />
                    Dispute Resolution Policy
                </button>
            </div>

            {/* Resolution Modal Overlay */}
            {selectedDisputeId && (
                <DisputeDetailModal 
                    disputeId={selectedDisputeId} 
                    onClose={() => setSelectedDisputeId(null)} 
                    onResolve={() => {
                        setSelectedDisputeId(null);
                        fetchData();
                    }}
                />
            )}
        </div>
    );
};

export default AdminDisputesCenter;
