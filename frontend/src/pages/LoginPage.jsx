import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { authService } from '../services/auth';
import { useAuth } from '../context/AuthContext';
import {
    LogIn, Send, CheckCircle, ArrowLeft, UserX, ShieldCheck,
    ChevronDown, Mail, Lock, Eye, EyeOff, Sprout, TrendingUp,
    ShoppingCart, Truck, MapPin, Activity, Award, Calendar, PhoneCall
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import SEO from '../components/common/SEO';
import PhoneInput from '../components/common/PhoneInput';
import { useOptions } from '../hooks/useOptions';

const LoginPage = () => {
    const [loginMethod, setLoginMethod] = useState('mobile'); // 'mobile' or 'email'
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [selectedRole, setSelectedRole] = useState('farmer');
    const [mobile, setMobile] = useState('+91');
    const [isMobileValid, setIsMobileValid] = useState(false);
    const [otp, setOtp] = useState('');
    const [debugOtp, setDebugOtp] = useState('');
    const [step, setStep] = useState(1); // 1: Mobile/Email input, 2: OTP
    const [error, setError] = useState('');
    const [message, setMessage] = useState('');
    const [loading, setLoading] = useState(false);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    const dropdownRef = useRef(null);
    const navigate = useNavigate();
    const location = useLocation();
    const { user, accessToken, login, logout: authLogout } = useAuth();
    const { options: rolesOptions } = useOptions('roles');

    const fallbackRoles = [
        { value: 'farmer', label: 'Farmer', icon: '🚜', desc: 'Vaman Farmer Command' },
        { value: 'seller', label: 'Seller', icon: '🏪', desc: 'Enterprise Sales Command' },
        { value: 'buyer', label: 'Buyer', icon: '🛍️', desc: 'Agri Marketplace Hub' },
        { value: 'transporter', label: 'Transporter', icon: '🚛', desc: 'Logistics & Fleets' }
    ];

    const roles = (rolesOptions && rolesOptions.length > 0) ? rolesOptions : fallbackRoles;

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

    const currentColors = roleColors[selectedRole] || roleColors.farmer;

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    useEffect(() => {
        const params = new URLSearchParams(location.search);
        if (params.get('error') === 'suspended') {
            setError('Your account has been suspended. Please contact support.');
            // remove query param without refreshing
            window.history.replaceState({}, '', '/login');
        }
    }, [location.search]);

    // If already logged in, show an informative card instead of auto-redirecting
    if (accessToken && user) {
        const userRole = user.role?.toLowerCase().trim();
        const activeRole = ['farmer', 'seller', 'buyer', 'transporter'].includes(userRole) ? userRole : 'farmer';
        const activeRoleColors = roleColors[activeRole] || roleColors.farmer;

        return (
            <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 relative overflow-hidden">
                {/* Dynamic dynamic background image */}
                <div
                    className="absolute inset-0 bg-cover bg-center select-none z-0 opacity-20"
                    style={{
                        backgroundImage: `url('${roleBgImages[activeRole] || roleBgImages.farmer}')`,
                        filter: 'brightness(0.4) blur(3px)'
                    }}
                />

                <div className="rounded-[2.5rem] p-10 md:p-14 border border-white/15 shadow-2xl relative z-10 w-full max-w-[480px] text-center bg-white/10 backdrop-blur-2xl text-white"
                    style={{
                        boxShadow: `0 30px 60px -15px rgba(0,0,0,0.3), 0 0 50px -10px ${activeRoleColors.primary}20, inset 0 1px 0 0 rgba(255,255,255,0.15)`
                    }}
                >
                    <div
                        className="inline-flex p-4 rounded-3xl shadow-xl border mb-8 text-white"
                        style={{
                            backgroundColor: activeRoleColors.primary,
                            borderColor: `${activeRoleColors.primary}20`
                        }}
                    >
                        <CheckCircle size={32} strokeWidth={2.5} />
                    </div>
                    <h1 className="text-3xl font-black text-white mb-4 tracking-tight font-sans">Already Authenticated</h1>
                    <p className="text-white/60 font-medium mb-10 leading-relaxed text-sm">
                        You are currently signed in as <span className="text-white font-black">{user.email || user.mobile_number || 'Secure User'}</span>.
                    </p>

                    <div className="space-y-4">
                        <button
                            onClick={() => {
                                const role = user.role?.toLowerCase().trim();
                                if (role === 'admin') navigate('/admin/dashboard');
                                else if (role === 'seller') navigate('/seller-dashboard');
                                else if (role === 'buyer') navigate('/buyer-dashboard');
                                else if (role === 'transporter') navigate('/transporter-dashboard');
                                else navigate('/farmer-dashboard');
                            }}
                            className="w-full h-16 rounded-2xl text-white font-black uppercase tracking-widest text-sm transition-all shadow-lg active:scale-98 flex items-center justify-center gap-2"
                            style={{
                                backgroundColor: activeRoleColors.primary,
                                boxShadow: `0 10px 25px ${activeRoleColors.primary}33`
                            }}
                        >
                            Enter Dashboard
                        </button>
                        <button
                            onClick={async () => {
                                authLogout();
                            }}
                            className="w-full py-4 text-white/50 hover:text-rose-400 font-bold text-sm transition-colors uppercase tracking-wider"
                        >
                            Logout to use another account
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    const handleSendOtp = async (e) => {
        if (e) e.preventDefault();
        if (loading) return;

        const trimmedMobile = mobile.trim();
        if (!trimmedMobile) {
            setError('Please enter a valid mobile number.');
            return;
        }

        setLoading(true);
        setError('');
        setMessage('');
        try {
            const res = await authService.sendOtp(trimmedMobile, selectedRole);
            setMessage('Verification code sent successfully.');
            if (res.data && res.data.otp) {
                setDebugOtp(res.data.otp);
            } else {
                setDebugOtp('');
            }
            setStep(2);
        } catch (err) {
            const detail = err.response?.data?.detail;
            let errorMessage = 'Failed to send OTP.';

            if (typeof detail === 'string') {
                const isNotFound =
                    err.response?.status === 404 ||
                    detail.toLowerCase().includes('not found') ||
                    detail.toLowerCase().includes('not registered') ||
                    detail.toLowerCase().includes('no user');
                errorMessage = isNotFound ? 'This mobile number is not registered.' : detail;
            } else if (Array.isArray(detail)) {
                errorMessage = detail[0]?.msg || errorMessage;
            }

            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleLogin = async (e) => {
        if (e) e.preventDefault();
        if (loading) return;

        let payload = {
            role: selectedRole
        };

        if (loginMethod === 'mobile') {
            const trimmedMobile = mobile.trim();
            const trimmedOtp = otp.trim();

            if (!trimmedOtp || trimmedOtp.length < 4) {
                setError('Please enter a valid verification code.');
                return;
            }
            payload.mobile_number = trimmedMobile;
            payload.otp = trimmedOtp;
        } else {
            const trimmedEmail = email.trim();
            const trimmedPassword = password.trim();

            if (!trimmedEmail || !trimmedPassword) {
                setError('Please enter both email and password.');
                return;
            }
            payload.email = trimmedEmail;
            payload.password = trimmedPassword;
        }

        setLoading(true);
        setError('');
        try {
            const res = await authService.login(payload);

            const activeRole = selectedRole.toLowerCase().trim();

            login(res.data.access_token, {
                user_id: res.data.user_id,
                mobile_number: res.data.mobile_number,
                email: res.data.email,
                has_profile: res.data.has_profile,
                role: activeRole,
                farmer_id: res.data.farmer_id,
                buyer_id: res.data.buyer_id
            });

            const targetDashboard =
                (activeRole === 'buyer') ? '/buyer-dashboard' :
                    (activeRole === 'seller') ? '/seller-dashboard' :
                        (activeRole === 'transporter') ? '/transporter-dashboard' :
                            '/farmer-dashboard';

            navigate(targetDashboard, { replace: true });
        } catch (err) {
            const detail = err.response?.data?.detail;
            let errorMessage = 'Invalid login credentials';

            if (typeof detail === 'string') {
                errorMessage = detail;
            } else if (Array.isArray(detail)) {
                errorMessage = detail[0]?.msg || errorMessage;
            }

            setError(errorMessage);
        } finally {
            setLoading(false);
        }
    };

    const handleMethodToggle = (method) => {
        setLoginMethod(method);
        setStep(1);
        setError('');
        setMessage('');
        setDebugOtp('');
    };

    return (
        <div className="min-h-screen w-full relative overflow-y-auto flex items-center justify-center py-8 md:py-12 font-sans bg-slate-950">
            <SEO
                title="Login | Vaman Agriculture Platform"
                description="Sign in to your Vaman account. Access the ultimate agriculture platform for farmers, buyers, sellers, and transporters to trade crops online."
                keywords="vaman login, farmer login, agriculture platform login, smart farming login, kisan app login"
            />

            {/* ── DYNAMIC FULL-SCREEN BACKGROUND IMAGE ── */}
            <div className="fixed inset-0 w-full h-full overflow-hidden select-none z-0 bg-slate-950">
                <AnimatePresence mode="popLayout">
                    <motion.div
                        key={selectedRole}
                        initial={{ opacity: 0, scale: 1.03 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.7, ease: "easeInOut" }}
                        className="absolute inset-0 w-full h-full"
                        style={{
                            backgroundImage: `url('${roleBgImages[selectedRole] || roleBgImages.farmer}')`,
                            backgroundSize: 'cover',
                            backgroundPosition: roleBgPositions[selectedRole] || 'center',
                            backgroundRepeat: 'no-repeat',
                            filter: 'brightness(0.7) blur(1px)'
                        }}
                    />
                </AnimatePresence>
                {/* Subtle dark overlay for premium depth and readability */}
                <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-[2px] transition-all duration-300" />
            </div>

            {/* ── CENTRAL PREMIUM WHITE LOGIN CARD ── */}
            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="w-full max-w-[500px] relative z-10 m-4 login-card-container"
            >
                <style>{`
                    /* Dynamic focus and hover styles inside login card */
                    .login-card-container input:focus, 
                    .login-card-container select:focus {
                        border-color: ${currentColors.primary} !important;
                        box-shadow: 0 0 0 2px ${currentColors.primary}20 !important;
                    }
                    .login-card-container button.group:hover {
                        border-color: ${currentColors.primary}80 !important;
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

                    <button
                        onClick={() => navigate('/')}
                        className="mb-6 p-2.5 text-white/60 hover:text-white transition-colors hover:bg-white/10 rounded-2xl group flex items-center gap-2 text-xs font-black uppercase tracking-wider"
                    >
                        <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" /> Back
                    </button>

                    <div className="text-center mb-8">
                        <img src="/vaman-favicon.png" alt="Vaman Logo" className="h-14 w-14 rounded-2xl object-cover shadow-xl shadow-[#3B7E85]/20 mb-4 mx-auto" />
                        <h1 className="text-3xl font-black text-white tracking-tight leading-tight font-sans">Welcome to Vaman</h1>
                        <p className="text-white/60 font-semibold text-xs mt-1.5 px-6 leading-relaxed">
                            {loginMethod === 'mobile'
                                ? (step === 1 ? 'Select your role and verify your mobile.' : 'Enter the code sent to your device.')
                                : 'Enter credentials to access secure terminal.'
                            }
                        </p>
                    </div>

                    {/* Custom Premium Role Selector Dropdown */}
                    {step === 1 && (
                        <div className="space-y-2 mb-6 relative" ref={dropdownRef}>
                            <label className="text-[10px] font-black text-white/50 uppercase tracking-widest ml-1">Select Active Workspace Role</label>

                            {/* Dropdown Trigger */}
                            <button
                                type="button"
                                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                                className={`w-full py-3.5 px-5 rounded-2xl border bg-white/5 text-left flex items-center justify-between transition-all duration-300 outline-none focus:ring-2 ${currentColors.ring} ${currentColors.borderFocus} ${isDropdownOpen ? currentColors.borderActive : 'border-white/10'}`}
                            >
                                <div className="flex items-center gap-3.5">
                                    <span className="text-3xl filter drop-shadow-[0_4px_6px_rgba(0,0,0,0.15)] select-none">
                                        {roles.find(r => r.value === selectedRole)?.icon}
                                    </span>
                                    <div>
                                        <div className="text-xs font-black uppercase tracking-wider text-white">
                                            {roles.find(r => r.value === selectedRole)?.label}
                                        </div>
                                        <div className="text-[10px] font-medium text-white/60">
                                            {roles.find(r => r.value === selectedRole)?.desc}
                                        </div>
                                    </div>
                                </div>
                                <motion.div
                                    animate={{ rotate: isDropdownOpen ? 180 : 0 }}
                                    transition={{ duration: 0.2 }}
                                    className="text-white/55"
                                >
                                    <ChevronDown size={18} />
                                </motion.div>
                            </button>

                            {/* Dropdown Menu */}
                            <AnimatePresence>
                                {isDropdownOpen && (
                                    <motion.div
                                        initial={{ opacity: 0, y: -10, scale: 0.98 }}
                                        animate={{ opacity: 1, y: 4, scale: 1 }}
                                        exit={{ opacity: 0, y: -10, scale: 0.98 }}
                                        transition={{ duration: 0.15 }}
                                        className="absolute left-0 right-0 top-full bg-slate-950/90 border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-50 p-2.5 space-y-1 backdrop-blur-2xl"
                                    >
                                        {roles.map((role) => {
                                            const isSelected = selectedRole === role.value;
                                            const roleColor = roleColors[role.value] || roleColors.farmer;
                                            return (
                                                <button
                                                    key={role.value}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedRole(role.value);
                                                        setIsDropdownOpen(false);
                                                    }}
                                                    className={`w-full p-3 rounded-xl flex items-center justify-between transition-all text-left outline-none ${isSelected
                                                        ? 'bg-white/15 text-white font-extrabold'
                                                        : 'text-white/70 hover:bg-white/10 hover:text-white'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <span className="text-2xl filter drop-shadow-[0_2px_4px_rgba(0,0,0,0.1)] select-none">{role.icon}</span>
                                                        <div>
                                                            <div className="text-xs font-black uppercase tracking-wider">{role.label}</div>
                                                            <div className="text-[9px] font-medium text-white/40">{role.desc}</div>
                                                        </div>
                                                    </div>

                                                    {isSelected && (
                                                        <div
                                                            className="w-2 h-2 rounded-full"
                                                            style={{ backgroundColor: roleColor.primary }}
                                                        />
                                                    )}
                                                </button>
                                            );
                                        })}
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    )}

                    {/* Login Method Toggle */}
                    <div className="flex p-1.5 bg-white/5 border border-white/10 rounded-2xl mb-8">
                        <button
                            type="button"
                            onClick={() => handleMethodToggle('mobile')}
                            className={`flex-1 py-3 rounded-xl text-xs font-black transition-all duration-300 uppercase tracking-wider ${loginMethod === 'mobile'
                                ? 'bg-white/15 text-white shadow-sm border border-white/10 backdrop-blur-sm'
                                : 'text-white/60 hover:text-white'
                                }`}
                        >
                            Mobile & OTP
                        </button>
                        <button
                            type="button"
                            onClick={() => handleMethodToggle('email')}
                            className={`flex-1 py-3 rounded-xl text-xs font-black transition-all duration-300 uppercase tracking-wider ${loginMethod === 'email'
                                ? 'bg-white/15 text-white shadow-sm border border-white/10 backdrop-blur-sm'
                                : 'text-white/60 hover:text-white'
                                }`}
                        >
                            Email & Password
                        </button>
                    </div>

                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
                            className="mb-6 p-4 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-start gap-3 text-rose-200 backdrop-blur-md"
                        >
                            <UserX size={18} className="shrink-0 mt-0.5 text-rose-400" />
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-bold leading-relaxed text-left">{error}</p>
                                {(error.toLowerCase().includes('not registered')) && (
                                    <button
                                        type="button"
                                        onClick={() => navigate('/register')}
                                        className="text-[10px] font-black text-rose-300 hover:text-rose-200 underline underline-offset-4 mt-1.5 block uppercase tracking-wider text-left"
                                    >
                                        Register new account →
                                    </button>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {message && step === 2 && (
                        <motion.div
                            initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}
                            className="mb-6 p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center gap-3 text-emerald-200 backdrop-blur-md"
                        >
                            <CheckCircle size={18} className="shrink-0 text-emerald-400" />
                            <p className="text-xs font-bold leading-relaxed">{message}</p>
                        </motion.div>
                    )}

                    <form onSubmit={(loginMethod === 'mobile' && step === 1) ? handleSendOtp : handleLogin} className="space-y-6">
                        {loginMethod === 'mobile' ? (
                            <div className="space-y-2.5">
                                <label className="text-[10px] font-black text-white/50 uppercase tracking-widest ml-1">Secure Mobile Connection</label>
                                <div className="relative">
                                    <PhoneInput
                                        value={mobile}
                                        onChange={setMobile}
                                        onValidityChange={setIsMobileValid}
                                        disabled={step === 2 || loading}
                                        placeholder="Enter mobile number"
                                        glass={true}
                                    />
                                    {step === 2 && (
                                        <button
                                            type="button"
                                            onClick={() => { setStep(1); setOtp(''); setDebugOtp(''); }}
                                            className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-black uppercase tracking-wider text-white/50 hover:text-white"
                                        >
                                            Edit
                                        </button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-4">
                                <div className="space-y-2.5">
                                    <label className="text-[10px] font-black text-white/50 uppercase tracking-widest ml-1">Email Coordinates</label>
                                    <div className="relative">
                                        <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/40">
                                            <Mail size={18} />
                                        </div>
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="name@example.com"
                                            disabled={loading || (loginMethod === 'mobile' && step === 1 && !isMobileValid)}
                                            required
                                            className={`w-full h-14 pl-12 pr-5 rounded-2xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:bg-white/10 focus:outline-none focus:ring-2 transition-all duration-300 shadow-sm focus:shadow-md ${currentColors.ring} ${currentColors.borderFocus}`}
                                        />
                                    </div>
                                </div>
                                <div className="space-y-2.5">
                                    <div className="flex justify-between items-center px-1">
                                        <label className="text-[10px] font-black text-white/50 uppercase tracking-widest">Access Key</label>
                                        <button type="button" className={`text-[10px] font-black uppercase tracking-wide hover:underline ${currentColors.textAccentGlass}`}>Forgot?</button>
                                    </div>
                                    <div className="relative">
                                        <div className="absolute left-5 top-1/2 -translate-y-1/2 text-white/40">
                                            <Lock size={18} />
                                        </div>
                                        <input
                                            type={showPassword ? 'text' : 'password'}
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            placeholder="••••••••"
                                            disabled={loading || (loginMethod === 'mobile' && step === 1 && !isMobileValid)}
                                            required
                                            className={`w-full h-14 pl-12 pr-12 rounded-2xl bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:bg-white/10 focus:outline-none focus:ring-2 transition-all duration-300 shadow-sm focus:shadow-md ${currentColors.ring} ${currentColors.borderFocus}`}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
                                        >
                                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

                        <AnimatePresence>
                            {loginMethod === 'mobile' && step === 2 && (
                                <motion.div
                                    initial={{ height: 0, opacity: 0 }}
                                    animate={{ height: 'auto', opacity: 1 }}
                                    className="space-y-2.5"
                                >
                                    <label className="text-[10px] font-black text-white/50 uppercase tracking-widest ml-1">One-Time Verification Code</label>
                                    <input
                                        type="text" maxLength="6" placeholder="••••••"
                                        value={otp} onChange={(e) => setOtp(e.target.value)}
                                        required autoFocus
                                        className={`w-full h-16 rounded-2xl bg-white/5 border border-white/10 text-white text-center text-2xl tracking-[0.5em] font-black focus:bg-white/10 focus:outline-none focus:ring-2 transition-all duration-300 ${currentColors.ring} ${currentColors.borderFocus}`}
                                    />
                                    {debugOtp && (
                                        <div className="mt-4 p-4 bg-amber-500/10 border border-amber-200 rounded-2xl flex flex-col items-center justify-center text-center animate-in fade-in duration-300 animate-float backdrop-blur-sm">
                                            <span className="text-[9px] font-black text-amber-400 uppercase tracking-widest mb-1">developer debug otp</span>
                                            <span
                                                className="text-2xl font-black tracking-[0.25em] text-amber-300 select-all cursor-pointer hover:scale-105 transition-transform"
                                                onClick={() => setOtp(debugOtp)}
                                                title="Click to auto-fill"
                                            >
                                                {debugOtp}
                                            </span>
                                        </div>
                                    )}
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <button
                            type="submit"
                            disabled={loading || (loginMethod === 'mobile' && step === 1 && !isMobileValid)}
                            className={`w-full h-14 text-sm font-black uppercase tracking-widest text-white rounded-2xl flex items-center justify-center gap-2 transition-all shadow-lg active:scale-95 disabled:opacity-50 ${currentColors.hoverBg}`}
                            style={{ backgroundColor: currentColors.primary, boxShadow: `0 10px 25px ${currentColors.primary}33` }}
                        >
                            {loading ? (
                                <div className="size-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                            ) : (loginMethod === 'mobile' && step === 1) ? (
                                <><Send size={16} /> Request OTP Code</>
                            ) : (
                                <><LogIn size={16} /> Enter Platform</>
                            )}
                        </button>

                        <div className="pt-6 border-t border-white/10 text-center">
                            <p className="text-white/60 text-xs font-bold">
                                Don't have a secure profile?{' '}
                                <button
                                    type="button"
                                    className={`font-black hover:underline underline-offset-4 ${currentColors.textAccentGlass}`}
                                    onClick={() => navigate('/register')}
                                >
                                    Register here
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

export default LoginPage;
