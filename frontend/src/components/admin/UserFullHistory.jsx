import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
    ChevronLeft,
    Loader2,
    Wallet,
    Package,
    ShoppingCart,
    Star,
    Activity,
    AlertCircle,
    Gavel
} from 'lucide-react';
import adminService from '../../services/admin';

const UserFullHistory = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [history, setHistory] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const fetchHistory = async () => {
            try {
                const data = await adminService.getUserFullHistory(id);
                setHistory(data);
            } catch (err) {
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        };
        fetchHistory();
    }, [id]);

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="animate-spin text-primary" size={40} />
            </div>
        );
    }

    if (!history) {
        return (
            <div className="text-center py-20 bg-white rounded-3xl">
                <p className="text-slate-500 font-bold">Failed to load user history.</p>
            </div>
        );
    }

    const { user, listings, purchases, bids, wallet_transactions, reviews } = history;
    
    // Flatten reviews or just show received ones
    const allReviews = reviews?.received || [];

    return (
        <div className="max-w-7xl mx-auto space-y-8 pb-20">
            {/* Header */}
            <div className="flex items-center gap-4">
                <button
                    onClick={() => navigate(-1)}
                    className="p-3 bg-white border border-slate-100 rounded-2xl text-slate-500 hover:text-primary transition-all hover:shadow-lg"
                >
                    <ChevronLeft size={20} />
                </button>
                <div>
                    <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Full History</h2>
                    <p className="text-sm text-slate-500 flex items-center gap-2">
                        User ID: {user?.id} • {user?.role || 'User'}
                    </p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Wallet Transactions */}
                <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
                    <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                        <Wallet className="text-indigo-500" size={20} />
                        Wallet Transactions ({wallet_transactions?.length || 0})
                    </h3>
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                        {wallet_transactions?.length > 0 ? wallet_transactions.map((txn, i) => (
                            <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div>
                                    <p className="font-bold text-slate-700">{txn.transaction_type}</p>
                                    <p className="text-xs text-slate-400">{new Date(txn.created_at).toLocaleString()}</p>
                                </div>
                                <div className="text-right">
                                    <p className={`font-bold ${txn.transaction_type === 'CREDIT' ? 'text-emerald-500' : 'text-slate-700'}`}>
                                        {txn.transaction_type === 'CREDIT' ? '+' : '-'}₹{txn.amount}
                                    </p>
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{txn.status}</p>
                                </div>
                            </div>
                        )) : (
                            <div className="text-center py-8 text-slate-400 text-sm font-medium bg-slate-50 rounded-2xl">
                                No wallet transactions found
                            </div>
                        )}
                    </div>
                </div>

                {/* Listings */}
                <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
                    <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                        <Package className="text-emerald-500" size={20} />
                        Listings ({listings?.length || 0})
                    </h3>
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                        {listings?.length > 0 ? listings.map((listing, i) => (
                            <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div>
                                    <p className="font-bold text-slate-700">{listing.title}</p>
                                    <p className="text-xs text-slate-400">Qty: {listing.quantity} {listing.unit}</p>
                                </div>
                                <div className="text-right">
                                    <p className="font-bold text-slate-800">₹{listing.price}/unit</p>
                                    <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{listing.status}</p>
                                </div>
                            </div>
                        )) : (
                            <div className="text-center py-8 text-slate-400 text-sm font-medium bg-slate-50 rounded-2xl">
                                No listings found
                            </div>
                        )}
                    </div>
                </div>

                {/* Orders / Buy History */}
                {user?.role !== 'SELLER' && user?.role !== 'FARMER' && (
                    <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                            <ShoppingCart className="text-blue-500" size={20} />
                            Purchase History ({purchases?.length || 0})
                        </h3>
                        <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                            {purchases?.length > 0 ? purchases.map((order, i) => (
                                <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div>
                                        <p className="font-bold text-slate-700">Order #{order.id}</p>
                                        <p className="text-xs text-slate-400">{new Date(order.created_at).toLocaleString()}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-emerald-600">₹{order.total_price}</p>
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{order.status}</p>
                                    </div>
                                </div>
                            )) : (
                                <div className="text-center py-8 text-slate-400 text-sm font-medium bg-slate-50 rounded-2xl">
                                    No purchase history found
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Reviews */}
                <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
                    <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                        <Star className="text-amber-500" size={20} />
                        Reviews ({allReviews?.length || 0})
                    </h3>
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                        {allReviews?.length > 0 ? allReviews.map((review, i) => (
                            <div key={i} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 space-y-2">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-1 text-amber-500">
                                        {Array.from({ length: 5 }).map((_, idx) => (
                                            <Star key={idx} size={14} fill={idx < review.rating ? 'currentColor' : 'none'} />
                                        ))}
                                    </div>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                        By {review.reviewer_id}
                                    </p>
                                </div>
                                <p className="text-sm text-slate-600 leading-relaxed">"{review.comment}"</p>
                            </div>
                        )) : (
                            <div className="text-center py-8 text-slate-400 text-sm font-medium bg-slate-50 rounded-2xl">
                                No reviews found
                            </div>
                        )}
                    </div>
                </div>
                
                {/* Bids */}
                {user?.role !== 'SELLER' && user?.role !== 'FARMER' && (
                    <div className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm">
                        <h3 className="font-bold text-slate-800 mb-6 flex items-center gap-2">
                            <Gavel className="text-amber-500" size={20} />
                            Bidding History ({bids?.length || 0})
                        </h3>
                        <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2">
                            {bids?.length > 0 ? bids.map((bid, i) => (
                                <div key={i} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                    <div>
                                        <p className="font-bold text-slate-700">Listing #{bid.listing_id}</p>
                                        <p className="text-xs text-slate-400">{new Date(bid.created_at).toLocaleString()}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="font-bold text-amber-600">₹{bid.bid_amount}</p>
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">{bid.status || 'Active'}</p>
                                    </div>
                                </div>
                            )) : (
                                <div className="text-center py-8 text-slate-400 text-sm font-medium bg-slate-50 rounded-2xl">
                                    No bidding history found
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default UserFullHistory;
