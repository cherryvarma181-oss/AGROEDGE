import React, { useState, useRef, useEffect } from 'react';
import { ChevronRight, ArrowRight, Loader2 } from 'lucide-react';
import { motion, useAnimation, useMotionValue, useTransform } from 'framer-motion';
import { toast } from 'react-hot-toast';

const SlideToConfirm = ({ onConfirm, label, color = '#fc8019', disabled = false, loading = false }) => {
    const [isConfirmed, setIsConfirmed] = useState(false);
    const containerRef = useRef(null);
    const x = useMotionValue(0);
    const controls = useAnimation();

    // Calculate drag threshold
    const [threshold, setThreshold] = useState(0);
    useEffect(() => {
        const updateThreshold = () => {
            if (containerRef.current) {
                setThreshold(containerRef.current.offsetWidth - 64);
            }
        };
        
        updateThreshold();
        window.addEventListener('resize', updateThreshold);
        // Also check after a short delay to account for animations/layout shifts
        const timer = setTimeout(updateThreshold, 500);
        
        return () => {
            window.removeEventListener('resize', updateThreshold);
            clearTimeout(timer);
        };
    }, []);

    // Transform x to opacity/scale for the text
    const textOpacity = useTransform(x, [0, threshold / 2], [1, 0]);
    const bgScale = useTransform(x, [0, threshold], [1, 1.05]);

    const handleDragEnd = async (_, info) => {
        if (disabled || isConfirmed || loading) {
            controls.start({ x: 0 });
            return;
        }

        if (info.offset.x >= threshold * 0.8) {
            // Success
            setIsConfirmed(true);
            await controls.start({ x: threshold, transition: { type: 'spring', stiffness: 500, damping: 30 } });
            if (navigator.vibrate) navigator.vibrate(50);
            await onConfirm();
            // Reset state if component stays mounted
            setTimeout(() => {
                setIsConfirmed(false);
                controls.set({ x: 0 });
            }, 1000);
        } else {
            // Fail
            controls.start({ x: 0 });
        }
    };

    return (
        <div 
            ref={containerRef}
            className={`relative h-16 w-full rounded-2xl overflow-hidden transition-all duration-300 ${disabled ? 'opacity-40 grayscale' : 'opacity-100'}`}
            style={{ background: 'rgba(255, 255, 255, 0.5)', backdropFilter: 'blur(10px)', border: '1px solid rgba(0, 0, 0, 0.05)' }}
        >
            {/* Background progress */}
            <motion.div 
                style={{ 
                    position: 'absolute', left: 0, top: 0, bottom: 0, width: x, 
                    background: color, opacity: 0.1 
                }} 
            />

            {/* Hint text */}
            <motion.div 
                style={{ opacity: textOpacity }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">
                    {loading ? 'Processing...' : label}
                </span>
            </motion.div>

            {/* Draggable button */}
            <motion.div
                drag="x"
                dragDirectionLock
                dragMomentum={false}
                dragConstraints={{ left: 0, right: threshold }}
                dragElastic={0.1}
                onDragEnd={handleDragEnd}
                onClick={() => {
                    if (!disabled && !isConfirmed && !loading) {
                        controls.start({ x: [0, 20, 0], transition: { duration: 0.3 } });
                        toast('Slide to confirm', { icon: '👉', style: { borderRadius: '1rem', background: '#333', color: '#fff', fontSize: '10px', fontWeight: 'bold' } });
                    }
                }}
                animate={controls}
                style={{ x }}
                className="absolute left-1 top-1 bottom-1 w-14 bg-white rounded-[14px] shadow-lg flex items-center justify-center cursor-grab active:cursor-grabbing z-10 border border-slate-100"
            >
                {loading ? (
                    <Loader2 size={20} className="animate-spin text-slate-400" />
                ) : isConfirmed ? (
                    <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}>
                        <ArrowRight size={22} style={{ color }} />
                    </motion.div>
                ) : (
                    <ChevronRight size={22} style={{ color }} />
                )}
            </motion.div>

            {/* Track indicator */}
            <div className="absolute right-6 inset-y-0 flex items-center gap-1 opacity-20 pointer-events-none">
                <ChevronRight size={14} className="text-slate-400" />
                <ChevronRight size={14} className="text-slate-400" />
                <ChevronRight size={14} className="text-slate-400" />
            </div>
        </div>
    );
};

export default SlideToConfirm;
