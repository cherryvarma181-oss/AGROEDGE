import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Mail, Lock, ArrowRight, ShieldAlert, Loader2, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/auth';
import SEO from '../components/common/SEO';

const AdminLoginPage = () => {
    const navigate = useNavigate();
    const { user, accessToken, login, logout: authLogout } = useAuth();

    // UI State - MUST come before any conditional returns
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    // Form State
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleInitialLogin = async (e) => {
        if (e) e.preventDefault();
        if (isLoading) return;

        const trimmedEmail = email.trim();
        if (!trimmedEmail || !password) {
            setError('Email and password are required.');
            return;
        }

        setIsLoading(true);
        setError(null);
        try {
            const res = await authService.adminLogin(trimmedEmail, password);
            const role = res.data.role || (res.data.roles && res.data.roles.find(r => r === 'admin' || r === 'superadmin')) || (res.data.roles && res.data.roles[0]);

            login(res.data.access_token, {
                user_id: res.data.user_id,
                email: res.data.email,
                role: role
            });
            navigate('/admin/dashboard');
        } catch (err) {
            setError(err.response?.data?.detail || 'Invalid admin credentials');
        } finally {
            setIsLoading(false);
        }
    };

    if (accessToken && user) {
        const isAdmin = user.role === 'admin' || user.role === 'superadmin';

        return (
            <div className="min-h-screen w-screen relative overflow-hidden flex items-center justify-center font-sans bg-slate-950">
                <SEO
                    title="Admin Session | Vaman Admin"
                    description="Access the secure administrative panel."
                />

                {/* Cover Background */}
                <div className="absolute inset-0 w-full h-full overflow-hidden select-none z-0">
                    <div
                        className="absolute inset-0 bg-cover bg-center"
                        style={{ 
                            backgroundImage: `url('https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&q=80')`
                        }}
                    />
                    <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[3px]" />
                </div>

                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 15 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                    className="w-full max-w-[460px] relative z-10 m-4"
                >
                    <div 
                        className="rounded-[2.5rem] p-10 md:p-12 border border-white/15 bg-white/10 backdrop-blur-2xl relative overflow-hidden text-white text-center shadow-2xl"
                        style={{ 
                            boxShadow: `0 30px 60px -15px rgba(0,0,0,0.5), 0 0 50px -10px rgba(59, 126, 133, 0.25), inset 0 1px 0 0 rgba(255,255,255,0.15)` 
                        }}
                    >
                        <div className="absolute top-0 left-0 right-0 h-1 bg-[#3B7E85]" />

                        <div className="inline-flex bg-[#3B7E85] text-white p-4 rounded-3xl shadow-xl shadow-[#3B7E85]/20 mb-8">
                            {isAdmin ? <ShieldCheck size={32} strokeWidth={2.5} /> : <ShieldAlert size={32} strokeWidth={2.5} />}
                        </div>
                        <h1 className="text-3xl font-black text-white mb-4 tracking-tight font-sans">
                            {isAdmin ? 'Session Active' : 'Access Restricted'}
                        </h1>
                        <p className="text-white/60 font-semibold mb-10 leading-relaxed text-sm">
                            {isAdmin
                                ? <>You are signed in as <span className="text-white font-bold">{user.email || 'Administrator'}</span>.</>
                                : <>The account <span className="text-white font-bold">{user.mobile_number || user.email}</span> does not have administrative privileges.</>
                            }
                        </p>

                        <div className="space-y-4">
                            {isAdmin ? (
                                <button
                                    onClick={() => navigate('/admin/dashboard')}
                                    className="w-full h-16 bg-[#3B7E85] hover:bg-[#2F656B] text-white rounded-2xl font-bold tracking-tight shadow-xl shadow-[#3B7E85]/20 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
                                >
                                    Enter Admin Panel
                                </button>
                            ) : (
                                <button
                                    onClick={() => navigate('/farmer-dashboard')}
                                    className="w-full h-16 bg-white/10 hover:bg-white/20 text-white rounded-2xl font-bold tracking-tight border border-white/10 hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-2"
                                >
                                    Go to Farmer Dashboard
                                </button>
                            )}
                            <button
                                onClick={async () => {
                                    await authLogout();
                                }}
                                className="w-full py-4 text-white/40 hover:text-red-400 font-bold text-xs uppercase tracking-widest transition-colors"
                            >
                                Logout to Switch Accounts
                            </button>
                        </div>
                    </div>
                </motion.div>
            </div>
        );
    }

    return (
        <div className="min-h-screen w-screen relative overflow-hidden flex items-center justify-center font-sans bg-slate-950">
            <SEO
                title="Admin Login | Vaman Admin"
                description="Secure login portal for AgriAdmin Central Command."
            />

            {/* Dynamic Fullscreen cover background */}
            <div className="absolute inset-0 w-full h-full overflow-hidden select-none z-0">
                <div
                    className="absolute inset-0 bg-cover bg-center"
                    style={{ 
                        backgroundImage: `url('https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&q=80')`
                    }}
                />
                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[3px]" />
            </div>

            <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 15 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="w-full max-w-[460px] relative z-10 m-4"
            >
                <div 
                    className="rounded-[2.5rem] p-8 md:p-10 border border-white/15 bg-white/10 backdrop-blur-2xl relative overflow-hidden transition-all duration-300 text-white shadow-2xl"
                    style={{ 
                        boxShadow: `0 30px 60px -15px rgba(0,0,0,0.5), 0 0 50px -10px rgba(59, 126, 133, 0.25), inset 0 1px 0 0 rgba(255,255,255,0.15)` 
                    }}
                >
                    <div className="absolute top-0 left-0 right-0 h-1 bg-[#3B7E85]" />

                    <div className="text-center mb-8">
                        <img src="/vaman-favicon.png" alt="Vaman Logo" className="h-14 w-14 rounded-2xl object-cover shadow-xl shadow-[#3B7E85]/20 mb-4 mx-auto" />
                        <h1 className="text-3xl font-black text-white tracking-tight leading-tight font-sans">Vaman Admin Portal</h1>
                        <p className="text-white/60 font-semibold text-xs mt-1.5 px-6 leading-relaxed">
                            Secure administration command center
                        </p>
                    </div>

                    {error && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                            className="mb-6 p-4 rounded-2xl bg-rose-500/15 border border-rose-500/35 flex items-start gap-3 text-rose-200 backdrop-blur-md"
                        >
                            <ShieldAlert size={18} className="shrink-0 mt-0.5" />
                            <p className="text-xs font-bold">{error}</p>
                        </motion.div>
                    )}

                    <form onSubmit={handleInitialLogin} className="space-y-6">
                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-white/50 uppercase tracking-widest ml-1">Email Address</label>
                            <div className="relative group">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 group-focus-within:text-white transition-colors" size={20} />
                                <input
                                    type="email"
                                    required
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="admin@agripro.com"
                                    className="w-full h-14 pl-12 pr-4 bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] rounded-2xl transition-all duration-300 font-medium"
                                />
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-[10px] font-bold text-white/50 uppercase tracking-widest ml-1">Password</label>
                            <div className="relative group">
                                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40 group-focus-within:text-white transition-colors" size={20} />
                                <input
                                    type="password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="••••••••"
                                    className="w-full h-14 pl-12 pr-4 bg-white/5 border border-white/10 text-white placeholder:text-white/40 focus:bg-white/10 focus:outline-none focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] rounded-2xl transition-all duration-300 font-medium"
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading}
                            className="w-full h-14 bg-[#3B7E85] hover:bg-[#2F656B] disabled:bg-white/10 disabled:text-white/40 text-white rounded-2xl font-bold uppercase tracking-widest shadow-xl shadow-[#3B7E85]/20 hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-2 mt-4"
                        >
                            {isLoading ? (
                                <Loader2 className="animate-spin" size={20} />
                            ) : (
                                <>
                                    Sign In
                                    <ArrowRight size={20} />
                                </>
                            )}
                        </button>

                        <div className="pt-6 border-t border-white/10 text-center flex items-center justify-center gap-2">
                            <button
                                type="button"
                                className="inline-flex items-center gap-1.5 text-xs text-white/50 hover:text-white font-bold transition-colors hover:underline underline-offset-4"
                                onClick={() => navigate('/login')}
                            >
                                <ArrowLeft size={14} />
                                Back to Main Portal
                            </button>
                        </div>
                    </form>
                </div>
            </motion.div>
        </div>
    );
};

export default AdminLoginPage;
