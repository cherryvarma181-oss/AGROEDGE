import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, TrendingUp, TrendingDown, Clock, ShieldCheck } from 'lucide-react';
import api from '../../services/auth';

const TrustScoreHistory = ({ isOpen, onClose }) => {
    const [history, setHistory] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (isOpen) {
            fetchHistory();
        }
    }, [isOpen]);

    const fetchHistory = async () => {
        setLoading(true);
        try {
            const res = await api.get('/credit/my-history');
            setHistory(res.data);
        } catch (error) {
            console.error("Failed to fetch trust score history", error);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    const modalContent = (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
                
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
                    <div className="flex items-center gap-3">
                        <div className="size-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-600">
                            <ShieldCheck size={20} />
                        </div>
                        <div>
                            <h3 className="text-lg font-black text-slate-900">Trust Score History</h3>
                            <p className="text-xs font-medium text-slate-500">Immutable audit log of your reputation</p>
                        </div>
                    </div>
                    <button 
                        onClick={onClose}
                        className="size-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors"
                    >
                        <X size={18} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto p-6 bg-slate-50/50">
                    {loading ? (
                        <div className="flex justify-center py-12">
                            <div className="size-8 border-4 border-slate-200 border-t-emerald-500 rounded-full animate-spin" />
                        </div>
                    ) : history.length === 0 ? (
                        <div className="text-center py-12">
                            <ShieldCheck className="mx-auto size-12 text-slate-200 mb-3" />
                            <p className="text-sm font-bold text-slate-400">No score events yet.</p>
                            <p className="text-xs text-slate-500 mt-1">Complete deliveries to build your score!</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {/* Vertical Line for Timeline */}
                            <div className="relative border-l-2 border-slate-200 ml-4 space-y-8 pb-4">
                                {history.map((log) => {
                                    const isPositive = log.points_changed > 0;
                                    const Icon = isPositive ? TrendingUp : TrendingDown;
                                    const color = isPositive ? 'text-emerald-500 bg-emerald-50' : 'text-red-500 bg-red-50';
                                    const borderColor = isPositive ? 'border-emerald-200' : 'border-red-200';

                                    return (
                                        <div key={log.id} className="relative pl-6">
                                            {/* Timeline Node */}
                                            <div className={`absolute -left-[11px] top-1 size-5 rounded-full border-2 ${color} ${borderColor} flex items-center justify-center`}>
                                                <div className={`size-2 rounded-full ${isPositive ? 'bg-emerald-500' : 'bg-red-500'}`} />
                                            </div>
                                            
                                            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm">
                                                <div className="flex items-start justify-between gap-4 mb-2">
                                                    <div>
                                                        <h4 className="text-sm font-bold text-slate-900">{log.reason}</h4>
                                                        <div className="flex items-center gap-1.5 mt-1">
                                                            <Clock size={12} className="text-slate-400" />
                                                            <span className="text-xs font-medium text-slate-500">
                                                                {new Date(log.timestamp).toLocaleString()}
                                                            </span>
                                                        </div>
                                                    </div>
                                                    <div className={`flex items-center gap-1 font-black ${isPositive ? 'text-emerald-500' : 'text-red-500'}`}>
                                                        {isPositive ? '+' : ''}{log.points_changed}
                                                    </div>
                                                </div>
                                                
                                                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-50">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Score</span>
                                                        <div className="flex items-center gap-2 text-xs font-bold">
                                                            <span className="text-slate-400 line-through">{log.old_score}</span>
                                                            <span className="text-slate-300">→</span>
                                                            <span className="text-slate-900">{log.new_score}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-slate-100 bg-white text-center">
                    <p className="text-[10px] font-medium text-slate-400">
                        Scores are calculated automatically by the Vaman Trust Engine.
                    </p>
                </div>
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default TrustScoreHistory;
