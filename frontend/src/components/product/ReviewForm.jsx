import React, { useState } from 'react';
import { Star, Send, CheckCircle2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import marketService from '../../services/market';

const ReviewForm = ({ orderId, transporterId, title, description, onReviewSubmitted, theme }) => {
    const [rating, setRating] = useState(0);
    const [hover, setHover] = useState(0);
    const [reviewText, setReviewText] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const [error, setError] = useState(null);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (rating === 0) {
            setError("Please select a star rating");
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            await marketService.submitOrderReview(orderId, {
                rating,
                review_text: reviewText,
                transporter_id: transporterId || null
            });
            setIsSubmitted(true);
            if (onReviewSubmitted) {
                setTimeout(() => onReviewSubmitted(), 2000);
            }
        } catch (err) {
            setError(err.response?.data?.detail || "Failed to submit review");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isSubmitted) {
        return (
            <motion.div 
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-emerald-50 border border-emerald-100 p-8 rounded-[2rem] text-center space-y-4"
            >
                <div className="size-16 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                    <CheckCircle2 size={32} />
                </div>
                <h3 className="text-xl font-black text-slate-900">Thank You!</h3>
                <p className="text-slate-600 font-medium tracking-tight">Your feedback helps build a trusted marketplace for everyone.</p>
            </motion.div>
        );
    }

    return (
        <div className="bg-white border border-[#EAECE6] p-8 rounded-[2rem] shadow-sm space-y-6">
            <div className="flex items-center gap-3">
                <div className={`p-2.5 ${theme?.bgLight || 'bg-emerald-50'} ${theme?.textPrimary || 'text-emerald-600'} rounded-xl border ${theme?.borderLight || 'border-emerald-100'}`}>
                    <Star size={20} className="fill-current" />
                </div>
                <div>
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">{title || "Rate Your Experience"}</h3>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">{description || "Share how it went"}</p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="flex flex-col items-center gap-4 py-4">
                    <div className="flex gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                            <button
                                key={star}
                                type="button"
                                className="focus:outline-none transition-transform active:scale-95"
                                onClick={() => setRating(star)}
                                onMouseEnter={() => setHover(star)}
                                onMouseLeave={() => setHover(0)}
                            >
                                <Star
                                    size={40}
                                    className={`transition-all ${star <= (hover || rating) ? 'fill-amber-400 text-amber-400 drop-shadow-md' : 'text-slate-200'}`}
                                    strokeWidth={star <= (hover || rating) ? 2.5 : 2}
                                />
                            </button>
                        ))}
                    </div>
                    {rating > 0 && (
                        <motion.span 
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="text-sm font-black text-amber-500 uppercase tracking-widest"
                        >
                            {rating === 1 && "Poor"}
                            {rating === 2 && "Fair"}
                            {rating === 3 && "Good"}
                            {rating === 4 && "Excellent"}
                            {rating === 5 && "Outstanding!"}
                        </motion.span>
                    )}
                </div>

                <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest ml-1">Write a Review (Optional)</label>
                    <textarea
                        rows="3"
                        className="w-full p-5 bg-slate-50 border-none rounded-2xl font-bold text-slate-700 focus:ring-4 focus:ring-primary/10 transition-all resize-none"
                        placeholder="What went well? Any areas for improvement?"
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                    />
                </div>

                {error && (
                    <motion.p 
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="text-xs font-bold text-red-500 text-center bg-red-50 py-3 rounded-xl border border-red-100"
                    >
                        {error}
                    </motion.p>
                )}

                <button
                    type="submit"
                    disabled={isSubmitting || rating === 0}
                    className={`w-full py-4 ${theme?.bgPrimary || 'bg-slate-950'} ${theme?.bgPrimaryHover || 'hover:opacity-90'} text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg transition-all disabled:opacity-50`}
                >
                    {isSubmitting ? (
                        <div className="size-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                    ) : (
                        <>Submit Feedback <Send size={14} /></>
                    )}
                </button>
            </form>
        </div>
    );
};

export default ReviewForm;
