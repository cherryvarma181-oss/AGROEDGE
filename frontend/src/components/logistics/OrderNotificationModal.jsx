import React, { useState, useEffect } from 'react';
import { X, Truck, Timer, MapPin, Check, XCircle } from 'lucide-react';
import { createPortal } from 'react-dom';

const OrderNotificationModal = ({ isOpen, onClose, job, onAccept, onReject, loading }) => {
  const [timeLeft, setTimeLeft] = useState(30);

  useEffect(() => {
    if (!isOpen || !job) return;
    
    // Calculate initial time left based on stage_expires_at
    const calculateInitialTime = () => {
        if (job.stage_expires_at) {
            const diff = Math.floor((new Date(job.stage_expires_at) - new Date()) / 1000);
            return Math.max(0, diff);
        }
        return 30; // Default
    };

    setTimeLeft(calculateInitialTime());
    
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          // If we haven't accepted yet, close automatically
          if (!loading) onClose(); 
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isOpen, job, onClose, loading]);

  if (!isOpen || !job) return null;

  const isBroadcast = job.dispatch_stage === 'BROADCAST';

  const modalContent = (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="bg-white w-full max-w-lg rounded-[2.5rem] border-2 border-black shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
        <div className="relative p-8">
          <button 
            onClick={onClose}
            className="absolute top-6 right-6 p-2 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>

          <div className="flex items-center gap-4 mb-8">
            <div className={`p-4 rounded-3xl ${isBroadcast ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'}`}>
              <Truck size={32} />
            </div>
            <div>
              <h2 className="text-2xl font-black uppercase tracking-tight">
                {isBroadcast ? 'Job Broadcast' : 'New Priority Job'}
              </h2>
              <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">
                {isBroadcast ? 'First to accept wins!' : 'Exclusive invitation for you'}
              </p>
            </div>
          </div>

          <div className="space-y-6 mb-8">
            <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                <div className="flex justify-between items-start mb-4">
                    <div>
                        <h3 className="font-black text-lg text-slate-900">{job.order_details?.product_name || 'Agri Cargo'}</h3>
                        <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">
                            Weight: {job.order_details?.quantity || 'N/A'} kg
                        </p>
                    </div>
                    <div className="text-right">
                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Payout</p>
                        <p className="font-black text-xl text-emerald-600">₹{job.estimated_price || '---'}</p>
                    </div>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-200">
                   <div className="flex gap-3">
                        <MapPin size={16} className="text-rose-500 shrink-0" />
                        <div>
                            <p className="text-[10px] font-black uppercase text-slate-400">Pickup</p>
                            <p className="text-sm font-bold text-slate-700">{job.order_details?.seller_name || 'Farmer Location'}</p>
                        </div>
                   </div>
                   <div className="flex gap-3">
                        <MapPin size={16} className="text-emerald-500 shrink-0" />
                        <div>
                            <p className="text-[10px] font-black uppercase text-slate-400">Drop</p>
                            <p className="text-sm font-bold text-slate-700">{job.order_details?.buyer_name || 'Buyer Location'}</p>
                        </div>
                   </div>
                </div>
            </div>

            {!isBroadcast && (
                <div className="flex items-center justify-between px-6 py-4 bg-black text-white rounded-2xl">
                    <div className="flex items-center gap-3">
                        <Timer size={18} className="text-emerald-400" />
                        <span className="text-xs font-bold uppercase tracking-widest">Decision Time Remaining</span>
                    </div>
                    <span className="text-xl font-black text-emerald-400">{timeLeft}s</span>
                </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button 
                onClick={() => onReject(job.id)}
                disabled={loading}
                className="flex items-center justify-center gap-2 py-4 bg-white border-2 border-black text-black rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <XCircle size={16} />
                Ignore
            </button>
            <button 
                onClick={() => onAccept(job.id)}
                disabled={loading || timeLeft <= 0}
                className="flex items-center justify-center gap-2 py-4 bg-emerald-600 text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-emerald-700 shadow-lg shadow-emerald-200 transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {loading ? (
                    <div className="size-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                ) : (
                    <Check size={16} />
                )}
                {loading ? 'Processing...' : 'Accept Job'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default OrderNotificationModal;
