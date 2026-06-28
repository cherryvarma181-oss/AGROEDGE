import React, { useState, useEffect } from 'react';
import { User as UserIcon, CheckCircle2, LogOut, Wallet } from 'lucide-react';
import NotificationBell from '../common/NotificationBell';
import { useAuth } from '../../context/AuthContext';
import walletService from '../../services/wallet';

const DashboardHeader = ({ user, profile, setActiveTab, getStatusConfig }) => {
    const { logout } = useAuth();
    const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
    const [currentTime, setCurrentTime] = useState(new Date());
    const [walletBalance, setWalletBalance] = useState(0);

    useEffect(() => {
        const timer = setInterval(() => {
            setCurrentTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const fetchWallet = async () => {
            try {
                const res = await walletService.getWallet('transporter');
                if (res && res.balance !== undefined) {
                    setWalletBalance(res.balance);
                }
            } catch (err) {
                console.error("Error fetching wallet balance for header:", err);
            }
        };
        fetchWallet();

        const handleWalletUpdate = () => {
            fetchWallet();
        };
        window.addEventListener('walletUpdate', handleWalletUpdate);
        window.addEventListener('wallet-updated', handleWalletUpdate);
        return () => {
            window.removeEventListener('walletUpdate', handleWalletUpdate);
            window.removeEventListener('wallet-updated', handleWalletUpdate);
        };
    }, []);

    return (
        <header className="hidden lg:flex h-28 bg-white/80 backdrop-blur-md border-b border-slate-100 items-center justify-between px-10 z-20">
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.32em] hidden md:block">
                {currentTime.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
            </div>
            <div className="flex items-center gap-6">
                <button
                    onClick={() => setActiveTab('wallet')}
                    className="flex items-center gap-2.5 px-4 py-2 bg-white border border-slate-200/80 hover:border-[#E05C1A]/30 hover:shadow-md rounded-full transition-all shadow-sm shrink-0 group"
                >
                    <div className="size-6 rounded-full bg-[#FFF1EE] flex items-center justify-center shrink-0 border border-[#F5C6B0]/60">
                        <Wallet size={12} className="text-[#E05C1A]" />
                    </div>
                    <div className="text-left hidden sm:block">
                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-wider leading-none mb-0.5">Wallet Balance</p>
                        <p className="text-xs font-black text-[#E05C1A] leading-none">₹{Math.max(0, Number(walletBalance)).toLocaleString('en-IN')}</p>
                    </div>
                    <div className="sm:hidden text-xs font-black text-[#E05C1A]">
                        ₹{Math.max(0, Number(walletBalance)).toLocaleString('en-IN')}
                    </div>
                </button>
                <NotificationBell />
                <div className="h-10 w-px bg-black/5" />
                <div className="flex items-center gap-5">
                    <div className="text-right hidden sm:block">
                        <p className="text-sm font-black text-black leading-none mb-1 uppercase tracking-tight">{user?.full_name}</p>
                        {profile ? (
                            <div className="flex flex-col items-end gap-1">
                                <div className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border ${getStatusConfig(profile.kyc_status, profile.is_verified).bg} ${getStatusConfig(profile.kyc_status, profile.is_verified).text} ${getStatusConfig(profile.kyc_status, profile.is_verified).border}`}>
                                    <div className={`size-1.5 rounded-full ${getStatusConfig(profile.kyc_status, profile.is_verified).dot}`} />
                                    <span className="text-[10px] font-black uppercase tracking-[0.1em]">{getStatusConfig(profile.kyc_status, profile.is_verified).label}</span>
                                </div>
                                <div className="flex items-center gap-2 mt-1">
                                    <div className="px-2 py-0.5 bg-slate-900 text-white rounded-md text-[10px] font-black tracking-widest flex items-center gap-1 shadow-sm">
                                        SCORE: {profile.credit_score?.score ?? 100}
                                    </div>
                                    <button 
                                        onClick={() => window.dispatchEvent(new CustomEvent('openHistoryModal'))}
                                        className="text-[10px] font-bold text-slate-400 hover:text-[#E05C1A] transition-colors underline decoration-slate-200 underline-offset-2"
                                    >
                                        History
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Unregistered Unit</span>
                        )}
                    </div>
                    
                    <div className="relative">
                        <div 
                            onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                            className="cursor-pointer select-none transition-transform active:scale-95 relative"
                        >
                            {profile?.face_photo_url ? (
                                <img src={profile.face_photo_url} alt="Profile" className="size-14 rounded-2xl object-cover border-2 border-transparent hover:border-[#E05C1A] transition-all shadow-sm" />
                            ) : (
                                <div className="size-14 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 font-black text-lg hover:border-[#E05C1A] hover:text-[#E05C1A] transition-all">
                                    {user?.full_name?.charAt(0)?.toUpperCase() || <UserIcon size={20} />}
                                </div>
                            )}
                            {(profile?.kyc_status === 'APPROVED' || profile?.is_verified) && (
                                <div className="absolute -bottom-1.5 -right-1.5 bg-emerald-500 text-white rounded-full border-2 border-white shadow-sm p-0.5 z-10">
                                    <CheckCircle2 size={12} strokeWidth={3} />
                                </div>
                            )}
                        </div>

                        {isProfileDropdownOpen && (
                            <>
                                {/* Backdrop to capture click-outside */}
                                <div className="fixed inset-0 z-40" onClick={() => setIsProfileDropdownOpen(false)} />
                                
                                {/* Dropdown Menu */}
                                <div className="absolute right-0 mt-3 w-56 bg-white border border-slate-200 rounded-[12px] shadow-md z-50 p-4 flex flex-col gap-1.5 animate-in fade-in slide-in-from-top-3 duration-200 text-left">
                                    <div className="px-2 py-1.5 border-b border-slate-150 mb-1.5">
                                        <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest leading-none mb-1">Signed in as</p>
                                        <p className="text-sm font-black text-slate-900 truncate">{user?.full_name || 'Transporter'}</p>
                                        <p className="text-[8px] font-black text-[#E05C1A] bg-[#FFF1EE] px-2 py-0.5 rounded-full inline-block mt-1.5 uppercase tracking-widest border border-orange-100">
                                            Logistics Partner
                                        </p>
                                    </div>
                                    
                                    <button
                                        onClick={() => {
                                            setActiveTab('profile');
                                            setIsProfileDropdownOpen(false);
                                        }}
                                        className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2.5"
                                    >
                                        <UserIcon size={14} className="text-slate-400" />
                                        Profile
                                    </button>
                                    
                                    <button
                                        onClick={() => {
                                            setIsProfileDropdownOpen(false);
                                            logout();
                                        }}
                                        className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-black text-rose-600 hover:bg-rose-50 transition-all flex items-center gap-2.5"
                                    >
                                        <LogOut size={14} className="text-rose-500" />
                                        Sign Out
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </header>
    );
};

export default DashboardHeader;
