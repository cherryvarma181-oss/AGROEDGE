import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ShieldCheck,
    ShieldX,
    User,
    Smartphone,
    MapPin,
    Calendar,
    FileText,
    Image as ImageIcon,
    CheckCircle2,
    XCircle,
    Loader2,
    AlertCircle,
    ChevronLeft,
    Download,
    Eye,
    X,
    TrendingUp,
    Lock,
    Unlock
} from 'lucide-react';
import adminService from '../../services/admin';
import CreditScoreBadge from '../common/CreditScoreBadge';

const BuyerReview = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [buyer, setBuyer] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [showSuspendModal, setShowSuspendModal] = useState(false);
    const [suspensionReason, setSuspensionReason] = useState('');
    const [showQuickView, setShowQuickView] = useState(false);

    useEffect(() => {
        const fetchBuyer = async () => {
            try {
                const data = await adminService.getBuyerDetail(id);
                setBuyer(data);
            } catch (err) {
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchBuyer();
    }, [id]);

    const handleApprove = async () => {
        setIsActionLoading(true);
        try {
            await adminService.approveBuyerKyc(id);
            navigate('/admin/pending-buyer-kyc');
        } catch (err) {
            alert('Failed to approve: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleReject = async () => {
        if (!rejectionReason.trim()) return;
        setIsActionLoading(true);
        try {
            await adminService.rejectBuyerKyc(id, rejectionReason);
            navigate('/admin/pending-buyer-kyc');
        } catch (err) {
            alert('Failed to reject: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleToggleSuspension = async () => {
        if (!buyer.user) return;
        
        setIsActionLoading(true);
        try {
            if (buyer.user.is_active) {
                if (!suspensionReason.trim()) return;
                await adminService.suspendUser(buyer.user.id, suspensionReason);
                setBuyer(prev => ({ ...prev, user: { ...prev.user, is_active: false } }));
                setShowSuspendModal(false);
                setSuspensionReason('');
            } else {
                await adminService.activateUser(buyer.user.id, "Reactivated by admin");
                setBuyer(prev => ({ ...prev, user: { ...prev.user, is_active: true } }));
            }
        } catch (err) {
            alert('Failed to update account status: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    if (isLoading) return <div className="flex items-center justify-center h-96"><Loader2 className="animate-spin text-primary" size={40} /></div>;
    if (!buyer) return <div className="text-center py-20 bg-white rounded-3xl">Buyer not found</div>;

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        try {
            return new Date(dateString).toLocaleDateString('en-IN', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } catch (e) {
            return dateString;
        }
    };

    const getFullUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:')) return url;
        const path = url.startsWith('/') ? url : `/${url}`;
        return `http://localhost:9000${path}`;
    };

    const isPDF = buyer.id_document_url?.toLowerCase().endsWith('.pdf') ||
        buyer.id_document_url?.startsWith('data:application/pdf');
    const docUrl = getFullUrl(buyer.id_document_url);
    const isRejected = buyer.profile_status === 'Rejected';
    const isVerified = buyer.id_verified === true;

    return (
        <div className="max-w-6xl mx-auto space-y-8 pb-20">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-3 bg-white border border-agri-green-100 rounded-2xl text-slate-500 hover:text-primary transition-all hover:shadow-lg"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <div>
                        <h2 className="text-2xl font-bold text-slate-800 tracking-tight">
                            {isRejected ? 'Rejected Buyer Application' : isVerified ? 'Verified Buyer' : 'Review Buyer Application'}
                        </h2>
                        <p className={`text-sm flex items-center gap-2 ${isRejected ? 'text-red-500' : 'text-slate-500'}`}>
                            Case #{id} • {isRejected ? 'Rejected' : isVerified ? 'Verified' : 'Pending Verification'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {buyer.user && (
                        <button
                            onClick={() => navigate(`/admin/user-history/${buyer.user.id}`)}
                            className="px-6 py-3 bg-indigo-50 text-indigo-600 border border-indigo-100 rounded-2xl text-sm font-bold hover:bg-indigo-100 transition-all flex items-center gap-2"
                        >
                            <FileText size={18} />
                            Full History
                        </button>
                    )}
                    {isRejected ? (
                        <div className="px-5 py-2.5 bg-red-50 border border-red-200 text-red-600 rounded-2xl text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                            <XCircle size={16} />
                            Application Rejected
                        </div>
                    ) : isVerified ? (
                        <div className="px-5 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                            <ShieldCheck size={16} />
                            KYC Verified
                        </div>
                    ) : (
                        <>
                            <button
                                onClick={() => setShowRejectModal(true)}
                                className="px-6 py-3 bg-white border-2 border-red-100 text-red-600 rounded-2xl text-sm font-bold hover:bg-red-50 transition-all flex items-center gap-2"
                            >
                                <ShieldX size={18} />
                                Reject Application
                            </button>
                            <button
                                onClick={handleApprove}
                                disabled={isActionLoading}
                                className="px-8 py-3 bg-primary text-white rounded-2xl text-sm font-bold shadow-xl shadow-primary/20 hover:bg-agri-green-600 transition-all active:scale-[0.98] flex items-center gap-2"
                            >
                                <ShieldCheck size={18} />
                                Approve KYC
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Rejection Reason Banner */}
            {isRejected && buyer.rejection_reason && (
                <div className="bg-red-50 border-2 border-red-100 rounded-[2rem] p-6 flex items-start gap-4">
                    <div className="bg-red-100 p-3 rounded-xl shrink-0">
                        <AlertCircle className="text-red-500" size={24} />
                    </div>
                    <div>
                        <h4 className="font-bold text-red-800 mb-1">Rejection Reason</h4>
                        <p className="text-sm text-red-600 leading-relaxed">{buyer.rejection_reason}</p>
                        <p className="text-xs text-red-400 mt-2 font-medium">The buyer has been notified and may re-upload corrected documents.</p>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left: Documents & Comparison */}
                <div className="lg:col-span-2 space-y-8">
                    {/* Identity Comparison Card */}
                    <div className="bg-white rounded-[2.5rem] p-8 border border-agri-green-100 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                            <AlertCircle className="text-primary" size={20} />
                            Buyer Verification Checklist
                        </h3>

                        <div className="space-y-6">
                            <div className="space-y-3">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Profile Information</label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">BUYER NAME</p>
                                        <p className="text-sm font-bold text-slate-700">
                                            {buyer.first_name} {buyer.last_name}
                                        </p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">ID NUMBER</p>
                                        <p className="text-sm font-bold text-slate-700 tracking-wider font-mono">{buyer.id_number || 'N/A'}</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">CITY</p>
                                        <p className="text-sm font-bold text-slate-700">{buyer.city || 'N/A'}</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">STATE</p>
                                        <p className="text-sm font-bold text-slate-700">{buyer.state || 'N/A'}</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Document Info Card */}
                    <div className="bg-white rounded-[2.5rem] p-8 border border-agri-green-100 shadow-sm">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                <ImageIcon className="text-primary" size={20} />
                                Identity Document Upload
                            </h3>
                            <div className="flex items-center gap-3">
                                {buyer.id_document_url && (
                                    <>
                                        <a
                                            href={docUrl}
                                            download
                                            className="p-2 bg-slate-50 text-slate-400 hover:text-primary transition-colors rounded-xl border border-slate-100"
                                            title="Download Document"
                                        >
                                            <Download size={18} />
                                        </a>
                                        <button
                                            onClick={() => setShowQuickView(true)}
                                            className="p-2 bg-slate-50 text-slate-400 hover:text-primary transition-colors rounded-xl border border-slate-100"
                                            title="View Document"
                                        >
                                            <Eye size={18} />
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Blank Check Document Info Card */}
                    <div className="bg-white rounded-[2.5rem] p-8 border border-agri-green-100 shadow-sm">
                        <div className="flex items-center justify-between">
                            <h3 className="font-bold text-slate-800 flex items-center gap-2">
                                <ImageIcon className="text-primary" size={20} />
                                Blank Check Upload
                            </h3>
                            <div className="flex items-center gap-3">
                                {buyer.blank_check_url && (
                                    <>
                                        <a
                                            href={getFullUrl(buyer.blank_check_url)}
                                            download
                                            className="p-2 bg-slate-50 text-slate-400 hover:text-primary transition-colors rounded-xl border border-slate-100"
                                            title="Download Blank Check"
                                        >
                                            <Download size={18} />
                                        </a>
                                        <button
                                            onClick={() => window.open(getFullUrl(buyer.blank_check_url), '_blank')}
                                            className="p-2 bg-slate-50 text-slate-400 hover:text-primary transition-colors rounded-xl border border-slate-100"
                                            title="View Blank Check"
                                        >
                                            <Eye size={18} />
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right: Personal & Financial Details */}
                <div className="space-y-8">
                    {/* Account Suspension Card */}
                    <div className="bg-white rounded-[2.5rem] p-8 border border-agri-green-100 shadow-sm">
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center gap-3">
                                <div className={`p-3 rounded-2xl ${buyer.user?.is_active ? 'bg-emerald-50 text-emerald-500' : 'bg-red-50 text-red-500'}`}>
                                    {buyer.user?.is_active ? <Unlock size={24} /> : <Lock size={24} />}
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800">Account Status</h3>
                                    <p className={`text-xs font-bold uppercase tracking-wider ${buyer.user?.is_active ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {buyer.user?.is_active ? 'Active & Functioning' : 'Suspended by Admin'}
                                    </p>
                                </div>
                            </div>
                            
                            <button
                                onClick={() => buyer.user?.is_active ? setShowSuspendModal(true) : handleToggleSuspension()}
                                disabled={isActionLoading}
                                className={`w-full py-4 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl active:scale-[0.98] ${
                                    buyer.user?.is_active 
                                        ? 'bg-red-50 text-red-600 border border-red-100 hover:bg-red-100 shadow-red-500/10' 
                                        : 'bg-emerald-600 text-white shadow-emerald-500/20 hover:bg-emerald-700'
                                }`}
                            >
                                {buyer.user?.is_active ? (
                                    <>
                                        <Lock size={18} /> Opt for Suspension
                                    </>
                                ) : (
                                    <>
                                        <Unlock size={18} /> Unblock Account
                                    </>
                                )}
                            </button>
                        </div>
                    </div>

                    <div className="bg-white rounded-[2.5rem] p-8 border border-agri-green-100 shadow-sm sticky top-24">
                        <div className="text-center mb-8">
                            <div className="size-24 bg-slate-50 rounded-3xl mx-auto flex items-center justify-center text-primary text-4xl font-bold mb-4 shadow-xl shadow-primary/5 overflow-hidden">
                                {buyer.first_name?.[0]}
                            </div>
                            <h3 className="text-xl font-bold text-slate-800">
                                {buyer.first_name} {buyer.last_name}
                            </h3>
                            <div className="flex justify-center mt-2">
                                <CreditScoreBadge 
                                    score={buyer.user?.credit_score?.score} 
                                    level={buyer.user?.credit_score?.level} 
                                    size="sm"
                                />
                            </div>
                            <p className="text-xs text-slate-400 font-medium mt-3 uppercase tracking-widest">BUYER ID: {id.substring(0, 8)}</p>
                        </div>

                        <div className="space-y-6">
                            {/* Financial Summary */}
                            <div className="p-6 bg-slate-900 rounded-[2rem] text-white shadow-xl shadow-slate-900/10 space-y-4">
                                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                                    <p className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Financial Insights</p>
                                    <div className="bg-emerald-500/10 text-emerald-400 p-1.5 rounded-lg">
                                        <TrendingUp size={14} />
                                    </div>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-[10px] font-bold text-white/40 uppercase tracking-tighter">Total Purchase Volume</p>
                                    <p className="text-2xl font-black tracking-tight">₹{(buyer.total_purchases || 0).toLocaleString()}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <p className="text-[9px] font-bold text-white/40 uppercase tracking-tighter">Platform Revenue</p>
                                        <p className="text-sm font-bold">₹{(buyer.total_platform_margin || 0).toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-[9px] font-bold text-white/40 uppercase tracking-tighter">Average Margin</p>
                                        <p className="text-sm font-bold text-emerald-400">{buyer.average_margin_percent || 0}%</p>
                                    </div>
                                </div>
                                <div className="pt-2 border-t border-white/5 mt-2">
                                    <div className="flex items-center justify-between text-[8px] font-black uppercase tracking-widest text-white/30">
                                        <span>Applied Margin Limit</span>
                                        <span className="text-white/60">{buyer.platform_margin_limit || 10}%</span>
                                    </div>
                                </div>
                            </div>

                            {/* Contact Details */}
                            <div className="p-4 bg-slate-50 rounded-2xl space-y-3">
                                <div className="flex items-center gap-3">
                                    <Smartphone className="text-slate-400" size={16} />
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Mobile Number</p>
                                        <p className="text-sm font-semibold text-slate-700">
                                            {buyer.mobile_number || buyer.user?.mobile_number || 'N/A'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <MapPin className="text-slate-400" size={16} />
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Address</p>
                                        <p className="text-sm font-semibold text-slate-700">{buyer.address || 'N/A'}</p>
                                        <p className="text-xs text-slate-500">{buyer.city}, {buyer.state}, {buyer.country}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Security / Account Status */}
                            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                                    <ShieldCheck size={14} />
                                    Security & Access
                                </h4>
                                
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Rejection Modal */}
            {showRejectModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowRejectModal(false)} />
                    <div className="relative bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl p-8 sm:p-10 animate-in fade-in zoom-in duration-300">
                        <div className="bg-red-50 size-16 rounded-2xl flex items-center justify-center text-red-500 mb-6">
                            <AlertCircle size={32} />
                        </div>
                        <h3 className="text-2xl font-bold text-slate-800 tracking-tight mb-2">Reject Application</h3>
                        <p className="text-slate-500 text-sm mb-8 leading-relaxed">
                            Please provide a clear reason for the rejection. This will be sent as a notification to the buyer to help them correct their profile.
                        </p>

                        <div className="space-y-2 mb-8">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Rejection Reason</label>
                            <textarea
                                value={rejectionReason}
                                onChange={(e) => setRejectionReason(e.target.value)}
                                placeholder="e.g. ID image is blurry, Document mismatch..."
                                className="w-full h-32 p-5 bg-slate-50 border-2 border-transparent focus:border-red-100 focus:bg-white rounded-[2rem] outline-none text-slate-700 transition-all text-sm resize-none"
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row gap-4">
                            <button
                                onClick={() => setShowRejectModal(false)}
                                className="flex-1 h-14 border-2 border-slate-100 text-slate-500 rounded-2xl font-bold text-sm tracking-tight hover:bg-slate-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleReject}
                                disabled={isActionLoading || !rejectionReason.trim()}
                                className="flex-1 h-14 bg-red-600 text-white rounded-2xl font-bold text-sm tracking-tight shadow-xl shadow-red-200 hover:bg-red-700 transition-all disabled:bg-slate-200"
                            >
                                Confirm Rejection
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Suspension Modal */}
            {showSuspendModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => setShowSuspendModal(false)} />
                    <div className="relative bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl p-8 sm:p-10 animate-in fade-in zoom-in duration-300">
                        <div className="bg-red-50 size-16 rounded-2xl flex items-center justify-center text-red-500 mb-6 border border-red-100">
                            <Lock size={32} />
                        </div>
                        <h3 className="text-2xl font-bold text-slate-800 tracking-tight mb-2">Suspend Account</h3>
                        <p className="text-slate-500 text-sm mb-8 leading-relaxed">
                            Please provide a reason for suspending this user's account. This reason will be shown to the user when they attempt to log in.
                        </p>

                        <div className="space-y-2 mb-8">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Suspension Reason</label>
                            <textarea
                                value={suspensionReason}
                                onChange={(e) => setSuspensionReason(e.target.value)}
                                placeholder="e.g. Violation of marketplace policies..."
                                className="w-full h-32 p-5 bg-slate-50 border-2 border-transparent focus:border-red-100 focus:bg-white rounded-[2rem] outline-none text-slate-700 transition-all text-sm resize-none"
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row gap-4">
                            <button
                                onClick={() => setShowSuspendModal(false)}
                                className="flex-1 h-14 border-2 border-slate-100 text-slate-500 rounded-2xl font-bold text-sm tracking-tight hover:bg-slate-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleToggleSuspension}
                                disabled={isActionLoading || !suspensionReason.trim()}
                                className="flex-1 h-14 bg-red-600 text-white rounded-2xl font-bold text-sm tracking-tight shadow-xl shadow-red-200 hover:bg-red-700 transition-all disabled:bg-slate-200"
                            >
                                Confirm Suspension
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Quick View Modal */}
            {showQuickView && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-md" onClick={() => setShowQuickView(false)} />
                    <div className="relative bg-white w-full max-w-6xl rounded-[2.5rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 flex flex-col h-[90vh]">
                        {/* Header */}
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-white z-10">
                            <div>
                                <h3 className="text-xl font-bold text-slate-800 tracking-tight">Document Quick View</h3>
                                <p className="text-xs text-slate-400 font-medium">Buyer: {buyer.first_name} {buyer.last_name}</p>
                            </div>
                            <div className="flex items-center gap-3">
                                <a
                                    href={docUrl}
                                    download
                                    className="flex items-center gap-2 px-5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 text-xs font-bold hover:bg-slate-100 transition-all"
                                >
                                    <Download size={14} />
                                    Download
                                </a>
                                <button
                                    onClick={() => setShowQuickView(false)}
                                    className="p-3 hover:bg-slate-100 rounded-2xl text-slate-400 transition-all font-bold"
                                >
                                    <X size={24} />
                                </button>
                            </div>
                        </div>

                        {/* Document Viewer */}
                        <div className="flex-1 bg-slate-900 flex items-center justify-center overflow-hidden">
                            {isPDF ? (
                                <iframe
                                    src={`${docUrl}#toolbar=0`}
                                    className="w-full h-full border-none"
                                    title="ID Document PDF"
                                />
                            ) : (
                                <img
                                    src={docUrl}
                                    className="max-w-full max-h-full object-contain"
                                    alt="Identity Document"
                                />
                            )}
                        </div>

                        {/* Footer Info */}
                        <div className="p-4 bg-white border-t border-slate-100 flex items-center justify-center text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                            Buyer Identity Document Preview
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BuyerReview;
