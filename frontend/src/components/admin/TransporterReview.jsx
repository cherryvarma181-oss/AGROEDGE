import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ShieldCheck,
    ShieldX,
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
    Truck,
    Navigation,
    Hash,
    User,
    Lock,
    Unlock
} from 'lucide-react';
import adminService from '../../services/admin';

const TransporterReview = () => {
    const { id } = useParams();
    const navigate = useNavigate();

    const [transporter, setTransporter] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isActionLoading, setIsActionLoading] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [showSuspendModal, setShowSuspendModal] = useState(false);
    const [suspensionReason, setSuspensionReason] = useState('');
    const [showQuickView, setShowQuickView] = useState(false);
    const [viewDocUrl, setViewDocUrl] = useState('');
    const [viewDocTitle, setViewDocTitle] = useState('');

    useEffect(() => {
        const fetchTransporter = async () => {
            try {
                const data = await adminService.getTransporterDetail(id);
                setTransporter(data);
            } catch (err) {
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchTransporter();
    }, [id]);

    const handleApprove = async () => {
        setIsActionLoading(true);
        try {
            await adminService.approveTransporterKyc(id);
            navigate('/admin/pending-transporter-kyc');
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
            await adminService.rejectTransporterKyc(id, rejectionReason);
            navigate('/admin/pending-transporter-kyc');
        } catch (err) {
            alert('Failed to reject: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    const handleToggleSuspension = async () => {
        if (!transporter.user) return;
        
        setIsActionLoading(true);
        try {
            if (transporter.user.is_active) {
                if (!suspensionReason.trim()) return;
                await adminService.suspendUser(transporter.user.id, suspensionReason);
                setTransporter(prev => ({ ...prev, user: { ...prev.user, is_active: false } }));
                setShowSuspendModal(false);
                setSuspensionReason('');
            } else {
                await adminService.activateUser(transporter.user.id, "Reactivated by admin");
                setTransporter(prev => ({ ...prev, user: { ...prev.user, is_active: true } }));
            }
        } catch (err) {
            alert('Failed to update account status: ' + (err.response?.data?.detail || err.message));
        } finally {
            setIsActionLoading(false);
        }
    };

    if (isLoading) return <div className="flex items-center justify-center h-96"><Loader2 className="animate-spin text-blue-600" size={40} /></div>;
    if (!transporter) return <div className="text-center py-20 bg-white rounded-3xl">Transporter details not found</div>;

    const getFullUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:')) return url;
        const path = url.startsWith('/') ? url : `/${url}`;
        return `http://localhost:9000${path}`;
    };

    const handleViewDoc = (url, title) => {
        if (!url) return;
        setViewDocUrl(getFullUrl(url));
        setViewDocTitle(title);
        setShowQuickView(true);
    };

    const isRejected = transporter.kyc_status === 'REJECTED';
    const isVerified = transporter.is_verified === true;
    const isPDF = viewDocUrl?.toLowerCase().endsWith('.pdf') || viewDocUrl?.startsWith('data:application/pdf');

    return (
        <div className="max-w-6xl mx-auto space-y-8 pb-20">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate(-1)}
                        className="p-3 bg-white border border-slate-100 rounded-2xl text-slate-500 hover:text-blue-600 transition-all hover:shadow-lg"
                    >
                        <ChevronLeft size={20} />
                    </button>
                    <div>
                        <h2 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-3">
                            <Truck className="text-blue-600" size={24} />
                            Logistics Unit Review
                        </h2>
                        <p className={`text-sm flex items-center gap-2 ${isRejected ? 'text-red-500' : 'text-slate-500'}`}>
                            Transporter ID #{id} • {isRejected ? 'Rejected' : isVerified ? 'Verified' : 'Pending Verification'}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    {transporter.user && (
                        <button
                            onClick={() => navigate(`/admin/user-history/${transporter.user.id}`)}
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
                        <div className="px-5 py-2.5 bg-emerald-50 border border-emerald-200 text-emerald-600 rounded-2xl text-xs font-bold uppercase tracking-widest flex items-center gap-2 shadow-sm">
                            <ShieldCheck size={16} />
                            Fleet Verified
                        </div>
                    ) : (
                        <>
                            <button
                                onClick={() => setShowRejectModal(true)}
                                className="px-6 py-3 bg-white border border-red-100 text-red-600 rounded-2xl text-sm font-bold hover:bg-red-50 transition-all flex items-center gap-2"
                            >
                                <ShieldX size={18} />
                                Reject Application
                            </button>
                            <button
                                onClick={handleApprove}
                                disabled={isActionLoading}
                                className="px-8 py-3 bg-blue-600 text-white rounded-2xl text-sm font-bold shadow-xl shadow-blue-900/20 hover:bg-blue-700 transition-all active:scale-[0.98] flex items-center gap-2"
                            >
                                <ShieldCheck size={18} />
                                Approve Fleet
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Rejection Reason Banner */}
            {isRejected && transporter.rejection_reason && (
                <div className="bg-red-50 border-2 border-red-100 rounded-[2rem] p-6 flex items-start gap-4">
                    <div className="bg-red-100 p-3 rounded-xl shrink-0">
                        <AlertCircle className="text-red-500" size={24} />
                    </div>
                    <div>
                        <h4 className="font-bold text-red-800 mb-1">Rejection Reason</h4>
                        <p className="text-sm text-red-600 leading-relaxed">{transporter.rejection_reason}</p>
                        <p className="text-xs text-red-400 mt-2 font-medium">The transporter has been notified via their dashboard.</p>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left: Business & Vehicle Details */}
                <div className="lg:col-span-2 space-y-8">
                    {/* Fleet Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-white p-6 rounded-[2rem] border border-slate-50 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Business Name</p>
                            <p className="text-lg font-black text-slate-800 tracking-tight">{transporter.business_name || 'Individual'}</p>
                        </div>
                        <div className="bg-white p-6 rounded-[2rem] border border-slate-50 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Vehicle Type</p>
                            <p className="text-lg font-black text-slate-800 tracking-tight uppercase">{transporter.vehicle_type || 'N/A'}</p>
                        </div>
                        <div className="bg-white p-6 rounded-[2rem] border border-slate-50 shadow-sm">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Capacity</p>
                            <p className="text-lg font-black text-slate-800 tracking-tight">{transporter.capacity_kg || '0'} Kg</p>
                        </div>
                    </div>

                    {/* Data Card */}
                    <div className="bg-white rounded-[2.5rem] p-8 border border-slate-50 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-8 flex items-center gap-2">
                            <Navigation className="text-blue-600" size={20} />
                            Operational Logistics Data
                        </h3>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                            <div className="space-y-6">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Vehicle Identity</label>
                                    <div className="mt-2 p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 mb-0.5">REGISTRATION NO</p>
                                            <p className="font-mono text-lg font-bold text-slate-800">{transporter.vehicle_number || 'PENDING'}</p>
                                        </div>
                                        <Hash className="text-slate-200" size={24} />
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Service Geography</label>
                                    <div className="mt-2 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                        <p className="text-[10px] font-bold text-slate-400 mb-0.5">RADIUS OF OPERATION</p>
                                        <p className="text-lg font-bold text-slate-800">{transporter.service_radius_km || '0'} Kilometers</p>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-6">
                                <div>
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Fleet Compliance</label>
                                    <div className="mt-2 space-y-3">
                                        {[
                                            { label: 'Driving License', field: 'license_front_url' },
                                            { label: 'Vehicle RC', field: 'rc_book_url' },
                                            { label: 'Insurance', field: 'vehicle_insurance_url' },
                                            { label: 'Selfie', field: 'face_photo_url' },
                                            { label: 'Blank Check', field: 'blank_check_url' }
                                        ].map((doc) => (
                                            <div key={doc.label} className="flex items-center justify-between p-4 bg-blue-50/50 rounded-2xl border border-blue-100/30">
                                                <span className="text-sm font-bold text-slate-600">{doc.label}</span>
                                                <div className="flex items-center gap-2">
                                                    {transporter[doc.field] ? (
                                                        <>
                                                            <span className="text-[9px] font-black px-2 py-0.5 rounded-md bg-emerald-500 text-white">UPLOADED</span>
                                                            <Eye 
                                                                size={16} 
                                                                className="text-blue-600 cursor-pointer hover:scale-110 transition-transform" 
                                                                onClick={() => handleViewDoc(transporter[doc.field], doc.label)}
                                                            />
                                                        </>
                                                    ) : (
                                                        <span className="text-[9px] font-black px-2 py-0.5 rounded-md bg-slate-200 text-slate-400">MISSING</span>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right: Personal Info */}
                <div className="space-y-8">
                    {/* Account Suspension Card */}
                    <div className="bg-white rounded-[2.5rem] p-8 border border-agri-green-100 shadow-sm">
                        <div className="flex flex-col gap-4">
                            <div className="flex items-center gap-3">
                                <div className={`p-3 rounded-2xl ${transporter.user?.is_active ? 'bg-emerald-50 text-emerald-500' : 'bg-red-50 text-red-500'}`}>
                                    {transporter.user?.is_active ? <Unlock size={24} /> : <Lock size={24} />}
                                </div>
                                <div>
                                    <h3 className="font-bold text-slate-800">Account Status</h3>
                                    <p className={`text-xs font-bold uppercase tracking-wider ${transporter.user?.is_active ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {transporter.user?.is_active ? 'Active & Functioning' : 'Suspended by Admin'}
                                    </p>
                                </div>
                            </div>
                            
                            <button
                                onClick={() => transporter.user?.is_active ? setShowSuspendModal(true) : handleToggleSuspension()}
                                disabled={isActionLoading}
                                className={`w-full py-4 rounded-2xl text-sm font-bold transition-all flex items-center justify-center gap-2 shadow-lg hover:shadow-xl active:scale-[0.98] ${
                                    transporter.user?.is_active 
                                        ? 'bg-red-50 text-red-600 border border-red-100 hover:bg-red-100 shadow-red-500/10' 
                                        : 'bg-emerald-600 text-white shadow-emerald-500/20 hover:bg-emerald-700'
                                }`}
                            >
                                {transporter.user?.is_active ? (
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

                    <div className="bg-white rounded-[2.5rem] p-8 border border-slate-50 shadow-lg shadow-blue-900/5 sticky top-24">
                        <div className="text-center mb-8 pb-8 border-b border-slate-50">
                            <div className="size-24 bg-blue-50 rounded-[2rem] mx-auto flex items-center justify-center text-blue-600 text-4xl font-black mb-4 shadow-inner border border-blue-100/50 overflow-hidden">
                                {transporter.face_photo_url ? (
                                    <img src={getFullUrl(transporter.face_photo_url)} className="w-full h-full object-cover" alt="Profile" />
                                ) : (
                                    transporter.full_name?.[0] || 'T'
                                )}
                            </div>
                            <h3 className="text-xl font-bold text-slate-800">{transporter.full_name || 'Transporter User'}</h3>
                            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest mt-1">ID: T-{id.slice(-6).toUpperCase()}</p>
                        </div>

                        <div className="space-y-6">
                            <div className="flex items-center gap-4">
                                <div className="size-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                                    <Smartphone size={20} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Verified Phone</p>
                                    <p className="text-sm font-bold text-slate-700">{transporter.mobile_number || 'N/A'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="size-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                                    <User size={20} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Full Name</p>
                                    <p className="text-sm font-bold text-slate-700">{transporter.full_name || 'N/A'}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-4">
                                <div className="size-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                                    <Calendar size={20} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">Registration Date</p>
                                    <p className="text-sm font-bold text-slate-700">{new Date(transporter.created_at).toLocaleDateString()}</p>
                                </div>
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
                        <h3 className="text-2xl font-bold text-slate-800 tracking-tight mb-2">Reject Fleet Registration</h3>
                        <p className="text-slate-500 text-sm mb-8 leading-relaxed font-medium">
                            Please provide a technical reason for rejection. Documentation inadequacy or vehicle verification failure should be clearly stated.
                        </p>

                        <div className="space-y-2 mb-8">
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Official Rejection Note</label>
                            <textarea
                                value={rejectionReason}
                                onChange={(e) => setRejectionReason(e.target.value)}
                                placeholder="e.g. Blurred RC document, Vehicle number plate mismatch..."
                                className="w-full h-32 p-5 bg-slate-50 border-2 border-transparent focus:border-red-100 focus:bg-white rounded-[2rem] outline-none text-slate-700 transition-all text-sm resize-none font-medium"
                            />
                        </div>

                        <div className="flex flex-col sm:flex-row gap-4">
                            <button
                                onClick={() => setShowRejectModal(false)}
                                className="flex-1 h-14 border-2 border-slate-100 text-slate-500 rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-slate-50 transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleReject}
                                disabled={isActionLoading || !rejectionReason.trim()}
                                className="flex-1 h-14 bg-red-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl shadow-red-900/20 hover:bg-red-700 transition-all disabled:bg-slate-200"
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
                    <div className="relative bg-white w-full max-w-6xl rounded-[3rem] shadow-2xl overflow-hidden animate-in fade-in zoom-in duration-300 flex flex-col h-[90vh]">
                        <div className="p-8 border-b border-slate-50 flex items-center justify-between bg-white z-10">
                            <div>
                                <h3 className="text-2xl font-black text-slate-800 tracking-tight uppercase leading-none mb-1">{viewDocTitle}</h3>
                                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Fleet Verification Document Preview</p>
                            </div>
                            <div className="flex items-center gap-4">
                                <a
                                    href={viewDocUrl}
                                    download
                                    className="flex items-center gap-3 px-6 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-slate-700 text-[10px] font-black uppercase tracking-widest hover:bg-emerald-600 hover:text-white transition-all shadow-sm"
                                >
                                    <Download size={14} />
                                    Save Record
                                </a>
                                <button
                                    onClick={() => setShowQuickView(false)}
                                    className="p-4 hover:bg-slate-50 rounded-3xl text-slate-400 hover:text-rose-500 transition-all"
                                >
                                    <X size={24} />
                                </button>
                            </div>
                        </div>

                        <div className="flex-1 bg-slate-950 flex items-center justify-center overflow-hidden">
                            {isPDF ? (
                                <iframe
                                    src={`${viewDocUrl}#toolbar=0`}
                                    className="w-full h-full border-none"
                                    title="KYC Document PDF"
                                />
                            ) : (
                                <img
                                    src={viewDocUrl}
                                    className="max-w-full max-h-full object-contain shadow-2xl"
                                    alt="KYC Document"
                                />
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default TransporterReview;
