import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    Search, Filter, ChevronRight, XCircle, Clock, MapPin, 
    Smartphone, AlertCircle, Calendar, UserX, ShieldAlert,
    ChevronDown, Info, ArrowRight, ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Helper Functions ---
const parseRejectionReason = (reasonText) => {
    if (!reasonText) return { title: 'Other Reason', desc: 'No reason specified' };
    if (reasonText.includes(':')) {
        const parts = reasonText.split(':');
        return {
            title: parts[0].trim(),
            desc: parts.slice(1).join(':').trim()
        };
    }
    const txt = reasonText.toLowerCase();
    if (txt.includes('bank') || txt.includes('account') || txt.includes('ifsc') || txt.includes('payout')) {
        return { title: 'Bank Verification Failed', desc: reasonText };
    }
    if (txt.includes('pan') || txt.includes('tax') || txt.includes('gst')) {
        return { title: 'PAN Mismatch', desc: reasonText };
    }
    if (txt.includes('document') || txt.includes('blurry') || txt.includes('clear') || txt.includes('aadhaar') || txt.includes('id ')) {
        return { title: 'Invalid Documents', desc: reasonText };
    }
    if (txt.includes('kyc') || txt.includes('incomplete') || txt.includes('missing')) {
        return { title: 'Incomplete KYC', desc: reasonText };
    }
    return { title: 'Other Reason', desc: reasonText };
};

