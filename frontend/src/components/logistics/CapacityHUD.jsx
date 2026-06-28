import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Truck, ShieldCheck, Zap, Gauge } from 'lucide-react';
import { logisticsService } from '../../services/logistics';

const CapacityHUD = ({ onActionClick, isEnabled = true, jobs }) => {
    const [util, setUtil] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchUtil = async () => {
        if (!isEnabled) { setLoading(false); return; }
        try {
            const res = await logisticsService.getCapacityUtilization();
            setUtil(res.data);
        } catch (err) {
            if (err.response?.status === 403 || err.response?.status === 404) {
                setUtil(null);
            } else {
                console.error('Failed to fetch capacity:', err);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchUtil();
    }, [isEnabled, jobs]);

    if (loading || !util) return null;

    const getStatusColor = (status) => {
        if (status === 'SAFE') return '#E05C1A';
        if (status === 'WARNING') return '#f59e0b';
        return '#ef4444';
    };

    const color = getStatusColor(util.status);

    // Format kg nicely: 1000 → "1,000 KG", 889 → "889 KG"
    const fmtKg = (val) => `${Math.round(val).toLocaleString()} KG`;

    return (
        <div
            className="w-full h-full flex flex-col justify-between bg-white border-2 border-slate-200 rounded-[12px] p-6 shadow-sm overflow-hidden relative group hover:shadow-md hover:border-[#E05C1A] transition-all duration-300"
        >
            {/* Background Pulse */}
            <div
                className="absolute -top-24 -right-24 size-48 blur-[100px] opacity-10 transition-colors duration-1000"
                style={{ backgroundColor: color }}
            />

            {/* Header */}
            <div className="flex items-center justify-between mb-6 relative z-10 text-left">
                <div className="flex items-center gap-4">
                    <div className="size-12 rounded-xl bg-[#FFF1EE] flex items-center justify-center text-[#E05C1A] border border-slate-100">
                        <Truck size={24} />
                    </div>
                    <div>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Vehicle Capacity</p>
                        <h4 className="text-lg font-black text-slate-900 uppercase tracking-tighter leading-none">{util.vehicle_number}</h4>
                    </div>
                </div>
                <div
                    className="px-3 py-1 rounded-full flex items-center gap-2 border"
                    style={{ backgroundColor: `${color}15`, borderColor: `${color}40` }}
                >
                    <div className="size-1.5 rounded-full animate-pulse" style={{ backgroundColor: color }} />
                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color }}>
                        {util.status}
                    </span>
                </div>
            </div>

            {/* Capacity Progress Bar */}
            <div className="mb-6 relative z-10 text-left">
                <div className="flex justify-between items-end mb-3">
                    <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-black text-slate-900 tracking-tighter">
                            {Math.round(util.utilization_pct)}%
                        </span>
                        <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Used</span>
                    </div>
                    <div className="text-right">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Free Space</p>
                        <p className="text-sm font-black text-slate-900">{fmtKg(util.available_capacity)}</p>
                    </div>
                </div>

                <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden border border-black/5 p-0.5">
                    <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.min(util.utilization_pct, 100)}%` }}
                        transition={{ duration: 1.5, ease: 'easeOut' }}
                        className="h-full rounded-full"
                        style={{ backgroundColor: color }}
                    />
                </div>

                {/* Safe Limit Marker */}
                <div className="relative w-full h-4 mt-1">
                    <div className="absolute top-0 w-0.5 h-3 bg-rose-500" style={{ left: '90%' }} />
                    <span className="absolute top-0 right-0 text-[10px] font-black text-rose-500 uppercase tracking-tighter">
                        Safe Limit 90%
                    </span>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-3 relative z-10">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Active Jobs</p>
                    <div className="flex items-center justify-center gap-1.5">
                        <Zap size={12} className="text-[#E05C1A]" />
                        <span className="text-xl font-black text-slate-900">{util.active_jobs_count}</span>
                    </div>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Safety Buffer</p>
                    <div className="flex items-center justify-center gap-1.5">
                        <ShieldCheck size={12} className="text-emerald-500" />
                        <span className="text-xl font-black text-slate-900">{fmtKg(util.safety_buffer_kg)}</span>
                    </div>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Max Capacity</p>
                    <div className="flex items-center justify-center gap-1.5">
                        <Gauge size={12} className="text-purple-400" />
                        <span className="text-xl font-black text-slate-900">{fmtKg(util.max_capacity)}</span>
                    </div>
                </div>
            </div>

            {/* Current Load vs Max */}
            <div className="mt-4 px-4 py-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between relative z-10">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Current Load</span>
                <span className="text-xs font-black text-slate-950">
                    {fmtKg(util.current_load)} <span className="text-slate-300">of</span> {fmtKg(util.max_capacity)}
                </span>
            </div>

            {/* Action Button */}
            {util.available_capacity > 50 && (
                <button
                    onClick={onActionClick}
                    className="w-full mt-5 py-4 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-xl flex items-center justify-center gap-3 shadow-lg shadow-orange-100 transition-all font-black uppercase text-[10px] tracking-widest"
                >
                    <Zap size={14} fill="currentColor" />
                    Find Shared Freight
                </button>
            )}
        </div>
    );
};

export default CapacityHUD;
