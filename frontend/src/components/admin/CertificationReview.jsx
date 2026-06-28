import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Award, Check, X, Clock, ExternalLink,
    AlertTriangle, RefreshCw, Filter, ChevronDown,
    Search, ChevronLeft, ChevronRight, User, FileText,
    Calendar, Layers, MoreVertical, CheckCircle, XCircle
} from 'lucide-react';
import certificationService from '../../services/certification';

const STATUS_STYLE = {
    PENDING:  { label: 'Under Review', icon: Clock,        color: 'text-purple-700 bg-purple-50 border-purple-200' },
    VALID:    { label: 'Verified',      icon: CheckCircle,  color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
    REJECTED: { label: 'Rejected',      icon: XCircle,      color: 'text-red-700 bg-red-50 border-red-200' },
    EXPIRED:  { label: 'Expired',       icon: AlertTriangle, color: 'text-slate-600 bg-slate-100 border-slate-200' },
};

export default function AdminCertificationsPage() {
    const [allCerts, setAllCerts] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('All');
    const [searchTerm, setSearchTerm] = useState('');
    const [rejectModal, setRejectModal] = useState(null);
    const [rejectReason, setRejectReason] = useState('');
    const [actionLoading, setActionLoading] = useState(null);
    const [activeDropdown, setActiveDropdown] = useState(null);

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const fetchCerts = async () => {
        setLoading(true);
        try {
            const data = await certificationService.adminGetAll(null);
            setAllCerts(data || []);
        } catch (e) {
            console.error('Failed to load certifications', e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCerts();
    }, []);

    const handleApprove = async (certId) => {
        if (!window.confirm('Approve this certificate as VALID?')) return;
        setActionLoading(certId);
        try {
            await certificationService.adminApprove(certId);
            await fetchCerts();
        } catch (e) {
            alert(e?.response?.data?.detail || 'Failed to approve');
        } finally {
            setActionLoading(null);
        }
    };

    const handleReject = async () => {
        if (!rejectReason.trim()) { alert('Please provide a rejection reason.'); return; }
        setActionLoading(rejectModal);
        try {
            await certificationService.adminReject(rejectModal, rejectReason.trim());
            setRejectModal(null);
            setRejectReason('');
            await fetchCerts();
        } catch (e) {
            alert(e?.response?.data?.detail || 'Failed to reject');
        } finally {
            setActionLoading(null);
        }
    };

    // Calculate tab counts
    const allCount = allCerts.length;
    const pendingCount = allCerts.filter(c => c.status === 'PENDING').length;
    const verifiedCount = allCerts.filter(c => c.status === 'VALID').length;
    const rejectedCount = allCerts.filter(c => c.status === 'REJECTED').length;
    const expiredCount = allCerts.filter(c => c.status === 'EXPIRED').length;

    const tabs = [
        { id: 'All', label: 'All Certificates', count: allCount },
        { id: 'PENDING', label: 'Under Review', count: pendingCount },
        { id: 'VALID', label: 'Verified', count: verifiedCount },
        { id: 'REJECTED', label: 'Rejected', count: rejectedCount },
        { id: 'EXPIRED', label: 'Expired', count: expiredCount }
    ];

    // Filter certificates based on activeTab and searchTerm
    const filteredCerts = allCerts.filter(c => {
        // Tab Filter
        if (activeTab !== 'All' && c.status !== activeTab) return false;

        // Search Filter
        const search = searchTerm.toLowerCase();
        if (!search) return true;

        const firstName = (c.farmer_first_name || '').toLowerCase();
        const lastName = (c.farmer_last_name || '').toLowerCase();
        const fullName = `${firstName} ${lastName}`;
        const mobile = (c.farmer_mobile || '').toLowerCase();
        const certNo = (c.cert_number || '').toLowerCase();
        const issuer = (c.issuer || '').toLowerCase();
        const certType = (c.cert_type || '').toLowerCase();
        const certName = (c.cert_name || '').toLowerCase();

        return fullName.includes(search) || 
               mobile.includes(search) || 
               certNo.includes(search) || 
               issuer.includes(search) ||
               certType.includes(search) ||
               certName.includes(search);
    });

    // Reset pagination when active tab or search changes
    useEffect(() => {
        setCurrentPage(1);
    }, [activeTab, searchTerm]);

    // Pagination math
    const totalResults = filteredCerts.length;
    const totalPages = Math.ceil(totalResults / pageSize) || 1;
    const startIndex = (currentPage - 1) * pageSize;
    const paginatedCerts = filteredCerts.slice(startIndex, startIndex + pageSize);

    const formatSubmittedDate = (dateStr) => {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        return `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
    };

    const getExpiryDisplay = (cert) => {
        if (cert.is_non_expirable) {
            return <span className="text-emerald-600 font-extrabold flex items-center gap-1">Lifetime (No Expiry)</span>;
        }
        if (!cert.expiry_date) {
            return <span className="text-slate-400">—</span>;
        }
        
        const expiry = new Date(cert.expiry_date);
        const today = new Date();
        const diffTime = expiry - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays <= 0) {
            return (
                <div className="flex flex-col">
                    <span className="text-rose-600 font-bold">{cert.expiry_date}</span>
                    <span className="text-[10px] text-rose-500 font-black flex items-center gap-0.5 mt-0.5 uppercase tracking-wide">
                        Expired
                    </span>
                </div>
            );
        } else if (diffDays <= 30) {
            return (
                <div className="flex flex-col">
                    <span className="text-slate-700 font-bold">{cert.expiry_date}</span>
                    <span className="text-[10px] text-amber-600 font-black flex items-center gap-1 mt-0.5 uppercase tracking-wide">
                        <AlertTriangle size={10} className="text-amber-500 inline" /> Expires in {diffDays} days
                    </span>
                </div>
            );
        }
        return <span className="text-slate-700 font-bold">{cert.expiry_date}</span>;
    };

    return (
        <div className="space-y-6 max-w-7xl mx-auto font-sans text-slate-800">
            {/* Page Title & Date */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-6">
                <div>
                    <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        Certifications
                    </h1>
                </div>
                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-full text-slate-400 text-[10px] font-black tracking-widest uppercase">
                    <Calendar size={13} className="text-slate-400" />
                    {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
                </div>
            </div>

            {/* Main Container */}
            <div className="bg-white border border-slate-100 rounded-[2.5rem] p-6 shadow-sm space-y-6">
                
                {/* Header Card Row */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3.5">
                        <div className="size-10 bg-[#E8F5E9] text-[#2E7D32] border border-[#C8E6C9] rounded-xl flex items-center justify-center shadow-sm">
                            <Award size={20} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <h2 className="text-xl font-black text-slate-900 tracking-tight">Certification Reviews</h2>
                            <p className="text-xs text-slate-400 font-semibold mt-0.5">
                                Approve or reject farmer certification documents
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={fetchCerts}
                        className="p-2.5 border border-slate-200 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition-colors"
                    >
                        <RefreshCw size={16} />
                    </button>
                </div>

                {/* Filter and Tab Section */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
                    {/* Tabs */}
                    <div className="flex gap-2 flex-wrap items-center">
                        {tabs.map(tab => {
                            const isSelected = activeTab === tab.id;
                            return (
                                <button
                                    key={tab.id}
                                    onClick={() => setActiveTab(tab.id)}
                                    className={`px-4 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-2 border ${
                                        isSelected
                                            ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9] shadow-sm'
                                            : 'text-slate-500 border-slate-200/60 bg-white hover:border-slate-300'
                                    }`}
                                >
                                    {tab.label}
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                                        isSelected ? 'bg-[#2E7D32] text-white' : 'bg-slate-100 text-slate-400'
                                    }`}>
                                        {tab.count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                            <input 
                                type="text" 
                                placeholder="Search by farmer name, phone or cert no..." 
                                value={searchTerm}
                                onChange={e => setSearchTerm(e.target.value)}
                                className="pl-9 pr-4 py-2.5 border border-slate-200/80 rounded-xl text-xs font-bold outline-none text-slate-700 bg-white focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] w-72 transition-shadow"
                            />
                        </div>
                        <button className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-black text-slate-500 bg-white hover:bg-slate-50 transition-colors">
                            <Filter size={14} />
                            Filters
                        </button>
                    </div>
                </div>

                {/* List Container */}
                {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 text-slate-400 font-bold text-xs uppercase tracking-widest">
                        <div className="w-8 h-8 border-4 border-slate-200 border-t-[#3B7E85] rounded-full animate-spin mb-4"></div>
                        Loading certifications...
                    </div>
                ) : paginatedCerts.length === 0 ? (
                    <div className="text-center py-20 bg-slate-50/30 rounded-3xl border-2 border-dashed border-slate-100">
                        <Award size={40} className="text-slate-300 mx-auto mb-3 opacity-60" />
                        <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">No certifications found in this category</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {paginatedCerts.map(cert => {
                            const statusConf = STATUS_STYLE[cert.status] || STATUS_STYLE['PENDING'];
                            const StatusIcon = statusConf.icon;
                            
                            // Color circle icon dynamically based on cert type
                            const isOrganic = cert.cert_type === 'Organic';
                            const iconBg = isOrganic ? 'bg-[#E8F5E9] text-[#2E7D32] border-[#C8E6C9]' : 'bg-[#F3E5F5] text-[#7B1FA2] border-[#E1BEE7]';
                            const IconComponent = isOrganic ? LeafIcon : DocumentIcon;

                            // Resolve owner label (Farmer, Seller or default)
                            const rolePrefix = cert.seller_id ? 'seller' : cert.farmer_id ? 'farmer' : '';
                            const ownerName = `${cert.farmer_first_name || ''} ${cert.farmer_last_name || ''}`.trim() || 'Unknown';
                            const ownerLabel = rolePrefix ? `By ${rolePrefix} ${ownerName}` : `By ${ownerName}`;

                            return (
                                <motion.div
                                    key={cert.cert_id}
                                    layout
                                    className="bg-white rounded-3xl border border-slate-100 shadow-sm p-6 space-y-5 hover:shadow-md transition-shadow relative"
                                >
                                    {/* Top Section */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div className="flex items-center gap-3.5">
                                            <div className={`size-10 border rounded-xl flex items-center justify-center shadow-sm ${iconBg}`}>
                                                <IconComponent className="size-5 stroke-[2.2]" />
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <h3 className="text-base font-black text-slate-800 leading-tight">
                                                        {cert.cert_type === 'Other' ? (cert.cert_name || 'Other') : cert.cert_type}
                                                    </h3>
                                                    <span className={`flex items-center gap-1 text-[10px] font-black px-2.5 py-0.5 rounded-full border ${statusConf.color}`}>
                                                        <StatusIcon size={10} className="stroke-[2.5]" />
                                                        {statusConf.label}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-400 font-bold mt-1">
                                                    {ownerLabel}
                                                    {cert.farmer_mobile && (
                                                        <span className="text-slate-400"> • {cert.farmer_mobile}</span>
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Actions */}
                                        <div className="flex items-center gap-2">
                                            <a
                                                href={`http://localhost:9000${cert.file_url}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center gap-1.5 px-4 py-2 border border-slate-200 text-slate-700 rounded-xl text-xs font-black bg-white hover:bg-slate-50 transition-colors shadow-sm"
                                            >
                                                <ExternalLink size={13} />
                                                View Document
                                            </a>

                                            {cert.status === 'PENDING' && (
                                                <>
                                                    <button
                                                        onClick={() => setRejectModal(cert.cert_id)}
                                                        disabled={actionLoading === cert.cert_id}
                                                        className="flex items-center gap-1.5 px-4 py-2 border border-red-200 text-red-600 rounded-xl text-xs font-black bg-white hover:bg-red-50 transition-colors shadow-sm disabled:opacity-50"
                                                    >
                                                        <X size={13} className="stroke-[2.5]" />
                                                        Reject
                                                    </button>
                                                    <button
                                                        onClick={() => handleApprove(cert.cert_id)}
                                                        disabled={actionLoading === cert.cert_id}
                                                        className="flex items-center gap-1.5 px-4 py-2 border border-emerald-200 text-emerald-600 rounded-xl text-xs font-black bg-white hover:bg-emerald-50 transition-colors shadow-sm disabled:opacity-50"
                                                    >
                                                        <Check size={13} className="stroke-[2.5]" />
                                                        Approve
                                                    </button>
                                                </>
                                            )}

                                            <div className="relative">
                                                <button 
                                                    onClick={() => setActiveDropdown(activeDropdown === cert.cert_id ? null : cert.cert_id)}
                                                    className="p-2 border border-slate-200 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition-colors"
                                                >
                                                    <MoreVertical size={14} />
                                                </button>
                                                {activeDropdown === cert.cert_id && (
                                                    <>
                                                        <div className="fixed inset-0 z-10" onClick={() => setActiveDropdown(null)} />
                                                        <div className="absolute right-0 mt-1.5 w-40 bg-white border border-slate-100 rounded-xl shadow-xl z-20 py-1 font-bold text-xs">
                                                            <a 
                                                                href={`http://localhost:9000${cert.file_url}`}
                                                                download
                                                                className="flex items-center gap-2 px-3.5 py-2 hover:bg-slate-50 text-slate-700"
                                                                onClick={() => setActiveDropdown(null)}
                                                            >
                                                                <FileText size={12} />
                                                                Download File
                                                            </a>
                                                            {cert.status === 'PENDING' && (
                                                                <button 
                                                                    onClick={() => { handleApprove(cert.cert_id); setActiveDropdown(null); }}
                                                                    className="w-full text-left flex items-center gap-2 px-3.5 py-2 hover:bg-slate-50 text-emerald-600"
                                                                >
                                                                    <CheckCircle size={12} />
                                                                    Approve Cert
                                                                </button>
                                                            )}
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Grid Section */}
                                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4 border border-slate-100/80 bg-slate-50/30 rounded-2xl p-4 text-xs font-bold">
                                        <div className="border-r border-slate-200/50 pr-4 last:border-none">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">Issuer</p>
                                            <div className="flex items-center gap-1.5 text-slate-700 mt-1">
                                                <User size={13} className="text-[#3B7E85] shrink-0" />
                                                <span className="truncate">{cert.issuer}</span>
                                            </div>
                                        </div>
                                        <div className="border-r border-slate-200/50 pr-4 last:border-none">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">Certificate No.</p>
                                            <div className="flex items-center gap-1.5 text-slate-700 mt-1">
                                                <FileText size={13} className="text-[#3B7E85] shrink-0" />
                                                <span className="truncate">{cert.cert_number || '—'}</span>
                                            </div>
                                        </div>
                                        <div className="border-r border-slate-200/50 pr-4 last:border-none">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">Issue Date</p>
                                            <div className="flex items-center gap-1.5 text-slate-700 mt-1">
                                                <Calendar size={13} className="text-[#3B7E85] shrink-0" />
                                                <span className="truncate">{cert.issue_date}</span>
                                            </div>
                                        </div>
                                        <div className="border-r border-slate-200/50 pr-4 last:border-none">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">Expiry</p>
                                            <div className="mt-1 flex items-center gap-1.5 leading-tight text-slate-700">
                                                <Clock size={13} className="text-[#3B7E85] shrink-0" />
                                                {getExpiryDisplay(cert)}
                                            </div>
                                        </div>
                                        <div className="border-r border-slate-200/50 pr-4 last:border-none">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">Covers</p>
                                            <div className="flex items-center gap-1.5 text-slate-700 mt-1">
                                                <Layers size={13} className="text-[#3B7E85] shrink-0" />
                                                <span className="truncate">
                                                    {cert.applies_to_all_crops ? 'All Crops' :
                                                        (() => {
                                                            try { return JSON.parse(cert.crop_names)?.join(', ') || 'Specific'; }
                                                            catch { return cert.crop_names || 'Specific'; }
                                                        })()
                                                    }
                                                </span>
                                            </div>
                                        </div>
                                        <div className="last:border-none">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1 leading-none">Submitted</p>
                                            <div className="flex items-center gap-1.5 text-slate-700 mt-1">
                                                <Calendar size={13} className="text-[#3B7E85] shrink-0" />
                                                <span className="truncate">{formatSubmittedDate(cert.created_at)}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Rejection Notes */}
                                    {cert.status === 'REJECTED' && cert.admin_notes && (
                                        <div className="bg-red-50/50 border border-red-100 rounded-2xl p-4 text-xs text-red-800 font-bold space-y-1">
                                            <p className="text-[9px] font-black text-red-500 uppercase tracking-wider">Rejection Reason</p>
                                            <p className="font-semibold">{cert.admin_notes}</p>
                                        </div>
                                    )}
                                </motion.div>
                            );
                        })}
                    </div>
                )}

                {/* Footer Pagination */}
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
                                        <option value={50}>50</option>
                                    </select>
                                    <ChevronDown size={11} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                </div>
                            </div>

                            {/* Page navigation */}
                            <div className="flex items-center gap-1.5">
                                <button 
                                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                    disabled={currentPage === 1}
                                    className="p-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 text-slate-500 disabled:opacity-40 disabled:hover:bg-white transition-colors"
                                >
                                    <ChevronLeft size={13} />
                                </button>
                                
                                <span className="text-xs font-extrabold text-slate-700 bg-slate-50 border border-slate-100 px-3.5 py-1.5 rounded-xl">
                                    {currentPage} / {totalPages}
                                </span>

                                <button 
                                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                    disabled={currentPage === totalPages}
                                    className="p-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 text-slate-500 disabled:opacity-40 disabled:hover:bg-white transition-colors"
                                >
                                    <ChevronRight size={13} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Reject Modal */}
            <AnimatePresence>
                {rejectModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                        onClick={() => setRejectModal(null)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, y: 10 }}
                            animate={{ scale: 1, y: 0 }}
                            exit={{ scale: 0.95, y: 10 }}
                            onClick={e => e.stopPropagation()}
                            className="bg-white rounded-[2rem] p-8 max-w-md w-full shadow-2xl border border-slate-100"
                        >
                            <h3 className="text-xl font-black text-slate-900 mb-2">Reject Certification</h3>
                            <p className="text-xs text-slate-400 font-semibold mb-5 leading-relaxed">
                                Please provide a clear reason so the farmer/seller knows what to correct.
                            </p>
                            <textarea
                                className="w-full p-4 bg-slate-50 border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-300 min-h-[100px] resize-none"
                                placeholder="e.g., Certificate expired. Issue date does not match document. Please upload valid certificate from APEDA."
                                value={rejectReason}
                                onChange={e => setRejectReason(e.target.value)}
                            />
                            <div className="flex gap-3 mt-5">
                                <button
                                    onClick={() => setRejectModal(null)}
                                    className="flex-1 py-3 border border-slate-200 text-slate-600 rounded-xl font-bold text-xs hover:bg-slate-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleReject}
                                    disabled={actionLoading === rejectModal}
                                    className="flex-1 py-3 bg-red-600 text-white rounded-xl font-black text-xs hover:bg-red-700 transition-colors disabled:opacity-50 shadow-lg shadow-red-600/10"
                                >
                                    {actionLoading === rejectModal ? 'Rejecting...' : 'Confirm Rejection'}
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

// ─── Inline custom icons for Leaf and Document ───────────────────────
function LeafIcon(props) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 3.5 1 9.8a7 7 0 0 1-9 8.2Z" />
            <path d="M9 22v-4H5" />
            <path d="M19 2 9 12" />
        </svg>
    );
}

function DocumentIcon(props) {
    return (
        <svg
            {...props}
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
            <path d="M14 2v4a2 2 0 0 0 2 2h4" />
            <path d="M10 9H8" />
            <path d="M16 13H8" />
            <path d="M16 17H8" />
        </svg>
    );
}
