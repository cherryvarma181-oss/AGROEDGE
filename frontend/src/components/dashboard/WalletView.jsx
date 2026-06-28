import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Wallet, ArrowUpRight, ArrowDownRight, Clock,
    Check, X, AlertCircle, Info, Landmark,
    CreditCard, History, TrendingUp, RefreshCcw,
    Filter, Search, Calendar
} from 'lucide-react';
import walletService from '../../services/wallet';

const THEME_CONFIG = {
    seller: {
        primary: '#153F86',
        lightBg: '#eef3fc',
        border: '#b3c8ee',
        hover: '#123570',
        shadow: 'rgba(21, 63, 134, 0.1)',
        badgeBorder: 'rgba(179, 200, 238, 0.6)',
        textOnLight: '#153F86',
        primaryRgb: '21, 63, 134',
    },
    transporter: {
        primary: '#E05C1A',
        lightBg: '#FFF1EE',
        border: '#F5C6B0',
        hover: '#C94D12',
        shadow: 'rgba(224, 92, 26, 0.1)',
        badgeBorder: 'rgba(245, 198, 176, 0.6)',
        textOnLight: '#E05C1A',
        primaryRgb: '224, 92, 26',
    },
    farmer: {
        primary: '#2E760D',
        lightBg: '#EFF8E0',
        border: '#D9E8B8',
        hover: '#22580A',
        shadow: 'rgba(46, 118, 13, 0.1)',
        badgeBorder: 'rgba(217, 232, 184, 0.6)',
        textOnLight: '#2E760D',
        primaryRgb: '46, 118, 13',
    }
};

