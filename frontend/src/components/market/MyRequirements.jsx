import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, X, Calendar, MapPin, Package, TrendingUp, ChevronRight, Sprout, ArrowRight, CheckCircle2 } from 'lucide-react';
import requirementService from '../../services/requirement';
import { useOptions } from '../../hooks/useOptions';

const MyRequirements = () => {
    const [requirements, setRequirements] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [formLoading, setFormLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const { options } = useOptions();

    const [formData, setFormData] = useState({
        crop_name: '',
        quantity: '',
        unit: 'Quintal',
        grade: '',
        min_price: '',
        max_price: '',
        delivery_location: '',
        required_date: ''
    });

    const fetchMyRequirements = async () => {
        try {
            const data = await requirementService.getMyRequirements();
            setRequirements(data);
        } catch (err) {
            console.error("Error fetching my requirements:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchMyRequirements();
    }, []);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormLoading(true);
        try {
            await requirementService.createRequirement(formData);
            setSuccess(true);
            setTimeout(() => {
                setShowForm(false);
                setSuccess(false);
                fetchMyRequirements();
                setFormData({
                    crop_name: '',
                    quantity: '',
                    unit: 'Quintal',
                    grade: '',
                    min_price: '',
                    max_price: '',
                    delivery_location: '',
                    required_date: ''
                });
            }, 2000);
        } catch (err) {
            alert(err.response?.data?.detail || "Failed to create requirement");
        } finally {
            setFormLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center py-24 gap-4">
                <div className="size-12 border-4 border-[#0369A1]/20 border-t-[#0369A1] rounded-full animate-spin" />
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading Your Needs...</p>
            </div>
        );
    }

    return (
        <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                    <h2 className="text-3xl font-black text-slate-900 tracking-tight">My Requirements</h2>
                    <p className="text-sm text-slate-400 font-medium mt-1">Post what you need and let farmers find you</p>
                </div>
                <button 
                    onClick={() => setShowForm(true)}
                    className="flex items-center gap-3 px-8 py-4 bg-[#0369A1] hover:bg-[#0284C7] text-white rounded-2xl font-bold shadow-xl shadow-[#0369A1]/20 hover:scale-[1.02] active:scale-95 transition-all"
                >
                    <Plus size={20} /> Post New Requirement
                </button>
            </div>

            {typeof document !== 'undefined' && createPortal(
                <AnimatePresence>
                    {showForm && (
                        <div 
                            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm overflow-y-auto"
                            onClick={() => setShowForm(false)}
                        >
                            <motion.div 
                                initial={{ opacity: 0, scale: 0.95 }}
                                animate={{ opacity: 1, scale: 1 }}
                                exit={{ opacity: 0, scale: 0.95 }}
                                className="bg-white rounded-[3rem] border-2 border-[#E0F2FE] shadow-2xl p-10 relative overflow-y-auto max-h-[90vh] w-full max-w-4xl"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <button 
                                    onClick={() => setShowForm(false)}
                                    className="absolute top-8 right-8 p-3 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all"
                                >
                                    <X size={24} />
                                </button>

                                {success ? (
                                    <div className="py-20 text-center space-y-4">
                                        <div className="size-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-6">
                                            <CheckCircle2 size={40} />
                                        </div>
                                        <h3 className="text-3xl font-black text-slate-900">Requirement Posted!</h3>
                                        <p className="text-slate-500">Farmers will now be notified about your demand.</p>
                                    </div>
                                ) : (
                                    <form onSubmit={handleSubmit} className="space-y-8">
                                        <div className="flex items-center gap-4 mb-2">
                                            <div className="p-3 bg-[#E0F2FE] text-[#0369A1] rounded-2xl">
                                                <Sprout size={24} />
                                            </div>
                                            <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight">Post Demand Information</h3>
                                        </div>
         
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Crop Name</label>
                                                <input 
                                                    required
                                                    type="text"
                                                    placeholder="e.g. Sona Masuri Rice"
                                                    className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-900 focus:ring-2 focus:ring-[#0369A1]/20 focus:outline-none"
                                                    value={formData.crop_name}
                                                    onChange={e => setFormData({...formData, crop_name: e.target.value})}
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Quantity</label>
                                                    <input 
                                                        required
                                                        type="number"
                                                        placeholder="0.00"
                                                        className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-900 focus:ring-2 focus:ring-[#0369A1]/20 focus:outline-none"
                                                        value={formData.quantity}
                                                        onChange={e => setFormData({...formData, quantity: e.target.value})}
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Unit</label>
                                                    <select 
                                                        className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-900 focus:ring-2 focus:ring-[#0369A1]/20 focus:outline-none appearance-none"
                                                        value={formData.unit}
                                                        onChange={e => setFormData({...formData, unit: e.target.value})}
                                                    >
                                                        {options?.units?.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}
                                                    </select>
                                                </div>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Preferred Grade (Optional)</label>
                                                <input 
                                                    type="text"
                                                    placeholder="e.g. Grade A, FAQ"
                                                    className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-900 focus:ring-2 focus:ring-[#0369A1]/20 focus:outline-none"
                                                    value={formData.grade}
                                                    onChange={e => setFormData({...formData, grade: e.target.value})}
                                                />
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Required By Date</label>
                                                <input 
                                                    required
                                                    type="date"
                                                    className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-900 focus:ring-2 focus:ring-[#0369A1]/20 focus:outline-none"
                                                    value={formData.required_date}
                                                    onChange={e => setFormData({...formData, required_date: e.target.value})}
                                                />
                                            </div>
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Min Price / Unit</label>
                                                    <input 
                                                        type="number"
                                                        placeholder="₹"
                                                        className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-900 focus:ring-2 focus:ring-[#0369A1]/20 focus:outline-none"
                                                        value={formData.min_price}
                                                        onChange={e => setFormData({...formData, min_price: e.target.value})}
                                                    />
                                                </div>
                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Max Price / Unit</label>
                                                    <input 
                                                        type="number"
                                                        placeholder="₹"
                                                        className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-900 focus:ring-2 focus:ring-[#0369A1]/20 focus:outline-none"
                                                        value={formData.max_price}
                                                        onChange={e => setFormData({...formData, max_price: e.target.value})}
                                                    />
                                                </div>
                                            </div>
                                            <div className="space-y-2">
                                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] ml-2">Delivery Location</label>
                                                <input 
                                                    required
                                                    type="text"
                                                    placeholder="City, District, State"
                                                    className="w-full px-6 py-4 rounded-2xl bg-slate-50 border border-slate-100 font-bold text-slate-900 focus:ring-2 focus:ring-[#0369A1]/20 focus:outline-none"
                                                    value={formData.delivery_location}
                                                    onChange={e => setFormData({...formData, delivery_location: e.target.value})}
                                                />
                                            </div>
                                        </div>
         
                                        <div className="flex justify-end pt-4">
                                            <button 
                                                disabled={formLoading}
                                                type="submit"
                                                className="px-12 py-5 bg-[#0369A1] hover:bg-[#0284C7] text-white rounded-[2rem] font-black uppercase tracking-widest shadow-2xl shadow-[#0369A1]/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 flex items-center gap-3"
                                            >
                                                {formLoading ? 'Broadcasting Demand...' : 'Broadcast Requirement'} <ArrowRight size={20} />
                                            </button>
                                        </div>
                                    </form>
                                )}
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>,
                document.body
            )}

            {requirements.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 gap-4 text-center bg-white rounded-[3rem] border border-slate-100 shadow-xl shadow-slate-900/5 transition-all">
                    <div className="size-20 bg-[#E0F2FE] rounded-3xl flex items-center justify-center text-[#0369A1]/60">
                        <Package size={36} />
                    </div>
                    <h3 className="text-xl font-bold text-slate-600">No Requirements Posted</h3>
                    <p className="text-sm text-slate-400 font-medium max-w-xs">Post your crop needs to connect with farmers across the platform.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {requirements.map((req, idx) => (
                        <motion.div
                            key={req.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className="bg-white rounded-[35px] border border-slate-100 shadow-sm hover:shadow-xl hover:border-[#0369A1]/30 transition-all p-8 flex flex-col justify-between h-[235px] group"
                        >
                            <div className="flex justify-between items-start">
                                <div className="flex items-center gap-4 min-w-0">
                                    <div className="size-14 bg-[#E0F2FE] rounded-2xl flex items-center justify-center text-[#0369A1] group-hover:scale-110 transition-transform shrink-0">
                                        <Sprout size={28} />
                                    </div>
                                    <div className="min-w-0">
                                        <h3 className="text-xl font-black text-slate-900 tracking-tight truncate" title={req.crop_name}>{req.crop_name}</h3>
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <span className="px-2 py-0.5 bg-[#E0F2FE] rounded text-[9px] font-black text-[#0369A1] uppercase tracking-widest">{req.status}</span>
                                            <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5 whitespace-nowrap">
                                                <Calendar size={12} className="text-slate-400" />
                                                By {new Date(req.required_date).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest leading-none mb-1.5">Quantity</p>
                                    <p className="text-2xl font-black text-slate-900 leading-none">{req.quantity} <span className="text-sm text-slate-500 font-bold">{req.unit}</span></p>
                                </div>
                            </div>
 
                            <div className="grid grid-cols-2 gap-4 py-4 border-y border-slate-200">
                                <div>
                                    <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Price Target</p>
                                    <p className="text-base font-black text-[#0369A1] truncate">₹{req.min_price} - ₹{req.max_price}</p>
                                </div>
                                <div>
                                    <p className="text-[11px] font-black text-slate-500 uppercase tracking-widest mb-1.5">Location</p>
                                    <div className="flex items-start gap-2 min-w-0">
                                        <MapPin size={18} className="text-[#0369A1] shrink-0 mt-0.5" />
                                        <p className="text-base font-black text-slate-700 leading-tight line-clamp-2" title={req.delivery_location}>
                                            {req.delivery_location}
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}
        </div>
    );
};

export default MyRequirements;
