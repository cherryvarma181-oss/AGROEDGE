import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Star, User, Calendar, MessageSquare, ShieldCheck, Quote } from 'lucide-react';
import marketService from '../../services/market';


const ReviewList = ({ userId, type = 'received', emptyMessage = "No reviews yet.", hideStatsHeader = false, theme = 'green' }) => {
    const [reviews, setReviews] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [skip, setSkip] = useState(0);
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const limit = 50;

    const fetchReviews = async (currentSkip = 0) => {
        try {
            if (currentSkip === 0) setLoading(true);
            else setLoadingMore(true);

            let data;
            if (type === 'received') {
                data = userId 
                    ? await marketService.getUserReviews(userId, currentSkip, limit)
                    : await marketService.getMyReceivedReviews(currentSkip, limit);
            } else {
                data = await marketService.getMyGivenReviews(currentSkip, limit);
            }
            
            if (currentSkip === 0) {
                setReviews(data);
            } else {
                setReviews(prev => [...prev, ...data]);
            }
            
            setHasMore(data.length === limit);
        } catch (err) {
            console.error("Failed to fetch reviews:", err);
            setError("Could not load reviews.");
        } finally {
            setLoading(false);
            setLoadingMore(false);
        }
    };

    useEffect(() => {
        setSkip(0);
        fetchReviews(0);
    }, [userId, type]);

    const handleLoadMore = () => {
        const nextSkip = skip + limit;
        setSkip(nextSkip);
        fetchReviews(nextSkip);
    };

    const displayReviews = reviews || [];

    const getInitials = (name) => {
        if (!name) return 'U';
        const parts = name.trim().split(' ');
        if (parts.length >= 2) {
            return (parts[0][0] + parts[1][0]).toUpperCase();
        }
        return name.slice(0, 2).toUpperCase();
    };

    const formatTimeAgo = (dateStr) => {
        try {
            const date = new Date(dateStr);
            const now = new Date();
            const diffMs = now - date;
            const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
            
            if (diffDays <= 0) {
                const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                if (diffHours <= 0) return 'Just now';
                return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
            }
            if (diffDays === 1) return 'Yesterday';
            if (diffDays < 7) return `${diffDays} days ago`;
            
            const diffWeeks = Math.floor(diffDays / 7);
            if (diffWeeks < 4) return `${diffWeeks} week${diffWeeks > 1 ? 's' : ''} ago`;
            
            const diffMonths = Math.floor(diffDays / 30);
            if (diffMonths < 12) return `${diffMonths} month${diffMonths > 1 ? 's' : ''} ago`;
            
            return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
        } catch (e) {
            return 'Recently';
        }
    };

    if (loading) {
        return (
            <div className="space-y-4">
                {[1, 2, 3].map(i => (
                    <div key={i} className="h-32 bg-slate-100 rounded-3xl animate-pulse" />
                ))}
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-red-50 border border-red-100 p-6 rounded-3xl text-center">
                <p className="text-red-600 font-bold">{error}</p>
            </div>
        );
    }

    if (displayReviews.length === 0) {
        return (
            <div className="bg-white border border-dashed border-slate-200 p-12 rounded-[2.5rem] text-center space-y-4">
                <div className="size-16 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mx-auto">
                    <MessageSquare size={32} />
                </div>
                <p className="text-slate-400 font-bold tracking-tight">{emptyMessage}</p>
            </div>
        );
    }

    const averageRating = (displayReviews.reduce((acc, r) => acc + r.rating, 0) / displayReviews.length).toFixed(1);

    const isBlue = theme === 'blue';
    const headerBg = isBlue ? 'bg-[#eaeffa] text-[#153f86] border-[#b3c8ee]' : 'bg-blue-50 text-blue-950 border border-blue-100';
    const headerTitle = isBlue ? 'text-[#153f86]' : 'text-blue-900';
    const headerLabel = isBlue ? 'text-[#153f86]/80' : 'text-blue-600/80';
    const headerDivider = isBlue ? 'bg-[#b3c8ee]' : 'bg-blue-200';
    const bigStarContainer = 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20';

    return (
        <div className="space-y-6">
            {/* Stats Header (conditional) */}
            {!hideStatsHeader && (
                <div className={`flex flex-col md:flex-row items-center justify-between gap-6 p-8 rounded-[2.5rem] shadow-lg border ${headerBg}`}>
                    <div className="flex items-center gap-6">
                        <div className={`size-20 rounded-3xl flex items-center justify-center ${bigStarContainer}`}>
                            <Star size={40} fill="currentColor" />
                        </div>
                        <div>
                            <h2 className={`text-4xl font-black tracking-tighter leading-none ${headerTitle}`}>{averageRating}</h2>
                            <p className={`text-[10px] font-black uppercase tracking-[0.2em] mt-2 ${isBlue ? 'text-[#153f86]/85' : 'text-blue-650'}`}>Overall Rating</p>
                        </div>
                    </div>
                    <div className={`h-px w-full md:h-12 md:w-px ${headerDivider}`} />
                    <div className="text-center md:text-left transition-transform hover:scale-105 duration-300">
                        <h3 className={`text-2xl font-black tracking-tight ${headerTitle}`}>{displayReviews.length} Trust Points</h3>
                        <p className={`text-xs font-bold uppercase tracking-widest mt-1 ${headerLabel}`}>Verified Community Reviews</p>
                    </div>
                </div>
            )}

            {/* list */}
            <div className="grid grid-cols-1 gap-4">
                <AnimatePresence mode='popLayout'>
                    {displayReviews.map((review, idx) => {
                        const name = type === 'received' ? review.reviewer_name : review.reviewee_name;
                        return (
                            <motion.div
                                key={review.id}
                                initial={{ opacity: 0, y: 15 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05 }}
                                className={`bg-white rounded-3xl border border-slate-200/70 p-6 md:p-7 shadow-sm transition-all ${
                                    theme === 'blue' ? 'hover:border-[#b3c8ee]/60' : 'hover:border-[#256308]/20'
                                }`}
                            >
                                <div className="flex gap-5 items-start">
                                    {/* Initials Avatar */}
                                    <div className={`size-12 rounded-full flex items-center justify-center shrink-0 font-bold text-sm select-none ${
                                        theme === 'blue' ? 'bg-[#eaeffa] text-[#153f86]' : 'bg-[#EFF8E0] text-[#256308]'
                                    }`}>
                                        {getInitials(name)}
                                    </div>
                                    
                                    {/* Content Area */}
                                    <div className="flex-1 min-w-0 space-y-1">
                                        <div className="flex items-center justify-between gap-4">
                                            <h4 className="text-base font-black text-[#172216] truncate">
                                                {name}
                                            </h4>
                                            <span className="text-xs text-slate-400 font-bold shrink-0">
                                                {formatTimeAgo(review.created_at)}
                                            </span>
                                        </div>
                                        
                                        {/* Rating Stars (always green) */}
                                        <div className="flex items-center gap-0.5 text-emerald-600">
                                            {[...Array(5)].map((_, i) => (
                                                <Star 
                                                    key={i} 
                                                    size={14} 
                                                    fill={i < review.rating ? "currentColor" : "none"} 
                                                    className={i < review.rating ? "text-emerald-600" : "text-slate-200"} 
                                                />
                                            ))}
                                        </div>
                                        
                                        {/* Comment text */}
                                        <p className="text-[13px] text-slate-600 leading-relaxed pt-1.5 font-medium">
                                            "{review.review_text || "No written feedback provided, but positive rating given."}"
                                        </p>
                                    </div>
                                </div>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>

            {/* Load More Button */}
            {hasMore && reviews.length > 0 && (
                <div className="flex justify-center pt-5">
                    <button 
                        type="button"
                        onClick={handleLoadMore}
                        disabled={loadingMore}
                        className={`px-6 py-3 bg-white border-2 font-bold rounded-xl text-xs uppercase tracking-widest transition-all flex items-center gap-2 ${
                            theme === 'blue'
                            ? 'border-[#153f86] text-[#153f86] hover:bg-[#153f86]/5'
                            : 'border-[#256308] text-[#256308] hover:bg-[#256308]/5'
                        } ${loadingMore ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                        {loadingMore ? (
                            <><span className="size-4 border-2 border-current border-t-transparent rounded-full animate-spin" /> Loading...</>
                        ) : (
                            'Load Previous Reviews'
                        )}
                    </button>
                </div>
            )}
        </div>
    );
};

export default ReviewList;
