import React, { useState } from 'react';
import { Link, useNavigate, useLocation, Outlet } from 'react-router-dom';
import {
    LayoutDashboard,
    UserCheck,
    Clock,
    ShieldAlert,
    FileText,
    LogOut,
    Menu,
    X,
    Users,
    XCircle,
    ChevronRight,
    ShoppingBag,
    GraduationCap,
    Leaf,
    DollarSign,
    Gavel,
    Truck,
    Award,
    Settings,
    Receipt,
    Search,
    Download,
    Moon,
    Bell,
    ChevronDown
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../context/AuthContext';

// ─── Navigation Structure ─────────────────────────────────────
const NAV_GROUPS = [
    {
        type: 'link',
        icon: LayoutDashboard,
        label: 'Dashboard',
        path: '/admin/dashboard',
    },
    {
        type: 'group',
        icon: Leaf,
        label: 'Farmers',
        children: [
            { icon: Clock, label: 'Pending KYC', path: '/admin/pending-kyc' },
            { icon: XCircle, label: 'Rejected Profiles', path: '/admin/rejected' },
            { icon: UserCheck, label: 'Verified Farmers', path: '/admin/farmers' },
        ],
    },
    {
        type: 'group',
        icon: ShoppingBag,
        label: 'Buyers',
        children: [
            { icon: Clock, label: 'Pending KYC', path: '/admin/pending-buyer-kyc' },
            { icon: XCircle, label: 'Rejected Profiles', path: '/admin/rejected-buyers' },
            { icon: UserCheck, label: 'Verified Buyers', path: '/admin/verified-buyers' },
        ],
    },
    {
        type: 'group',
        icon: Users,
        label: 'Sellers',
        children: [
            { icon: Clock, label: 'Pending KYC', path: '/admin/pending-seller-kyc' },
            { icon: XCircle, label: 'Rejected Profiles', path: '/admin/rejected-sellers' },
            { icon: UserCheck, label: 'Verified Sellers', path: '/admin/verified-sellers' },
        ],
    },
    {
        type: 'group',
        icon: Truck,
        label: 'Transporters',
        children: [
            { icon: Clock, label: 'Pending KYC', path: '/admin/pending-transporter-kyc' },
            { icon: XCircle, label: 'Rejected Profiles', path: '/admin/rejected-transporters' },
            { icon: UserCheck, label: 'Verified Transporters', path: '/admin/verified-transporters' },
        ],
    },
    {
        type: 'group',
        icon: GraduationCap,
        label: 'Agronomists',
        children: [
            // Agronomist sub-routes can be added here
            { icon: Users, label: 'All Agronomists', path: '/admin/agronomists' },
        ],
    },
    {
        type: 'link',
        icon: Gavel,
        label: 'Marketplace',
        path: '/admin/auctions',
    },
    {
        type: 'link',
        icon: ShieldAlert,
        label: 'Disputes',
        path: '/admin/disputes',
    },
    {
        type: 'link',
        icon: Receipt,
        label: 'Orders & Invoices',
        path: '/admin/orders',
    },
    {
        type: 'link',
        icon: DollarSign,
        label: 'Revenue',
        path: '/admin/revenue',
    },
    {
        type: 'link',
        icon: Award,
        label: 'Certifications',
        path: '/admin/certifications',
    },
    {
        type: 'link',
        icon: FileText,
        label: 'Audit Logs',
        path: '/admin/audit',
    },
    {
        type: 'link',
        icon: Settings,
        label: 'System Settings',
        path: '/admin/settings',
    },
];

// ─── Sidebar Nav (reused for desktop & mobile) ─────────────────
const SidebarNav = ({ onLinkClick, dark = false }) => {
    const location = useLocation();
    const [openGroups, setOpenGroups] = useState(() => {
        // Auto-open the group that contains the current path
        const initial = {};
        NAV_GROUPS.forEach(g => {
            if (g.type === 'group' && g.children.some(c => location.pathname === c.path)) {
                initial[g.label] = true;
            }
        });
        return initial;
    });

    const toggle = (label) =>
        setOpenGroups(prev => ({ ...prev, [label]: !prev[label] }));

    const isGroupActive = (group) =>
        group.children?.some(c => location.pathname === c.path);

    const linkBase = dark
        ? 'text-[#94A3B8] hover:text-white hover:bg-[#1E2E44]/40'
        : 'text-slate-500 hover:bg-slate-50';

    const linkActive = dark
        ? 'bg-[#3B7E85] text-white shadow-lg shadow-[#3B7E85]/20 font-bold'
        : 'bg-[#3B7E85] text-white shadow-lg shadow-[#3B7E85]/20 font-bold';

    const subLinkBase = dark
        ? 'text-[#64748B] hover:text-slate-200 hover:bg-[#1E2E44]/30'
        : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700';

    const subLinkActive = dark
        ? 'text-white bg-[#3B7E85]/80 font-bold'
        : 'bg-[#3B7E85]/10 text-[#3B7E85] font-extrabold';

    return (
        <nav className="flex-1 min-h-0 px-4 space-y-1 pb-4 overflow-y-auto custom-scrollbar">
            {NAV_GROUPS.map((item) => {
                if (item.type === 'link') {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path;
                    return (
                        <Link
                            key={item.path}
                            to={item.path}
                            onClick={onLinkClick}
                            className={`flex items-center gap-4 px-5 py-3.5 rounded-2xl transition-all duration-200 group ${isActive ? linkActive : linkBase}`}
                        >
                            <Icon size={19} className={`${isActive ? 'text-white' : 'group-hover:scale-110 group-hover:text-[#3B7E85]'} transition-all`} />
                            <span className="text-sm font-bold tracking-tight">{item.label}</span>
                        </Link>
                    );
                }

                if (item.type === 'group') {
                    const Icon = item.icon;
                    const isOpen = !!openGroups[item.label];
                    const groupActive = isGroupActive(item);

                    return (
                        <div key={item.label}>
                            {/* Group Header Button */}
                            <button
                                onClick={() => toggle(item.label)}
                                className={`w-full flex items-center gap-4 px-5 py-3.5 rounded-2xl transition-all duration-200 group ${groupActive && !isOpen ? linkActive : linkBase}`}
                            >
                                <Icon size={19} className={`${groupActive && !isOpen ? 'text-white' : 'group-hover:scale-110 group-hover:text-[#3B7E85]'} transition-all`} />
                                <span className="text-sm font-bold tracking-tight flex-1 text-left">{item.label}</span>
                                <ChevronRight
                                    size={15}
                                    className={`transition-transform duration-300 ${isOpen ? 'rotate-90' : ''} ${dark ? 'text-slate-500' : 'text-slate-300'}`}
                                />
                            </button>

                            {/* Children */}
                            <AnimatePresence initial={false}>
                                {isOpen && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.2, ease: 'easeInOut' }}
                                        className="overflow-hidden"
                                    >
                                        <div className="mt-1 ml-4 pl-4 border-l-2 border-[#1E2E44]/50 space-y-0.5 pb-1">
                                            {item.children.map((child) => {
                                                const CIcon = child.icon;
                                                const childActive = location.pathname === child.path;
                                                return (
                                                    <Link
                                                        key={child.path}
                                                        to={child.path}
                                                        onClick={onLinkClick}
                                                        className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-150 ${childActive ? subLinkActive : subLinkBase}`}
                                                    >
                                                        <CIcon size={16} />
                                                        <span className="text-xs font-semibold">{child.label}</span>
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </div>
                    );
                }

                return null;
            })}
        </nav>
    );
};

// ─── Flatten nav for header label lookup ───────────────────────
const allLinks = NAV_GROUPS.flatMap(g =>
    g.type === 'link' ? [g] : (g.children || [])
);

// ─── Main Layout ───────────────────────────────────────────────
const AdminLayout = () => {
    const { logout, user } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

    const handleLogout = () => {
        logout();
    };

    const currentLabel = allLinks.find(i => i.path === location.pathname)?.label || 'Dashboard';

    return (
        <div className="min-h-screen bg-slate-50/50 flex font-inter">

            {/* ── Desktop Sidebar ───────────────── */}
            <aside className="hidden md:flex flex-col w-72 bg-[#0B192C] border-r border-[#1E2E44]/30 h-screen sticky top-0 shadow-2xl">
                {/* Logo */}
                <div className="p-8 pb-6 flex items-center gap-4">
                    <img src="/vaman-favicon.png" alt="Vaman Logo" className="h-11 w-11 rounded-2xl object-cover shadow-lg shadow-[#3B7E85]/20" />
                    <div>
                        <span className="font-bold text-white text-xl tracking-tight font-sans block leading-none">AgriAdmin</span>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.25em] mt-1.5 block">Central Command</span>
                    </div>
                </div>

                {/* Nav */}
                <SidebarNav dark={true} />

                {/* Footer */}
                <div className="p-6">
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-4 w-full px-5 py-4 text-slate-400 hover:text-white hover:bg-red-950/20 border border-[#1E2E44]/50 rounded-2xl transition-all duration-300 group"
                    >
                        <LogOut size={20} className="text-slate-400 group-hover:text-white transition-colors" />
                        <span className="text-sm font-bold">Sign Out</span>
                    </button>
                    <div className="mt-6 pt-6 border-t border-[#1E2E44]/40 px-2">
                        <div className="flex items-center gap-2 text-[#4CA6A6]">
                            <div className="size-1.5 rounded-full bg-[#4CA6A6] animate-pulse" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">System Operational</span>
                        </div>
                    </div>
                </div>
            </aside>

            {/* ── Mobile Sidebar ────────────────── */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <div className="fixed inset-0 z-[100] md:hidden">
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                            onClick={() => setIsMobileMenuOpen(false)}
                        />
                        <motion.aside
                            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                            className="absolute left-0 top-0 bottom-0 w-80 bg-[#0B192C] border-r border-[#1E2E44]/30 flex flex-col shadow-2xl"
                        >
                            <div className="p-8 flex items-center justify-between border-b border-[#1E2E44]/40">
                                <div className="flex items-center gap-3">
                                    <img src="/vaman-favicon.png" alt="Vaman Logo" className="h-9 w-9 rounded-xl object-cover" />
                                    <span className="font-bold text-white text-lg">AgriAdmin</span>
                                </div>
                                <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-slate-300 bg-[#1E2E44]/50 rounded-xl">
                                    <X size={22} />
                                </button>
                            </div>

                            <SidebarNav
                                dark={true}
                                onLinkClick={() => setIsMobileMenuOpen(false)}
                            />

                            <div className="p-6 border-t border-[#1E2E44]/40">
                                <button
                                    onClick={handleLogout}
                                    className="flex items-center gap-4 w-full px-5 py-4 text-slate-400 hover:text-white hover:bg-red-950/20 border border-[#1E2E44]/50 rounded-2xl transition-all duration-300 group"
                                >
                                    <LogOut size={20} className="text-slate-400 group-hover:text-white transition-colors" />
                                    <span className="text-sm font-bold">Sign Out</span>
                                </button>
                            </div>
                        </motion.aside>
                    </div>
                )}
            </AnimatePresence>

            {/* ── Main Content ──────────────────── */}
            <main className="flex-1 min-w-0 overflow-hidden flex flex-col">
                <header className="h-20 bg-white/90 backdrop-blur-xl border-b border-slate-100 flex items-center justify-between px-6 lg:px-8 sticky top-0 z-40 shadow-sm">
                    <div className="flex items-center gap-4">
                        <button
                            className="md:hidden p-3 -ml-2 text-slate-500 bg-slate-50 rounded-xl"
                            onClick={() => setIsMobileMenuOpen(true)}
                        >
                            <Menu size={24} />
                        </button>
                        <div className="hidden md:block">
                            <h1 className="text-slate-800 text-2xl font-black font-sans tracking-tight">{currentLabel}</h1>
                        </div>
                    </div>

                    {/* Center: Global Search Bar */}
                    <div className="hidden lg:flex flex-1 max-w-2xl mx-8">
                        <div className="relative w-full group">
                            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                <Search size={18} className="text-slate-400 group-focus-within:text-[#10B981] transition-colors" />
                            </div>
                            <input
                                type="text"
                                className="w-full bg-slate-50/80 border border-slate-200/80 text-slate-800 text-sm rounded-2xl focus:ring-4 focus:ring-[#10B981]/10 focus:border-[#10B981] focus:bg-white block pl-11 p-3 transition-all placeholder:text-slate-400 font-medium shadow-sm hover:bg-white"
                                placeholder="Search farmers, buyers, orders, listings, invoices..."
                            />
                            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                <span className="text-[10px] font-bold text-slate-400 border border-slate-200 rounded px-1.5 py-0.5 bg-white">⌘K</span>
                            </div>
                        </div>
                    </div>

                    {/* Right: Actions & Profile */}
                    <div className="flex items-center gap-2 md:gap-4">
                        <button className="hidden xl:flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-600 text-xs font-bold hover:bg-slate-50 transition-all shadow-sm">
                            <Download size={14} className="text-slate-500" />
                            Export Report
                        </button>
                        
                        <div className="h-8 w-px bg-slate-200 hidden xl:block mx-1"></div>

                        <button className="p-2.5 text-slate-400 hover:text-[#10B981] hover:bg-[#10B981]/10 rounded-xl transition-colors">
                            <Moon size={20} />
                        </button>

                        <button className="p-2.5 text-slate-400 hover:text-[#10B981] hover:bg-[#10B981]/10 rounded-xl transition-colors relative">
                            <Bell size={20} />
                            <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white"></span>
                        </button>

                        <div className="flex items-center gap-3 pl-2 border-l border-slate-200 ml-1 cursor-pointer group">
                            <div className="hidden sm:flex flex-col items-end">
                                <p className="text-sm font-bold text-slate-800 leading-tight group-hover:text-[#10B981] transition-colors">Admin</p>
                                <p className="text-[11px] text-slate-400 font-bold mt-0.5">{user?.email || 'admin@agripro.com'}</p>
                            </div>
                            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#10B981] to-[#047857] flex items-center justify-center text-white font-black text-sm shadow-md group-hover:shadow-lg transition-all group-hover:scale-105">
                                {(user?.email?.[0] || 'A').toUpperCase()}
                            </div>
                            <ChevronDown size={16} className="text-slate-400 group-hover:text-[#10B981] transition-colors hidden sm:block" />
                        </div>
                    </div>
                </header>

                <div className="p-4 sm:p-6 md:p-8 lg:p-10 flex-1 overflow-y-auto bg-[#F8FAFC]">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default AdminLayout;
