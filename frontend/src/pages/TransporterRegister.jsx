import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/auth';
import { 
    Truck, 
    ShieldCheck, 
    ChevronRight, 
    FileText, 
    Upload, 
    Info, 
    AlertCircle,
    CheckCircle2,
    ChevronDown
} from 'lucide-react';
import { useOptions } from '../hooks/useOptions';

const TransporterRegister = () => {
    const navigate = useNavigate();
    const { user, setUser } = useAuth();
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState({
        first_name: user?.first_name || '',
        last_name: user?.last_name || '',
        date_of_birth: user?.date_of_birth ? new Date(user.date_of_birth).toISOString().split('T')[0] : '',
        gender: user?.gender || '',
        business_name: '',
        business_type: 'OWNER',
        vehicle_type: 'OPEN',
        vehicle_number: '',
        capacity_kg: '',
        service_radius_km: 50
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const { options } = useOptions();

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const res = await api.post('/logistics/register', formData);
            // Update AuthContext
            setUser({
                ...user,
                transporter_id: res.data.id,
                role: 'transporter'
            });
            navigate('/transporter-dashboard');
        } catch (err) {
            setError(err.response?.data?.detail || "Registration failed. Try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 font-sans">
            <div className="max-w-2xl w-full bg-white rounded-[3rem] shadow-2xl p-8 md:p-12 border border-slate-100 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-12 text-black/5">
                    <Truck size={160} />
                </div>

                <div className="relative z-10">
                    <div className="mb-12">
                        <div className="inline-flex items-center gap-3 px-4 py-2 bg-emerald-50 border border-emerald-600 text-emerald-600 rounded-full text-[10px] font-black uppercase tracking-widest mb-6">
                            <ShieldCheck size={14} /> Registration
                        </div>
                        <h1 className="text-4xl font-black text-black mb-1 tracking-tighter uppercase leading-none">Register</h1>
                        <p className="text-slate-400 font-bold text-sm uppercase tracking-widest">Connect your fleet to the logistics network.</p>
                    </div>

                    {error && (
                        <div className="mb-8 p-5 bg-rose-50 border border-rose-100 text-rose-600 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center gap-4">
                            <AlertCircle size={20} /> {error}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        {step === 1 ? (
                            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1 ml-1">First Name</label>
                                        <input
                                            type="text"
                                            name="first_name"
                                            value={formData.first_name}
                                            onChange={handleChange}
                                            disabled={!!user?.first_name}
                                            className={`w-full px-8 py-3.5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black placeholder:text-slate-300 ${user?.first_name ? 'opacity-70 cursor-not-allowed' : ''}`}
                                            placeholder="Rahul"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1 ml-1">Last Name</label>
                                        <input
                                            type="text"
                                            name="last_name"
                                            value={formData.last_name}
                                            onChange={handleChange}
                                            disabled={!!user?.last_name}
                                            className={`w-full px-8 py-3.5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black placeholder:text-slate-300 ${user?.last_name ? 'opacity-70 cursor-not-allowed' : ''}`}
                                            placeholder="Kumar"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1 ml-1">Date of Birth</label>
                                        <input
                                            type="date"
                                            name="date_of_birth"
                                            value={formData.date_of_birth}
                                            onChange={handleChange}
                                            disabled={!!user?.date_of_birth}
                                            className={`w-full px-8 py-3.5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black ${user?.date_of_birth ? 'opacity-70 cursor-not-allowed' : ''}`}
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1 ml-1">Gender</label>
                                        <div className="relative">
                                            <select
                                                name="gender"
                                                value={formData.gender}
                                                onChange={handleChange}
                                                disabled={!!user?.gender}
                                                className={`w-full px-8 py-3.5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black appearance-none ${user?.gender ? 'opacity-70 cursor-not-allowed' : ''}`}
                                                required
                                            >
                                                <option value="">Select Gender</option>
                                                {options?.genders?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                            </select>
                                            <ChevronDown size={18} className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" />
                                        </div>
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 ml-1">Business Identity</label>
                                        <input
                                            type="text"
                                            name="business_name"
                                            value={formData.business_name}
                                            onChange={handleChange}
                                            className="w-full px-8 py-5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black placeholder:text-slate-300"
                                            placeholder="E.g. TITAN LOGISTICS"
                                            required
                                        />
                                    </div>
                                    {/* ... rest of the fields ... */}
                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 ml-1">Entity Type</label>
                                        <div className="relative">
                                            <select
                                                name="business_type"
                                                value={formData.business_type}
                                                onChange={handleChange}
                                                className="w-full px-8 py-5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black appearance-none"
                                            >
                                                <option value="">Select Structure</option>
                                                {options?.business_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                            </select>
                                            <ChevronDown size={18} className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 ml-1">Unit Type</label>
                                        <div className="relative">
                                            <select
                                                name="vehicle_type"
                                                value={formData.vehicle_type}
                                                onChange={handleChange}
                                                className="w-full px-8 py-5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black appearance-none"
                                            >
                                                <option value="">Select Unit</option>
                                                {options?.vehicle_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                            </select>
                                            <ChevronDown size={18} className="absolute right-8 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 ml-1">Registration #</label>
                                        <input
                                            type="text"
                                            name="vehicle_number"
                                            value={formData.vehicle_number}
                                            onChange={handleChange}
                                            className="w-full px-8 py-5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black placeholder:text-slate-300 uppercase"
                                            placeholder="TN 01 AB 1234"
                                            required
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-3 ml-1">Payload (KG)</label>
                                        <input
                                            type="number"
                                            name="capacity_kg"
                                            value={formData.capacity_kg}
                                            onChange={handleChange}
                                            className="w-full px-8 py-5 bg-slate-50 border border-slate-100 rounded-[1.5rem] focus:ring-4 focus:ring-black/5 focus:border-black transition-all outline-none font-bold text-black placeholder:text-slate-300"
                                            placeholder="5000"
                                            required
                                        />
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setStep(2)}
                                    className="w-full py-4 bg-black text-white rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] shadow-xl hover:bg-emerald-600 transition-all flex items-center justify-center gap-4 group"
                                >
                                    Next <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                </button>
                            </div>
                        ) : (
                            <div className="space-y-8 animate-in fade-in slide-in-from-right-4 duration-500">
                                <div>
                                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-6 ml-1">KYC Documentation</label>
                                    <div className="grid grid-cols-1 gap-4">
                                        {[
                                            { label: 'Driver License (Front)', icon: FileText },
                                            { label: 'Vehicle RC Book', icon: Truck },
                                            { label: 'Fleet Insurance', icon: ShieldCheck },
                                        ].map((doc, idx) => (
                                            <div key={idx} className="flex items-center justify-between p-4 bg-white border-2 border-black/5 rounded-2xl group cursor-pointer hover:border-emerald-600 transition-all">
                                                <div className="flex items-center gap-4">
                                                    <div className="size-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400 group-hover:text-emerald-600 shadow-sm">
                                                        <doc.icon size={20} />
                                                    </div>
                                                    <span className="text-[10px] font-black text-black uppercase tracking-widest">{doc.label}</span>
                                                </div>
                                                <div className="flex items-center gap-2 text-[10px] font-black text-black group-hover:text-emerald-600">
                                                    <Upload size={14} /> BROWSE
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    <p className="mt-6 flex items-center gap-2 text-[10px] font-black text-slate-300 uppercase tracking-widest leading-loose">
                                        <Info size={14} /> File upload is simulated. Admin will verify these details upon submission.
                                    </p>
                                </div>

                                <div className="flex gap-4">
                                    <button
                                        type="button"
                                        onClick={() => setStep(1)}
                                        className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-[1.5rem] font-black text-xs uppercase tracking-[0.2em] hover:bg-slate-200 transition-all"
                                    >
                                        Back
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={loading}
                                        className={`flex-[2] py-4 rounded-[1.5rem] text-white font-black text-xs uppercase tracking-[0.2em] shadow-2xl transition-all flex items-center justify-center gap-4 ${
                                            loading ? 'bg-slate-300 cursor-not-allowed' : 'bg-black hover:bg-emerald-600'
                                        }`}
                                    >
                                        {loading ? 'REGISTERING...' : (
                                            <>Register <CheckCircle2 size={18} /></>
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}
                    </form>

                    <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between">
                        <div className="flex gap-2">
                            {[1, 2].map(i => (
                                <div key={i} className={`h-1 rounded-full transition-all duration-500 ${step === i ? 'w-8 bg-emerald-600' : 'w-4 bg-slate-100'}`} />
                            ))}
                        </div>
                        <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Step {step} / 02</span>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TransporterRegister;
