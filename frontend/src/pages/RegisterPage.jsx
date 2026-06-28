import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/auth';
import { Sprout, CheckCircle, X, LogIn, UserPlus, ShieldCheck, Mail, Phone, Lock, User, ShoppingBag, Tractor, Truck, Eye, EyeOff, Send } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import SEO from '../components/common/SEO';
import PhoneInput from '../components/common/PhoneInput';
import { useAuth } from '../context/AuthContext';
import { useOptions } from '../hooks/useOptions';

const RegisterPage = () => {
    const [step, setStep] = useState(1); // 1: Mobile/Role, 2: OTP, 3: Details
    const [formData, setFormData] = useState({
        username: '',
        email: '',
        password: '',
        mobile: '+91',
        role: 'farmer'
    });
    const [otp, setOtp] = useState('');
    const [debugOtp, setDebugOtp] = useState('');
    const [userExists, setUserExists] = useState(false);
    const [existingRoles, setExistingRoles] = useState([]);
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const { accessToken, user } = useAuth();
    const navigate = useNavigate();
    const { options } = useOptions();

    const fallbackRoles = [
        { value: 'farmer', icon: '🚜', label: 'Farmer' },
        { value: 'seller', icon: '🏪', label: 'Seller' },
        { value: 'buyer', icon: '🛍️', label: 'Buyer' },
        { value: 'transporter', icon: '🚛', label: 'Transport' }
    ];

    const availableRoles = options?.roles || fallbackRoles;

    const roleBgImages = {
        farmer: '/loginUI/farmer.webp',
        seller: '/loginUI/seller.jpg',
        buyer: '/loginUI/buyer.webp',
        transporter: '/loginUI/transporter.webp'
    };

    const roleBgPositions = {
        farmer: 'top',
        seller: 'center',
        buyer: 'center',
        transporter: 'center'
    };

    const roleColors = {
        farmer: {
            primary: '#2E760D',
            text: 'text-[#2E760D]',
            bg: 'bg-[#2E760D]',
            hoverBg: 'hover:bg-[#256308]',
            shadow: 'shadow-[#2E760D]/20',
            ring: 'focus:ring-[#2E760D]/20',
            borderFocus: 'focus:border-[#2E760D]',
            borderActive: 'border-[#2E760D]',
            bgLight: 'bg-[#EFF5E9]',
            textAccent: 'text-[#2E760D]',
            textAccentGlass: 'text-emerald-400 hover:text-emerald-300'
        },
        seller: {
            primary: '#153f86',
            text: 'text-[#153f86]',
            bg: 'bg-[#153f86]',
            hoverBg: 'hover:bg-[#11326c]',
            shadow: 'shadow-[#153f86]/20',
            ring: 'focus:ring-[#153f86]/20',
            borderFocus: 'focus:border-[#153f86]',
            borderActive: 'border-[#153f86]',
            bgLight: 'bg-[#dce6f7]/40',
            textAccent: 'text-[#153f86]',
            textAccentGlass: 'text-blue-400 hover:text-blue-300'
        },
        buyer: {
            primary: '#0369A1',
            text: 'text-[#0369A1]',
            bg: 'bg-[#0369A1]',
            hoverBg: 'hover:bg-[#0284C7]',
            shadow: 'shadow-[#0369A1]/20',
            ring: 'focus:ring-[#0369A1]/20',
            borderFocus: 'focus:border-[#0369A1]',
            borderActive: 'border-[#0369A1]',
            bgLight: 'bg-[#E0F2FE]/40',
            textAccent: 'text-[#0369A1]',
            textAccentGlass: 'text-sky-400 hover:text-sky-300'
        },
        transporter: {
            primary: '#E05C1A',
            text: 'text-[#E05C1A]',
            bg: 'bg-[#E05C1A]',
            hoverBg: 'hover:bg-[#C94D12]',
            shadow: 'shadow-[#E05C1A]/20',
            ring: 'focus:ring-[#E05C1A]/20',
            borderFocus: 'focus:border-[#E05C1A]',
            borderActive: 'border-[#E05C1A]',
            bgLight: 'bg-[#FFF1EE]/60',
            textAccent: 'text-[#E05C1A]',
            textAccentGlass: 'text-orange-400 hover:text-orange-300'
        }
    };

    const currentColors = roleColors[formData.role] || roleColors.farmer;

    // If already logged in, skip to dashboard
    useEffect(() => {
        if (accessToken && user) {
            const role = user.role?.toLowerCase().trim();
            const target =
                role === 'admin' ? '/admin/dashboard' :
                    role === 'seller' ? '/seller-dashboard' :
                        role === 'buyer' ? '/buyer-dashboard' :
                            role === 'transporter' ? '/transporter-dashboard' :
                                '/farmer-dashboard';
            navigate(target, { replace: true });
        }
    }, [accessToken, user, navigate]);

    const handleInputChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSendOtp = async (e) => {
        if (e) e.preventDefault();
        const mobile = formData.mobile.trim();
        if (!mobile || mobile.length < 10) {
            setError('Please enter a valid mobile number.');
            return;
        }

        setLoading(true);
        setError('');
        try {
            const res = await authService.registerSendOtp(mobile);
            setMessage('Verification code sent to your mobile.');
            if (res.data && res.data.otp) {
                setDebugOtp(res.data.otp);
            } else {
                setDebugOtp('');
            }
            setStep(2);
        } catch (err) {
            setError(err.response?.data?.detail || 'Failed to send OTP.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOtp = async (e) => {
        if (e) e.preventDefault();
        if (!otp || otp.length < 4) {
            setError('Please enter a valid OTP.');
            return;
        }

        setLoading(true);
        setError('');
        try {
            const res = await authService.registerVerifyOtp(formData.mobile, otp);
            setUserExists(res.data.exists);
            setExistingRoles(res.data.roles || []);

            if (res.data.exists) {
                // Pre-fill if exists
                setFormData(prev => ({
                    ...prev,
                    username: res.data.username || '',
                    email: res.data.email || '',
                    password: 'EXISTING_USER_BEYOND_PASSWORD'
                }));
            }

            setMessage('Mobile verified! Proceed to the next step.');
            setDebugOtp('');
            setStep(3);
        } catch (err) {
            setError(err.response?.data?.detail || 'Invalid OTP.');
        } finally {
            setLoading(false);
        }
    };

    const handleRegister = async (e) => {
        if (e) e.preventDefault();
        if (loading) return;

        // Validation for existing user
        if (userExists && existingRoles.includes(formData.role)) {
            setError(`You already have the ${formData.role} role. Please sign in.`);
            return;
        }

        const trimmedData = {
            username: formData.username.trim(),
            email: formData.email.trim(),
            mobile: formData.mobile.trim(),
            password: formData.password,
            roles: [formData.role]
        };

        if (!userExists && (!trimmedData.username || !trimmedData.email || !trimmedData.password)) {
            setError('Please fill in all profile details.');
            return;
        }

        setLoading(true);
        setError('');
        setMessage('');
        try {
            const res = await authService.signup(trimmedData);
            setMessage(res.data.message || 'Success! Role added to your account.');
            setTimeout(() => navigate('/login'), 2500);
        } catch (err) {
            const detail = err.response?.data?.detail;
            let errorMessage = 'Action failed. Please try again.';
            if (typeof detail === 'string') errorMessage = detail;
            else if (Array.isArray(detail)) errorMessage = detail[0]?.msg || errorMessage;
            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen w-full relative overflow-y-auto flex items-center justify-center py-8 md:py-12 font-sans bg-slate-950">
            <SEO
                title="Create Account | Vaman Agriculture Platform"
                description="Join Vaman CropManage. Register as a Farmer, Buyer, Seller, or Transporter to buy, sell, and auction crops directly on India's premier agriculture platform."
                keywords="vaman registration, farmer signup, agriculture app register, sell crops online registration, create buyer account agriculture"
            />

            {/* ── DYNAMIC FULL-SCREEN BACKGROUND IMAGE ── */}
            <div className="fixed inset-0 w-full h-full overflow-hidden select-none z-0 bg-slate-950">
                <AnimatePresence mode="popLayout">
                    <motion.div
                        key={formData.role}
                        initial={{ opacity: 0, scale: 1.03 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.7, ease: "easeInOut" }}
                        className="absolute inset-0 w-full h-full"
                        style={{ 
                            backgroundImage: `url('${roleBgImages[formData.role] || roleBgImages.farmer}')`,
                            backgroundSize: 'cover',
                            backgroundPosition: roleBgPositions[formData.role] || 'center',
                            backgroundRepeat: 'no-repeat'
                        }}
                    />
                </AnimatePresence>
                {/* Subtle dark overlay for premium depth and readability */}
                <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[1px] transition-all duration-300" />
            </div>

            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="w-full max-w-[500px] relative z-10 m-4 register-card-container"
            >
                <style>{`
                    /* Dynamic focus and hover styles inside register card */
                    .register-card-container input:focus, 
                    .register-card-container select:focus {
                        border-color: ${currentColors.primary} !important;
                        box-shadow: 0 0 0 2px ${currentColors.primary}20 !important;
                    }
                `}</style>
                <div 
                    className="rounded-[2.5rem] p-8 md:p-10 border border-white/15 bg-white/10 backdrop-blur-2xl relative overflow-hidden transition-all duration-300 text-white"
                    style={{ 
                        boxShadow: `0 30px 60px -15px rgba(0,0,0,0.3), 0 0 50px -10px ${currentColors.primary}25, inset 0 1px 0 0 rgba(255,255,255,0.15)` 
                    }}
                >
                    {/* Role indicator banner inside card */}
                    <div className="absolute top-0 left-0 right-0 h-1 transition-colors duration-500" style={{ backgroundColor: currentColors.primary }} />

                    <div className="text-center mb-8">
                        <img src="/vaman-favicon.png" alt="Vaman Logo" className="h-14 w-14 rounded-2xl object-cover shadow-xl shadow-[#3B7E85]/20 mb-4 mx-auto" />
                        <h1 className="text-3xl font-black text-white tracking-tight leading-tight font-sans">Create Vaman Account</h1>
                        <p className="text-white/60 font-semibold text-xs mt-1.5 px-6 leading-relaxed">
                            {step === 1 ? 'Verify your identity to get started.' :
                                step === 2 ? 'We sent a code to your mobile.' :
                                    userExists ? 'Almost there! Just confirm your new role.' : 'Final step! Complete your profile.'}
                        </p>
                    </div>

                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                            className="mb-8 p-5 rounded-3xl bg-rose-500/15 border border-rose-500/35 flex items-start gap-4 text-rose-200 backdrop-blur-md"
                        >
                            <X size={20} className="shrink-0 mt-0.5" />
                            <div>
                                <p className="text-sm font-bold">{error}</p>
                                {error.toLowerCase().includes('already registered') && (
                                    <button onClick={() => navigate('/login')} className="text-xs font-bold text-rose-300 hover:text-rose-200 underline mt-2">
                                        Sign In instead →
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {message && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                            className="mb-8 p-5 rounded-3xl bg-emerald-500/15 border border-emerald-500/35 flex items-center gap-4 text-emerald-200 backdrop-blur-md"
                        >
                            <CheckCircle size={20} className="shrink-0" />
                            <p className="text-sm font-bold">{message}</p>
                        </motion.div>
                    )}

                    <form onSubmit={step === 1 ? handleSendOtp : step === 2 ? handleVerifyOtp : handleRegister} className="space-y-6">

                        {step === 1 && (
                            <>
                                {/* Role Selection */}
                                <div className="mb-8 p-6 bg-white/5 rounded-[2.5rem] border border-white/10">
                                    <label className="text-xs font-black text-white/50 uppercase tracking-[0.2em] mb-4 block ml-1">Account Type</label>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                        {availableRoles.map((r) => {
                                            const isSelected = formData.role === r.value;
                                            return (
                                                <button
                                                    key={r.value} type="button"
                                                    onClick={() => setFormData({ ...formData, role: r.value })}
                                                    className={`p-4 rounded-3xl border-2 transition-all duration-300 flex flex-col items-center gap-2 ${
                                                        isSelected
                                                            ? 'bg-white/15 scale-[1.02]'
                                                            : 'border-transparent hover:border-white/10 bg-white/5 opacity-60'
                                                    }`}
                                                    style={isSelected ? {
                                                        borderColor: currentColors.primary,
                                                        boxShadow: `0 15px 30px -5px ${currentColors.primary}25`
                                                    } : {}}
                                                >
                                                    <div 
                                                        className="p-3 rounded-2xl transition-colors duration-300 text-2xl filter drop-shadow-sm select-none"
                                                        style={isSelected ? {
                                                            backgroundColor: currentColors.primary,
                                                            color: '#ffffff'
                                                        } : {
                                                            backgroundColor: 'rgba(255,255,255,0.05)',
                                                            color: 'rgba(255,255,255,0.4)'
                                                        }}
                                                    >
                                                        {r.icon}
                                                    </div>
                                                    <span 
                                                        className="text-[10px] font-black uppercase tracking-tight transition-colors duration-300"
                                                        style={isSelected ? { color: '#ffffff' } : { color: 'rgba(255,255,255,0.5)' }}
                                                    >
                                                        {r.label}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-white/50 uppercase tracking-widest ml-1">Mobile Number</label>
                                    <PhoneInput
                                        value={formData.mobile}
                                        onChange={(val) => setFormData({ ...formData, mobile: val })}
                                        disabled={loading}
                                        placeholder="XXXXX XXXXX"
                                        glass={true}
                                    />
                                </div>
                            </>
                        )}

                        {step === 2 && (
                            <div className="space-y-4">
                                <div className="flex justify-between items-center px-1">
                                    <label className="text-xs font-bold text-white/50 uppercase tracking-widest">Verification Code</label>
                                    <button 
                                        type="button" 
                                        onClick={() => { setStep(1); setDebugOtp(''); }} 
                                        className={`text-xs font-bold hover:underline ${currentColors.textAccentGlass}`}
                                    >
                                        Change Mobile?
                                    </button>
                                </div>
                                <input
                                    type="text" maxLength="6" placeholder="••••••"
                                    value={otp} onChange={(e) => setOtp(e.target.value)}
                                    required autoFocus
                                    className={`w-full h-16 rounded-2xl bg-white/5 border border-white/10 text-white text-center text-2xl tracking-[0.5em] font-black focus:bg-white/10 focus:outline-none focus:ring-2 transition-all duration-300 ${currentColors.ring} ${currentColors.borderFocus}`}
                                />
                                {debugOtp && (
                                    <div className="mt-4 p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex flex-col items-center justify-center text-center animate-in fade-in duration-300 backdrop-blur-sm">
                                        <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-1">your otp</span>
                                        <span 
                                            className="text-2xl font-black tracking-[0.25em] text-amber-300 select-all cursor-pointer hover:scale-105 transition-transform" 
                                            onClick={() => setOtp(debugOtp)}
                                            title="Click to auto-fill"
                                        >
                                            {debugOtp}
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}

                        {step === 3 && (
                            <div className="space-y-6">
                                {userExists ? (
                                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                        <div 
                                            className="p-8 rounded-[2.5rem] border border-white/10 text-center transition-colors bg-white/5 duration-500"
                                        >
                                            <div 
                                                className="size-16 text-white rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg transition-colors duration-500"
                                                style={{ backgroundColor: currentColors.primary }}
                                            >
                                                <ShieldCheck size={32} />
                                            </div>
                                            <h3 className="text-xl font-bold text-white mb-2">Account Identified</h3>
                                            <p className="text-white/60 text-sm leading-relaxed">
                                                You already have an account. Choose a new role to add or switch to.
                                            </p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            {availableRoles.map((r) => {
                                                const isOwned = existingRoles.includes(r.value);
                                                const isSelected = formData.role === r.value;
                                                return (
                                                    <button
                                                        key={r.value} type="button"
                                                        onClick={() => setFormData({ ...formData, role: r.value })}
                                                        className={`p-5 rounded-[2rem] border-2 transition-all duration-300 flex flex-col items-center gap-3 relative overflow-hidden ${
                                                            isSelected
                                                                ? 'bg-white/15 scale-[1.02]'
                                                                : isOwned
                                                                    ? 'border-white/10 bg-white/5 opacity-80 cursor-default'
                                                                    : 'border-transparent hover:border-white/10 bg-white/5'
                                                        }`}
                                                        style={isSelected ? {
                                                            borderColor: currentColors.primary,
                                                            boxShadow: `0 15px 30px -5px ${currentColors.primary}25`
                                                        } : {}}
                                                    >
                                                        {isOwned && (
                                                            <div className="absolute top-2 right-2 text-emerald-400">
                                                                 <CheckCircle size={16} fill="currentColor" className="text-slate-900" />
                                                            </div>
                                                        )}
                                                        <div 
                                                            className="p-3 rounded-2xl transition-colors duration-300 text-2xl filter drop-shadow-sm select-none"
                                                            style={isSelected ? {
                                                                backgroundColor: currentColors.primary,
                                                                color: '#ffffff'
                                                            } : isOwned ? {
                                                                backgroundColor: '#D1FAE5',
                                                                color: '#059669'
                                                            } : {
                                                                backgroundColor: 'rgba(255,255,255,0.05)',
                                                                color: 'rgba(255,255,255,0.4)'
                                                            }}
                                                        >
                                                            {r.icon}
                                                        </div>
                                                        <div className="text-center">
                                                            <span 
                                                                className="text-[10px] font-black uppercase tracking-tight block transition-colors duration-300"
                                                                style={isSelected ? { color: '#ffffff' } : isOwned ? { color: '#34d399' } : { color: 'rgba(255,255,255,0.5)' }}
                                                            >
                                                                {r.label}
                                                            </span>
                                                            {isOwned && <span className="text-[8px] font-bold text-emerald-400 uppercase mt-1 block">Already Owned</span>}
                                                        </div>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-white/50 uppercase tracking-widest ml-1">Username</label>
                                            <div className="relative">
                                                <User size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-white/40" />
                                                <input
                                                    type="text" name="username" placeholder="johndoe"
                                                    value={formData.username} onChange={handleInputChange}
                                                    required className={`w-full h-16 pl-14 pr-5 rounded-2xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:bg-white/10 focus:outline-none focus:ring-2 transition-all duration-300 shadow-sm focus:shadow-md ${currentColors.ring} ${currentColors.borderFocus}`}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-white/50 uppercase tracking-widest ml-1">Email Address</label>
                                            <div className="relative">
                                                <Mail size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-white/40" />
                                                <input
                                                    type="email" name="email" placeholder="john@example.com"
                                                    value={formData.email} onChange={handleInputChange}
                                                    required className={`w-full h-16 pl-14 pr-5 rounded-2xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:bg-white/10 focus:outline-none focus:ring-2 transition-all duration-300 shadow-sm focus:shadow-md ${currentColors.ring} ${currentColors.borderFocus}`}
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-white/50 uppercase tracking-widest ml-1">Password</label>
                                            <div className="relative">
                                                <Lock size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-white/40" />
                                                <input
                                                    type={showPassword ? 'text' : 'password'}
                                                    name="password" placeholder="••••••••"
                                                    value={formData.password} onChange={handleInputChange}
                                                    required className={`w-full h-16 pl-14 pr-14 rounded-2xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:bg-white/10 focus:outline-none focus:ring-2 transition-all duration-300 shadow-sm focus:shadow-md ${currentColors.ring} ${currentColors.borderFocus}`}
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setShowPassword(!showPassword)}
                                                    className="absolute right-6 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
                                                >
                                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading || (step === 1 && formData.mobile.replace(/\D/g, '').length < 10)}
                            className={`w-full h-16 text-base font-black uppercase tracking-widest text-white rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95 disabled:opacity-50 ${currentColors.hoverBg}`}
                            style={{ backgroundColor: currentColors.primary, boxShadow: `0 10px 25px ${currentColors.primary}33` }}
                        >
                            {loading ? (
                                <div className="size-6 border-4 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : step === 1 ? (
                                <><Send size={20} /> Verify Mobile</>
                            ) : step === 2 ? (
                                <><CheckCircle size={20} /> Confirm Code</>
                            ) : (
                                <>{userExists && existingRoles.includes(formData.role) ? (
                                    <><LogIn size={20} /> Already Owned — Sign In</>
                                ) : (
                                    <><ShieldCheck size={20} /> {userExists ? `Add ${formData.role} Role` : 'Complete Registration'}</>
                                )}</>
                            )}
                        </button>

                        <div className="pt-8 border-t border-white/10 text-center">
                            <p className="text-white/60 text-sm font-bold">
                                Already have an account?{' '}
                                <button
                                    type="button"
                                    className={`font-black hover:underline underline-offset-4 transition-all ${currentColors.textAccentGlass}`}
                                    onClick={() => navigate('/login')}
                                >
                                    Sign In here
                                </button>
                            </p>
                        </div>
                    </form>
                </div>

                {/* Branding Footer */}
                <div className="mt-6 text-center">
                    <p className="text-white/40 text-[9px] font-black tracking-[0.25em] flex items-center justify-center gap-2 uppercase">
                        <img src="/vaman-favicon.png" alt="Vaman Logo" className="h-3.5 w-3.5 rounded object-cover" /> Secure Terminal by Vaman CropManage
                    </p>
                </div>
            </motion.div>
        </div>
    );
};

export default RegisterPage;
