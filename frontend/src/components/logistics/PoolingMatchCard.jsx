import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MapPin, TrendingUp, Package, Weight, Route, Zap, IndianRupee, X, Timer } from 'lucide-react';

const PoolingMatchCard = ({ job, onAccept, onDismiss, loading }) => {
    const [, setTick] = useState(0); // Force re-render every second for live countdown

    useEffect(() => {
        const interval = setInterval(() => setTick(t => t + 1), 1000);
        return () => clearInterval(interval);
    }, []);

    const productName = job.order_details?.product_name
        || job.order_details?.listing_title
        || 'Agri Goods';

    const sellerName = job.order_details?.seller_name || 'Farmer';
    const buyerName  = job.order_details?.buyer_name  || 'Buyer';
    const quantity   = job.order_details?.quantity;
    const pickupAddr = job.order_details?.pickup_address || 'N/A';
    const dropAddr   = job.order_details?.dropoff_address || 'N/A';
    const extraKm    = job.added_distance_km ?? 0;
    const extraEarn  = job.extra_earnings ? Math.round(job.extra_earnings) : null;
    const similarity = job.route_similarity ?? 0;

    // Countdown timer logic
    const getTimeInfo = () => {
        if (!job.stage_expires_at) return null;
        const diff = Math.floor((new Date(job.stage_expires_at) - new Date()) / 1000);
        if (diff <= 0) return { label: 'Expired', urgent: true, critical: true };
        const mins = Math.floor(diff / 60);
        const secs = diff % 60;
        const label = mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
        return { label, urgent: diff < 60, critical: diff < 15 };
    };
    const timeInfo = getTimeInfo();

    // Color coding for route match (using brand orange for high match)
    const matchColor = similarity >= 80
        ? 'bg-[#E05C1A]'
        : similarity >= 50
        ? 'bg-amber-500'
        : 'bg-slate-600';

    return (
        <div
            className="bg-white rounded-[12px] border border-slate-200 p-4 sm:p-8 shadow-xl shadow-slate-200/40 relative overflow-hidden group hover:border-[#E05C1A]/40 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/10 transition-all duration-300 animate-in fade-in zoom-in-95 duration-200"
        >
            {/* Route Match Badge */}
            <div className="absolute top-0 right-0">
                <div className={`${matchColor} text-white px-3 sm:px-5 py-2 rounded-bl-3xl flex items-center gap-1.5 sm:gap-2`}>
                    <TrendingUp size={13} />
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest">{similarity}% Match</span>
                </div>
            </div>

            {/* Header — Product Name */}
            <div className="flex items-start gap-3 sm:gap-4 mb-5 sm:mb-6 pr-24 sm:pr-28 text-left">
                <div className="size-11 sm:size-14 bg-[#FFF1EE] rounded-xl flex items-center justify-center text-[#E05C1A] group-hover:bg-[#E05C1A] group-hover:text-white transition-all duration-300 shadow-sm shrink-0">
                    <Package size={20} />
                </div>
                <div className="min-w-0">
                    <p className="text-[9px] sm:text-[10px] font-black text-[#E05C1A] uppercase tracking-[0.2em] mb-1">
                        Shared Freight Opportunity
                    </p>
                    <h4 className="text-xl sm:text-3xl font-black text-slate-900 tracking-tighter uppercase leading-none break-words">
                        {productName}
                    </h4>
                    <p className="text-[10px] sm:text-xs font-bold text-slate-400 mt-1.5 truncate">
                        {sellerName} → {buyerName}
                    </p>
                </div>
            </div>

            {/* Route */}
            <div className="space-y-3 sm:space-y-4 mb-5 sm:mb-6 relative text-left">
                <div className="absolute left-3 top-4 bottom-4 w-0.5 border-l-2 border-dashed border-slate-200" />

                {/* Pickup Address */}
                <div className="flex items-start gap-3 sm:gap-4 relative z-10">
                    <div className="size-6 rounded-full bg-orange-100 border-4 border-white flex items-center justify-center shadow-md shrink-0 mt-0.5">
                        <div className="size-1.5 bg-[#E05C1A] rounded-full" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-[10px] sm:text-xs font-black text-slate-400 uppercase tracking-wider mb-1">Pickup from</p>
                        <p className="text-sm sm:text-lg font-black text-slate-900 leading-snug break-words">{pickupAddr}</p>
                    </div>
                </div>

                {/* Drop Address */}
                <div className="flex items-start gap-3 sm:gap-4 relative z-10">
                    <div className="size-6 rounded-full bg-blue-100 border-4 border-white flex items-center justify-center shadow-md shrink-0 mt-0.5">
                        <MapPin size={10} className="text-blue-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                        <p className="text-[10px] sm:text-xs font-black text-slate-400 uppercase tracking-wider mb-1">Drop to</p>
                        <p className="text-sm sm:text-lg font-black text-slate-900 leading-snug break-words">{dropAddr}</p>
                    </div>
                </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-2 gap-2 sm:gap-3 mb-5 sm:mb-6 text-left">
                <div className="bg-slate-50 p-3 sm:p-4 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors">
                    <div className="flex items-center gap-1.5 sm:gap-2 mb-1.5">
                        <Weight size={12} className="text-slate-400 shrink-0" />
                        <span className="text-[9px] sm:text-xs font-black text-slate-400 uppercase tracking-widest">Extra Load</span>
                    </div>
                    <p className="text-base sm:text-xl font-black text-slate-900 leading-none">
                        {quantity ? `${quantity} KG` : '—'}
                    </p>
                </div>
                <div className="bg-slate-50 p-3 sm:p-4 rounded-xl border border-slate-200 hover:border-slate-300 transition-colors">
                    <div className="flex items-center gap-1.5 sm:gap-2 mb-1.5">
                        <Route size={12} className="text-slate-400 shrink-0" />
                        <span className="text-[9px] sm:text-xs font-black text-slate-400 uppercase tracking-widest">Added KM</span>
                    </div>
                    <p className="text-base sm:text-xl font-black text-slate-900 leading-none">
                        {extraKm > 0 ? `+${extraKm} KM` : <span className="text-emerald-600 text-sm sm:text-base">On Route</span>}
                    </p>
                </div>
            </div>

            {/* Earnings + Buttons */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 pt-4 sm:pt-5 border-t border-slate-200 text-left">
                {/* Earnings */}
                <div className="flex-1">
                    <p className="text-[10px] sm:text-xs font-black text-slate-400 uppercase tracking-widest mb-1">You Earn (Clear)</p>
                    <div className="flex items-end gap-1.5 sm:gap-2">
                        <div className="flex items-center gap-1">
                            <IndianRupee size={18} className="text-emerald-600 shrink-0" />
                            {extraEarn ? (
                                <span className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tighter leading-none">
                                    {extraEarn.toLocaleString()}
                                </span>
                            ) : (
                                <span className="text-xs sm:text-sm font-black text-slate-400">Calculated on accept</span>
                            )}
                        </div>
                        {extraEarn && <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 mb-0.5 sm:mb-1 leading-none tracking-wider">(After fees)</span>}
                    </div>
                </div>

                {/* Action buttons row */}
                <div className="flex items-center gap-2 sm:gap-3 flex-wrap sm:flex-nowrap sm:shrink-0">
                    {/* Live Timer */}
                    {timeInfo && (
                        <div className={`flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl border ${
                            timeInfo.critical ? 'bg-rose-50 text-rose-600 border-rose-200 animate-pulse' :
                            timeInfo.urgent ? 'bg-amber-50 text-amber-600 border-amber-200' :
                            timeInfo.label === 'Expired' ? 'bg-slate-100 text-slate-500 border-slate-200' :
                            'bg-slate-50 text-slate-500 border-slate-200'
                        }`}>
                            <Timer size={11} className={timeInfo.urgent || timeInfo.critical ? 'animate-pulse' : ''} />
                            <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-widest">{timeInfo.label}</span>
                        </div>
                    )}

                    {/* Skip */}
                    {onDismiss && (
                        <button
                            onClick={() => onDismiss(job.id)}
                            className="px-3 sm:px-5 py-3 sm:py-4 rounded-xl flex items-center gap-1.5 sm:gap-2 font-black text-[10px] sm:text-xs uppercase tracking-widest bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-700 transition-all border border-slate-200"
                            title="Not interested — hides this suggestion"
                        >
                            <X size={13} />
                            Skip
                        </button>
                    )}

                    {/* Accept */}
                    <button
                        disabled={loading}
                        onClick={() => onAccept(job.id)}
                        className={`flex-1 sm:flex-none px-4 sm:px-7 py-3 sm:py-4 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 font-black text-[10px] sm:text-xs uppercase tracking-widest transition-all ${
                            loading
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-[#E05C1A] text-white hover:bg-[#C94D12] shadow-lg shadow-orange-100'
                        }`}
                    >
                        {loading ? (
                            <div className="size-4 border-2 border-slate-400 border-t-transparent rounded-full animate-spin" />
                        ) : (
                            <>
                                <Zap size={14} fill="currentColor" />
                                Accept
                            </>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PoolingMatchCard;
