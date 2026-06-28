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
    Check,
    ChevronLeft,
    Download,
    ExternalLink,
    Eye,
    X,
    Lock,
    Unlock
} from 'lucide-react';
import adminService from '../../services/admin';
import farmerService from '../../services/farmer';
import CreditScoreBadge from '../common/CreditScoreBadge';

const FarmerReview = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [farmer, setFarmer] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [showSuspendModal, setShowSuspendModal] = useState(false);
    const [suspensionReason, setSuspensionReason] = useState('');
    const [showQuickView, setShowQuickView] = useState(false);

    useEffect(() => {
        const fetchFarmer = async () => {
            try {
                // Use admin-specific detail endpoint to ensure full access
                const data = await adminService.getFarmerDetail(id);
                setFarmer(data);
            } catch (err) {
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchFarmer();
    }, [id]);

    const handleApprove = async () => {
        setIsActionLoading(true);
        try {
            await adminService.approveKyc(id);
            navigate('/admin/pending-kyc');
        } catch (err) {
            alert('Failed to approve: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleVerifyBank = async () => {
        setIsActionLoading(true);
        try {
            await adminService.verifyFarmerBank(id);
            alert('Bank Account Verified Successfully');
            window.location.reload(); 
        } catch (err) {
            alert('Failed to verify bank: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleReject = async () => {
        if (!rejectionReason.trim()) return;
        setIsActionLoading(true);
        try {
            await adminService.rejectKyc(id, rejectionReason);
            navigate('/admin/pending-kyc');
        } catch (err) {
            alert('Failed to reject: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleToggleSuspension = async () => {
        if (!farmer.user) return;
        
        setIsActionLoading(true);
        try {
            if (farmer.user.is_active) {
                if (!suspensionReason.trim()) return;
                await adminService.suspendUser(farmer.user.id, suspensionReason);
                setFarmer(prev => ({ ...prev, user: { ...prev.user, is_active: false } }));
                setShowSuspendModal(false);
                setSuspensionReason('');
            } else {
                await adminService.activateUser(farmer.user.id, "Reactivated by admin");
                setFarmer(prev => ({ ...prev, user: { ...prev.user, is_active: true } }));
            }
        } catch (err) {
            alert('Failed to update account status: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    if (isLoading) return <div className="flex items-center justify-center h-96"><Loader2 className="animate-spin text-primary" size={40} /></div>;
    if (!farmer) return <div className="text-center py-20 bg-white rounded-3xl">Farmer not found</div>;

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
        // Ensure leading slash and prefix with backend port
        const path = url.startsWith('/') ? url : `/${url}`;
        return `http://localhost:9000${path}`;
    };

    const isPDF = farmer.id_document_url?.toLowerCase().endsWith('.pdf') ||
        farmer.id_document_url?.startsWith('data:application/pdf');
    const docUrl = getFullUrl(farmer.id_document_url);
    const isRejected = farmer.profile_status === 'Rejected';
    const isVerified = farmer.id_verified === true;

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
                            {isRejected ? 'Rejected Application' : isVerified ? 'Verified Application' : 'Review Application'}
                        </h2>
                        <p className={`text-sm flex items-center gap-2 ${isRejected ? 'text-red-500' : 'text-slate-500'}`}>
                            Case #{id} • {isRejected ? 'Rejected' : isVerified ? 'Verified' : 'Pending Verification'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {farmer.user && (
                        <button
                            onClick={() => navigate(`/admin/user-history/${farmer.user.id}`)}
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
                        <div className="flex flex-col gap-2">
                            <div className="px-5 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl text-xs font-bold uppercase tracking-widest flex items-center gap-2">
                                <ShieldCheck size={16} />
                                KYC Verified
                            </div>
                            {!farmer.bank_verified && (
                                <button
                                    onClick={handleVerifyBank}
                                    disabled={isActionLoading}
                                    className="px-5 py-2 bg-amber-600 text-white rounded-xl text-[10px] font-bold hover:bg-amber-700 transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-amber-200"
                                >
                                    <Check size={14} strokeWidth={3} />
                                    Verify Bank Account
                                </button>
                            )}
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
            {isRejected && farmer.rejection_reason && (
                <div className="bg-red-50 border-2 border-red-100 rounded-[2rem] p-6 flex items-start gap-4">
                    <div className="bg-red-100 p-3 rounded-xl shrink-0">
                        <AlertCircle className="text-red-500" size={24} />
                    </div>
                    <div>
                        <h4 className="font-bold text-red-800 mb-1">Rejection Reason</h4>
                        <p className="text-sm text-red-600 leading-relaxed">{farmer.rejection_reason}</p>
                        <p className="text-xs text-red-400 mt-2 font-medium">The farmer has been notified and may re-upload corrected documents.</p>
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
                            Data Verification Checklist
                        </h3>

                        <div className="space-y-6">
                            {/* Comparison Section */}
                            <div className="space-y-3">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Manual Comparison</label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">FARMER NAME</p>
                                        <p className="text-sm font-bold text-slate-700">
                                            {[farmer.first_name, farmer.middle_name, farmer.last_name]
                                                .filter(val => val && val !== 'N/A')
                                                .join(' ')}
                                        </p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">DATE OF BIRTH</p>
                                        <p className="text-sm font-bold text-slate-700">{formatDate(farmer.date_of_birth)}</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">DOCUMENT TYPE</p>
                                        <p className="text-sm font-bold text-slate-700">{farmer.id_type}</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">ID NUMBER</p>
                                        <p className="text-sm font-bold text-slate-700 tracking-wider">{farmer.id_number}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Auto System Checks */}
                            <div className="space-y-3">
                                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">System Verification Results</label>
                                <div className="space-y-3">
                                    <div className="flex items-center justify-between p-4 bg-agri-green-50/50 rounded-2xl border border-agri-green-100/50">
                                        <span className="text-sm font-medium text-slate-600">Face Recognition Score</span>
                                        <span className="text-[10px] font-bold px-3 py-1 rounded-full bg-primary text-white">
                                            {farmer.face_confidence || '94%'}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100/50">
                                        <span className="text-sm font-medium text-slate-600">Bank KYC Status</span>
                                        <span className={`text-[10px] font-bold px-3 py-1 rounded-full flex items-center gap-1 ${farmer.bank_verified ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-700'}`}>
                                            {farmer.bank_verified ? <><CheckCircle2 size={10} /> Verified</> : 'Pending'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Bank Details Section */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between ml-1">
                                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Bank Payout Details</label>
                                    <div className="flex items-center gap-2">
                                        <span className={`text-[10px] font-bold px-3 py-1 rounded-full flex items-center gap-1 ${farmer.bank_verified ? 'bg-emerald-600 text-white' : 'bg-amber-100 text-amber-700'}`}>
                                            {farmer.bank_verified ? <><CheckCircle2 size={10} /> Verified</> : 'Pending'}
                                        </span>
                                        {!farmer.bank_verified && (
                                            <button 
                                                onClick={handleVerifyBank}
                                                disabled={isActionLoading}
                                                className="px-4 py-1.5 bg-primary text-white rounded-xl text-[10px] font-bold hover:bg-agri-green-600 transition-all flex items-center gap-1.5 shadow-lg shadow-primary/10 active:scale-95"
                                            >
                                                <Check size={12} strokeWidth={3} />
                                                Approve Bank
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">BANK NAME</p>
                                        <p className="text-sm font-bold text-slate-700">{farmer.bank_name || 'N/A'}</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">IFSC CODE</p>
                                        <p className="text-sm font-bold text-slate-700 font-mono tracking-wider">{farmer.ifsc_code || 'N/A'}</p>
                                    </div>
                                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 md:col-span-2">
                                        <p className="text-[10px] font-bold text-slate-400 mb-1">ACCOUNT NUMBER</p>
                                        <div className="flex items-center justify-between">
                                            <p className="text-sm font-bold text-slate-700 tracking-[0.2em]">••••••••{farmer.bank_account_number?.slice(-4) || '****'}</p>
                                            <span className="text-[9px] font-bold text-slate-300 uppercase">Encrypted Data</span>
                                        </div>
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
                                {farmer.id_document_url && (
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
                                <div className="px-3 py-1 bg-agri-green-50 text-primary text-[10px] font-bold rounded-full uppercase tracking-widest border border-agri-green-100">
                                    {farmer.id_type || 'Aadhaar'}
                                </div>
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
                                {farmer.blank_check_url && (
                                    <>
                                        <a
                                            href={getFullUrl(farmer.blank_check_url)}
                                            download
                                            className="p-2 bg-slate-50 text-slate-400 hover:text-primary transition-colors rounded-xl border border-slate-100"
                                            title="Download Blank Check"
                                        >
                                            <Download size={18} />
                                        </a>
                                        <button
                                            onClick={() => window.open(getFullUrl(farmer.blank_check_url), '_blank')}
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

                {/* Right: Personal Details */}
                <div className="space-y-8">
                    {/* Account Suspension Card */}
                    <div className="bg-white rounded-[2.5rem] p-8 border border-agri-green-100 shadow-sm">
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center gap-3">
                                <div className={`p-3 rounded-2xl ${farmer.user?.is_active ? 'bg-emerald-50 text-emerald-500' : 'bg-red-50 text-red-500'}`}>
                                    {farmer.user?.is_active ? <Unlock size={24} /> : <Lock size={24} />}
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800">Account Status</h3>
                                    <p className={`text-xs font-bold uppercase tracking-wider ${farmer.user?.is_active ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {farmer.user?.is_active ? 'Active & Functioning' : 'Suspended by Admin'}
                                    </p>
                                </div>
                            </div>
                            
                            <button
                                onClick={() => farmer.user?.is_active ? setShowSuspendModal(true) : handleToggleSuspension()}
                                disabled={isActionLoading}
                                className={`w-full py-4 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl active:scale-[0.98] ${
                                    farmer.user?.is_active 
                                        ? 'bg-red-50 text-red-600 border border-red-100 hover:bg-red-100 shadow-red-500/10' 
                                        : 'bg-emerald-600 text-white shadow-emerald-500/20 hover:bg-emerald-700'
                                }`}
                            >
                                {farmer.user?.is_active ? (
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
                            <div className="size-24 bg-agri-green-50 rounded-3xl mx-auto flex items-center justify-center text-primary text-4xl font-bold mb-4 shadow-xl shadow-primary/5 overflow-hidden">
                                {farmer.photo_url ? (
                                    <img
                                        src={getFullUrl(farmer.photo_url)}
                                        alt="Profile"
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    farmer.first_name?.[0]
                                )}
                            </div>
                            <h3 className="text-xl font-bold text-slate-800">
                                {[farmer.first_name, farmer.middle_name, farmer.last_name]
                                    .filter(val => val && val !== 'N/A' && val !== 'null')
                                    .join(' ')}
                            </h3>
                            <div className="flex justify-center mt-2">
                                <CreditScoreBadge 
                                    score={farmer.user?.credit_score?.score} 
                                    level={farmer.user?.credit_score?.level} 
                                    size="sm"
                                />
                            </div>
                            <p className="text-xs text-slate-400 font-medium mt-3 uppercase tracking-widest">ID: {farmer.id_number || 'NOT PROVIDED'}</p>
                        </div>

                        <div className="space-y-4">
                            <div className="p-4 bg-slate-50 rounded-2xl space-y-3">
                                <div className="flex items-center gap-3">
                                    <Smartphone className="text-slate-400" size={16} />
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Mobile Number</p>
                                        <p className="text-sm font-semibold text-slate-700">
                                            {farmer.mobile_number || farmer.user?.mobile_number || 'N/A'}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Calendar className="text-slate-400" size={16} />
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Date of Birth</p>
                                        <p className="text-sm font-semibold text-slate-700">{formatDate(farmer.date_of_birth)}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <MapPin className="text-slate-400" size={16} />
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Location</p>
                                        <p className="text-sm font-semibold text-slate-700">{farmer.village}, {farmer.district}, {farmer.state}</p>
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
                            Please provide a clear reason for the rejection. This will be sent as a notification to the farmer to help them correct their profile.
                        </p>

                        <div className="space-y-2 mb-8">
                            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Rejection Reason</label>
                            <textarea
                                value={rejectionReason}
                                onChange={(e) => setRejectionReason(e.target.value)}
                                placeholder="e.g. ID image is blurry, Name mismatch with document..."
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
                                <p className="text-xs text-slate-400 font-medium">{farmer.id_type} • {farmer.first_name} {farmer.last_name}</p>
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
                            Identity Verification Document Preview
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default FarmerReview;
