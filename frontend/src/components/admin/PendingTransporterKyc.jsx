import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
    Search, Filter, Clock, Calendar, Smartphone, Eye, X, 
    FileText, Image as ImageIcon, Shield, ChevronLeft, ChevronRight, 
    ChevronDown, UserCheck, Award, Truck
} from 'lucide-react';
import adminService from '../../services/admin';

// Deterministic virtual sub-status for rich mockup experience
const getVirtualKycStatus = (id) => {
    const idStr = String(id || '');
    const charCodeSum = idStr.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
    const rem = charCodeSum % 3;
    if (rem === 0) return 'NEW';
    if (rem === 1) return 'IN_REVIEW';
    return 'FOLLOW_UP';
};

const PendingTransporterKyc = () => {
    const navigate = useNavigate();
    const [transporters, setTransporters] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('ALL'); // 'ALL', 'NEW', 'IN_REVIEW', 'FOLLOW_UP'
    const [previewDoc, setPreviewDoc] = useState(null);

    // Pagination & Search
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);
    const [totalCount, setTotalCount] = useState(0);
    const [debouncedSearch, setDebouncedSearch] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [showFilters, setShowFilters] = useState(false);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchTerm);
            setCurrentPage(1);
        }, 500);
        return () => clearTimeout(timer);
    }, [searchTerm]);

    const fetchTransporters = async () => {
        try {
            setIsLoading(true);
            const params = {
                status: 'PENDING',
                page: currentPage,
                size: pageSize,
                search: debouncedSearch
            };
            if (startDate) params.start_date = new Date(startDate).toISOString();
            if (endDate) params.end_date = new Date(endDate).toISOString();
            
            const data = await adminService.getTransporters(params);
            setTransporters(data?.items || []);
            setTotalCount(data?.total || 0);
        } catch (err) {
            console.error('Failed to load transporters pending KYC:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchTransporters();
    }, [currentPage, pageSize, debouncedSearch, startDate, endDate]);

    // Process and enrich transporters list with sub-statuses
    const enrichedTransporters = transporters.map(t => ({
        ...t,
        subStatus: getVirtualKycStatus(t.id)
    }));

    // Filter by tab (client-side mock for current page since this is virtual)
    const paginatedTransporters = activeTab === 'ALL' 
        ? enrichedTransporters 
        : enrichedTransporters.filter(t => t.subStatus === activeTab);

    // Pagination calculations
    const totalResults = totalCount;
    const totalPages = Math.ceil(totalResults / pageSize) || 1;
    const startIndex = (currentPage - 1) * pageSize;

    // Tab Counts (Mocked based on total)
    const allCount = totalCount;
    const newCount = Math.floor(totalCount / 3);
    const inReviewCount = Math.floor(totalCount / 3);
    const followUpCount = totalCount - newCount - inReviewCount;

    const tabs = [
        { id: 'ALL', label: 'All Pending', count: allCount },
        { id: 'NEW', label: 'New', count: newCount },
        { id: 'IN_REVIEW', label: 'In Review', count: inReviewCount },
        { id: 'FOLLOW_UP', label: 'Follow Up', count: followUpCount }
    ];

    const formatAppliedTime = (dateStr) => {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const formatAppliedDate = (dateStr) => {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    };

    const isPDF = (url) => url?.toLowerCase().endsWith('.pdf');

    if (isLoading) return (
        <div className="space-y-6 max-w-7xl mx-auto font-sans">
            <div className="h-16 bg-white rounded-3xl animate-pulse" />
            <div className="grid grid-cols-4 gap-4">
                {[1, 2, 3, 4].map(i => <div key={i} className="h-28 bg-white rounded-3xl animate-pulse" />)}
            </div>
            <div className="h-96 bg-white rounded-[2.5rem] animate-pulse" />
        </div>
    );

    return (
        <div className="space-y-6 max-w-7xl mx-auto font-sans text-slate-800">
            {/* Top Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-6">
                <div>
                    <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        <Truck size={28} className="text-teal-600" />
                        Pending Transporter KYC
                    </h1>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-full text-slate-400 text-[10px] font-black tracking-widest uppercase">
                    <Calendar size={13} className="text-slate-400" />
                    {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
                </div>
            </div>

            {/* Main Container Card */}
            <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm space-y-6">
                
                {/* Applications Header */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                        <div className="size-10 bg-teal-50 text-teal-600 border border-teal-100 rounded-xl flex items-center justify-center shadow-sm">
                            <Clock size={20} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-slate-900 tracking-tight">Pending KYC Applications</h2>
                            <p className="text-xs text-slate-400 font-semibold mt-0.5">
                                Review and verify transporter applications before granting access.
                            </p>
                        </div>
                    </div>

                    {/* Search and Filters */}
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input 
                                type="text" 
                                placeholder="Search by name or mobile number..." 
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-xs font-bold outline-none text-slate-700 bg-white focus:ring-2 focus:ring-teal-550/20 focus:border-teal-600 w-72 transition-shadow"
                            />
                        </div>
                        <button 
                            onClick={() => setShowFilters(!showFilters)}
                            className={`flex items-center gap-2 px-4 py-2.5 border rounded-xl text-xs font-black transition-colors ${showFilters ? 'bg-teal-50 border-teal-200 text-teal-600' : 'border-slate-200 text-slate-500 bg-white hover:bg-slate-50'}`}
                        >
                            <Filter size={14} />
                            Filters
                        </button>
                    </div>
                </div>

                {/* Filter Panel */}
                {showFilters && (
                    <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 flex flex-col sm:flex-row gap-4 items-end animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="flex-1 w-full space-y-1.5">
                            <label className="text-xs font-semibold text-slate-500 ml-1">Start Date (Applied)</label>
                            <input 
                                type="date" 
                                value={startDate}
                                onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
                                className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl outline-none text-slate-700 focus:border-teal-600/50 text-sm transition-all"
                            />
                        </div>
                        <div className="flex-1 w-full space-y-1.5">
                            <label className="text-xs font-semibold text-slate-500 ml-1">End Date (Applied)</label>
                            <input 
                                type="date" 
                                value={endDate}
                                onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                                className="w-full h-10 px-3 bg-white border border-slate-200 rounded-xl outline-none text-slate-700 focus:border-teal-600/50 text-sm transition-all"
                            />
                        </div>
                        <button 
                            onClick={() => { setStartDate(''); setEndDate(''); setCurrentPage(1); }}
                            className="h-10 px-5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 rounded-xl text-sm font-bold transition-colors"
                        >
                            Clear
                        </button>
                    </div>
                )}

                {/* KPI Metrics Summary Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* 1. Pending Applications */}
                    <div className="bg-slate-50/60 border border-slate-100 rounded-3xl p-5 flex items-center gap-4">
                        <div className="size-11 bg-orange-100/50 text-orange-600 rounded-2xl flex items-center justify-center shrink-0">
                            <FileText size={18} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-slate-450 uppercase tracking-widest">Pending Applications</p>
                            <h3 className="text-xl font-black text-slate-800 leading-none mt-1">{transporters.length}</h3>
                            <p className="text-[9px] text-slate-400 font-bold mt-1">Awaiting verification</p>
                        </div>
                    </div>
                    {/* 2. Verified Today */}
                    <div className="bg-slate-50/60 border border-slate-100 rounded-3xl p-5 flex items-center gap-4">
                        <div className="size-11 bg-teal-100/50 text-teal-600 rounded-2xl flex items-center justify-center shrink-0">
                            <UserCheck size={18} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-slate-450 uppercase tracking-widest">Verified Today</p>
                            <h3 className="text-xl font-black text-slate-800 leading-none mt-1">6</h3>
                            <p className="text-[9px] text-teal-600 font-bold mt-1">Applications approved</p>
                        </div>
                    </div>
                    {/* 3. Avg. Verification Time */}
                    <div className="bg-slate-50/60 border border-slate-100 rounded-3xl p-5 flex items-center gap-4">
                        <div className="size-11 bg-blue-100/50 text-blue-600 rounded-2xl flex items-center justify-center shrink-0">
                            <Clock size={18} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-slate-450 uppercase tracking-widest">Avg. Verification Time</p>
                            <h3 className="text-xl font-black text-slate-800 leading-none mt-1">2h 15m</h3>
                            <p className="text-[9px] text-blue-600 font-bold mt-1">Faster than yesterday</p>
                        </div>
                    </div>
                    {/* 4. This Week */}
                    <div className="bg-slate-50/60 border border-slate-100 rounded-3xl p-5 flex items-center gap-4">
                        <div className="size-11 bg-purple-100/50 text-purple-600 rounded-2xl flex items-center justify-center shrink-0">
                            <Award size={18} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-slate-450 uppercase tracking-widest">This Week</p>
                            <h3 className="text-xl font-black text-slate-800 leading-none mt-1">38</h3>
                            <p className="text-[9px] text-slate-400 font-bold mt-1">Total applications</p>
                        </div>
                    </div>
                </div>

                {/* Sub-status filter Tabs */}
                <div className="flex gap-2 border-b border-slate-100 pb-5">
                    {tabs.map(tab => {
                        const isSelected = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 border ${
                                    isSelected
                                        ? 'bg-[#0F766E] text-white border-[#0F766E] shadow-sm'
                                        : 'text-slate-500 border-slate-200/60 bg-white hover:border-slate-300'
                                }`}
                            >
                                {tab.label}
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${
                                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-150 text-slate-400'
                                }`}>
                                    {tab.count}
                                </span>
                            </button>
                        );
                    })}
                </div>

                {/* Applications Data Table */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50/50 text-[10px] font-black uppercase tracking-widest text-slate-400 border-b border-slate-100/80">
                                <th className="px-4 py-4.5 w-64">Applicant</th>
                                <th className="px-4 py-4.5 w-52">Mobile Number</th>
                                <th className="px-4 py-4.5 w-52">Applied On</th>
                                <th className="px-4 py-4.5 w-60">Status</th>
                                <th className="px-4 py-4.5 w-24 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {paginatedTransporters.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="p-16 text-center text-slate-400">
                                        <FileText size={36} className="mx-auto mb-3 opacity-60" />
                                        <p className="text-xs font-bold uppercase tracking-wider">No pending applications found</p>
                                    </td>
                                </tr>
                            ) : (
                                paginatedTransporters.map(t => {
                                    const initial = t.full_name ? t.full_name[0] : 'T';
                                    const customId = `TRN-2026-${String(t.id).slice(0, 4).toUpperCase()}`;

                                    return (
                                        <tr key={t.id} className="hover:bg-slate-55/20 transition-colors group">
                                            {/* APPLICANT */}
                                            <td className="px-4 py-5">
                                                <div className="flex items-center gap-3.5">
                                                    <div className="size-11 rounded-2xl bg-teal-50 text-teal-700 border border-teal-100 flex items-center justify-center font-black text-base shadow-sm shrink-0">
                                                        {initial}
                                                    </div>
                                                    <div>
                                                        <h4 className="text-xs font-black text-slate-800 group-hover:text-teal-700 transition-colors">{t.full_name || 'Incomplete Profile'}</h4>
                                                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                                                            <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider ${
                                                                t.subStatus === 'NEW' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                                                                t.subStatus === 'IN_REVIEW' ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                                                                'bg-purple-50 text-purple-600 border border-purple-100'
                                                            }`}>
                                                                {t.subStatus === 'NEW' ? 'New' : t.subStatus === 'IN_REVIEW' ? 'In Review' : 'Follow Up'}
                                                            </span>
                                                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wide">ID: {customId}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* MOBILE NUMBER */}
                                            <td className="px-4 py-5">
                                                <div className="flex items-center gap-1.5 text-xs text-slate-700 font-bold">
                                                    <Smartphone size={13} className="text-teal-600" />
                                                    <span>{t.mobile_number || '—'}</span>
                                                </div>
                                            </td>

                                            {/* APPLIED ON */}
                                            <td className="px-4 py-5">
                                                <div className="flex items-center gap-2">
                                                    <Calendar size={13} className="text-[#0D9488]" />
                                                    <div>
                                                        <span className="text-xs font-bold text-slate-700 block leading-tight">{formatAppliedDate(t.created_at)}</span>
                                                        <span className="text-[10px] text-slate-400 font-semibold mt-0.5 block leading-none">{formatAppliedTime(t.created_at)}</span>
                                                    </div>
                                                </div>
                                            </td>

                                            {/* STATUS */}
                                            <td className="px-4 py-5">
                                                {t.subStatus === 'NEW' && (
                                                    <div className="flex flex-col">
                                                        <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest flex items-center gap-1.5">
                                                            <span className="size-1.5 bg-amber-500 rounded-full animate-pulse" /> Pending
                                                        </span>
                                                        <span className="text-[9px] text-slate-400 font-semibold mt-0.5">Awaiting review</span>
                                                    </div>
                                                )}
                                                {t.subStatus === 'IN_REVIEW' && (
                                                    <div className="flex flex-col">
                                                        <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest flex items-center gap-1.5">
                                                            <span className="size-1.5 bg-blue-500 rounded-full" /> In Review
                                                        </span>
                                                        <span className="text-[9px] text-slate-400 font-semibold mt-0.5">Under verification</span>
                                                    </div>
                                                )}
                                                {t.subStatus === 'FOLLOW_UP' && (
                                                    <div className="flex flex-col">
                                                        <span className="text-[10px] font-black text-purple-600 uppercase tracking-widest flex items-center gap-1.5">
                                                            <span className="size-1.5 bg-purple-500 rounded-full" /> Follow Up
                                                        </span>
                                                        <span className="text-[9px] text-slate-400 font-semibold mt-0.5">Pending document</span>
                                                    </div>
                                                )}
                                            </td>

                                            {/* ACTIONS */}
                                            <td className="px-4 py-5 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button 
                                                        onClick={() => navigate(`/admin/transporter-review/${t.id}`)}
                                                        className="px-3.5 py-2 border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 rounded-xl text-[10px] font-black uppercase tracking-wider transition-colors shadow-sm flex items-center gap-1.5"
                                                    >
                                                        <Eye size={12} />
                                                        View Details
                                                    </button>
                                                    <button 
                                                        onClick={() => t.id_document_url && setPreviewDoc(t)}
                                                        disabled={!t.id_document_url}
                                                        className="p-2 border border-slate-200 rounded-xl text-slate-400 hover:text-slate-700 disabled:opacity-40 transition-colors"
                                                    >
                                                        <ChevronDown size={13} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Footer compliant banner */}
                <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3 text-xs">
                        <div className="size-8 bg-[#E8F5E9] text-[#2E7D32] rounded-lg flex items-center justify-center shrink-0">
                            <Shield size={16} />
                        </div>
                        <div>
                            <p className="font-black text-slate-800 leading-none">Secure & Compliant</p>
                            <p className="text-[10px] text-slate-400 font-bold mt-1">All KYC documents are encrypted and stored securely. We comply with RBI & data protection guidelines.</p>
                        </div>
                    </div>
                    <button 
                        onClick={() => alert('KYC Guidelines: Verify government ID, confirm bank account validity, and verify mobile ownership matches applicant identity.')}
                        className="px-4 py-2 bg-white hover:bg-slate-55 border border-slate-200 text-slate-700 rounded-xl text-[10px] font-black uppercase tracking-widest transition-colors shrink-0 shadow-sm"
                    >
                        KYC Guidelines
                    </button>
                </div>

                {/* Pagination Controls */}
                {totalResults > 0 && (
                    <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                            Showing {startIndex + 1} to {Math.min(startIndex + pageSize, totalResults)} of {totalResults.toLocaleString()} results
                        </span>
                        
                        <div className="flex items-center gap-5">
                            {/* Rows per page */}
                            <div className="flex items-center gap-2">
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Rows per page</span>
                                <div className="relative">
                                    <select 
                                        value={pageSize}
                                        onChange={e => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                                        className="pl-2.5 pr-6 py-1.5 border border-slate-200 rounded-xl text-xs font-bold outline-none cursor-pointer bg-white text-slate-600 appearance-none min-w-[55px]"
                                    >
                                        <option value={5}>5</option>
                                        <option value={10}>10</option>
                                        <option value={20}>20</option>
                                    </select>
                                    <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* Page navigation */}
                            <div className="flex items-center gap-1.5">
                                <button 
                                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                    disabled={currentPage === 1}
                                    className="p-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-55 text-slate-505 disabled:opacity-40 disabled:hover:bg-white transition-colors"
                                >
                                    <ChevronLeft size={13} />
                                </button>
                                
                                <span className="text-xs font-extrabold text-slate-700 bg-slate-55 border border-slate-100 px-3.5 py-1.5 rounded-xl">
                                    {currentPage} / {totalPages}
                                </span>

                                <button 
                                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                    disabled={currentPage === totalPages}
                                    className="p-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-55 text-slate-505 disabled:opacity-40 disabled:hover:bg-white transition-colors"
                                >
                                    <ChevronRight size={13} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Document Preview Modal */}
            {previewDoc && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
                    <div className="relative bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 flex flex-col h-[85vh] border border-slate-100">
                        {/* Modal Header */}
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-white sticky top-0 z-10">
                            <div>
                                <h3 className="text-xl font-bold text-slate-800 tracking-tight">{previewDoc.full_name}</h3>
                                <p className="text-xs text-slate-450 font-semibold">Verify Identity Document</p>
                            </div>
                            <button
                                onClick={() => setPreviewDoc(null)}
                                className="p-2 hover:bg-slate-100 rounded-xl text-slate-400 transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Content */}
                        <div className="flex-1 overflow-y-auto p-8 bg-slate-50/50">
                            <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 h-full">
                                {/* Details Panel */}
                                <div className="lg:col-span-1 space-y-4">
                                    <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4 font-bold text-xs">
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Transporter Name</p>
                                            <p className="text-slate-700">{previewDoc.full_name}</p>
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Mobile</p>
                                            <p className="text-slate-700">{previewDoc.mobile_number}</p>
                                        </div>
                                    </div>

                                    <button
                                        onClick={() => {
                                            navigate(`/admin/transporter-review/${previewDoc.id}`);
                                            setPreviewDoc(null);
                                        }}
                                        className="w-full py-4 bg-[#0F766E] hover:bg-[#0d5c56] text-white rounded-2xl text-xs font-black shadow-lg shadow-teal-900/20 transition-colors flex items-center justify-center gap-2"
                                    >
                                        Go to Review Page
                                        <ChevronRight size={14} />
                                    </button>
                                </div>

                                {/* Document Viewer Panel */}
                                <div className="lg:col-span-3 bg-white rounded-3xl border border-slate-100 shadow-sm overflow-hidden flex flex-col">
                                    <div className="p-3 border-b border-slate-55 bg-slate-50/30 flex items-center justify-between">
                                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest ml-2 flex items-center gap-2">
                                            {isPDF(previewDoc.id_document_url) ? <FileText size={12} /> : <ImageIcon size={12} />}
                                            {isPDF(previewDoc.id_document_url) ? 'PDF Document' : 'Image Scan'}
                                        </span>
                                        <a
                                            href={previewDoc.id_document_url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-[10px] text-teal-600 font-black hover:underline px-2"
                                        >
                                            Open Full View
                                        </a>
                                    </div>
                                    <div className="flex-1 min-h-[400px] flex items-center justify-center bg-slate-100/30 p-4">
                                        {isPDF(previewDoc.id_document_url) ? (
                                            <iframe
                                                src={`${previewDoc.id_document_url}#toolbar=0`}
                                                className="w-full h-full min-h-[500px] border-none rounded-xl"
                                                title="ID Preview"
                                            />
                                        ) : (
                                            <img
                                                src={previewDoc.id_document_url}
                                                className="max-w-full max-h-full object-contain rounded-xl shadow-lg"
                                                alt="Identity Card"
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer */}
                        <div className="p-4 border-t border-slate-100 bg-white flex justify-end">
                            <button
                                onClick={() => setPreviewDoc(null)}
                                className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-2xl text-xs font-black transition-colors"
                            >
                                Close Preview
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default PendingTransporterKyc;
