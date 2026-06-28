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

const FarmerWalletView = ({ user, profile, accessToken }) => {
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
                walletService.getWallet(),
                walletService.getTransactions()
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

    if (loading && !wallet) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-4 bg-[#F5F6F1]">
                <div className="size-12 border-4 border-[#2E760D]/20 border-t-[#2E760D] rounded-full animate-spin" />
                <p className="text-sm font-bold text-[#8A8F83] uppercase tracking-widest animate-pulse">Accessing Secure Wallet Vault...</p>
            </div>
        );
    }

    const availableBalance = Math.max(0, Number(wallet?.balance ?? 0));
    const lockedBalance = Math.max(0, Number(wallet?.locked_balance ?? 0));
    const totalEarned = wallet?.total_earned ?? 0;
    const totalWithdrawn = wallet?.total_withdrawn ?? 0;

    // Calculate dispute clawbacks from transaction history
    const disputeClawback = transactions
        .filter(tx => tx.type === 'DEBIT' && tx.status === 'SUCCESS' && tx.description && (
            tx.description.includes('Dispute Clawback') || tx.description.includes('Partial Dispute Clawback')
        ))
        .reduce((sum, tx) => sum + Number(tx.amount), 0);

    const hasDisputeDeductions = disputeClawback > 0;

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
        <div className="space-y-8 bg-[#F5F6F1] min-h-full text-[#172216]">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h2 className="text-2xl font-serif font-black text-[#172216] tracking-tight uppercase leading-none">
                        EARNINGS & WALLET
                    </h2>
                    <p className="text-[10px] font-black text-[#8A8F83] mt-2.5 tracking-[0.2em] uppercase leading-none">
                        SECURE REVENUE MANAGEMENT & ESCROW
                    </p>
                </div>
                <button
                    onClick={fetchData}
                    className="flex items-center gap-2 px-5 py-2.5 bg-white border border-[#E8EDD9] rounded-full text-[10px] font-black uppercase tracking-widest text-[#172216] hover:text-[#2E760D] hover:border-[#2E760D]/30 transition-all shadow-sm group self-start md:self-auto"
                >
                    <RefreshCcw size={12} className="group-hover:rotate-180 transition-transform duration-500 text-[#8A8F83] group-hover:text-[#2E760D]" /> REFRESH DATA
                </button>
            </div>

            {/* Dispute Deduction Notice */}
            {hasDisputeDeductions && (
                <div className="bg-red-50 border border-red-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <div className="size-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center shrink-0 border border-red-200">
                            <AlertCircle size={18} />
                        </div>
                        <div>
                            <p className="text-[11px] font-black text-red-800 uppercase tracking-widest leading-none mb-1.5">DISPUTE REFUND DEDUCTED</p>
                            <p className="text-xs font-semibold text-red-700 leading-relaxed">
                                ₹{disputeClawback.toFixed(2)} was refunded to the buyer following a dispute resolution decision by admin.
                                This amount has been deducted from your earnings and is reflected in your current balance.
                            </p>
                        </div>
                    </div>
                    <div className="shrink-0 text-center sm:text-right">
                        <p className="text-lg font-serif font-black text-red-600">−₹{disputeClawback.toFixed(2)}</p>
                        <p className="text-[9px] font-black text-red-400 uppercase tracking-widest">REFUNDED TO BUYER</p>
                    </div>
                </div>
            )}

            {/* Layout Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                
                {/* Left Area (8/12 grid span) */}
                <div className="lg:col-span-8 space-y-6">
                    
                    {/* Available Balance Card */}
                    <div className="bg-white rounded-[2rem] p-8 md:p-10 shadow-sm border border-[#E8EDD9] flex flex-col justify-between min-h-[260px] relative overflow-hidden group">
                        {/* Header details */}
                        <div className="flex items-center justify-between gap-4">
                            <div>
                                <p className="text-[10px] font-black text-[#8A8F83] uppercase tracking-[0.2em]">AVAILABLE BALANCE</p>
                            </div>
                            <div className="flex items-center gap-2 bg-[#EFF8E0] px-4 py-1.5 rounded-full border border-[#C9E79A]/60 shrink-0">
                                <div className="size-1.5 rounded-full bg-[#2E760D] animate-pulse" />
                                <span className="text-[9px] font-black text-[#2E760D] uppercase tracking-widest">ACTIVE ESCROW PROTECTION</span>
                            </div>
                        </div>

                        {/* Balance value & Withdraw action */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 my-6">
                            <div className="flex items-baseline gap-2">
                                <span className="text-5xl font-serif font-black text-[#172216] tracking-tighter">
                                    ₹{typeof availableBalance === 'string' ? Number(availableBalance).toLocaleString('en-IN') : availableBalance.toLocaleString('en-IN')}
                                </span>
                                <span className="text-xs font-bold text-[#8A8F83] uppercase tracking-widest pl-1">INR</span>
                            </div>

                            <div className="flex flex-col md:items-end gap-2">
                                <button
                                    onClick={handleWithdraw}
                                    disabled={availableBalance <= 0 || withdrawing}
                                    className={`px-6 py-4 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-2.5 transition-all w-full md:w-auto justify-center ${
                                        availableBalance <= 0 || withdrawing
                                            ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                            : 'bg-[#2E760D] hover:bg-[#1B5E20] text-white shadow-md shadow-[#2E760D]/10 hover:scale-[1.02] active:scale-98'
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
                        <div className="pt-6 border-t border-[#EEF2E7] flex items-center gap-4">
                            <div className="size-10 rounded-xl bg-[#F4F6EF] flex items-center justify-center shrink-0 border border-[#E8EDD9]">
                                <Landmark className="text-[#2E760D]" size={18} />
                            </div>
                            <div>
                                <p className="text-[9px] font-black text-[#8A8F83] uppercase tracking-widest leading-none mb-1.5">SETTLEMENT ACCOUNT</p>
                                {profile?.bank_name ? (
                                    <div className="flex items-center gap-2">
                                        <p className="text-sm font-black text-[#172216]">{profile.bank_name}</p>
                                        <span className="bg-[#EFF8E0] text-[#2E760D] px-2.5 py-0.5 rounded-[4px] text-[8px] font-black uppercase tracking-widest border border-[#C9E79A]/60">
                                            LINKED
                                        </span>
                                    </div>
                                ) : (
                                    <button
                                        onClick={goToProfileSetup}
                                        className="text-xs font-black text-[#2E760D] hover:underline hover:text-[#1B5E20] text-left transition-colors flex items-center gap-1.5"
                                    >
                                        Not Linked — Setup Now
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Transaction History Card */}
                    <div className="bg-white rounded-[2rem] p-8 md:p-10 shadow-sm border border-[#E8EDD9] space-y-6">
                        <div className="flex flex-col md:flex-row md:items-center justify-between border-b border-[#EEF2E7] pb-5 gap-4">
                            <div>
                                <h3 className="text-lg font-serif font-black text-[#172216] tracking-tight uppercase">
                                    TRANSACTION HISTORY
                                </h3>
                                <p className="text-[10px] font-black text-[#8A8F83] mt-1 tracking-widest uppercase">
                                    {filteredTransactions.length} OF {transactions.length} RECORDS
                                </p>
                            </div>
                            
                            {/* Filters UI - mobile responsive grid, desktop wrap */}
                            <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 w-full sm:w-auto">
                                <div className="col-span-2 sm:w-40 relative">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8F83]" />
                                    <input 
                                        type="text" 
                                        placeholder="Search..." 
                                        value={searchQuery}
                                        onChange={(e) => setSearchQuery(e.target.value)}
                                        className="pl-8 pr-4 py-2 bg-[#F4F6EF] border border-[#E8EDD9] rounded-xl text-xs font-bold text-[#172216] focus:outline-none focus:border-[#2E760D]/50 focus:ring-1 focus:ring-[#2E760D]/50 transition-all w-full"
                                    />
                                </div>
                                
                                <div className="relative group w-full sm:w-auto">
                                    <select 
                                        value={filterType}
                                        onChange={(e) => setFilterType(e.target.value)}
                                        className="appearance-none pl-8 pr-8 py-2 bg-[#F4F6EF] border border-[#E8EDD9] rounded-xl text-xs font-bold text-[#172216] focus:outline-none focus:border-[#2E760D]/50 focus:ring-1 focus:ring-[#2E760D]/50 transition-all cursor-pointer w-full"
                                    >
                                        <option value="ALL">All Types</option>
                                        <option value="CREDIT">Credits (+)</option>
                                        <option value="DEBIT">Debits (-)</option>
                                    </select>
                                    <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8F83] pointer-events-none" />
                                </div>

                                <div className="relative group w-full sm:w-auto">
                                    <select 
                                        value={filterDate}
                                        onChange={(e) => setFilterDate(e.target.value)}
                                        className="appearance-none pl-8 pr-8 py-2 bg-[#F4F6EF] border border-[#E8EDD9] rounded-xl text-xs font-bold text-[#172216] focus:outline-none focus:border-[#2E760D]/50 focus:ring-1 focus:ring-[#2E760D]/50 transition-all cursor-pointer w-full"
                                    >
                                        <option value="ALL">All Time</option>
                                        <option value="7D">Last 7 Days</option>
                                        <option value="30D">Last 30 Days</option>
                                        <option value="90D">Last 90 Days</option>
                                    </select>
                                    <Calendar size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8F83] pointer-events-none" />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            {filteredTransactions.length === 0 ? (
                                <div className="py-16 flex flex-col items-center justify-center gap-4 text-center">
                                    <div className="size-16 bg-[#F4F6EF] rounded-2xl flex items-center justify-center border border-[#E8EDD9]">
                                        <Clock size={24} className="text-[#8A8F83]" />
                                    </div>
                                    <div>
                                        <h4 className="text-sm font-bold text-[#172216]">
                                            {transactions.length === 0 ? "No Transactions Yet" : "No matching transactions found"}
                                        </h4>
                                        <p className="text-xs text-[#8A8F83] max-w-xs mx-auto mt-1 leading-relaxed">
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
                                            className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl hover:bg-[#EFF8E0]/40 transition-all gap-4 border border-transparent hover:border-[#C9E79A]/40"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`size-12 rounded-xl flex items-center justify-center shrink-0 border shadow-sm ${
                                                    tx.type === 'CREDIT' 
                                                        ? 'bg-[#EFF8E0] border-[#C9E79A]/60 text-[#2E760D]' 
                                                        : 'bg-[#F4F6EF] border-[#E8EDD9] text-[#8A8F83]'
                                                }`}>
                                                    {tx.type === 'CREDIT' ? <span className="text-lg leading-none">↘</span> : <span className="text-lg leading-none">↗</span>}
                                                </div>
                                                <div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <p className="text-sm font-black text-[#172216]">
                                                            {tx.order_title ? tx.order_title : (tx.type === 'CREDIT' ? 'Earnings' : 'Withdrawal')}
                                                        </p>
                                                        <span className={`px-2.5 py-0.5 rounded-[4px] text-[8px] font-black uppercase tracking-widest border ${
                                                            tx.status === 'SUCCESS' ? 'bg-[#EFF8E0] text-[#2E760D] border-[#C9E79A]/60' :
                                                            tx.status === 'PENDING' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                                                            'bg-red-50 text-red-600 border-red-100'
                                                        }`}>
                                                            {tx.status}
                                                        </span>
                                                    </div>
                                                    {(tx.description || tx.buyer_name) && (
                                                        <p className="text-[11px] font-bold text-[#8A8F83] mt-0.5 flex items-center flex-wrap gap-1">
                                                            {tx.description && <span>{tx.description.replace(/for Order #[A-Z0-9\-]+/i, '').replace(/\s+/g, ' ').trim()}</span>}
                                                            {tx.description && tx.buyer_name && <span className="text-[#8A8F83]/50 mx-1">•</span>}
                                                            {tx.buyer_name && <span className="text-[#2E760D] bg-[#EFF8E0] px-1.5 py-0.5 rounded-[3px] text-[9px] uppercase tracking-wider">From: {tx.buyer_name}</span>}
                                                        </p>
                                                    )}
                                                    <p className="text-[10px] font-bold text-[#8A8F83] mt-1 uppercase tracking-wider">
                                                        {new Date(tx.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).toUpperCase()}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="text-left sm:text-right shrink-0">
                                                <p className={`text-lg font-serif font-black ${tx.type === 'CREDIT' ? 'text-[#2E760D]' : 'text-[#172216]'}`}>
                                                    {tx.type === 'CREDIT' ? '+' : '-'}₹{Number(tx.amount).toFixed(2)}
                                                </p>
                                            </div>
                                        </motion.div>
                                    ))}
                                    {filteredTransactions.length > 5 && (
                                        <div className="flex justify-center pt-4 border-t border-[#EEF2E7]">
                                            <button
                                                onClick={() => setIsExpanded(!isExpanded)}
                                                className="flex items-center gap-2 px-5 py-2.5 bg-white border border-[#E8EDD9] rounded-full text-[10px] font-black uppercase tracking-widest text-[#172216] hover:text-[#2E760D] hover:border-[#2E760D]/30 transition-all shadow-sm"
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

                {/* Right Area (4/12 grid span) */}
                <div className="lg:col-span-4 space-y-6">
                    
                    {/* Locked in Escrow Card */}
                    <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-[#E8EDD9] flex items-center gap-4 group hover:border-[#2E760D]/20 transition-all relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-[0.03] pointer-events-none">
                            <Clock size={80} />
                        </div>
                        <div className="size-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200/60">
                            <Clock size={20} />
                        </div>
                        <div className="relative z-10">
                            <p className="text-[9px] font-black text-[#8A8F83] uppercase tracking-widest leading-none mb-1.5">LOCKED IN ESCROW</p>
                            <p className="text-2xl font-black text-[#172216]">
                                ₹{typeof lockedBalance === 'string' ? Number(lockedBalance).toLocaleString('en-IN') : lockedBalance.toLocaleString('en-IN')}
                            </p>
                        </div>
                    </div>

                    {/* Total Earned Card */}
                    <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-[#E8EDD9] flex items-center gap-4 group hover:border-[#2E760D]/20 transition-all">
                        <div className="size-12 rounded-2xl bg-[#EFF8E0] text-[#2E760D] flex items-center justify-center shrink-0 border border-[#C9E79A]/60">
                            <TrendingUp size={20} />
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-[#8A8F83] uppercase tracking-widest leading-none mb-1.5">TOTAL EARNED</p>
                            <p className="text-2xl font-black text-[#172216]">
                                ₹{typeof totalEarned === 'string' ? Number(totalEarned).toLocaleString('en-IN') : totalEarned.toLocaleString('en-IN')}
                            </p>
                        </div>
                    </div>

                    {/* Total Withdrawn Card */}
                    <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-[#E8EDD9] flex items-center gap-4 group hover:border-[#2E760D]/20 transition-all">
                        <div className="size-12 rounded-2xl bg-[#EFF8E0] text-[#2E760D] flex items-center justify-center shrink-0 border border-[#C9E79A]/60">
                            <span className="text-lg leading-none">📤</span>
                        </div>
                        <div>
                            <p className="text-[9px] font-black text-[#8A8F83] uppercase tracking-widest leading-none mb-1.5">TOTAL WITHDRAWN</p>
                            <p className="text-2xl font-black text-[#172216]">
                                ₹{typeof totalWithdrawn === 'string' ? Number(totalWithdrawn).toLocaleString('en-IN') : totalWithdrawn.toLocaleString('en-IN')}
                            </p>
                        </div>
                    </div>

                    {/* Dispute Refunded Card — only shown when clawbacks exist */}
                    {hasDisputeDeductions && (
                        <div className="bg-red-50 rounded-[2rem] p-6 shadow-sm border border-red-200 flex items-center gap-4 group transition-all">
                            <div className="size-12 rounded-2xl bg-red-100 text-red-500 flex items-center justify-center shrink-0 border border-red-200">
                                <AlertCircle size={20} />
                            </div>
                            <div>
                                <p className="text-[9px] font-black text-red-400 uppercase tracking-widest leading-none mb-1.5">REFUNDED VIA DISPUTE</p>
                                <p className="text-2xl font-black text-red-600">
                                    ₹{disputeClawback.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </p>
                                <p className="text-[9px] font-semibold text-red-400 mt-1">Returned to buyer by admin decision</p>
                            </div>
                        </div>
                    )}

                    {/* Escrow Protection Box */}
                    <div className="bg-[#EFF8E0] rounded-[2rem] p-8 shadow-sm border border-[#C9E79A]/60 space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="size-8 rounded-full bg-white flex items-center justify-center shrink-0 border border-[#C9E79A]/60 text-[#2E760D]">
                                <Info size={16} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <h4 className="text-xs font-serif font-black text-[#172216] uppercase tracking-tight leading-tight">
                                    ESCROW<br />PROTECTION
                                </h4>
                            </div>
                            <span className="bg-[#2E760D] text-white px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest shrink-0">
                                ENTERPRISE GRADE
                            </span>
                        </div>

                        <p className="text-[#172216]/80 text-xs leading-relaxed font-semibold">
                            Funds are held in a protected Escrow Wallet and credited after delivery confirmation to prevent fraud and ensure farmer safety.
                        </p>

                        <div className="space-y-4 pt-2 border-t border-[#C9E79A]/50">
                            <div className="flex items-center gap-3">
                                <div className="size-6 rounded-full bg-[#2E760D] text-white font-black text-[10px] flex items-center justify-center shrink-0">
                                    1
                                </div>
                                <span className="text-[9px] font-black text-[#2E760D] uppercase tracking-wider">SECURE PAYMENTS</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="size-6 rounded-full bg-[#2E760D] text-white font-black text-[10px] flex items-center justify-center shrink-0">
                                    2
                                </div>
                                <span className="text-[9px] font-black text-[#2E760D] uppercase tracking-wider">FRAUD PREVENTION</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <div className="size-6 rounded-full bg-[#2E760D] text-white font-black text-[10px] flex items-center justify-center shrink-0">
                                    3
                                </div>
                                <span className="text-[9px] font-black text-[#2E760D] uppercase tracking-wider">AUTOMATED PAYOUTS</span>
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
                        className="bg-[#EFF8E0] border border-[#C9E79A]/60 rounded-[2rem] p-6 flex items-center gap-6 shadow-xl shadow-[#2E760D]/5 mt-4"
                    >
                        <div className="size-14 rounded-2xl bg-[#2E760D] text-white flex items-center justify-center shadow-lg shadow-[#2E760D]/20 shrink-0">
                            <Check size={28} />
                        </div>
                        <div className="flex-1">
                            <h4 className="text-[#172216] font-black text-lg">Withdrawal Initiated</h4>
                            <p className="text-[#172216]/80 text-sm font-semibold">Your request is being processed. Funds will reach your account in 1-3 business days.</p>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default FarmerWalletView;
