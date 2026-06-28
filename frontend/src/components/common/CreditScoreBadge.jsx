import React from 'react';
import { ShieldAlert, ShieldCheck, ShieldMinus, HelpCircle } from 'lucide-react';

const CreditScoreBadge = ({ score, level, showLabel = true, size = "md", showScore = true }) => {
    // If score/level is missing, show a neutral "New" or "?" state
    const config = {
        High: {
            color: "text-emerald-600",
            bg: "bg-emerald-50",
            border: "border-emerald-100",
            icon: ShieldCheck,
            label: "Trusted",
            shadow: "shadow-emerald-200/50"
        },
        Medium: {
            color: "text-amber-600",
            bg: "bg-amber-50",
            border: "border-amber-100",
            icon: ShieldMinus,
            label: "Moderate",
            shadow: "shadow-amber-200/50"
        },
        Low: {
            color: "text-red-600",
            bg: "bg-red-50",
            border: "border-red-100",
            icon: ShieldAlert,
            label: "Risky",
            shadow: "shadow-red-200/50"
        }
    };

    const status = config[level] || {
        color: "text-slate-600",
        bg: "bg-slate-50",
        border: "border-slate-100",
        icon: HelpCircle,
        label: "New User",
        shadow: "shadow-slate-200/50",
        desc: "New or unrated user. Building reputation."
    };

    if (level === "High") status.desc = "Highly reliable. Consistent history of successful trades.";
    if (level === "Medium") status.desc = "Safe. Minor delays or fewer completed trades.";
    if (level === "Low") status.desc = "Risky. History of cancellations or unresolved issues.";

    const Icon = status.icon;

    const sizeClasses = {
        xs: "px-1.5 py-0.5 gap-0.5",
        sm: "px-2 py-0.5 gap-1",
        md: "px-3 py-1.5 gap-2",
        lg: "px-5 py-2.5 gap-3"
    };

    const iconSizes = {
        xs: 8,
        sm: 10,
        md: 16,
        lg: 20
    };

    const textSizes = {
        xs: "text-[7px]",
        sm: "text-[8px]",
        md: "text-[10px]",
        lg: "text-xs"
    };

    return (
        <div 
            title={status.desc}
            className={`flex items-center ${sizeClasses[size]} ${status.bg} ${status.color} ${status.border} rounded-full border shadow-lg ${status.shadow} transition-all hover:scale-105 active:scale-95 group cursor-help`}
        >
            <Icon size={iconSizes[size]} className="group-hover:animate-pulse" />
            {showLabel && (
                <div className="flex flex-col leading-none">
                    <span className={`${textSizes[size]} font-black uppercase tracking-[0.05em]`}>{status.label}</span>
                    {showScore && (
                        <span className="text-[7px] font-bold opacity-60 uppercase tracking-tighter">
                            Score: {score !== null && score !== undefined ? score : "50"}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
};

export default CreditScoreBadge;
