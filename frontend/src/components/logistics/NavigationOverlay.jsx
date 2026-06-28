import React, { useState, useEffect, useRef } from 'react';
import { 
    Navigation2, X, ExternalLink, CornerUpLeft, CornerUpRight, 
    ArrowUp, RotateCcw, GitFork, Merge, Zap, Clock, ShieldCheck
} from 'lucide-react';

/* ── Maneuver icon mapping ── */
const MANEUVER_ICONS = {
    'turn-left': CornerUpLeft, 'turn-slight-left': CornerUpLeft,
    'turn-right': CornerUpRight, 'turn-slight-right': CornerUpRight,
    'uturn-left': RotateCcw, 'uturn-right': RotateCcw,
    'fork-left': GitFork, 'fork-right': GitFork,
    'merge': Merge, 'straight': ArrowUp,
    'ramp-left': CornerUpLeft, 'ramp-right': CornerUpRight,
    'roundabout-left': RotateCcw, 'roundabout-right': RotateCcw,
};

const getManeuverIcon = (m) => MANEUVER_ICONS[m] || ArrowUp;
const getManeuverColor = (m) => {
    if (!m || m === 'straight') return '#10b981'; // Green for straight
    if (m.includes('left')) return '#3b82f6';   // Blue for left
    if (m.includes('right')) return '#f59e0b';  // Orange for right
    return '#fc8019'; // Default Swiggy Orange
};

/* ── Haversine (meters) ── */
const hDist = (a, b) => {
    const R = 6371000, toR = d => d * Math.PI / 180;
    const dLat = toR(b.lat - a.lat), dLon = toR(b.lng - a.lng);
    const x = Math.sin(dLat/2)**2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
};

const stripHtml = (html) => html?.replace(/<[^>]*>/g, '') || '';

const NavigationOverlay = ({ directions, transporterPos, onClose, onOpenGoogleMaps }) => {
    const [currentStepIdx, setCurrentStepIdx] = useState(0);
    const steps = directions?.routes?.[0]?.legs?.[0]?.steps || [];
    const leg = directions?.routes?.[0]?.legs?.[0];

    // Auto-advance logic
    useEffect(() => {
        if (!transporterPos || !steps.length) return;
        const pos = { lat: transporterPos.lat, lng: transporterPos.lng };
        for (let i = currentStepIdx; i < steps.length; i++) {
            const end = steps[i].end_location;
            if (end && hDist(pos, { lat: end.lat(), lng: end.lng() }) < 50) {
                if (i + 1 < steps.length) setCurrentStepIdx(i + 1);
                break;
            }
        }
    }, [transporterPos, steps, currentStepIdx]);

    if (!steps.length) return null;

    const current = steps[currentStepIdx];
    const next = steps[currentStepIdx + 1];
    const ManeuverIcon = getManeuverIcon(current?.maneuver);
    const mColor = getManeuverColor(current?.maneuver);

    return (
        <div className="absolute inset-0 z-[100] pointer-events-none font-sans">
            {/* ── TOP PRIMARY INSTRUCTION (Zomato-Blue) ── */}
            <div className="absolute top-4 inset-x-4 pointer-events-auto">
                <div className="bg-[#0f172a] rounded-[2.5rem] shadow-[0_20px_50px_rgba(0,0,0,0.4)] overflow-hidden border border-white/5">
                    <div className="p-6 flex items-center gap-6">
                        {/* Huge Maneuver Icon */}
                        <div 
                            className="size-20 rounded-3xl flex items-center justify-center shrink-0 shadow-2xl"
                            style={{ background: mColor, boxShadow: `0 10px 30px ${mColor}40` }}
                        >
                            <ManeuverIcon size={44} color="#fff" strokeWidth={3} />
                        </div>

                        {/* Text Instruction */}
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                                <span className="text-[10px] font-black uppercase tracking-[0.25em] text-white/40">In {current?.distance?.text || '---'}</span>
                                <div className="h-px flex-1 bg-white/10" />
                            </div>
                            <h2 className="text-2xl font-black text-white tracking-tighter leading-tight line-clamp-2">
                                {stripHtml(current?.instructions)}
                            </h2>
                        </div>

                        {/* Close button */}
                        <button onClick={onClose} className="size-10 bg-white/5 text-white/40 rounded-2xl flex items-center justify-center active:scale-90 transition-transform">
                            <X size={20} />
                        </button>
                    </div>

                    {/* Secondary Instruction (The "Then" part) */}
                    {next && (
                        <div className="px-8 py-3 bg-white/5 border-t border-white/5 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <span className="text-[9px] font-black text-white/30 uppercase tracking-widest">THEN</span>
                                <div className="flex items-center gap-2">
                                    {(() => { const NextIcon = getManeuverIcon(next.maneuver); return <NextIcon size={14} className="text-white/60" />; })()}
                                    <span className="text-xs font-bold text-white/80 tracking-tight">{stripHtml(next.instructions)}</span>
                                </div>
                            </div>
                            <span className="text-[10px] font-black text-white/40">{next.distance?.text}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* ── LIVE ETA BUBBLE (Swiggy-Orange) ── */}
            <div className="absolute bottom-10 left-1/2 -translate-x-1/2 pointer-events-auto">
                <div className="bg-white px-8 py-4 rounded-full shadow-[0_15px_40px_rgba(0,0,0,0.25)] flex items-center gap-6 border border-slate-100">
                    <div className="flex flex-col items-center">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Time</span>
                        <span className="text-xl font-black text-[#fc8019] leading-none mt-1">{leg?.duration?.text || '---'}</span>
                    </div>
                    <div className="w-px h-8 bg-slate-100" />
                    <div className="flex flex-col items-center">
                        <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Dist</span>
                        <span className="text-xl font-black text-slate-900 leading-none mt-1">{leg?.distance?.text || '---'}</span>
                    </div>
                    <div className="w-px h-8 bg-slate-100" />
                    <button 
                        onClick={onOpenGoogleMaps}
                        className="size-12 bg-emerald-500 text-white rounded-full flex items-center justify-center shadow-lg shadow-emerald-200 active:scale-90 transition-all"
                    >
                        <Zap size={22} fill="currentColor" />
                    </button>
                </div>
            </div>

            {/* ── SAFETY OVERLAY ── */}
            <div className="absolute top-1/2 right-4 -translate-y-1/2 flex flex-col gap-4">
                <div className="size-14 bg-black/80 backdrop-blur-xl rounded-2xl flex flex-col items-center justify-center border border-white/10 text-white shadow-2xl">
                    <ShieldCheck size={20} className="text-emerald-400" />
                    <span className="text-[7px] font-black uppercase mt-1">Safe</span>
                </div>
                <div className="size-14 bg-black/80 backdrop-blur-xl rounded-2xl flex flex-col items-center justify-center border border-white/10 text-white shadow-2xl">
                    <Clock size={20} className="text-[#fc8019]" />
                    <span className="text-[7px] font-black uppercase mt-1">Live</span>
                </div>
            </div>
        </div>
    );
};

export default NavigationOverlay;