const formatDuration = (ms) => {
    if (!ms || ms <= 0) return '1h 45m';
    const totalMinutes = Math.floor(ms / 60000);
    const days = Math.floor(totalMinutes / (24 * 60));
    const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
    const mins = totalMinutes % 60;
    
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${mins}m`;
    return `${mins}m`;
};

const formatDateTime = (dateStr) => {
    if (!dateStr) return { date: 'N/A', time: '' };
    const date = new Date(dateStr);
    const datePart = date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric'
    });
    const timePart = date.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
    return { date: datePart, time: timePart };
};

const getLocation = (item) => {
    const parts = [item.village, item.city, item.district, item.state].filter(Boolean);
    return parts.length > 0 ? parts.slice(-2).join(', ') : 'Location N/A';
};

// --- Doughnut Chart Component ---
const RejectionDoughnut = ({ sortedReasons, total }) => {
    const radius = 35;
    const circumference = 2 * Math.PI * radius; // ~219.91
    let accumulatedPercent = 0;

    const colors = [
        '#EF4444', // Red
        '#F59E0B', // Amber
        '#3B82F6', // Blue
        '#EC4899', // Pink
        '#10B981', // Emerald
        '#8B5CF6'  // Purple
    ];

    return (
        <div className="relative w-32 h-32 flex items-center justify-center mx-auto">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="transparent"
                    stroke="#F1F5F9"
                    strokeWidth="10"
                />
                {sortedReasons.map((item, index) => {
                    const pct = item.percentage;
                    if (pct <= 0) return null;
                    const strokeLength = (pct / 100) * circumference;
                    const strokeOffset = circumference - strokeLength - (accumulatedPercent / 100) * circumference;
                    accumulatedPercent += pct;

                    const color = colors[index % colors.length];

                    return (
                        <circle
                            key={item.title}
                            cx="50"
                            cy="50"
                            r={radius}
                            fill="transparent"
                            stroke={color}
                            strokeWidth="10"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeOffset}
                            strokeLinecap="round"
                            className="transition-all duration-700 ease-out"
                        />
                    );
                })}
            </svg>
            <div className="absolute flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-black text-slate-800 leading-none">{total}</span>
                <span className="text-[10px] text-slate-400 font-extrabold uppercase tracking-widest mt-0.5">Total</span>
            </div>
        </div>
    );
};

// --- Main Template Component ---
const RejectedProfilesTemplate = ({ 
    role, 
    fetchData, 
    detailPathPrefix, 
    roleLabel, 
    roleIcon 
}) => {
    const navigate = useNavigate();
    const [profiles, setProfiles] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('all'); // all, week, month, custom
    const [customRange, setCustomRange] = useState({ start: '', end: '' });
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [showGuidelines, setShowGuidelines] = useState(false);
    const [actionDropdownId, setActionDropdownId] = useState(null);

    useEffect(() => {
        const loadProfiles = async () => {
            setIsLoading(true);
            try {
                const data = await fetchData({ size: 100 });
                setProfiles(data?.items || data || []);
            } catch (err) {
                console.error(`Failed to fetch rejected ${role}:`, err);
            } finally {
                setIsLoading(false);
            }
        };
        loadProfiles();
    }, [fetchData, role]);

    // Close actions dropdown on click outside
    useEffect(() => {
        const closeDropdown = () => setActionDropdownId(null);
        window.addEventListener('click', closeDropdown);
        return () => window.removeEventListener('click', closeDropdown);
    }, []);

    // Filter and Search Logic
    const now = new Date();
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(now.getDate() - 7);
    
    const oneMonthAgo = new Date();
    oneMonthAgo.setDate(now.getDate() - 30);

    const getFilteredProfiles = () => {
        let list = profiles;

        // Apply Tab Filter
        if (activeTab === 'week') {
            list = list.filter(p => new Date(p.updated_at || p.created_at) >= oneWeekAgo);
        } else if (activeTab === 'month') {
            list = list.filter(p => new Date(p.updated_at || p.created_at) >= oneMonthAgo);
        } else if (activeTab === 'custom') {
            if (customRange.start) {
                list = list.filter(p => new Date(p.updated_at || p.created_at) >= new Date(customRange.start));
            }
            if (customRange.end) {
                const endDateTime = new Date(customRange.end);
                endDateTime.setHours(23, 59, 59, 999);
                list = list.filter(p => new Date(p.updated_at || p.created_at) <= endDateTime);
            }
        }

        // Apply Search Term
        if (searchTerm.trim()) {
            const query = searchTerm.toLowerCase();
            list = list.filter(p => 
                p.full_name?.toLowerCase().includes(query) ||
                p.mobile_number?.includes(query) ||
                p.id?.toString().includes(query) ||
                p.rejection_reason?.toLowerCase().includes(query)
            );
        }

        return list;
    };

    const filteredList = getFilteredProfiles();

    // Stats calculations (always computed on all profiles to represent overall state)
    const totalCount = profiles.length;
    const weekCount = profiles.filter(p => new Date(p.updated_at || p.created_at) >= oneWeekAgo).length;
    const monthCount = profiles.filter(p => new Date(p.updated_at || p.created_at) >= oneMonthAgo).length;

    // Calculate Rejection Time Stats
    let totalMs = 0;
    let validDiffCount = 0;
    profiles.forEach(p => {
        if (p.created_at && p.updated_at) {
            const diff = new Date(p.updated_at) - new Date(p.created_at);
            if (diff > 0) {
                totalMs += diff;
                validDiffCount++;
            }
        }
    });
    const avgRejectionTimeStr = validDiffCount > 0 ? formatDuration(totalMs / validDiffCount) : '1h 45m';

    // Calculate Rejection Reasons breakdown
    const reasonsMap = {};
    profiles.forEach(p => {
        const { title } = parseRejectionReason(p.rejection_reason);
        reasonsMap[title] = (reasonsMap[title] || 0) + 1;
    });

    const sortedReasons = Object.entries(reasonsMap)
        .map(([title, count]) => ({
            title,
            count,
            percentage: totalCount > 0 ? Math.round((count / totalCount) * 100) : 0
        }))
        .sort((a, b) => b.count - a.count);

    const commonReasonsCount = sortedReasons.length;

    // Recent Rejections (top 3)
    const recentRejections = [...profiles]
        .sort((a, b) => new Date(b.updated_at || b.created_at) - new Date(a.updated_at || a.created_at))
        .slice(0, 3);

    const colors = [
        'bg-red-500', // Red
        'bg-amber-500', // Amber
        'bg-blue-500', // Blue
        'bg-pink-500', // Pink
        'bg-emerald-500', // Emerald
        'bg-purple-500'  // Purple
    ];

    if (isLoading) {
        return (
            <div className="space-y-6 animate-pulse">
                <div className="h-10 bg-slate-200 rounded-2xl w-1/3" />
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="h-28 bg-slate-200 rounded-[2rem]" />
                    ))}
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-2 h-96 bg-slate-200 rounded-[2.5rem]" />
                    <div className="h-96 bg-slate-200 rounded-[2.5rem]" />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-8 pb-10">
            {/* Top Header section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                        Rejected Profiles
                    </h2>
                    <p className="text-slate-500 text-sm mt-1">Review applications that were declined</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                    <div className="relative group md:w-80 w-full">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-slate-600 transition-colors" size={18} />
                        <input
                            type="text"
                            placeholder="Search by name or mobile number..."
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="w-full h-12 pl-11 pr-4 bg-white border border-slate-200 rounded-2xl outline-none text-slate-700 transition-all focus:border-slate-400/50 text-sm shadow-sm"
                        />
                    </div>
                    <div className="relative">
                        <button 
                            onClick={() => setShowDatePicker(!showDatePicker)}
                            className={`p-3 bg-white border border-slate-200 rounded-2xl text-slate-500 hover:text-slate-700 transition-colors shadow-sm flex items-center gap-2 ${showDatePicker ? 'border-slate-400 bg-slate-55' : ''}`}
                        >
                            <Filter size={18} />
                            <span className="text-xs font-bold hidden sm:inline">Filters</span>
                        </button>
                        {showDatePicker && (
                            <div className="absolute right-0 mt-3 p-5 bg-white border border-slate-200 rounded-[2rem] shadow-2xl z-50 w-72 space-y-4 animate-in fade-in slide-in-from-top-2 duration-200">
                                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest">Custom Date Filter</h4>
                                <div className="space-y-3">
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-400 block mb-1">FROM</label>
                                        <input 
                                            type="date" 
                                            value={customRange.start} 
                                            onChange={(e) => {
                                                setCustomRange(prev => ({ ...prev, start: e.target.value }));
                                                setActiveTab('custom');
                                            }}
                                            className="w-full h-10 border border-slate-200 rounded-xl px-3 text-xs outline-none text-slate-700" 
                                        />
                                    </div>
                                    <div>
                                        <label className="text-[10px] font-bold text-slate-400 block mb-1">TO</label>
                                        <input 
                                            type="date" 
                                            value={customRange.end} 
                                            onChange={(e) => {
                                                setCustomRange(prev => ({ ...prev, end: e.target.value }));
                                                setActiveTab('custom');
                                            }}
                                            className="w-full h-10 border border-slate-200 rounded-xl px-3 text-xs outline-none text-slate-700" 
                                        />
                                    </div>
                                </div>
                                <div className="flex gap-2 pt-2">
                                    <button 
                                        onClick={() => {
                                            setCustomRange({ start: '', end: '' });
                                            setActiveTab('all');
                                            setShowDatePicker(false);
                                        }}
                                        className="flex-1 py-2 text-xs font-semibold text-slate-500 bg-slate-50 rounded-xl border hover:bg-slate-100 transition-colors"
                                    >
                                        Reset
                                    </button>
                                    <button 
                                        onClick={() => setShowDatePicker(false)}
                                        className="flex-1 py-2 text-xs font-semibold text-white bg-slate-800 rounded-xl hover:bg-slate-900 transition-colors"
                                    >
                                        Apply
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* Stats Overview Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {/* Stat 1: Total */}
                <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-5 transition-all hover:shadow-md">
                    <div className="p-4 rounded-2xl bg-rose-50 text-rose-500 shrink-0">
                        <UserX size={26} />
                    </div>
                    <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block leading-tight">Total Rejected</span>
                        <span className="text-2xl font-black text-slate-800 block mt-1">{totalCount}</span>
                        <span className="text-[10px] font-semibold text-slate-400 block mt-0.5">All time</span>
                    </div>
                </div>

                {/* Stat 2: This Week */}
                <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-5 transition-all hover:shadow-md">
                    <div className="p-4 rounded-2xl bg-amber-50 text-amber-500 shrink-0">
                        <Calendar size={26} />
                    </div>
                    <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block leading-tight">This Week</span>
                        <span className="text-2xl font-black text-slate-800 block mt-1">{weekCount}</span>
                        <span className="text-[10px] font-semibold text-slate-400 block mt-0.5">Rejected</span>
                    </div>
                </div>

                {/* Stat 3: Avg Time to Reject */}
                <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-5 transition-all hover:shadow-md">
                    <div className="p-4 rounded-2xl bg-violet-50 text-violet-500 shrink-0">
                        <Clock size={26} />
                    </div>
                    <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block leading-tight">Avg. Time to Reject</span>
                        <span className="text-2xl font-black text-slate-800 block mt-1">{avgRejectionTimeStr}</span>
                        <span className="text-[10px] font-semibold text-slate-400 block mt-0.5">After application</span>
                    </div>
                </div>

                {/* Stat 4: Common Reasons */}
                <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm flex items-center gap-5 transition-all hover:shadow-md">
                    <div className="p-4 rounded-2xl bg-sky-50 text-sky-500 shrink-0">
                        <ShieldAlert size={26} />
                    </div>
                    <div>
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block leading-tight">Common Reasons</span>
                        <span className="text-2xl font-black text-slate-800 block mt-1">{commonReasonsCount}</span>
                        <span className="text-[10px] font-semibold text-slate-400 block mt-0.5">Top reasons</span>
                    </div>
                </div>
            </div>

            {/* Split Layout: List Left, Analytics Sidebar Right */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                
                {/* Left side: List / Table */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Navigation Filter Tabs */}
                    <div className="flex flex-wrap gap-2 p-1.5 bg-slate-100/70 rounded-2xl w-max">
                        <button
                            onClick={() => setActiveTab('all')}
                            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'all' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            All Rejected ({totalCount})
                        </button>
                        <button
                            onClick={() => setActiveTab('week')}
                            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'week' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            This Week ({weekCount})
                        </button>
                        <button
                            onClick={() => setActiveTab('month')}
                            className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'month' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                        >
                            This Month ({monthCount})
                        </button>
                        {customRange.start && (
                            <button
                                onClick={() => setActiveTab('custom')}
                                className={`px-5 py-2.5 rounded-xl text-xs font-bold transition-all ${activeTab === 'custom' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                            >
                                Custom Range
                            </button>
                        )}
                    </div>

                    {/* Table-list Container */}
                    <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full border-collapse">
                                <thead>
                                    <tr className="border-b border-slate-100 text-left">
                                        <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Applicant</th>
                                        <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Mobile</th>
                                        <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Rejected On</th>
                                        <th className="px-6 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest">Reason</th>
                                        <th className="px-8 py-5 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <AnimatePresence mode="popLayout">
                                        {filteredList.length > 0 ? (
                                            filteredList.map((item) => {
                                                const initials = item.full_name ? item.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() : 'U';
                                                const { date: rDate, time: rTime } = formatDateTime(item.updated_at || item.created_at);
                                                const { title, desc } = parseRejectionReason(item.rejection_reason);

                                                return (
                                                    <motion.tr
                                                        key={item.id}
                                                        layout
                                                        initial={{ opacity: 0, y: 15 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        exit={{ opacity: 0, scale: 0.95 }}
                                                        transition={{ duration: 0.2 }}
                                                        className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors"
                                                    >
                                                        {/* Applicant */}
                                                        <td className="px-8 py-6">
                                                            <div className="flex items-center gap-4">
                                                                <div className="size-12 rounded-2xl bg-slate-100 flex items-center justify-center font-bold text-slate-600 text-sm">
                                                                    {initials}
                                                                </div>
                                                                <div className="flex flex-col">
                                                                    <h4 className="font-bold text-slate-800 leading-tight">{item.full_name || 'Incomplete Profile'}</h4>
                                                                    <span className="text-[10px] font-semibold text-slate-400 mt-0.5">
                                                                        {roleLabel} • {getLocation(item)}
                                                                    </span>
                                                                    <div className="mt-1">
                                                                        <span className="inline-block bg-slate-100 text-slate-500 text-[9px] font-extrabold px-2 py-0.5 rounded uppercase tracking-wider">
                                                                            ID: VAM-{role.toUpperCase().slice(0, 3)}-{item.id}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>

                                                        {/* Mobile */}
                                                        <td className="px-6 py-6 whitespace-nowrap">
                                                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                                                                <Smartphone size={14} className="text-slate-400" />
                                                                {item.mobile_number || item.user?.mobile_number || 'N/A'}
                                                            </div>
                                                        </td>

                                                        {/* Rejected On */}
                                                        <td className="px-6 py-6 whitespace-nowrap">
                                                            <div className="flex flex-col gap-0.5 text-xs font-semibold text-slate-700">
                                                                <span className="flex items-center gap-1.5">
                                                                    <Calendar size={13} className="text-slate-400" />
                                                                    {rDate}
                                                                </span>
                                                                <span className="text-[10px] text-slate-400 font-bold ml-5">{rTime}</span>
                                                            </div>
                                                        </td>

                                                        {/* Rejection Reason */}
                                                        <td className="px-6 py-6">
                                                            <div className="space-y-0.5">
                                                                <span className="text-xs font-bold text-red-500 block">
                                                                    {title}
                                                                </span>
                                                                <p className="text-[11px] font-semibold text-slate-400 leading-relaxed max-w-[200px] line-clamp-2" title={desc}>
                                                                    {desc}
                                                                </p>
                                                            </div>
                                                        </td>

                                                        {/* Actions */}
                                                        <td className="px-8 py-6 text-right relative">
                                                            <div className="flex items-center justify-end gap-2">
                                                                <button
                                                                    onClick={() => navigate(`${detailPathPrefix}/${item.id}`)}
                                                                    className="px-4 py-2 bg-slate-50 border border-slate-200 hover:border-slate-300 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 transition-all flex items-center gap-1.5"
                                                                >
                                                                    View Details
                                                                </button>
                                                                <div className="relative">
                                                                    <button 
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setActionDropdownId(actionDropdownId === item.id ? null : item.id);
                                                                        }}
                                                                        className="p-2 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-xl text-slate-500 hover:text-slate-700 transition-colors"
                                                                    >
                                                                        <ChevronDown size={14} />
                                                                    </button>
                                                                    {actionDropdownId === item.id && (
                                                                        <div className="absolute right-0 mt-2 p-2 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 w-44 text-left animate-in fade-in slide-in-from-top-1 duration-150">
                                                                            <button 
                                                                                onClick={() => {
                                                                                    const num = item.mobile_number || item.user?.mobile_number;
                                                                                    if (num) navigator.clipboard.writeText(num);
                                                                                    alert('Mobile number copied to clipboard');
                                                                                }}
                                                                                className="w-full px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors text-left"
                                                                            >
                                                                                Copy Mobile Number
                                                                            </button>
                                                                            <button 
                                                                                onClick={() => navigate(`/admin/audit`)}
                                                                                className="w-full px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded-xl transition-colors text-left"
                                                                            >
                                                                                View Audit Logs
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </td>
                                                    </motion.tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan="5" className="py-20 text-center">
                                                    <div className="bg-slate-50 p-5 rounded-full inline-block mb-4 text-slate-400 border">
                                                        {roleIcon || <UserX size={36} />}
                                                    </div>
                                                    <h4 className="text-slate-800 font-bold tracking-tight text-base">No rejected profiles found</h4>
                                                    <p className="text-slate-400 text-sm mt-1 max-w-sm mx-auto px-4">
                                                        {searchTerm ? 'Try adjusting your search query or clear the filter.' : `Excellent! No ${roleLabel.toLowerCase()} profiles are currently in rejected state.`}
                                                    </p>
                                                </td>
                                            </tr>
                                        )}
                                    </AnimatePresence>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                {/* Right side: Sidebar Analytics */}
                <div className="space-y-6">
                    {/* Top Reasons Card */}
                    <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
                        <div>
                            <h3 className="font-bold text-slate-800 text-lg">Top Rejection Reasons</h3>
                            <p className="text-slate-400 text-xs mt-0.5">Distribution across all rejections</p>
                        </div>

                        {totalCount > 0 ? (
                            <>
                                <RejectionDoughnut sortedReasons={sortedReasons} total={totalCount} />
                                <div className="space-y-3 pt-3">
                                    {sortedReasons.slice(0, 5).map((item, index) => {
                                        const dotColors = [
                                            'bg-red-500', 'bg-amber-500', 'bg-blue-500', 'bg-pink-500', 'bg-emerald-500', 'bg-purple-500'
                                        ];
                                        return (
                                            <div key={item.title} className="flex items-center justify-between text-xs">
                                                <div className="flex items-center gap-2 text-slate-600 font-semibold truncate max-w-[160px]">
                                                    <span className={`size-2 rounded-full ${dotColors[index % dotColors.length]} shrink-0`} />
                                                    <span className="truncate">{item.title}</span>
                                                </div>
                                                <span className="text-slate-400 font-bold shrink-0">
                                                    <strong className="text-slate-700">{item.count}</strong> ({item.percentage}%)
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <div className="py-10 text-center text-slate-400 text-xs font-semibold">
                                No statistics available (0 records)
                            </div>
                        )}
                    </div>

                    {/* Recent Rejections Card */}
                    <div className="bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm space-y-6">
                        <div className="flex justify-between items-center">
                            <div>
                                <h3 className="font-bold text-slate-800 text-lg">Recent Rejections</h3>
                                <p className="text-slate-400 text-xs mt-0.5">Latest updates</p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {recentRejections.length > 0 ? (
                                recentRejections.map((item) => {
                                    const { title } = parseRejectionReason(item.rejection_reason);
                                    const { date: rDate, time: rTime } = formatDateTime(item.updated_at || item.created_at);
                                    return (
                                        <div key={item.id} className="flex gap-4 items-start pb-4 border-b border-slate-50 last:border-0 last:pb-0">
                                            <span className="size-2 rounded-full bg-red-500 mt-1.5 shrink-0" />
                                            <div>
                                                <h4 className="text-xs font-bold text-slate-800">{item.full_name || 'Incomplete Profile'}</h4>
                                                <p className="text-[10px] text-red-500 font-semibold mt-0.5 uppercase tracking-wider">{title}</p>
                                                <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">{rDate} • {rTime}</span>
                                            </div>
                                        </div>
                                    );
                                })
                            ) : (
                                <div className="text-center py-6 text-slate-400 text-xs font-semibold">
                                    No recent activity
                                </div>
                            )}
                        </div>

                        {profiles.length > 0 && (
                            <button
                                onClick={() => setActiveTab('all')}
                                className="w-full py-3 border border-slate-200 hover:bg-slate-50 rounded-2xl text-xs font-bold text-slate-700 transition-colors flex items-center justify-center gap-1.5"
                            >
                                View All Rejections
                            </button>
                        )}
                    </div>
                </div>
            </div>

            {/* Bottom Security / Guidelines Banner */}
            <div className="bg-emerald-50/50 border border-emerald-100 rounded-[2rem] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 transition-all hover:bg-emerald-50">
                <div className="flex items-start gap-4">
                    <div className="bg-emerald-500 text-white p-3 rounded-2xl shrink-0 shadow-lg shadow-emerald-500/10">
                        <Info size={20} />
                    </div>
                    <div>
                        <h4 className="font-bold text-slate-800 mb-0.5 text-sm">Ensure Accuracy & Security</h4>
                        <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                            Review each application carefully. Rejected applicants can modify their profiles and reapply after fixing the highlighted issues.
                        </p>
                    </div>
                </div>
                <button 
                    onClick={() => setShowGuidelines(true)}
                    className="px-5 py-3 bg-white border border-slate-200 hover:border-slate-300 rounded-2xl text-xs font-bold text-slate-700 shadow-sm shrink-0 transition-colors"
                >
                    Rejection Guidelines
                </button>
            </div>

            {/* Rejection Guidelines Modal */}
            {showGuidelines && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowGuidelines(false)} />
                    <div className="relative bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl p-8 sm:p-10 animate-in fade-in zoom-in duration-200 max-h-[85vh] overflow-y-auto">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-2xl font-black text-slate-800 tracking-tight">KYC Rejection Guidelines</h3>
                            <button onClick={() => setShowGuidelines(false)} className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 transition-all font-bold">
                                ✕
                            </button>
                        </div>
                        <div className="space-y-6 text-sm text-slate-600 font-semibold leading-relaxed">
                            <div className="p-4 bg-red-50 border border-red-100 rounded-2xl space-y-2">
                                <h4 className="font-bold text-red-800 flex items-center gap-2">
                                    <ShieldAlert size={16} /> Important Policy Rule
                                </h4>
                                <p className="text-xs text-red-600">
                                    Always write a clear and concise rejection reason. This message is directly visible to users on their mobile apps and guides them on how to fix their submission.
                                </p>
                            </div>
                            <div className="space-y-4">
                                <h5 className="font-extrabold text-slate-800 uppercase tracking-wider text-xs">Standard Rejection Grounds:</h5>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-4 bg-slate-50 border rounded-2xl space-y-1">
                                        <h6 className="font-bold text-slate-700">1. Invalid Documents</h6>
                                        <p className="text-xs text-slate-400">ID upload is blurry, cutoff, expired, or doesn't match the details entered by the applicant.</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 border rounded-2xl space-y-1">
                                        <h6 className="font-bold text-slate-700">2. Bank Verification Failed</h6>
                                        <p className="text-xs text-slate-400">IFSC code is invalid, bank account is closed, or name on bank passbook does not match ID.</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 border rounded-2xl space-y-1">
                                        <h6 className="font-bold text-slate-700">3. PAN Mismatch</h6>
                                        <p className="text-xs text-slate-400">Tax identification details or PAN card details do not match the registered user's legal name.</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 border rounded-2xl space-y-1">
                                        <h6 className="font-bold text-slate-700">4. Incomplete KYC</h6>
                                        <p className="text-xs text-slate-400">Required fields like photo selfie, location coordinates, or business details are missing/invalid.</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="mt-8 border-t border-slate-100 pt-6">
                            <button
                                onClick={() => setShowGuidelines(false)}
                                className="w-full py-3 bg-slate-800 hover:bg-slate-900 text-white rounded-2xl text-xs font-bold transition-all shadow-lg"
                            >
                                I Understand
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RejectedProfilesTemplate;
