import React, { useState } from 'react';
import { ShieldCheck, ShieldAlert, ShieldMinus, Star, Info, TrendingUp, Calendar, MessageSquare, Shield } from 'lucide-react';

const TrustGauge = ({ score = 100, size = "md", onHistoryClick }) => {
    const [hoveredSegment, setHoveredSegment] = useState(null);

    // Determine status based on the new 100-point scale
    const getStatus = (s) => {
        if (s >= 90) return 'Excellent';
        if (s >= 70) return 'Trusted';
        return 'AtRisk';
    };

    const statusLevel = getStatus(score);

    // If size is 'lg', render the premium full-width horizontal gauge matching the image
    if (size === 'lg') {
        return (
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center w-full">
                {/* Left Panel: Gauge */}
                <div className="lg:col-span-4 flex flex-col items-center justify-center relative border-b lg:border-b-0 lg:border-r border-slate-150 pb-6 lg:pb-0 lg:pr-8">
                    <div className="relative size-32 flex items-center justify-center">
                        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
                            <circle
                                cx="50"
                                cy="50"
                                r="38"
                                fill="none"
                                stroke="#F1F3F0"
                                strokeWidth="6"
                            />
                            <circle
                                cx="50"
                                cy="50"
                                r="38"
                                fill="none"
                                stroke="#E05C1A"
                                strokeWidth="6"
                                strokeDasharray="238.76"
                                strokeDashoffset={238.76 - (238.76 * score) / 100}
                                strokeLinecap="round"
                                transform="rotate(-90 50 50)"
                                className="transition-all duration-1000 ease-out"
                            />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
                            <span className="text-3xl font-black text-[#222D1E] tracking-tight leading-none">{score}</span>
                            <span className="text-[7.5px] font-black text-[#8D9686] uppercase tracking-widest mt-1">OUT OF 100</span>
                        </div>
                    </div>
                    <div className="mt-3 text-center">
                        <span className={`text-xs font-black uppercase tracking-wider block mb-1 ${score >= 90 ? 'text-[#E05C1A]' : score >= 70 ? 'text-[#E2B13C]' : 'text-[#D35C5C]'}`}>
                            {score >= 90 ? 'EXCELLENT' : score >= 70 ? 'TRUSTED' : 'RISKY'}
                        </span>
                        <div className="flex gap-0.5 justify-center">
                            {[1, 2, 3].map(i => (
                                <Star 
                                    key={i} 
                                    size={10} 
                                    fill={i <= (score >= 90 ? 3 : score >= 70 ? 2 : 1) ? '#F5B80B' : 'none'} 
                                    className={i <= (score >= 90 ? 3 : score >= 70 ? 2 : 1) ? 'text-[#F5B80B]' : 'text-[#D5D9CC]'} 
                                />
                            ))}
                        </div>
                    </div>
                </div>

                {/* Middle Panel: Indicator bar */}
                <div className="lg:col-span-4 flex flex-col justify-center space-y-5 px-2">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-black text-[#E05C1A] uppercase tracking-widest">Trust Score</h4>
                            <Info size={12} className="text-[#E05C1A] cursor-pointer" />
                        </div>
                        <p className="text-[11px] font-medium text-[#7C8275] leading-relaxed">Your reliability and credibility on our platform</p>
                    </div>

                    {/* Dynamic slider */}
                    <div className="space-y-1.5 pt-2">
                        <div className="relative pt-3.5 pb-1">
                            {/* Pointer arrow above the bar */}
                            <div className="absolute top-0 left-0 right-0 h-3">
                                <div 
                                    className="absolute bottom-0 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px] border-t-[#E05C1A] transition-all duration-1000 ease-out"
                                    style={{ left: `calc(${score}% - 5px)` }}
                                />
                            </div>
                            {/* The bar */}
                            <div className="relative h-1.5 w-full bg-[#EAECE6] rounded-full flex overflow-hidden">
                                <div 
                                    className="w-[70%] h-full bg-[#D35C5C] cursor-pointer transition-all duration-300 hover:brightness-105" 
                                    title="Risky" 
                                    onMouseEnter={() => setHoveredSegment('risky')}
                                    onMouseLeave={() => setHoveredSegment(null)}
                                />
                                <div 
                                    className="w-[20%] h-full bg-[#E2B13C] cursor-pointer transition-all duration-300 hover:brightness-105" 
                                    title="Trusted" 
                                    onMouseEnter={() => setHoveredSegment('trusted')}
                                    onMouseLeave={() => setHoveredSegment(null)}
                                />
                                <div 
                                    className="w-[10%] h-full bg-[#E05C1A] cursor-pointer transition-all duration-300 hover:brightness-105" 
                                    title="Excellent" 
                                    onMouseEnter={() => setHoveredSegment('excellent')}
                                    onMouseLeave={() => setHoveredSegment(null)}
                                />
                            </div>
                        </div>
                        {/* Label indicators below */}
                        <div className="flex text-[9px] font-black uppercase tracking-wider mt-1 h-8">
                            <div 
                                className={`w-[70%] text-center cursor-pointer transition-all duration-300 origin-top ${
                                    hoveredSegment === 'risky' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                }`}
                                onMouseEnter={() => setHoveredSegment('risky')}
                                onMouseLeave={() => setHoveredSegment(null)}
                            >
                                <p className="text-[#D35C5C]">Risky</p>
                                <p className="text-[#8D9686] mt-0.5">0 - 70</p>
                            </div>
                            <div 
                                className={`w-[20%] text-center cursor-pointer transition-all duration-300 origin-top ${
                                    hoveredSegment === 'trusted' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                }`}
                                onMouseEnter={() => setHoveredSegment('trusted')}
                                onMouseLeave={() => setHoveredSegment(null)}
                            >
                                <p className="text-[#E2B13C]">Trusted</p>
                                <p className="text-[#8D9686] mt-0.5">70 - 90</p>
                            </div>
                            <div 
                                className={`w-[10%] text-center cursor-pointer transition-all duration-300 origin-top ${
                                    hoveredSegment === 'excellent' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                }`}
                                onMouseEnter={() => setHoveredSegment('excellent')}
                                  onMouseLeave={() => setHoveredSegment(null)}
                            >
                                <p className="text-[#E05C1A]">Excellent</p>
                                <p className="text-[#8D9686] mt-0.5">90+</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Right Panel: Score Factors */}
                <div className="lg:col-span-4 flex flex-col justify-center space-y-4 border-t lg:border-t-0 lg:border-l border-slate-150 pt-6 lg:pt-0 lg:pl-8 text-left">
                    <h4 className="text-[10px] font-black text-[#8D9686] uppercase tracking-widest mb-1">Score Factors</h4>
                    <div className="space-y-3.5">
                        {[
                            { label: "Trade Success Rate", value: "Excellent", icon: TrendingUp },
                            { label: "On-time Fulfillment", value: "Excellent", icon: Calendar },
                            { label: "Buyer Feedback", value: "Excellent", icon: MessageSquare },
                            { label: "Account Standing", value: "Excellent", icon: Shield }
                        ].map((factor, idx) => (
                            <div key={idx} className="flex items-center justify-between text-xs font-bold">
                                <div className="flex items-center gap-2.5 text-slate-700">
                                    <div className="size-8 rounded-full bg-[#FFF1EE] border border-[#F5C6B0] flex items-center justify-center text-[#E05C1A]">
                                        <factor.icon size={14} />
                                    </div>
                                    <span>{factor.label}</span>
                                </div>
                                <span className="text-[#E05C1A] font-extrabold">{factor.value}</span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    // Default configuration (for smaller sizes)
    const config = {
        Excellent: {
            color: "text-[#E05C1A]",
            bg: "bg-[#FFF1EE]",
            bar: "bg-[#E05C1A] shadow-[0_0_12px_rgba(224,92,26,0.35)]",
            icon: ShieldCheck,
            label: "Excellent",
            desc: "Highly reliable. Consistent history of successful trades.",
            tagline: "Top Tier",
            showStars: true
        },
        Trusted: {
            color: "text-[#E05C1A]",
            bg: "bg-[#FFF1EE]",
            bar: "bg-[#E05C1A] shadow-[0_0_10px_rgba(224,92,26,0.28)]",
            icon: ShieldCheck,
            label: "Trusted",
            desc: "Dependable profile. Regular transactions with few issues.",
            tagline: "Reliable",
            showStars: false
        },
        AtRisk: {
            color: "text-[#E05C1A]",
            bg: "bg-[#FFF1EE]",
            bar: "bg-[#E05C1A] shadow-[0_0_8px_rgba(224,92,26,0.18)]",
            icon: ShieldAlert,
            label: "At Risk",
            desc: "Improvement Needed. High risk profile with cancellations or disputes.",
            tagline: "Risky",
            showStars: false
        }
    };

    const status = config[statusLevel];
    const Icon = status.icon;

    // Constrain score for width bar
    const barWidth = Math.min(100, Math.max(0, score));

    return (
        <div className={`w-full space-y-4 ${size === 'lg' ? 'pt-1' : 'pt-0.5'}`}>
            {/* Header Section */}
            <div className="flex items-center justify-between text-left">
                <div className="flex items-center gap-3">
                    <div className={`size-12 rounded-2xl bg-[#FFF1EE] flex items-center justify-center border border-[#F5C6B0] shadow-inner`}>
                        <Icon size={24} className="text-[#E05C1A]" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h5 className="text-xs font-black text-[#172216] uppercase tracking-tight">{status.label}</h5>
                            {status.showStars && (
                                <div className="flex gap-0.5">
                                    {[1, 2, 3].map(i => <Star key={i} size={10} fill="currentColor" className="text-amber-400" />)}
                                </div>
                            )}
                        </div>
                        <p className="text-[9px] font-bold text-[#172216] uppercase tracking-widest">{status.tagline}</p>
                    </div>
                </div>
                <div className="text-right flex flex-col items-end">
                    <p className={`text-xl font-black ${status.color} leading-none`}>{score}</p>
                    <p className="text-[7px] font-black text-[#172216] uppercase tracking-tighter">Trust Score</p>
                    {onHistoryClick && (
                        <button 
                            onClick={onHistoryClick}
                            className="mt-1.5 px-2 py-0.5 bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700 rounded-full text-[8px] font-black uppercase tracking-widest transition-colors flex items-center gap-1"
                        >
                            History
                        </button>
                    )}
                </div>
            </div>

            {/* Visual Gauge */}
            <div className="space-y-2">
                <div className="h-2.5 w-full bg-slate-50 rounded-full overflow-hidden border border-slate-100 p-0.5">
                    <div 
                        className={`h-1.5 rounded-full transition-all duration-1000 ease-out ${status.bar}`}
                        style={{ width: `${barWidth}%` }}
                    />
                </div>
                <div className="flex justify-between px-1">
                    <span className="text-[7px] font-black text-[#172216] uppercase">Risky (0-69)</span>
                    <span className="text-[7px] font-black text-[#172216] uppercase">Trusted (70-89)</span>
                    <span className="text-[7px] font-black text-[#172216] uppercase">Excellent (90+)</span>
                </div>
            </div>

            {/* Footer / Description */}
            <div className="flex items-start gap-2 pt-3 border-t border-slate-50 text-left">
                <Info size={12} className="text-slate-300 mt-0.5 shrink-0" />
                <p className="text-[9px] font-medium text-[#172216] leading-relaxed">
                    {statusLevel === 'AtRisk' ? <span className="font-bold text-red-500">Improvement Needed. </span> : ''}
                    {status.desc}
                </p>
            </div>
        </div>
    );
};

export default TrustGauge;
