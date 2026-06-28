import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRightLeft, X, Check, ChevronRight, Sprout, ShoppingCart, Store, Truck } from 'lucide-react';

const RoleSwitcher = ({ className = "" }) => {
    const { user, role: currentRole, switchRole } = useAuth();
    const navigate = useNavigate();
    const [isOpen, setIsOpen] = useState(false);
    const [selectedRole, setSelectedRole] = useState(null);
    const [isSwitching, setIsSwitching] = useState(false);
    const [error, setError] = useState('');

    const roleConfigs = {
        farmer: {
            label: 'Farmer',
            sublabel: 'Manage crops & listings',
            path: '/farmer-dashboard',
            icon: Sprout,
            color: 'text-emerald-600',
            bg: 'bg-emerald-50',
            border: 'border-emerald-200',
            activeBg: 'bg-emerald-600',
        },
        buyer: {
            label: 'Buyer',
            sublabel: 'Procure fresh produce',
            path: '/buyer-dashboard',
            icon: ShoppingCart,
            color: 'text-blue-600',
            bg: 'bg-blue-50',
            border: 'border-blue-200',
            activeBg: 'bg-blue-600',
        },
        seller: {
            label: 'Seller',
            sublabel: 'Enterprise selling & auctions',
            path: '/seller-dashboard',
            icon: Store,
            color: 'text-violet-600',
            bg: 'bg-violet-50',
            border: 'border-violet-200',
            activeBg: 'bg-violet-600',
        },
        transporter: {
            label: 'Transporter',
            sublabel: 'Track & manage deliveries',
            path: '/transporter-dashboard',
            icon: Truck,
            color: 'text-orange-600',
            bg: 'bg-orange-50',
            border: 'border-orange-200',
            activeBg: 'bg-orange-600',
        },
    };

    // Normalize registered roles from user object
    const userRoles = Array.isArray(user?.roles)
        ? user.roles.map(r => r.toLowerCase())
        : [currentRole?.toLowerCase()].filter(Boolean);

    const handleSwitch = async () => {
        if (!selectedRole || selectedRole === currentRole) return;

        setIsSwitching(true);
        setError('');
        try {
            const success = await switchRole(selectedRole);
            if (success) {
                const config = roleConfigs[selectedRole];
                if (config) {
                    navigate(config.path);
                    setIsOpen(false);
                    setSelectedRole(null);
                }
            } else {
                setError('Failed to switch role. Please try again.');
            }
        } catch (e) {
            setError('An error occurred. Please try again.');
        } finally {
            setIsSwitching(false);
        }
    };

    const toggleModal = () => {
        setIsOpen(prev => !prev);
        setSelectedRole(null);
        setError('');
    };

    return (
        <>
            {/* Trigger Button */}
            <div className={`px-2 ${className}`}>
                <button
                    onClick={toggleModal}
                    className="w-full flex items-center justify-between p-4 bg-slate-50 border border-slate-100 rounded-2xl hover:bg-white hover:shadow-md transition-all group"
                >
                    <div className="flex flex-col items-start text-left">
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Current Role</span>
                        <span className="text-sm font-bold text-slate-900 capitalize">{currentRole}</span>
                    </div>
                    <div className="size-8 bg-white border border-slate-100 rounded-xl flex items-center justify-center text-slate-400 group-hover:text-primary group-hover:border-primary/20 transition-colors">
                        <ArrowRightLeft size={14} />
                    </div>
                </button>
            </div>

            {/* Modal via Portal */}
            {typeof document !== 'undefined' && createPortal(
                <AnimatePresence mode="wait">
                    {isOpen && (
                        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
                            {/* Backdrop */}
                            <motion.div
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                onClick={toggleModal}
                                className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                            />

                            {/* Modal Card */}
                            <motion.div
                                initial={{ opacity: 0, scale: 0.95, y: 20 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 20 }}
                                className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden"
                            >
                                {/* Header */}
                                <div className="px-8 pt-8 pb-6 flex items-center justify-between border-b border-slate-100">
                                    <div>
                                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Switch Role</h3>
                                        <p className="text-sm text-slate-400 font-medium mt-0.5">Access any workspace instantly</p>
                                    </div>
                                    <button
                                        onClick={toggleModal}
                                        className="size-10 bg-slate-50 text-slate-400 rounded-full flex items-center justify-center hover:bg-slate-100 hover:text-slate-900 transition-colors"
                                    >
                                        <X size={20} />
                                    </button>
                                </div>

                                {/* Role Grid — 2×2 */}
                                <div className="p-6 grid grid-cols-2 gap-3">
                                    {Object.entries(roleConfigs).map(([roleId, config]) => {
                                        const Icon = config.icon;
                                        const isActive = currentRole === roleId;
                                        const isSelected = selectedRole === roleId;
                                        const isRegistered = userRoles.includes(roleId);

                                        return (
                                            <button
                                                key={roleId}
                                                onClick={() => setSelectedRole(roleId)}
                                                className={`relative p-4 rounded-2xl border-2 text-left transition-all ${
                                                    isSelected
                                                        ? `${config.bg} ${config.border} shadow-md`
                                                        : isActive
                                                            ? 'bg-white border-slate-200 shadow-sm'
                                                            : 'bg-white border-slate-100 hover:border-slate-300 hover:shadow-sm'
                                                }`}
                                            >
                                                <div className={`size-10 rounded-xl flex items-center justify-center mb-3 ${isSelected ? config.bg : 'bg-slate-100'}`}>
                                                    <Icon size={20} className={isSelected ? config.color : 'text-slate-500'} />
                                                </div>
                                                <p className={`text-sm font-black tracking-tight ${isSelected ? config.color : 'text-slate-800'}`}>
                                                    {config.label}
                                                </p>
                                                <p className="text-[10px] text-slate-400 font-medium mt-0.5 leading-tight">{config.sublabel}</p>

                                                {/* Status Badges */}
                                                <div className="absolute top-3 right-3 flex flex-col items-end gap-1">
                                                    {isActive && (
                                                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-600 rounded-full text-[8px] font-black uppercase tracking-widest">
                                                            Active
                                                        </span>
                                                    )}
                                                    {!isRegistered && !isActive && (
                                                        <span className="px-2 py-0.5 bg-slate-100 text-slate-400 rounded-full text-[8px] font-black uppercase tracking-widest">
                                                            New
                                                        </span>
                                                    )}
                                                    {isSelected && (
                                                        <div className={`size-5 rounded-full flex items-center justify-center text-white ${config.activeBg}`}>
                                                            <Check size={12} strokeWidth={3} />
                                                        </div>
                                                    )}
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Error Message */}
                                {error && (
                                    <p className="text-center text-xs text-red-500 font-bold px-8 -mt-2 mb-3">{error}</p>
                                )}

                                {/* Footer Buttons */}
                                <div className="p-6 pt-2 bg-slate-50/50 border-t border-slate-100 flex gap-3">
                                    <button
                                        onClick={toggleModal}
                                        className="flex-1 px-6 py-4 bg-white text-slate-600 rounded-2xl text-sm font-black uppercase tracking-widest border border-slate-100 hover:bg-slate-50 transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        disabled={!selectedRole || selectedRole === currentRole || isSwitching}
                                        onClick={handleSwitch}
                                        className="flex-[2] px-6 py-4 bg-slate-900 text-white rounded-2xl text-sm font-black uppercase tracking-widest shadow-xl shadow-slate-900/20 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-30 disabled:hover:scale-100 flex items-center justify-center gap-3"
                                    >
                                        {isSwitching ? (
                                            <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        ) : (
                                            <>Switch Now <ChevronRight size={18} /></>
                                        )}
                                    </button>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </>
    );
};

export default RoleSwitcher;
