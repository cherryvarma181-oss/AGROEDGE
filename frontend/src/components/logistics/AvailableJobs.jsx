import React, { useState, useEffect } from 'react';
import { Radio, MapPin, Package, Timer, Truck, Check, Loader2, RefreshCw, X, Zap, Users } from 'lucide-react';
import { logisticsService } from '../../services/logistics';
import { toast } from 'react-hot-toast';

const AvailableJobs = ({ profile, onJobAccepted }) => {
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [acceptingId, setAcceptingId] = useState(null);
    const [rejectingId, setRejectingId] = useState(null);
    const [refreshing, setRefreshing] = useState(false);
    const [, setTick] = useState(0);

    const fetchAvailableJobs = async (showToast = false) => {
        if (!showToast && document.hidden) return; // Pause polling when tab is inactive

        try {
            if (showToast) setRefreshing(true);
            let lat = null, lng = null;
            try {
                const pos = await new Promise((resolve, reject) => {
                    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000 });
                });
                lat = pos.coords.latitude;
                lng = pos.coords.longitude;
            } catch (e) {}

            const res = await logisticsService.getAvailableJobs(lat, lng);
            const availableJobs = (res.data || []).filter(
                j => ['BROADCAST', 'AUTO_ASSIGN'].includes(j.dispatch_stage)
            );
            setJobs(availableJobs);
            if (showToast) toast.success('Jobs refreshed');
        } catch (err) {
            console.error('Failed to fetch available jobs:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchAvailableJobs();
        const pollInterval = setInterval(() => fetchAvailableJobs(), 15000); // 15 seconds
        const tickInterval = setInterval(() => setTick(t => t + 1), 1000);
        return () => {
            clearInterval(pollInterval);
            clearInterval(tickInterval);
        };
    }, []);

    const handleAccept = async (jobId) => {
        setAcceptingId(jobId);
        try {
            await logisticsService.acceptDelivery(jobId);
            toast.success('🚛 Job accepted! Check your History tab.');
            fetchAvailableJobs();
            if (onJobAccepted) onJobAccepted();
        } catch (err) {
            const msg = err.response?.data?.detail || 'Failed to accept job';
            toast.error(msg);
        } finally {
            setAcceptingId(null);
        }
    };

    const handleReject = async (jobId) => {
        setRejectingId(jobId);
        try {
            await logisticsService.rejectDelivery(jobId);
            toast.success('Job declined. System will find another transporter.');
            fetchAvailableJobs();
        } catch (err) {
            toast.error('Failed to decline job');
        } finally {
            setRejectingId(null);
        }
    };

    const getTimeRemaining = (expiresAt) => {
        if (!expiresAt) return null;
        const diff = new Date(expiresAt) - new Date();
        if (diff <= 0) return 'Expired';
        const mins = Math.floor(diff / 60000);
        const secs = Math.floor((diff % 60000) / 1000);
        return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
    };

    if (loading) {
        return (
            <div className="h-64 flex flex-col items-center justify-center">
                <div className="size-12 border-4 border-black/10 border-t-black rounded-full animate-spin mb-4" />
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Scanning Network...</p>
            </div>
        );
    }

    const priorityJobs = jobs.filter(j => j.dispatch_stage === 'AUTO_ASSIGN');
    const broadcastJobs = jobs.filter(j => j.dispatch_stage === 'BROADCAST');

    const JobCard = ({ job, isPriority }) => {
        const isExpired = job.stage_expires_at && new Date(job.stage_expires_at) - new Date() <= 0;
        const timeLeft = getTimeRemaining(job.stage_expires_at);
        const isAccepting = acceptingId === job.id;
        const isRejecting = rejectingId === job.id;

        return (
            <div className={`bg-white rounded-[12px] p-6 transition-all duration-300 group border shadow-sm hover:shadow-md ${
                isPriority
                    ? 'border-emerald-200 hover:border-emerald-500'
                    : 'border-slate-200 hover:border-[#E05C1A]/40'
            }`}>
                {/* Header */}
                <div className="flex items-start justify-between mb-6">
                    <div className="flex items-center gap-4">
                        <div className={`size-12 rounded-[12px] flex items-center justify-center transition-all border shrink-0 ${
                            isPriority
                                ? 'bg-emerald-50 border-emerald-100 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white'
                                : 'bg-[#FFF1EE] border-orange-100 text-[#E05C1A] group-hover:bg-[#E05C1A] group-hover:text-white'
                        }`}>
                            {isPriority ? <Zap size={22} /> : <Package size={22} />}
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap text-left">
                                <h3 className="font-black text-lg text-black uppercase tracking-tight leading-none">
                                    {job.order_details?.product_name || job.order_details?.listing_title || 'Agri Cargo'}
                                </h3>
                                {isPriority && (
                                    <span className="px-2 py-0.5 bg-emerald-600 text-white text-[8px] font-black rounded-md uppercase tracking-widest animate-pulse">
                                        AI Picked for You
                                    </span>
                                )}
                            </div>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1 text-left">
                                #{String(job.id).substring(0, 8)}
                            </p>
                        </div>
                    </div>
                    {job.estimated_price && (
                        <div className="text-right shrink-0">
                            <p className="text-[8px] font-black text-slate-350 uppercase tracking-widest">Your Earning</p>
                            <p className="text-xl font-black text-[#E05C1A]">₹{Math.round(job.estimated_price)}</p>
                            {job.distance_km && (
                                <p className="text-[9px] font-black text-rose-600 uppercase tracking-tighter mt-1 bg-rose-50 px-2 py-0.5 rounded-md inline-block border border-rose-100">
                                    {job.distance_km} km away
                                </p>
                            )}
                        </div>
                    )}
                </div>

                {/* Route Details */}
                <div className="space-y-3 mb-6">
                    <div className="flex items-start gap-3 px-4 py-2.5 bg-slate-50 border border-slate-150 rounded-[12px] text-left">
                        <div className="size-2 rounded-full bg-orange-500 mt-1.5 shrink-0" />
                        <div className="overflow-hidden">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Pickup</span>
                            <p className="text-xs font-bold text-black truncate">{job.order_details?.seller_name || 'Farm Location'}</p>
                            <p className="text-[9px] font-medium text-slate-500 truncate leading-tight">{job.order_details?.pickup_address || 'Address N/A'}</p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3 px-4 py-2.5 bg-slate-50 border border-slate-150 rounded-[12px] text-left">
                        <div className="size-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                        <div className="overflow-hidden">
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Drop</span>
                            <p className="text-xs font-bold text-black truncate">{job.order_details?.buyer_name || 'Buyer Location'}</p>
                            <p className="text-[9px] font-medium text-slate-500 truncate leading-tight">{job.order_details?.dropoff_address || 'Address N/A'}</p>
                        </div>
                    </div>
                    {job.order_details?.quantity && (
                        <div className="flex items-center gap-3 px-4 py-2.5 bg-slate-50 border border-slate-150 rounded-[12px] text-left">
                            <Truck size={14} className="text-blue-500 shrink-0" />
                            <div>
                                <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Load</span>
                                <p className="text-xs font-bold text-black">{job.order_details.quantity} kg</p>
                            </div>
                        </div>
                    )}
                </div>

                {/* Timer + Action Buttons */}
                <div className="flex items-center gap-3">
                    {/* Countdown Timer */}
                    {timeLeft && (
                        <div className={`flex items-center gap-2 px-4 py-2 rounded-[12px] shrink-0 border ${
                            isExpired
                                ? 'bg-slate-50 text-slate-400 border-slate-200'
                                : isPriority
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-[#FFF1EE] text-[#E05C1A] border-orange-100'
                        }`}>
                            <Timer size={12} className={isExpired ? 'text-slate-400' : 'text-[#E05C1A]'} />
                            <span className="text-[10px] font-black uppercase tracking-widest">{timeLeft}</span>
                        </div>
                    )}

                    {!isExpired && (
                        <>
                            {/* REJECT — only for AUTO_ASSIGN (Priority) jobs */}
                            {isPriority && (
                                <button
                                    onClick={() => handleReject(job.id)}
                                    disabled={isRejecting || isAccepting}
                                    className="flex items-center justify-center gap-1.5 px-4 py-2.5 bg-rose-50 border border-rose-200 text-rose-600 rounded-[12px] text-[10px] font-black uppercase tracking-widest hover:bg-rose-600 hover:text-white hover:border-rose-600 transition-all active:scale-95 disabled:opacity-50 shadow-sm"
                                    title="Decline this job — it will be passed to another transporter"
                                >
                                    {isRejecting ? <Loader2 size={14} className="animate-spin" /> : <X size={14} />}
                                    Decline
                                </button>
                            )}

                            {/* ACCEPT */}
                            <button
                                onClick={() => handleAccept(job.id)}
                                disabled={isAccepting || isRejecting}
                                className={`flex items-center justify-center gap-2 py-2.5 rounded-[12px] font-black uppercase tracking-widest text-[10px] transition-all active:scale-95 disabled:opacity-50 flex-1 shadow-sm border ${
                                    isPriority
                                        ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                                        : 'bg-[#E05C1A] border-[#E05C1A] text-white hover:bg-[#C94D12]'
                                }`}
                            >
                                {isAccepting ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                                Accept Job
                            </button>
                        </>
                    )}

                    {isExpired && (
                        <span className="flex-1 text-center text-[10px] font-black text-slate-400 uppercase tracking-widest py-2.5">
                            Window Expired
                        </span>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="space-y-10">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                    <div className="size-12 bg-[#E05C1A] rounded-[12px] flex items-center justify-center text-white shadow-sm border border-orange-100">
                        <Radio size={24} />
                    </div>
                    <div className="text-left">
                        <h2 className="text-2xl font-serif font-black text-black uppercase tracking-tight leading-none">
                            Available Jobs
                        </h2>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-2">
                            {priorityJobs.length} Priority · {broadcastJobs.length} Open · Auto-refresh 10s
                        </p>
                    </div>
                </div>
                <button
                    onClick={() => fetchAvailableJobs(true)}
                    disabled={refreshing}
                    className="flex items-center gap-2 px-5 py-3 bg-white border border-slate-200 rounded-[12px] text-[10px] font-black uppercase tracking-widest hover:bg-[#E05C1A] hover:text-white hover:border-[#E05C1A] transition-all duration-300 shadow-sm"
                >
                    {refreshing ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
                    Refresh
                </button>
            </div>

            {jobs.length === 0 ? (
                <div className="p-16 text-center bg-white rounded-[12px] shadow-sm border border-slate-200">
                    <div className="bg-slate-50 size-20 rounded-[12px] flex items-center justify-center mx-auto mb-8 text-slate-300 border border-slate-200">
                        <Radio size={40} />
                    </div>
                    <h2 className="text-2xl font-serif font-black text-slate-900 mb-4 uppercase tracking-tight">No Jobs Available</h2>
                    <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] max-w-sm mx-auto leading-loose">
                        Stay online — the AI system will notify you when a job matches your location and profile.
                    </p>
                </div>
            ) : (
                <div className="space-y-10">
                    {/* ── PRIORITY (AUTO_ASSIGN) Section ── */}
                    {priorityJobs.length > 0 && (
                        <div className="space-y-4">
                            <div className="flex items-center gap-3 px-2">
                                <div className="size-8 bg-emerald-650 rounded-[12px] flex items-center justify-center text-white">
                                    <Zap size={16} />
                                </div>
                                <div className="text-left">
                                    <h3 className="text-sm font-black text-black uppercase tracking-tight">Priority — AI Matched for You</h3>
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                        System picked you as the best match · Accept or Decline
                                    </p>
                                </div>
                                <span className="ml-auto px-3 py-1 bg-emerald-50 text-emerald-700 text-[9px] font-black rounded-full uppercase tracking-widest border border-emerald-100">
                                    {priorityJobs.length} job{priorityJobs.length > 1 ? 's' : ''}
                                </span>
                            </div>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {priorityJobs.map(job => (
                                    <JobCard key={job.id} job={job} isPriority={true} />
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ── BROADCAST Section ── */}
                    {broadcastJobs.length > 0 && (
                        <div className="space-y-4">
                            <div className="flex items-center gap-3 px-2">
                                <div className="size-8 bg-[#E05C1A] rounded-[12px] flex items-center justify-center text-white shadow-sm border border-orange-100">
                                    <Users size={16} />
                                </div>
                                <div className="text-left">
                                    <h3 className="text-sm font-black text-black uppercase tracking-tight">Open Broadcast — First Come First Served</h3>
                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                        Available to all transporters · Accept before someone else does
                                    </p>
                                </div>
                                <span className="ml-auto px-3 py-1 bg-[#FFF1EE] text-[#E05C1A] text-[9px] font-black rounded-full uppercase tracking-widest border border-orange-100">
                                    {broadcastJobs.length} job{broadcastJobs.length > 1 ? 's' : ''}
                                </span>
                            </div>
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                {broadcastJobs.map(job => (
                                    <JobCard key={job.id} job={job} isPriority={false} />
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default AvailableJobs;
