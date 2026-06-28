import React from 'react';
import { motion } from 'framer-motion';
import { TrendingUp } from 'lucide-react';

const ProductGallery = ({ listing, activeMedia, setActiveMedia, getMediaUrl }) => {
    return (
        <div className="space-y-6">
            <motion.div
                layoutId="product-image"
                className="aspect-square rounded-[3rem] overflow-hidden bg-white shadow-2xl shadow-slate-200 border border-white relative group"
            >
                {activeMedia?.type === 'video' ? (
                    <video
                        src={getMediaUrl(activeMedia.url)}
                        className="w-full h-full object-cover"
                        autoPlay
                        muted
                        loop
                        controls
                    />
                ) : (
                    <img
                        src={getMediaUrl(activeMedia?.url) || 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?q=80&w=2045&auto=format&fit=crop'}
                        alt={listing.title}
                        className="w-full h-full object-cover"
                    />
                )}
            </motion.div>
            <div className="grid grid-cols-4 gap-4">
                {listing.images?.map((img, i) => (
                    <div
                        key={i}
                        onClick={() => setActiveMedia({ type: 'image', url: img })}
                        className={`aspect-square rounded-2xl bg-white border cursor-pointer hover:border-primary transition-all overflow-hidden ${activeMedia?.url === img ? 'border-primary ring-2 ring-primary/20' : 'border-slate-100'}`}
                    >
                        <img src={getMediaUrl(img)} className="w-full h-full object-cover" />
                    </div>
                ))}
                {listing.video_url && (
                    <div
                        onClick={() => setActiveMedia({ type: 'video', url: listing.video_url })}
                        className={`aspect-square rounded-2xl bg-slate-900 border cursor-pointer hover:border-primary transition-all overflow-hidden flex items-center justify-center relative ${activeMedia?.url === listing.video_url ? 'border-primary ring-2 ring-primary/20' : 'border-slate-100'}`}
                    >
                        <div className="absolute inset-0 opacity-50 bg-slate-900" />
                        <TrendingUp className="text-white relative z-10" />
                        <span className="absolute bottom-2 text-[8px] font-black text-white z-10 uppercase">Video</span>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProductGallery;
