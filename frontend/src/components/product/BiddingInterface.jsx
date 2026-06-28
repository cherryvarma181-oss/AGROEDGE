import React from 'react';
import { motion } from 'framer-motion';
import { ShieldCheck, Wallet, CheckCircle2, AlertCircle, TrendingUp, Users, Trophy, Award, Clock, Calendar, Bell, Truck } from 'lucide-react';

const BiddingInterface = ({
    user,
    listing,
    feePaid,
    isPayingFee,
    handlePayFee,
    walletBalance,
    rewardAcknowledged,
    bids,
    autoAccept,
    setAutoAccept,
    categorizedBids,
    bidAmount,
    setBidAmount,
    handlePlaceBid,
    handleQuickIncrement,
    isOwner,
    isAuctionOver,
    handleConfirmWin,
    isConfirmingWin,
    handleDeclineWin,
    isDeclining,
    handleSellerAccept,
    isSellerAccepting,
    handleSellerReject,
    isSellerRejecting,
    buyerProfile,
    navigate,
    handleBuyNowAuction,
    isBuyNowPurchasing,
    theme,
    timeLeft
}) => {
    const isVerified = buyerProfile?.id_verified;
    return (
        <div className="space-y-6">
            {listing.status === 'SCHEDULED' && (
                <div className="p-8 bg-amber-50/50 rounded-[2rem] border border-amber-200 text-center space-y-6 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-6 opacity-10">
                        <Calendar size={100} className="rotate-12 text-amber-600" />
                    </div>
                    <div className="size-16 bg-amber-100/80 text-amber-600 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-amber-200/30">
                        <Clock size={32} className="animate-pulse" />
                    </div>
                    <div className="space-y-2 relative z-10">
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Auction Starting Soon</h3>
                        <p className="text-sm font-bold text-slate-500 max-w-sm mx-auto">
                            This auction is scheduled to begin at <span className="text-amber-600 font-black">{new Date(listing.scheduled_start_time).toLocaleString('en-IN', { weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: true })}</span>.
                        </p>
                    </div>
                    <div className="pt-4 relative z-10">
                        <div className="inline-flex items-center gap-3 px-6 py-3 bg-white rounded-2xl shadow-md border border-amber-100">
                            <Bell size={16} className="text-amber-500" />
                            <span className="text-xs font-black text-slate-900 uppercase tracking-widest">Notification Sent to All Buyers</span>
                        </div>
                    </div>
                </div>
            )}
            {!isAuctionOver && listing.status === 'ACTIVE' && (
                <>
                    {/* Premium Countdown Timer Card */}
                    <div className={`p-6 rounded-[2rem] border flex items-center justify-between shadow-sm animate-in fade-in slide-in-from-top-4 duration-300 ${
                        theme?.bgLight || 'bg-emerald-50/50'
                    } ${theme?.borderLight || 'border-emerald-100'}`}>
                        <div className="flex items-center gap-3">
                            <div className={`size-10 rounded-xl flex items-center justify-center ${theme?.bgPrimary || 'bg-emerald-600'} text-white`}>
                                <Clock size={20} className="animate-pulse" />
                            </div>
                            <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">Time Remaining</p>
                                <h4 className="text-base font-black text-slate-900 leading-none tabular-nums">{timeLeft || 'Calculating...'}</h4>
                            </div>
                        </div>
                        {listing.buy_now_price && !isOwner && (
                            <span className={`px-2.5 py-1.5 text-[9px] font-black uppercase tracking-wider rounded-lg ${theme?.bgPrimary || 'bg-emerald-600'} text-white shadow-sm shadow-black/5`}>
                                Buy Now Available
                            </span>
                        )}
                    </div>

                    {isOwner ? (
                    <div className={`p-8 ${theme?.bgLight || 'bg-emerald-50'} rounded-[2rem] border ${theme?.borderLight || 'border-emerald-100'} text-center space-y-4 relative overflow-hidden`}>
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            <ShieldCheck size={80} className={`rotate-12 ${theme?.textPrimary || 'text-emerald-600'}`} />
                        </div>
                        <div className={`size-16 bg-white ${theme?.textPrimary || 'text-emerald-600'} rounded-2xl flex items-center justify-center mx-auto shadow-sm`}>
                            <Award size={32} />
                        </div>
                        <h3 className="text-xl font-black text-slate-900 tracking-tight relative z-10">Your Auction is Live</h3>
                        <p className={`text-sm font-bold ${theme?.accentText || 'text-emerald-800'} max-w-sm mx-auto relative z-10`}>
                            You cannot place bids on your own product. You can track your incoming bids in the section above.
                        </p>
                    </div>
                ) : (
                <>
                    {!isVerified && (
                        <div className="p-6 bg-amber-50/50 rounded-[2rem] border border-amber-200 space-y-4 mb-6 relative overflow-hidden">
                            <div className="absolute top-0 right-0 p-4 opacity-10">
                                <ShieldCheck size={80} className="rotate-12 text-amber-600" />
                            </div>
                            <div className="flex items-center gap-3 text-amber-600">
                                <AlertCircle size={20} />
                                <p className="text-[10px] font-black uppercase tracking-widest">Verification Required</p>
                            </div>
                            <p className="text-xs text-slate-700 font-bold leading-relaxed">
                                Please <span className="text-amber-600 underline">complete your profile verification</span> to participate in auctions. 
                                Our admin will review your ID within 24 hours.
                            </p>
                            <button
                                onClick={() => navigate('/buyer-dashboard?tab=profile')}
                                className="w-full bg-amber-600 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-700 transition-colors shadow-lg shadow-amber-600/20 flex items-center justify-center gap-2"
                            >
                                Complete Verification Now
                            </button>
                        </div>
                    )}
                    {(!listing.participation_fee_paid && !feePaid) && Number(listing.participation_fee_percent) > 0 && (
                        <div className={`p-6 ${theme?.bgLight || 'bg-emerald-50/50'} rounded-[2rem] border ${theme?.borderLight || 'border-emerald-100'} space-y-4`}>
                            <div className={`flex items-center gap-3 ${theme?.textPrimary || 'text-emerald-600'}`}>
                                <ShieldCheck size={18} />
                                <p className="text-[10px] font-black uppercase tracking-widest">One-time Participation Fee Required</p>
                            </div>
                            <p className="text-[11px] text-slate-600 font-bold leading-relaxed">
                                A small fee (₹{(Number(listing.base_price) * (listing.participation_fee_percent ?? 1.0) / 100).toFixed(2)}) is required to enter this auction. This ensures serious participation.
                            </p>
                            <button
                                onClick={handlePayFee}
                                disabled={isPayingFee}
                                className={`w-full ${theme?.bgPrimary || 'bg-emerald-600'} ${theme?.bgPrimaryHover || 'hover:bg-emerald-700'} text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-black/10 flex items-center justify-center gap-2 disabled:opacity-50`}
                            >
                                {isPayingFee ? 'Processing...' : (
                                    <>
                                        <Wallet size={14} />
                                        Pay Fee (Wallet: ₹{Number(walletBalance).toLocaleString()})
                                    </>
                                )}
                            </button>
                        </div>
                    )}

                    {(!listing.participation_fee_paid && !feePaid) && Number(listing.participation_fee_percent) < 0 && (
                        <div className={`p-6 ${theme?.bgLight || 'bg-emerald-50'} rounded-[2rem] border ${theme?.borderLight || 'border-emerald-100'} shadow-sm space-y-4 animate-in fade-in slide-in-from-bottom-2 text-center md:text-left`}>
                            <div className={`flex items-center gap-3 ${theme?.textPrimary || 'text-emerald-600'} justify-center md:justify-start`}>
                                <Trophy size={18} />
                                <p className="text-[10px] font-black uppercase tracking-widest">Participation Benefit Available</p>
                            </div>
                            <p className={`text-[11px] ${theme?.accentText || 'text-emerald-800'} font-semibold leading-relaxed`}>
                                Good news! This auction offers a <span className={`font-black ${theme?.textPrimary || 'text-emerald-600'}`}>₹{(Number(listing.base_price) * Math.abs(listing.participation_fee_percent) / 100).toFixed(2)} reward</span> just for participating.
                            </p>
                            <button
                                onClick={handlePayFee}
                                disabled={isPayingFee}
                                className={`w-full ${theme?.bgPrimary || 'bg-emerald-600'} ${theme?.bgPrimaryHover || 'hover:bg-emerald-700'} text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-black/10 flex items-center justify-center gap-2 disabled:opacity-50`}
                            >
                                {isPayingFee ? 'Processing...' : (
                                    <>
                                        <Award size={14} />
                                        Claim Reward & Join Auction
                                    </>
                                )}
                            </button>
                        </div>
                    )}

                    {(listing.participation_fee_paid || feePaid) && !listing.participation_fee_reward_credited && Number(listing.participation_fee_percent) < 0 && (
                        <div className="p-6 bg-amber-50 rounded-[2rem] border border-amber-200 shadow-sm space-y-3 animate-in fade-in zoom-in-95 text-center">
                            <div className="flex items-center gap-3 text-amber-600 justify-center">
                                <Clock size={18} className="animate-pulse" />
                                <p className="text-[10px] font-black uppercase tracking-widest">First Bid Required</p>
                            </div>
                            <p className="text-[11px] text-amber-800 font-bold leading-relaxed">
                                Almost there! Place your first bid now to receive your <span className="underline decoration-amber-400 decoration-2 underline-offset-4">₹{(Number(listing.base_price) * Math.abs(listing.participation_fee_percent) / 100).toFixed(2)} participation reward</span> in your wallet.
                            </p>
                        </div>
                    )}

                    <div className={`space-y-4 ${user?.role === 'buyer' && (
                        (Number(listing.participation_fee_percent) > 0 && !listing.participation_fee_paid && !feePaid) ||
                        (Number(listing.participation_fee_percent) < 0 && !listing.participation_fee_paid && !feePaid) ||
                        !isVerified
                    ) ? 'opacity-40 pointer-events-none' : ''}`}>
                        {/* Auto-Accept Toggle Section */}
                        <div className="p-6 bg-slate-50 rounded-3xl border border-slate-100 mb-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={`size-10 rounded-xl flex items-center justify-center transition-colors ${autoAccept ? `${theme?.bgLight || 'bg-emerald-50'} ${theme?.textPrimary || 'text-emerald-600'}` : 'bg-slate-200 text-slate-400'}`}>
                                        <ShieldCheck size={20} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-black text-slate-900">Auto-Accept Win</p>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Recommended for Winners</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={() => setAutoAccept(!autoAccept)}
                                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors focus:outline-none ${autoAccept ? (theme?.bgPrimary || 'bg-emerald-600') : 'bg-slate-300'}`}
                                >
                                    <span className={`inline-block size-5 transform rounded-full bg-white transition-transform ${autoAccept ? 'translate-x-6' : 'translate-x-1'}`} />
                                </button>
                            </div>
                            
                            <div className="pt-4 border-t border-slate-200/50">
                                <div className={`flex gap-3 items-start ${autoAccept ? 'animate-in fade-in slide-in-from-top-1' : 'opacity-60'}`}>
                                    <div className={`size-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${autoAccept ? (theme?.bgLight || 'bg-emerald-100') : 'bg-amber-100'}`}>
                                        {autoAccept ? <CheckCircle2 size={12} className={theme?.textPrimary || "text-emerald-600"} /> : <AlertCircle size={12} className="text-amber-600" />}
                                    </div>
                                    <p className="text-[11px] font-medium text-slate-600 leading-relaxed">
                                        <span className={`font-black uppercase mr-1 ${autoAccept ? (theme?.accentText || theme?.textPrimary || 'text-emerald-600') : 'text-amber-600'}`}>{autoAccept ? 'Active:' : 'Manual:'}</span>
                                        {autoAccept ? `If you win, your bid will be automatically confirmed after ${listing.confirmation_timeout_minutes || 5} minutes of silence.` : `You must manually accept within ${listing.confirmation_timeout_minutes || 5} minutes if you win.`}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {listing.buyer_visible_discount_percent > 0 && (
                            <div className={`p-4 ${theme?.bgLight || 'bg-emerald-50'} rounded-2xl border ${theme?.borderLight || 'border-emerald-100'} flex items-center justify-between gap-3 mb-4`}>
                                <div className="flex items-center gap-2">
                                    <TrendingUp size={14} className={theme?.textPrimary || 'text-emerald-500'} />
                                    <p className={`text-[10px] font-black ${theme?.accentText || 'text-emerald-800'} uppercase tracking-tight`}>Auction Promotion Active</p>
                                </div>
                                <span className={`px-2 py-1 ${theme?.bgPrimary || 'bg-emerald-500'} text-white text-[10px] font-black rounded-lg`}>-{listing.buyer_visible_discount_percent}% OFF Final Price</span>
                            </div>
                        )}

                        <div className="flex items-center gap-6 px-2">
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Above Base</span>
                                <span className={`px-2 py-0.5 ${theme?.bgLight || 'bg-emerald-50'} ${theme?.textPrimary || 'text-emerald-600'} text-[9px] font-black rounded-lg border ${theme?.borderLight || 'border-emerald-100'}`}>{categorizedBids.above_base_price?.length || 0}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.15em]">Below Base</span>
                                <span className="px-2 py-0.5 bg-amber-50 text-amber-600 text-[9px] font-black rounded-lg border border-amber-100">{categorizedBids.below_base_price?.length || 0}</span>
                            </div>
                        </div>

                        <div className="flex gap-4">
                            <div className="flex-1 relative">
                                <span className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-400 font-bold">₹</span>
                                <input
                                    type="number"
                                    placeholder="Place your bid"
                                    className={`w-full pl-12 pr-6 py-6 bg-slate-50 border-[3px] ${theme?.borderLight || 'border-slate-200'} rounded-3xl focus:ring-4 ${theme?.isSeller ? 'focus:ring-blue-500/10 focus:border-[#153f86]' : (theme?.isFarmer ? 'focus:ring-emerald-600/10 focus:border-[#2E760D]' : 'focus:ring-emerald-500/10 focus:border-emerald-600')} focus:outline-none transition-all duration-200 font-black text-xl`}
                                    value={bidAmount}
                                    onChange={(e) => setBidAmount(e.target.value)}
                                />
                            </div>
                            <button
                                onClick={handlePlaceBid}
                                className={`px-12 rounded-3xl font-black text-lg transition-all shadow-xl active:scale-95 ${theme?.bgPrimary || 'bg-slate-950'} text-white ${theme?.bgPrimaryHover || 'hover:bg-emerald-700'} shadow-black/10`}
                            >
                                BID NOW
                            </button>
                        </div>

                        <div className="flex gap-2">
                            {[100, 500, 1000, 5000].map(inc => (
                                <button
                                    key={inc}
                                    onClick={() => handleQuickIncrement(inc)}
                                    className={`flex-1 py-3 bg-white border border-slate-200 rounded-xl text-[10px] font-black text-slate-500 ${theme?.isSeller ? 'hover:border-[#153f86] hover:text-[#153f86]' : (theme?.isFarmer ? 'hover:border-[#2E760D] hover:text-[#2E760D]' : 'hover:border-emerald-600 hover:text-emerald-600')} transition-all`}
                                >
                                    +₹{inc.toLocaleString()}
                                </button>
                            ))}
                        </div>

                        {listing.buy_now_price && (
                            <button
                                onClick={handleBuyNowAuction}
                                disabled={isBuyNowPurchasing}
                                className={`w-full mt-4 ${theme?.bgPrimary || 'bg-emerald-600'} text-white py-5 rounded-3xl font-black text-lg shadow-xl shadow-black/5 ${theme?.bgPrimaryHover || 'hover:bg-emerald-700'} transition-all flex flex-col items-center justify-center gap-0.5 active:scale-95 disabled:opacity-50`}
                            >
                                <span className="flex items-center gap-2">
                                    <Trophy size={20} /> BUY NOW FOR ₹{Number(listing.buy_now_price).toLocaleString()}
                                </span>
                                <span className="text-[10px] opacity-70 uppercase tracking-widest font-bold">Skip the queue & end auction now</span>
                            </button>
                        )}
                    </div>
                </>
                )
            }
            </>
            )}
            {isAuctionOver && (
                <div className="space-y-6">
                    {/* Buyer (Winner) Actions */}
                    {listing.winner && String(listing.winner.bidder_id || listing.winner.buyer_id) === String(user?.user_id || user?.id) && (
                        <div className={`${theme?.bgLight || 'bg-emerald-50'} rounded-[2rem] p-8 border border-[#EAECE6] space-y-6 shadow-sm`}>
                            <div className="flex items-center gap-4">
                                <div className={`size-14 ${theme?.bgPrimary || 'bg-emerald-600'} text-white rounded-2xl flex items-center justify-center shadow-lg shadow-black/10`}>
                                    <Trophy size={28} />
                                </div>
                                <div className="flex-1">
                                    <h3 className="text-xl font-black text-slate-900 tracking-tight">You Won!</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Rank #{listing.winner.rank} - Winning Bid: ₹{Number(listing.winner.amount).toLocaleString()}</p>
                                </div>
                            </div>
                            
                            {['PENDING', 'PENDING_BUYER_CONFIRMATION'].includes(listing.winner.status) && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <p className="text-xs text-slate-600 font-bold leading-relaxed pr-4">
                                            Congratulations! Your bid is the winning one. Please accept this win to proceed with the purchase. If you don't accept within the allotted time, it will move to the next bidder.
                                        </p>
                                        <div className={`shrink-0 flex items-center gap-2 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-600`}>
                                            <Clock size={16} className="animate-pulse" />
                                            <div className="flex flex-col">
                                                <span className="text-[8px] font-black uppercase tracking-widest leading-none">Expires In</span>
                                                <span className="text-sm font-black tabular-nums leading-none mt-0.5">
                                                    {(() => {
                                                        const [wtl, setWtl] = React.useState('Calculating...');
                                                        React.useEffect(() => {
                                                            if (!listing.winner?.deadline) return;
                                                            const timer = setInterval(() => {
                                                                const diff = new Date(listing.winner.deadline) - new Date();
                                                                if (diff <= 0) {
                                                                    setWtl('Expired');
                                                                    clearInterval(timer);
                                                                } else {
                                                                    const mins = Math.floor(diff / 60000);
                                                                    const secs = Math.floor((diff % 60000) / 1000);
                                                                    setWtl(`${mins}m ${secs}s`);
                                                                }
                                                            }, 1000);
                                                            return () => clearInterval(timer);
                                                        }, [listing.winner?.deadline]);
                                                        return wtl;
                                                    })()}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <button
                                            onClick={handleConfirmWin}
                                            disabled={isConfirmingWin}
                                            className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-lg disabled:opacity-60 disabled:cursor-not-allowed disabled:scale-100 ${theme?.bgPrimary || 'bg-emerald-600'} text-white shadow-black/10`}
                                        >
                                            {isConfirmingWin ? 'Opening...' : 'Accept Win'}
                                        </button>
                                        <button
                                            onClick={handleDeclineWin}
                                            disabled={isDeclining}
                                            className="bg-white text-red-500 border border-red-100 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-red-50 transition-all disabled:opacity-60 disabled:cursor-not-allowed shadow-sm"
                                        >
                                            {isDeclining ? 'Declining...' : 'Decline'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {listing.winner.status === 'BUYER_ACCEPTED' && (
                                <div className="p-4 bg-white/50 rounded-2xl border border-slate-200/50 flex items-center gap-3">
                                    <CheckCircle2 size={18} className={theme?.textPrimary || "text-emerald-500"} />
                                    <p className="text-[11px] font-bold text-slate-600 uppercase tracking-tight">Waiting for Seller Approval</p>
                                </div>
                            )}

                            {listing.winner.status === 'AWAITING_PAYMENT' && (
                                <div className="space-y-4">
                                    <div className="p-4 bg-white/50 rounded-2xl border border-slate-200/50 flex items-center gap-3">
                                        <CheckCircle2 size={18} className={theme?.textPrimary || "text-emerald-500"} />
                                        <p className="text-[11px] font-bold text-slate-700 uppercase tracking-tight">Seller Approved! Ready for Payment</p>
                                    </div>
                                    <button
                                        onClick={handleConfirmWin}
                                        disabled={isConfirmingWin}
                                        className={`w-full ${theme?.bgPrimary || 'bg-emerald-600'} text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-lg ${theme?.bgPrimaryHover || 'hover:bg-emerald-700'} shadow-black/10`}
                                    >
                                        {isConfirmingWin ? 'Processing...' : (
                                            <span className="flex items-center justify-center gap-2">
                                                Proceed to Checkout 
                                                <span className="text-[9px] bg-[#000]/10 px-2 py-0.5 rounded-full font-bold normal-case tracking-normal border border-white/20 text-white flex items-center gap-1">
                                                    <Truck size={10} /> + Delivery & Fees
                                                </span>
                                            </span>
                                        )}
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Seller (Owner) Actions */}
                    {isOwner && listing.winner && (
                        <div className={`${theme?.isSeller ? 'bg-gradient-to-br from-slate-900 to-[#102a5c]' : (theme?.isFarmer ? 'bg-gradient-to-br from-slate-900 to-[#1d4609]' : 'bg-slate-900')} rounded-[2rem] p-8 border border-white/10 space-y-6 text-white shadow-2xl`}>
                            <div className="flex items-center gap-4">
                                <div className="size-14 bg-white/10 rounded-2xl flex items-center justify-center border border-white/10">
                                    <Users size={28} className={theme?.textPrimary || "text-emerald-500"} />
                                </div>
                                <div className="flex-1">
                                    <h3 className="text-xl font-black tracking-tight">Auction Reached End</h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Current Bidder: {listing.winner.username}</p>
                                </div>
                            </div>

                            {['PENDING', 'PENDING_BUYER_CONFIRMATION'].includes(listing.winner.status) && (
                                <div className="p-4 bg-white/5 rounded-2xl border border-white/5 flex items-center gap-3">
                                    <div className="size-2 bg-amber-500 rounded-full animate-pulse" />
                                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tight">Waiting for Winner's Confirmation</p>
                                </div>
                            )}

                            {listing.winner.status === 'BUYER_ACCEPTED' && (
                                <div className="space-y-4">
                                    <p className="text-xs text-slate-400 font-medium leading-relaxed">
                                        The winner has accepted the bid. Please approve this winner to finalize the sale.
                                    </p>
                                    <div className="grid grid-cols-2 gap-4">
                                        <button
                                            onClick={handleSellerAccept}
                                            disabled={isSellerAccepting}
                                            className={`py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:scale-[1.02] active:scale-95 transition-all shadow-lg disabled:opacity-60 disabled:cursor-not-allowed disabled:scale-100 ${theme?.bgPrimary || 'bg-emerald-600'} text-white shadow-black/10`}
                                        >
                                            {isSellerAccepting ? 'Approving...' : 'Approve Winner'}
                                        </button>
                                        <button
                                            onClick={handleSellerReject}
                                            disabled={isSellerRejecting}
                                            className="bg-white/5 text-white border border-white/10 py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
                                        >
                                            {isSellerRejecting ? 'Rejecting...' : 'Reject (Next Rank)'}
                                        </button>
                                    </div>
                                </div>
                            )}

                            {listing.winner.status === 'AWAITING_PAYMENT' && (
                                <div className="p-4 bg-white/5 rounded-2xl border border-white/5 flex items-center gap-3">
                                    <div className="size-2 bg-emerald-500 rounded-full animate-pulse" />
                                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-tight">Winner Notified - Waiting for Payment</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            )}

        </div>
    );
};

export default BiddingInterface;