const WalletView = ({ user, profile, accessToken, role = 'farmer' }) => {
    const [wallet, setWallet] = useState(null);
    const [transactions, setTransactions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [withdrawing, setWithdrawing] = useState(false);
    const [withdrawSuccess, setWithdrawSuccess] = useState(false);
    const [searchParams, setSearchParams] = useSearchParams();

    // Filters state
    const [filterType, setFilterType] = useState('ALL'); // ALL, CREDIT, DEBIT
    const [filterDate, setFilterDate] = useState('ALL'); // ALL, 7D, 30D, 90D
    const [searchQuery, setSearchQuery] = useState('');
    const [isExpanded, setIsExpanded] = useState(false);

    const fetchData = async () => {
        setLoading(true);
        setError(null);
        try {
            const [walletRes, transRes] = await Promise.all([
                walletService.getWallet(role),
                walletService.getTransactions(role)
            ]);
            setWallet(walletRes);
            setTransactions(transRes);
        } catch (err) {
            console.error('Error fetching wallet data:', err);
            setError(`Failed to load wallet data: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleWithdraw = async () => {
        if (!wallet || wallet.balance <= 0) return;
        if (!window.confirm(`Withdraw ₹${wallet.balance.toLocaleString()} to your bank account?`)) return;

        setWithdrawing(true);
        try {
            await walletService.requestWithdrawal();
            setWithdrawSuccess(true);
            setTimeout(() => setWithdrawSuccess(false), 5000);
            await fetchData(); // Refresh data
        } catch (err) {
            alert(err.response?.data?.detail || 'Withdrawal failed');
        } finally {
            setWithdrawing(false);
        }
    };

    const goToProfileSetup = () => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', 'profile');
        newParams.set('mode', 'edit');
        setSearchParams(newParams);
    };

    const theme = THEME_CONFIG[role?.toLowerCase()] || THEME_CONFIG.farmer;

    if (loading && !wallet) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-4 bg-white">
                <div 
                    className="size-12 border-4 rounded-full animate-spin" 
                    style={{ borderColor: `rgba(${theme.primaryRgb}, 0.2)`, borderTopColor: theme.primary }}
                />
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Accessing Secure Wallet Vault...</p>
            </div>
        );
    }

    const availableBalance = wallet?.balance ?? 0;
    const lockedBalance = wallet?.locked_balance ?? 0;
    const totalEarned = wallet?.total_earned ?? 0;
    const totalWithdrawn = wallet?.total_withdrawn ?? 0;

    // Apply filters
    const filteredTransactions = transactions.filter(tx => {
        // 1. Type Filter
        if (filterType !== 'ALL' && tx.type !== filterType) return false;
        
        // 2. Date Filter
        if (filterDate !== 'ALL') {
            const txDate = new Date(tx.created_at);
            const now = new Date();
            const diffDays = (now - txDate) / (1000 * 60 * 60 * 24);
            if (filterDate === '7D' && diffDays > 7) return false;
            if (filterDate === '30D' && diffDays > 30) return false;
            if (filterDate === '90D' && diffDays > 90) return false;
        }

        // 3. Search Filter
        if (searchQuery.trim() !== '') {
            const query = searchQuery.toLowerCase();
            const descMatch = tx.description?.toLowerCase().includes(query);
            const titleMatch = tx.order_title?.toLowerCase().includes(query);
            const buyerMatch = tx.buyer_name?.toLowerCase().includes(query);
            if (!descMatch && !titleMatch && !buyerMatch) return false;
        }

        return true;
    });

    return (
        <div 
            className="space-y-6 sm:space-y-10 bg-white min-h-full text-[#0f172a] p-4 sm:p-6 md:p-10"
            style={{
                '--wallet-primary': theme.primary,
                '--wallet-light-bg': theme.lightBg,
                '--wallet-border': theme.border,
                '--wallet-hover': theme.hover,
                '--wallet-shadow': theme.shadow,
                '--wallet-badge-border': theme.badgeBorder,
                '--wallet-text-on-light': theme.textOnLight,
                '--wallet-primary-rgb': theme.primaryRgb,
            }}
        >
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                    <h2 className="text-xl sm:text-2xl font-serif font-black text-[#0f172a] tracking-tight uppercase leading-none">
                        EARNINGS &amp; WALLET
                    </h2>
                    <p className="text-[10px] font-black text-slate-400 mt-2 tracking-[0.15em] uppercase leading-none">
                        SECURE REVENUE MANAGEMENT
                    </p>
                </div>
                <button
                    onClick={fetchData}
                    className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200/60 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-600 hover:text-[var(--wallet-primary)] hover:border-[var(--wallet-primary)]/30 transition-all shadow-sm group self-start"
                >
                    <RefreshCcw size={12} className="group-hover:rotate-180 transition-transform duration-500 text-slate-400 group-hover:text-[var(--wallet-primary)]" /> REFRESH
                </button>
            </div>

            {/* Mobile-first: Quick Stats as 2x2 grid above main content */}
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:hidden gap-3">
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col gap-1">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Available</p>
                    <p className="text-base font-black text-[#0f172a]">₹{typeof availableBalance === 'string' ? Number(availableBalance).toLocaleString('en-IN') : availableBalance.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-amber-100 flex flex-col gap-1">
                    <p className="text-[9px] font-black text-amber-500 uppercase tracking-widest">Escrow</p>
                    <p className="text-base font-black text-[#0f172a]">₹{typeof lockedBalance === 'string' ? Number(lockedBalance).toLocaleString('en-IN') : lockedBalance.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col gap-1">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Total Earned</p>
                    <p className="text-base font-black text-[#0f172a]">₹{typeof totalEarned === 'string' ? Number(totalEarned).toLocaleString('en-IN') : totalEarned.toLocaleString('en-IN')}</p>
                </div>
                <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 flex flex-col gap-1">
                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Withdrawn</p>
                    <p className="text-base font-black text-[#0f172a]">₹{typeof totalWithdrawn === 'string' ? Number(totalWithdrawn).toLocaleString('en-IN') : totalWithdrawn.toLocaleString('en-IN')}</p>
                </div>
            </div>

            {/* Layout Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 items-start">
                
                {/* Left Area (8/12 grid span) */}
                <div className="lg:col-span-8 space-y-6">
                    
                    {/* Available Balance Card */}
                    <div className="bg-white rounded-[2rem] p-6 sm:p-10 md:p-14 shadow-sm border border-slate-100 flex flex-col justify-between relative overflow-hidden group">
                        {/* Header details */}
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">AVAILABLE BALANCE</p>
                            </div>
                            <div className="flex items-center gap-2 bg-[var(--wallet-light-bg)] px-4 py-1.5 rounded-full border border-[var(--wallet-badge-border)] shrink-0">
                                <div className="size-1.5 rounded-full bg-[var(--wallet-primary)] animate-pulse" />
                                <span className="text-[9px] font-black text-[var(--wallet-text-on-light)] uppercase tracking-widest">ACTIVE ESCROW PROTECTION</span>
                            </div>
                        </div>

                        {/* Balance value & Withdraw action */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 my-4 sm:my-6">
                            <div className="flex items-baseline gap-2">
                                <span className="text-3xl sm:text-5xl font-serif font-black text-[#0f172a] tracking-tighter">
                                    ₹{typeof availableBalance === 'string' ? Number(availableBalance).toLocaleString('en-IN') : availableBalance.toLocaleString('en-IN')}
                                </span>
                                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">INR</span>
                            </div>

                            <div className="flex flex-col md:items-end gap-2">
                                <button
                                    onClick={handleWithdraw}
                                    disabled={availableBalance <= 0 || withdrawing}
                                    className={`px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2.5 transition-all w-full md:w-auto justify-center ${
                                        availableBalance <= 0 || withdrawing
                                            ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                            : 'bg-[var(--wallet-primary)] hover:bg-[var(--wallet-hover)] text-white shadow-md shadow-[var(--wallet-primary)]/10 hover:scale-[1.02] active:scale-98'
                                    }`}
                                >
                                    {withdrawing ? <RefreshCcw size={14} className="animate-spin" /> : <span className="text-base font-extrabold leading-none">↗</span>}
                                    {withdrawing ? 'PROCESSING...' : 'WITHDRAW FUNDS'}
                                </button>
                                {withdrawSuccess && (
                                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mt-1 animate-pulse flex items-center gap-1">
                                        <Check size={12} /> Withdrawal Initiated
                                    </p>
                                )}
                            </div>
                        </div>

                        {/* Settlement Bank link */}
                        <div className="pt-6 border-t border-slate-100 flex items-center gap-4">
                            <div className="size-10 rounded-xl bg-[#f4f7fc] flex items-center justify-center shrink-0 border border-slate-100">
                                <Landmark className="text-[var(--wallet-primary)]" size={18} />
                            </div>
                            <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">SETTLEMENT ACCOUNT</p>
                                {profile?.bank_name ? (
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-black text-[#0f172a]">{profile.bank_name}</p>
                                        <span className="bg-[var(--wallet-light-bg)] text-[var(--wallet-text-on-light)] px-2.5 py-0.5 rounded-[4px] text-[8px] font-black uppercase tracking-widest border border-[var(--wallet-badge-border)]">
                                            LINKED
                                        </span>
                                    </div>
                                ) : (
                                    <button
                                        onClick={goToProfileSetup}
                                        className="text-xs font-black text-[var(--wallet-primary)] hover:underline hover:text-[var(--wallet-hover)] text-left transition-colors flex items-center gap-1.5"
                                    >
                                        Not Linked — Setup Now
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Escrow/Locked Balance Card - hidden on mobile (shown in quick stats above) */}
                    <div className="hidden sm:flex bg-[#f8fafc] rounded-[2rem] p-6 sm:p-10 shadow-sm border border-slate-200 flex-col justify-between relative overflow-hidden group">
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">ESCROW (PENDING BUYER CONFIRMATION)</p>
                            </div>
                            <div className="flex items-center gap-2 bg-yellow-100 px-4 py-1.5 rounded-full border border-yellow-200 shrink-0">
                                <div className="size-1.5 rounded-full bg-yellow-500 animate-pulse" />
                                <span className="text-[9px] font-black text-yellow-700 uppercase tracking-widest">ON HOLD</span>
                            </div>
                        </div>

                        <div className="flex items-baseline gap-2 mt-6">
                            <span className="text-4xl font-serif font-black text-slate-700 tracking-tighter">
                                ₹{typeof lockedBalance === 'string' ? Number(lockedBalance).toLocaleString('en-IN') : lockedBalance.toLocaleString('en-IN')}
                            </span>
                            <span className="text-xs font-bold text-slate-400 uppercase tracking-widest pl-1">INR</span>
                        </div>
                        <p className="text-xs font-medium text-slate-500 mt-4">
                            This amount is currently held in escrow and will be added to your available balance once the buyer confirms the delivery.
                        </p>
                    </div>

                    <div className="bg-white rounded-[2rem] p-10 md:p-14 shadow-sm border border-slate-100 space-y-6">
                        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-slate-100 pb-5 gap-4">
                            <div>
                                <h3 className="text-lg font-serif font-black text-[#0f172a] tracking-tight uppercase">
                                    TRANSACTION HISTORY
                                </h3>
                                <p className="text-[10px] font-black text-slate-400 mt-1 tracking-widest uppercase">
                                    {filteredTransactions.length} OF {transactions.length} RECORDS
                                </p>
                            </div>
                            
                        {/* Filters UI - mobile responsive grid, desktop wrap */}
                            <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
                                <div className="col-span-2 sm:w-36 relative">
                                    <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input 
                                        type="text" 
                                        placeholder="Search..." 
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-8 pr-4 py-2 bg-[#f4f7fc] border border-slate-100 rounded-xl text-xs font-bold text-[#0f172a] focus:outline-none focus:border-[var(--wallet-primary)]/50 focus:ring-1 focus:ring-[var(--wallet-primary)]/50 transition-all w-full"
                                    />
                                </div>
                                
                                <div className="relative group w-full sm:w-auto">
                                    <select 
                                        value={filterType}
                                        onChange={(e) => setFilterType(e.target.value)}
                                        className="appearance-none pl-7 pr-6 py-2 bg-[#f4f7fc] border border-slate-100 rounded-xl text-xs font-bold text-[#0f172a] focus:outline-none focus:border-[var(--wallet-primary)]/50 focus:ring-1 focus:ring-[var(--wallet-primary)]/50 transition-all cursor-pointer w-full"
                                    >
                                        <option value="ALL">All Types</option>
                                        <option value="CREDIT">Credits (+)</option>
                                        <option value="DEBIT">Debits (-)</option>
                                    </select>
                                    <Filter size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                </div>

                                <div className="relative group w-full sm:w-auto">
                                    <select 
                                        value={filterDate}
                                        onChange={(e) => setFilterDate(e.target.value)}
                                        className="appearance-none pl-7 pr-6 py-2 bg-[#f4f7fc] border border-slate-100 rounded-xl text-xs font-bold text-[#0f172a] focus:outline-none focus:border-[var(--wallet-primary)]/50 focus:ring-1 focus:ring-[var(--wallet-primary)]/50 transition-all cursor-pointer w-full"
                                    >
                                        <option value="ALL">All Time</option>
                                        <option value="7D">Last 7 Days</option>
                                        <option value="30D">Last 30 Days</option>
                                        <option value="90D">Last 90 Days</option>
                                    </select>
                                    <Calendar size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {filteredTransactions.length === 0 ? (
                                <div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
                                    <div className="size-16 bg-[#f4f7fc] rounded-2xl flex items-center justify-center border border-slate-100">
                                        <Clock size={24} className="text-slate-400" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-slate-700">
                                            {transactions.length === 0 ? "No Transactions Yet" : "No matching transactions found"}
                                        </h4>
                                        <p className="text-xs text-slate-400 max-w-xs mx-auto mt-1 leading-relaxed">
                                            {transactions.length === 0 
                                                ? "Your earnings from delivered and verified crop sales will be recorded here."
                                                : "Try adjusting your filters or search query to see more results."}
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    {filteredTransactions.slice(0, isExpanded ? undefined : 5).map((tx, idx) => (
                                        <motion.div
                                            key={tx.id}
                                            initial={{ opacity: 0, y: 8 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: idx * 0.05 }}
                                            className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl hover:bg-[#f4f7fc] transition-all gap-4 border border-transparent hover:border-slate-100"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`size-12 rounded-xl flex items-center justify-center shrink-0 border shadow-sm ${
                                                    tx.type === 'CREDIT' 
                                                        ? 'bg-[var(--wallet-light-bg)] border-[var(--wallet-badge-border)] text-[var(--wallet-text-on-light)]' 
                                                        : 'bg-slate-50 border-slate-100 text-slate-500'
                                                }`}>
                                                    {tx.type === 'CREDIT' ? <span className="text-lg leading-none">↘</span> : <span className="text-lg leading-none">↗</span>}
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <p className="text-sm font-black text-[#0f172a]">
                                                            {tx.order_title ? tx.order_title : (tx.type === 'CREDIT' ? 'Earnings' : 'Withdrawal')}
                                                        </p>
                                                        <span className={`px-2.5 py-0.5 rounded-[4px] text-[8px] font-black uppercase tracking-widest border ${
                                                            tx.status === 'SUCCESS' ? 'bg-[var(--wallet-light-bg)] text-[var(--wallet-text-on-light)] border-[var(--wallet-badge-border)]' :
                                                            tx.status === 'PENDING' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                                            'bg-red-50 text-red-600 border-red-100'
                                                        }`}>
                                                            {tx.status}
                                                        </span>
                                                    </div>
                                                    {(tx.description || tx.buyer_name) && (
                                                        <p className="text-[11px] font-bold text-slate-500 mt-0.5 flex items-center flex-wrap gap-1">
                                                            {tx.description && <span>{tx.description.replace(/for Order #[A-Z0-9\-]+/i, '').replace(/\s+/g, ' ').trim()}</span>}
                                                            {tx.description && tx.buyer_name && <span className="text-slate-300 mx-1">•</span>}
                                                            {tx.buyer_name && <span className="text-[var(--wallet-text-on-light)]/85 bg-[var(--wallet-light-bg)] px-1.5 py-0.5 rounded-[3px] text-[9px] uppercase tracking-wider">From: {tx.buyer_name}</span>}
                                                        </p>
                                                    )}
                                                    <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider">
                                                        {new Date(tx.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="text-left sm:text-right shrink-0">
                                                <p className={`text-lg font-serif font-black ${tx.type === 'CREDIT' ? 'text-[var(--wallet-primary)]' : 'text-slate-800'}`}>
                                                    {tx.type === 'CREDIT' ? '+' : '-'}₹{Number(tx.amount).toFixed(2)}
                                                </p>
                                            </div>
                                        </motion.div>
                                    ))}
                                    {filteredTransactions.length > 5 && (
                                        <div className="flex justify-center pt-4 border-t border-slate-100">
                                            <button
                                                onClick={() => setIsExpanded(!isExpanded)}
                                                className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200/60 rounded-full text-[10px] font-black uppercase tracking-widest text-slate-600 hover:text-[var(--wallet-primary)] hover:border-[var(--wallet-primary)]/30 transition-all shadow-sm"
                                            >
                                                {isExpanded ? 'View Less' : `View More (${filteredTransactions.length - 5} more)`}
                                            </button>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right Area (4/12 grid span) - hidden on mobile, shown as quick stats above */}
                <div className="hidden lg:block lg:col-span-4 space-y-6">
                    
                    {/* Locked in Escrow Card */}
                    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 flex items-center gap-4 group hover:border-amber-200 transition-all relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-[0.03] pointer-events-none">
                            <Clock size={80} />
                        </div>
                        <div className="size-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200/60">
                            <Clock size={20} />
                        </div>
                        <div className="relative z-10">
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">LOCKED IN ESCROW</p>
                            <p className="text-2xl font-black text-[#0f172a]">
                                ₹{typeof lockedBalance === 'string' ? Number(lockedBalance).toLocaleString('en-IN') : lockedBalance.toLocaleString('en-IN')}
                            </p>
                        </div>
                    </div>

                    {/* Total Earned Card */}
                    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 flex items-center gap-4 group hover:border-[var(--wallet-primary)]/20 transition-all">
                        <div className="size-12 rounded-2xl bg-[var(--wallet-light-bg)] text-[var(--wallet-text-on-light)] flex items-center justify-center shrink-0 border border-[var(--wallet-badge-border)]">
                            <TrendingUp size={20} />
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">TOTAL EARNED</p>
                            <p className="text-2xl font-black text-[#0f172a]">
                                ₹{typeof totalEarned === 'string' ? Number(totalEarned).toLocaleString('en-IN') : totalEarned.toLocaleString('en-IN')}
                            </p>
                        </div>
                    </div>

                    {/* Total Withdrawn Card */}
                    <div className="bg-white rounded-[2rem] p-8 shadow-sm border border-slate-100 flex items-center gap-4 group hover:border-[var(--wallet-primary)]/20 transition-all">
                        <div className="size-12 rounded-2xl bg-[var(--wallet-light-bg)] text-[var(--wallet-text-on-light)] flex items-center justify-center shrink-0 border border-[var(--wallet-badge-border)]">
                            <span className="text-lg leading-none">📤</span>
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">TOTAL WITHDRAWN</p>
                            <p className="text-2xl font-black text-[#0f172a]">
                                ₹{typeof totalWithdrawn === 'string' ? Number(totalWithdrawn).toLocaleString('en-IN') : totalWithdrawn.toLocaleString('en-IN')}
                            </p>
                        </div>
                    </div>

                    {/* Escrow Protection Box */}
                    <div className="bg-[var(--wallet-light-bg)] rounded-[2rem] p-10 shadow-sm border border-[var(--wallet-badge-border)] space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="size-8 rounded-full bg-white flex items-center justify-center shrink-0 border border-[var(--wallet-badge-border)] text-[var(--wallet-primary)]">
                                <Info size={16} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="text-xs font-serif font-black text-[#0f172a] uppercase tracking-tight leading-tight">
                                    ESCROW<br />PROTECTION
                                </h4>
                            </div>
                            <span className="bg-[var(--wallet-primary)] text-white px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest shrink-0">
                                ENTERPRISE GRADE
                            </span>
                        </div>

                        <p className="text-slate-600 text-xs leading-relaxed font-semibold">
                            Funds are held in a protected Escrow Wallet and credited after delivery confirmation to prevent fraud and ensure farmer safety.
                        </p>

                        <div className="space-y-4 pt-2 border-t" style={{ borderColor: `rgba(${theme.primaryRgb}, 0.3)` }}>
                            <div className="flex items-center gap-3">
                                <div className="size-6 rounded-full bg-[var(--wallet-primary)] text-white font-black text-[10px] flex items-center justify-center shrink-0">
                                    1
                                </div>
                                <span className="text-[9px] font-black text-[var(--wallet-text-on-light)] uppercase tracking-wider">SECURE PAYMENTS</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="size-6 rounded-full bg-[var(--wallet-primary)] text-white font-black text-[10px] flex items-center justify-center shrink-0">
                                    2
                                </div>
                                <span className="text-[9px] font-black text-[var(--wallet-text-on-light)] uppercase tracking-wider">FRAUD PREVENTION</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="size-6 rounded-full bg-[var(--wallet-primary)] text-white font-black text-[10px] flex items-center justify-center shrink-0">
                                    3
                                </div>
                                <span className="text-[9px] font-black text-[var(--wallet-text-on-light)] uppercase tracking-wider">AUTOMATED PAYOUTS</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Withdraw Success Alert */}
            <AnimatePresence>
                {withdrawSuccess && (
                    <motion.div
                        initial={{ opacity: 0, y: -20, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="bg-[var(--wallet-light-bg)] border border-[var(--wallet-badge-border)] rounded-[2rem] p-6 flex items-center gap-6 shadow-xl shadow-[var(--wallet-primary)]/5 mt-4"
                    >
                        <div className="size-14 rounded-2xl bg-[var(--wallet-primary)] text-white flex items-center justify-center shadow-lg shadow-[var(--wallet-primary)]/20 shrink-0">
                            <Check size={28} />
                        </div>
                        <div className="flex-1">
                            <h4 className="text-[#0f172a] font-black text-lg">Withdrawal Initiated</h4>
                            <p className="text-slate-600 text-sm font-semibold">Your request is being processed. Funds will reach your account in 1-3 business days.</p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default WalletView;
