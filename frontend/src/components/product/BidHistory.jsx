import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { History, TrendingUp, Users, Trophy } from 'lucide-react';
import CreditScoreBadge from '../common/CreditScoreBadge';

const BidHistory = ({ listing, categorizedBids, bidView, setBidView, bids, theme }) => {
    const getActiveBids = () => {
        if (bidView === 'top') return bids;
        return bidView === 'above' ? categorizedBids.above_base_price : categorizedBids.below_base_price;
    };

    const activeBids = getActiveBids();

    return (
        <div className="flex flex-col space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-slate-100 rounded-lg text-slate-500">
                        <History size={18} />
                    </div>
                    <div>
                        <h3 className="text-xl font-black text-slate-900 tracking-tight">Bid History</h3>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Live Market Pulse</p>
                    </div>
                </div>
                <div className="flex bg-slate-100 p-1.5 rounded-2xl overflow-x-auto no-scrollbar">
                    <button
                        onClick={() => setBidView('top')}
                        className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 whitespace-nowrap ${bidView === 'top' ? `bg-white ${theme?.accentText || 'text-emerald-600'} shadow-sm ring-1 ring-slate-200` : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <Trophy size={14} /> Top Ranking ({bids?.length || 0})
                    </button>
                    <button
                        onClick={() => setBidView('above')}
                        className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 whitespace-nowrap ${bidView === 'above' ? `bg-white ${theme?.accentText || 'text-emerald-600'} shadow-sm ring-1 ring-slate-200` : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <TrendingUp size={14} /> Above Base ({categorizedBids.above_base_price?.length || 0})
                    </button>
                    <button
                        onClick={() => setBidView('below')}
                        className={`px-6 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all flex items-center gap-2 whitespace-nowrap ${bidView === 'below' ? `bg-white ${theme?.accentText || 'text-emerald-600'} shadow-sm ring-1 ring-slate-200` : 'text-slate-400 hover:text-slate-600'}`}
                    >
                        <Users size={14} /> Below Base ({categorizedBids.below_base_price?.length || 0})
                    </button>
                </div>
            </div>

            <div className="space-y-4">
                {bidView === 'above' && (
                    <div className="flex items-center gap-4 px-4">
                        <div className="flex-1 h-px bg-slate-100" />
                        <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Starting ₹{Number(listing.base_price).toLocaleString()}</span>
                        <div className="flex-1 h-px bg-slate-100" />
                    </div>
                )}
            </div>
            <div className="max-h-[500px] overflow-y-auto pr-2 no-scrollbar space-y-3">
                <AnimatePresence mode="wait">
                    <motion.div
                        key={bidView}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="space-y-3"
                    >
                        {activeBids?.map((bid, i) => {
                            const isHighest = parseFloat(bid.amount) === Math.max(...bids.map(b => parseFloat(b.amount)));
                            return (
                                <motion.div
                                    key={bid.timestamp + i}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    className={`flex items-center justify-between p-6 rounded-3xl border transition-all ${isHighest ? `${theme?.bgLight || 'bg-emerald-50'} ${theme?.borderLight || 'border-emerald-250/20'} shadow-md ring-1 ring-emerald-500/10` : 'bg-white border-slate-100 shadow-sm'}`}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={`size-12 rounded-2xl flex items-center justify-center transition-colors ${isHighest ? `${theme?.bgPrimary || 'bg-emerald-600'} text-white` : 'bg-slate-50 text-slate-400'}`}>
                                            {isHighest ? <TrendingUp size={20} /> : <Users size={18} />}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2 text-sm font-black text-slate-900">
                                                <span>{bid.bidder_username || `Bidder #${bid.bidder_id}`}</span>
                                                <CreditScoreBadge 
                                                    score={bid.bidder_credit_score?.score} 
                                                    level={bid.bidder_credit_score?.level} 
                                                    size="xs"
                                                    showLabel={false}
                                                />
                                                {isHighest && (
                                                    <span className={`px-2 py-0.5 ${theme?.bgPrimary || 'bg-emerald-600'} text-white text-[8px] rounded-md font-black uppercase tracking-widest`}>Highest</span>
                                                )}
                                            </div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                                                {new Date(bid.timestamp).toLocaleString(undefined, {
                                                    hour: '2-digit', minute: '2-digit', second: '2-digit',
                                                    month: 'short', day: 'numeric'
                                                })}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <p className={`text-2xl font-black ${isHighest ? (theme?.textPrimary || 'text-emerald-600') : 'text-slate-900'}`}>₹{Number(bid.amount).toLocaleString()}</p>
                                    </div>
                                </motion.div>
                            );
                        })}
                        {activeBids?.length === 0 && (
                            <div className="text-center py-20 bg-slate-50/50 rounded-[2.5rem] border border-dashed border-slate-200">
                                <div className="size-12 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 text-slate-300 shadow-sm border border-slate-100">
                                    <History size={24} />
                                </div>
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">No bids placed {bidView === 'above' ? 'above' : 'below'} base price yet</p>
                            </div>
                        )}
                    </motion.div>
                </AnimatePresence>
            </div>
        </div>
    );
};

export default BidHistory;
