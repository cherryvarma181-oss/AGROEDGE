import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
    Trophy, Calendar, ShieldCheck, Users, PhoneCall, ArrowUpRight, XCircle, AlertCircle, Plus,
    CheckCircle2, Clock, Send, Ban, Loader2, Wallet, UserCheck
} from 'lucide-react';
import CreditScoreBadge from '../common/CreditScoreBadge';
import marketService from '../../services/market';

const AuctionOutcome = ({ listing, isAuctionOver, isOwner, navigate, onRefresh }) => {
    const [loading, setLoading] = useState(false);
    const [actionError, setActionError] = useState('');

    const winnerStatus = listing?.winner?.status;

    const handleRequestConfirmation = async () => {
        setLoading(true);
        setActionError('');
        try {
            await marketService.requestWinnerConfirmation(listing.id);
            if (onRefresh) onRefresh();
            else window.location.reload();
        } catch (err) {
            setActionError(err.response?.data?.detail || 'Failed to send confirmation request');
        } finally {
            setLoading(false);
        }
    };

    const handleSellerAccept = async () => {
        setLoading(true);
        setActionError('');
        try {
            await marketService.sellerAcceptBid(listing.id);
            if (onRefresh) onRefresh();
            else window.location.reload();
        } catch (err) {
            setActionError(err.response?.data?.detail || 'Failed to accept bid');
        } finally {
            setLoading(false);
        }
    };

    const handleSellerReject = async () => {
        if (!window.confirm('Are you sure you want to reject this winner? The bid will move to the next highest bidder.')) return;
        setLoading(true);
        setActionError('');
        try {
            await marketService.sellerRejectBid(listing.id);
            if (onRefresh) onRefresh();
            else window.location.reload();
        } catch (err) {
            setActionError(err.response?.data?.detail || 'Failed to reject bid');
        } finally {
            setLoading(false);
        }
    };

    const handleSkipWinner = async () => {
        if (!window.confirm('Skip this winner and notify the next highest bidder?')) return;
        setLoading(true);
        setActionError('');
        try {
            await marketService.skipCurrentWinner(listing.id);
            if (onRefresh) onRefresh();
            else window.location.reload();
        } catch (err) {
            setActionError(err.response?.data?.detail || 'Failed to skip winner');
        } finally {
            setLoading(false);
        }
    };

    const getStatusConfig = () => {
        switch (winnerStatus) {
            case 'AWAITING_SELLER_REQUEST':
                return {
                    color: 'amber',
                    icon: Clock,
                    title: 'Winner Selected — Your Action Required',
                    subtitle: 'Review the winning bidder and request their confirmation to proceed.',
                    stepText: 'Step 1 of 4: Seller Review'
                };
            case 'PENDING':
            case 'PENDING_BUYER_CONFIRMATION':
                return {
                    color: 'blue',
                    icon: Send,
                    title: 'Confirmation Request Sent',
                    subtitle: 'Waiting for the buyer to accept the win. They have a limited window to respond.',
                    stepText: 'Step 2 of 4: Buyer Confirmation'
                };
            case 'BUYER_ACCEPTED':
                return {
                    color: 'emerald',
                    icon: UserCheck,
                    title: 'Buyer Accepted — Final Approval Needed',
                    subtitle: 'The buyer has confirmed their intent. Accept to generate the invoice and open payment.',
                    stepText: 'Step 3 of 4: Final Seller Approval'
                };
            case 'AWAITING_PAYMENT':
                return {
                    color: 'purple',
                    icon: Wallet,
                    title: 'Awaiting Payment',
                    subtitle: 'The buyer is completing payment. The order will be finalized once payment is verified.',
                    stepText: 'Step 4 of 4: Payment'
                };
            case 'CONFIRMED':
                return {
                    color: 'primary',
                    icon: Trophy,
                    title: 'Bid Accepted & Order Confirmed',
                    subtitle: 'The auction has concluded successfully. Proceed with fulfillment.',
                    stepText: 'Completed'
                };
            default:
                return null;
        }
    };

    const statusConfig = getStatusConfig();

    // Render the multi-step workflow for intermediate states
    const renderSellerWorkflow = () => {
        if (!statusConfig || !listing?.winner || !isOwner) return null;

        const colorMap = {
            amber: { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-600', iconBg: 'bg-amber-500', badgeBg: 'bg-amber-100', badgeText: 'text-amber-700', ring: 'ring-amber-50' },
            blue: { bg: 'bg-blue-50', border: 'border-blue-200', text: 'text-blue-600', iconBg: 'bg-blue-500', badgeBg: 'bg-blue-100', badgeText: 'text-blue-700', ring: 'ring-blue-50' },
            emerald: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-600', iconBg: 'bg-emerald-500', badgeBg: 'bg-emerald-100', badgeText: 'text-emerald-700', ring: 'ring-emerald-50' },
            purple: { bg: 'bg-purple-50', border: 'border-purple-200', text: 'text-purple-600', iconBg: 'bg-purple-500', badgeBg: 'bg-purple-100', badgeText: 'text-purple-700', ring: 'ring-purple-50' },
            primary: { bg: 'bg-primary/5', border: 'border-primary/20', text: 'text-primary', iconBg: 'bg-primary', badgeBg: 'bg-primary/10', badgeText: 'text-primary', ring: 'ring-primary/10' },
        };

        const c = colorMap[statusConfig.color] || colorMap.amber;
        const StatusIcon = statusConfig.icon;

        return (
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                className={`bg-white rounded-[3.5rem] border-2 ${c.border} shadow-2xl shadow-slate-100 relative overflow-hidden`}
            >
                {/* Progress Steps */}
                <div className="px-8 md:px-12 pt-6 pb-2">
                    <div className="flex items-center gap-1 w-full max-w-lg mx-auto">
                        {['AWAITING_SELLER_REQUEST', 'PENDING', 'BUYER_ACCEPTED', 'AWAITING_PAYMENT', 'CONFIRMED'].map((step, idx) => {
                            const steps = ['AWAITING_SELLER_REQUEST', 'PENDING', 'BUYER_ACCEPTED', 'AWAITING_PAYMENT', 'CONFIRMED'];
                            const currentIdx = steps.indexOf(winnerStatus);
                            const isActive = idx <= currentIdx;
                            const isCurrent = idx === currentIdx;
                            return (
                                <React.Fragment key={step}>
                                    <div className={`h-1.5 flex-1 rounded-full transition-all ${isActive ? (isCurrent ? c.iconBg : 'bg-emerald-500') : 'bg-slate-100'}`} />
                                </React.Fragment>
                            );
                        })}
                    </div>
                    <p className={`text-center text-[9px] font-black uppercase tracking-[0.2em] mt-2 ${c.text}`}>
                        {statusConfig.stepText}
                    </p>
                </div>

                {/* Header Banner */}
                <div className={`${c.bg} px-8 md:px-12 py-6 border-b ${c.border} flex flex-col md:flex-row items-center justify-between gap-4`}>
                    <div className="flex items-center gap-4">
                        <div className={`size-12 ${c.iconBg} rounded-2xl flex items-center justify-center text-white shadow-lg`}>
                            <StatusIcon size={20} />
                        </div>
                        <div>
                            <p className={`text-[10px] font-black ${c.text} uppercase tracking-[0.2em] leading-none mb-1`}>Auction Workflow</p>
                            <h3 className="text-xl font-black text-slate-900 tracking-tight">{statusConfig.title}</h3>
                        </div>
                    </div>
                    {listing.winner.deadline && (
                        <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-full border border-slate-200 shadow-sm">
                            <Clock size={14} className={c.text} />
                            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest">
                                Deadline: {new Date(listing.winner.deadline).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>
                    )}
                </div>

                <div className="p-8 md:p-12 space-y-8">
                    <p className="text-slate-500 text-lg font-medium leading-relaxed max-w-2xl">
                        {statusConfig.subtitle}
                    </p>

                    {/* Error Display */}
                    {actionError && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-3 text-red-600 text-xs font-bold">
                            <AlertCircle size={16} /> {actionError}
                        </div>
                    )}

                    <div className="flex flex-col md:flex-row items-start gap-8">
                        {/* Winner Details Card */}
                        <div className="flex-1 space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Winning Bid Amount</p>
                                    <span className="text-3xl font-black text-slate-900">₹{Number(listing.winner.amount).toLocaleString()}</span>
                                </div>
                                <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Winner Rank</p>
                                    <div className="flex items-center gap-2">
                                        <Trophy size={20} className={c.text} />
                                        <span className="text-3xl font-black text-slate-900">#{listing.winner.rank || 1}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Buyer Info Card */}
                        <div className="w-full md:w-80">
                            <div className="bg-slate-900 rounded-[2.5rem] p-8 text-white shadow-2xl shadow-slate-900/20 relative overflow-hidden">
                                <div className="absolute top-0 right-0 size-40 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
                                <div className="relative space-y-6">
                                    <div className="space-y-4">
                                        <div className="size-16 bg-white/10 rounded-3xl flex items-center justify-center border border-white/10 mx-auto">
                                            <Users size={28} className="text-primary" />
                                        </div>
                                        <div className="text-center">
                                            <p className={`text-[10px] font-black ${c.badgeText.replace('text-', 'text-')} uppercase tracking-[0.2em] mb-1`}
                                               style={{ color: statusConfig.color === 'amber' ? '#f59e0b' : statusConfig.color === 'blue' ? '#3b82f6' : statusConfig.color === 'emerald' ? '#10b981' : statusConfig.color === 'purple' ? '#8b5cf6' : undefined }}
                                            >
                                                {winnerStatus === 'CONFIRMED' ? 'Confirmed Winner' : 'Highest Bidder'}
                                            </p>
                                            <div className="flex items-center justify-center gap-2 mb-1">
                                                <h4 className="text-xl font-black tracking-tight">{listing.winner.full_name || 'Verified Buyer'}</h4>
                                                {listing.winner.credit_score && (
                                                    <CreditScoreBadge 
                                                        score={listing.winner.credit_score?.score} 
                                                        level={listing.winner.credit_score?.level} 
                                                        size="xs"
                                                        showLabel={false}
                                                    />
                                                )}
                                            </div>
                                            {listing.winner.username && (
                                                <p className="text-sm font-bold text-slate-400">@{listing.winner.username}</p>
                                            )}
                                        </div>
                                    </div>

                                    {listing.winner.mobile_number && winnerStatus === 'CONFIRMED' && (
                                        <div className="space-y-4 pt-4 border-t border-white/5">
                                            <div className="flex items-center justify-between group">
                                                <div>
                                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Mobile Contact</p>
                                                    <p className="text-lg font-black text-primary">{listing.winner.mobile_number}</p>
                                                </div>
                                                <a
                                                    href={`tel:${listing.winner.mobile_number}`}
                                                    className="size-12 bg-primary rounded-2xl flex items-center justify-center text-white hover:scale-110 active:scale-95 transition-all shadow-lg shadow-primary/20"
                                                >
                                                    <PhoneCall size={20} />
                                                </a>
                                            </div>
                                        </div>
                                    )}

                                    {listing.winner.auto_accept && (
                                        <div className="flex items-center gap-3 p-3 bg-emerald-500/10 rounded-2xl border border-emerald-500/20">
                                            <CheckCircle2 size={16} className="text-emerald-500" />
                                            <p className="text-[10px] font-bold text-emerald-400">Auto-Accept Enabled by Buyer</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Action Buttons Based on Status */}
                    <div className="flex flex-wrap items-center justify-center gap-4 pt-6 border-t border-slate-100">
                        {winnerStatus === 'AWAITING_SELLER_REQUEST' && (
                            <>
                                <button
                                    onClick={handleRequestConfirmation}
                                    disabled={loading}
                                    className="px-10 py-5 bg-emerald-600 text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] hover:bg-emerald-700 transition-all shadow-2xl shadow-emerald-600/20 flex items-center gap-3 disabled:opacity-50"
                                >
                                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                                    Request Winner Confirmation
                                </button>
                                <button
                                    onClick={handleSkipWinner}
                                    disabled={loading}
                                    className="px-8 py-5 bg-white text-slate-500 rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] border-2 border-slate-200 hover:border-red-300 hover:text-red-500 transition-all flex items-center gap-3 disabled:opacity-50"
                                >
                                    <Ban size={16} />
                                    Skip to Next Bidder
                                </button>
                            </>
                        )}

                        {(winnerStatus === 'PENDING' || winnerStatus === 'PENDING_BUYER_CONFIRMATION') && (
                            <>
                                <div className="px-10 py-5 bg-blue-50 text-blue-600 rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] border-2 border-blue-200 flex items-center gap-3">
                                    <Clock size={16} className="animate-pulse" />
                                    Waiting for Buyer Response...
                                </div>
                                <button
                                    onClick={handleSkipWinner}
                                    disabled={loading}
                                    className="px-8 py-5 bg-white text-slate-500 rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] border-2 border-slate-200 hover:border-red-300 hover:text-red-500 transition-all flex items-center gap-3 disabled:opacity-50"
                                >
                                    {loading ? <Loader2 size={16} className="animate-spin" /> : <Ban size={16} />}
                                    Skip Winner
                                </button>
                            </>
                        )}

                        {winnerStatus === 'BUYER_ACCEPTED' && (
                            <>
                                <button
                                    onClick={handleSellerAccept}
                                    disabled={loading}
                                    className="px-10 py-5 bg-emerald-600 text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] hover:bg-emerald-700 transition-all shadow-2xl shadow-emerald-600/20 flex items-center gap-3 disabled:opacity-50"
                                >
                                    {loading ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                                    Accept & Generate Invoice
                                </button>
                                <button
                                    onClick={handleSellerReject}
                                    disabled={loading}
                                    className="px-8 py-5 bg-white text-red-500 rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] border-2 border-red-200 hover:bg-red-50 transition-all flex items-center gap-3 disabled:opacity-50"
                                >
                                    {loading ? <Loader2 size={16} className="animate-spin" /> : <XCircle size={16} />}
                                    Reject Bid
                                </button>
                            </>
                        )}

                        {winnerStatus === 'AWAITING_PAYMENT' && (
                            <div className="px-10 py-5 bg-purple-50 text-purple-600 rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] border-2 border-purple-200 flex items-center gap-3">
                                <Wallet size={16} className="animate-pulse" />
                                Buyer Payment in Progress...
                            </div>
                        )}

                        {winnerStatus === 'CONFIRMED' && (
                            <button
                                onClick={() => navigate('/farmer-dashboard?tab=orders')}
                                className="px-10 py-5 bg-slate-900 text-white rounded-[2rem] font-black text-xs uppercase tracking-[0.2em] hover:bg-primary transition-all shadow-2xl shadow-slate-900/10 flex items-center gap-3"
                            >
                                Manage Fulfillment in Dashboard <ArrowUpRight size={16} />
                            </button>
                        )}
                    </div>
                </div>

                {/* Fulfillment Protocol (only for CONFIRMED) */}
                {winnerStatus === 'CONFIRMED' && (
                    <div className="px-8 md:px-12 pb-8 space-y-4 border-t border-slate-50 pt-6">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                            <ShieldCheck size={14} className="text-primary" /> Fulfillment Protocol
                        </p>
                        <div className="space-y-3">
                            {[
                                "Review the buyer's contact information provided above.",
                                "Coordinate with the buyer regarding logistics and pickup/delivery.",
                                "Once the crop is delivered, the funds will be released to your wallet.",
                                "For any assistance, contact our 24/7 Support Team."
                            ].map((step, idx) => (
                                <div key={idx} className="flex items-center gap-4 text-slate-600">
                                    <div className="size-6 rounded-full bg-primary/10 flex items-center justify-center text-primary font-black text-[10px] shrink-0 border border-primary/20">{idx + 1}</div>
                                    <p className="text-sm font-bold tracking-tight">{step}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}
            </motion.div>
        );
    };

    return (
        <div className="space-y-6">
            {/* Multi-step Seller Workflow Panel */}
            {listing?.winner && listing.price_type === 'AUCTION' && 
             ['AWAITING_SELLER_REQUEST', 'PENDING', 'PENDING_BUYER_CONFIRMATION', 'BUYER_ACCEPTED', 'AWAITING_PAYMENT', 'CONFIRMED'].includes(winnerStatus) && 
             isOwner && renderSellerWorkflow()}

            {/* No Winner Found View */}
            {isAuctionOver && isOwner && listing.status !== 'SOLD' && (!listing.winner || !['PENDING', 'CONFIRMED', 'WINNER_SELECTION', 'AWAITING_SELLER_REQUEST', 'BUYER_ACCEPTED', 'AWAITING_PAYMENT', 'PENDING_BUYER_CONFIRMATION'].includes(listing.winner?.status)) && (
                <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-red-50 rounded-[3.5rem] p-8 md:p-12 border-2 border-dashed border-red-200 relative overflow-hidden"
                >
                    <div className="relative z-10 flex flex-col md:flex-row items-center gap-10">
                        <div className="size-24 md:size-32 bg-white rounded-[2.5rem] flex items-center justify-center text-red-500 shadow-xl shadow-red-200/50">
                            <XCircle size={48} />
                        </div>
                        <div className="flex-1 text-center md:text-left space-y-4">
                            <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-red-100 rounded-full text-[10px] font-black uppercase tracking-widest text-red-600 border border-red-200">
                                <AlertCircle size={12} /> Auction Ended - No Winner
                            </div>
                            <h2 className="text-3xl md:text-5xl text-slate-900 tracking-tight leading-tight font-black">
                                {Number(listing.bids_count || 0) === 0 ? (
                                    <>
                                        No bids received for <br />
                                        <span className="text-red-500">your harvest</span>
                                    </>
                                ) : (
                                    <>
                                        Auction ended without <br />
                                        <span className="text-red-500">finalized confirmation</span>
                                    </>
                                )}
                            </h2>
                            <p className="text-slate-500 text-lg font-medium max-w-xl">
                                {Number(listing.bids_count || 0) === 0 ? (
                                    <>It appears your auction concluded without any active participants. This can happen due to pricing or market conditions. We recommend <span className="font-black text-slate-900 underline decoration-red-500/30">re-listing this product</span> with a revised base price to attract buyers.</>
                                ) : (
                                    <>Bids were submitted, but unfortunately, the confirmation and payment process was not finalized within the required timeframe. This auction has now concluded without a winner.</>
                                )}
                            </p>
                        </div>
                        {Number(listing.bids_count || 0) === 0 && (
                            <div className="w-full md:w-auto">
                                <button
                                    onClick={() => navigate('/farmer-dashboard?tab=listings')}
                                    className="px-8 py-4 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-primary transition-all shadow-xl shadow-slate-900/20 flex items-center gap-2"
                                >
                                    <Plus size={16} /> Re-list Product
                                </button>
                            </div>
                        )}
                    </div>
                </motion.div>
            )}
        </div>
    );
};

export default AuctionOutcome;
