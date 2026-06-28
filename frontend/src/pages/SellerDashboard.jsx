import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
    Home, ClipboardList, Settings, UserCheck,
    Check, Shield, ShieldCheck, ShieldX, Info, Menu, X, AlertCircle, ChevronRight, LogOut,
    ShoppingBag, Store, Package, PhoneCall, TrendingUp, Calendar, MapPin, Navigation,
    Search, Filter, Wallet, Landmark, ArrowUpRight, ArrowDownRight, CreditCard, Clock, History,
    Award, Star, User as UserIcon, MessageSquare, ShieldAlert, FileText, Truck, Heart
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import FaceVerificationFlow from '../components/common/FaceVerificationFlow';
import SellerProfileForm from '../components/forms/SellerProfileForm';
import { sellerService } from '../services/seller';
import marketService from '../services/market';
import walletService from '../services/wallet';
import ListingManagement from '../components/dashboard/ListingManagement';
import SEO from '../components/common/SEO';
import { useAuth } from '../context/AuthContext';
import NotificationBell from '../components/common/NotificationBell';
import WalletView from '../components/dashboard/WalletView';
import NotificationsView from '../components/dashboard/NotificationsView';
import ReviewList from '../components/product/ReviewList';
import Certifications from '../components/certifications/FarmerCertifications';
import DemandBoard from '../components/market/DemandBoard';
import TrustGauge from '../components/common/TrustGauge';
import TrustScoreHistory from '../components/dashboard/TrustScoreHistory';
import RoleSwitcher from '../components/common/RoleSwitcher';
import PickupLocations from '../components/logistics/PickupLocations';
import CreditScoreBadge from '../components/common/CreditScoreBadge';
import TransporterDetailsModal from '../components/logistics/TransporterDetailsModal';
import UserDisputesCenter from '../components/dashboard/UserDisputesCenter';
import MarketIntelligenceWidget from '../components/dashboard/MarketIntelligenceWidget';
import WeatherIntelligenceWidget from '../components/dashboard/WeatherIntelligenceWidget';
import { playNotificationSound, playSuccessSound } from '../utils/notificationSound';
import { useOptions } from '../hooks/useOptions';

const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
    return `${baseUrl}${url}`;
};

const WishlistBadge = ({ onClick }) => {
    const [count, setCount] = useState(() => {
        const saved = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
        return saved.length;
    });

    useEffect(() => {
        const handleUpdate = () => {
            const saved = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
            setCount(saved.length);
        };
        window.addEventListener('wishlist-updated', handleUpdate);
        return () => window.removeEventListener('wishlist-updated', handleUpdate);
    }, []);

    return (
        <button
            onClick={onClick}
            className="relative p-2.5 bg-white border border-[#E8EDD9] rounded-xl text-slate-500 hover:text-red-500 hover:bg-red-50 hover:border-red-100 transition-all group shrink-0 shadow-sm"
            title="View Wishlist"
        >
            <Heart size={20} className="group-hover:scale-110 transition-transform text-slate-500 group-hover:text-red-500" />
            {count > 0 && (
                <span className="absolute -top-2 -right-2 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white ring-2 ring-white shadow-sm">
                    {count > 99 ? '99+' : count}
                </span>
            )}
        </button>
    );
};

const SellerDashboard = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { accessToken, user: authUser, setUser: setAuthUser, logout: authLogout } = useAuth();

    // Read from URL or default
    const activeTab = searchParams.get('tab') || 'dashboard';
    const profileMode = searchParams.get('mode') || 'view';

    // Use user data from AuthContext
    const [user, setUser] = useState(authUser || {});
    const [sellerProfile, setSellerProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [auctionOrders, setAuctionOrders] = useState([]);
    const [directOrders, setDirectOrders] = useState([]);
    const [ordersLoading, setOrdersLoading] = useState(false);
    const [orderTypeTab, setOrderTypeTab] = useState('AUCTION');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [statusUpdating, setStatusUpdating] = useState(null);
    const [listings, setListings] = useState([]);
    const [wallet, setWallet] = useState(null);
    const { options } = useOptions();

    // Search and Filter State for Orders Received
    const [orderSearchQuery, setOrderSearchQuery] = useState('');
    const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
    const [orderDateFilter, setOrderDateFilter] = useState('');
    const [trackingModalOrder, setTrackingModalOrder] = useState(null);

    // Trust Score State
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
    const [hoveredSegment, setHoveredSegment] = useState(null);

    useEffect(() => {
        const handleScoreUpdate = (e) => {
            if (e.detail && e.detail.new_score !== undefined) {
                setSellerProfile(prev => prev ? {
                    ...prev,
                    credit_score: {
                        ...prev.credit_score,
                        score: e.detail.new_score
                    }
                } : prev);
            }
        };

        window.addEventListener('creditScoreUpdate', handleScoreUpdate);
        return () => window.removeEventListener('creditScoreUpdate', handleScoreUpdate);
    }, []);

    const setActiveTab = (tab) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', tab);
        if (tab !== activeTab) {
            newParams.delete('mode');
        } else {
            newParams.set('mode', profileMode);
        }
        setSearchParams(newParams);
    };

    const setProfileMode = (mode) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', activeTab);
        newParams.set('mode', mode);
        setSearchParams(newParams);
    };

    const fetchProfile = async () => {
        try {
            const res = await sellerService.getMyProfile();
            if (res.data) {
                setSellerProfile(res.data);
                if (!searchParams.get('mode')) {
                    setProfileMode('view');
                }
                const fullName = [res.data.first_name, res.data.middle_name, res.data.last_name].filter(Boolean).join(' ');
                const updatedUser = { ...user, has_profile: true, name: fullName, is_verified: res.data.id_verified };
                setUser(updatedUser);
                setAuthUser(updatedUser);
            } else {
                if (!searchParams.get('mode')) {
                    setProfileMode('edit');
                }
            }
        } catch (err) {
            console.error("Error fetching profile:", err);
            if (!searchParams.get('mode')) {
                setProfileMode('edit');
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchProfile();
        marketService.getMyListings('seller')
            .then(res => setListings(res?.data || res?.items || (Array.isArray(res) ? res : [])))
            .catch(err => console.error("Error fetching listings:", err));
        walletService.getWallet('seller')
            .then(setWallet)
            .catch(err => console.error("Error fetching wallet:", err));
    }, []);

    useEffect(() => {
        if (activeTab === 'orders') {
            setOrdersLoading(true);
            Promise.all([
                marketService.getMySellerAuctionOrders(),
                marketService.getMySellerFixedOrders()
            ])
                .then(([auctionData, fixedData]) => {
                    setAuctionOrders(auctionData || []);
                    setDirectOrders(fixedData || []);
                })
                .catch(err => {
                    console.error('Error fetching seller orders:', err?.response?.data || err.message);
                })
                .finally(() => setOrdersLoading(false));
        }
    }, [activeTab]);

    useEffect(() => {
        if (activeTab === 'market') {
            navigate('/marketplace');
        }
    }, [activeTab, navigate]);

    const handleUpdateOrderStatus = async (orderId, currentStatus) => {
        if (currentStatus === 'AWAITING_SELLER_CONFIRMATION' || currentStatus === 'PAID') {
            if (!window.confirm("Accept this order? This will notify the transporter to start the pickup.")) return;
            setStatusUpdating(orderId);
            try {
                await marketService.acceptOrder(orderId);
                const [auctionData, fixedData] = await Promise.all([
                    marketService.getMySellerAuctionOrders(),
                    marketService.getMySellerFixedOrders()
                ]);
                setAuctionOrders(auctionData || []);
                setDirectOrders(fixedData || []);
                playSuccessSound(); // ✓ Order accepted chime
            } catch (err) {
                console.error('Error accepting order:', err);
                alert(err.response?.data?.detail || 'Failed to accept order');
            } finally {
                setStatusUpdating(null);
            }
            return;
        }

        const order = [...(auctionOrders || []), ...(directOrders || [])].find(o => String(o.id) === String(orderId));
        const hasTransporterFlow = order?.delivery_method !== 'PICKUP' && order?.delivery;

        let statusFlow;
        if (hasTransporterFlow) {
            statusFlow = {
                'ACCEPTED': 'PACKED'
            };
        } else {
            statusFlow = {
                'ACCEPTED': 'PACKED',
                'PACKED': 'SHIPPED',
                'SHIPPED': 'DELIVERED'
            };
        }

        const nextStatus = statusFlow[currentStatus];
        if (!nextStatus) {
            if (hasTransporterFlow && ['PACKED', 'SHIPPED'].includes(currentStatus)) {
                alert("The transporter will update the remaining delivery statuses.");
            }
            return;
        }

        if (!window.confirm(`Mark this order as ${nextStatus.toLowerCase()}?`)) return;

        setStatusUpdating(orderId);
        try {
            await marketService.updateOrderStatus(orderId, nextStatus);
            const [auctionData, fixedData] = await Promise.all([
                marketService.getMySellerAuctionOrders(),
                marketService.getMySellerFixedOrders()
            ]);
            setAuctionOrders(auctionData || []);
            setDirectOrders(fixedData || []);
            playSuccessSound(); // ✓ Status updated chime
        } catch (err) {
            console.error('Error updating order status:', err);
            alert(err.response?.data?.detail || 'Failed to update status');
        } finally {
            setStatusUpdating(null);
        }
    };

    const handleLogout = () => {
        authLogout();
    };

    const handleProfileComplete = () => {
        fetchProfile();
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', 'dashboard');
        newParams.delete('mode');
        setSearchParams(newParams, { replace: true });
    };

    if (loading) {
        return (
            <div className="seller-theme min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
                <div className="size-16 border-8 border-emerald-100 border-t-primary rounded-full animate-spin mb-8 shadow-xl shadow-primary/10" />
                <h2 className="text-2xl text-slate-800 tracking-tighter mb-2 font-sans font-bold">Initializing Seller Command</h2>
                <div className="text-primary text-[10px] font-bold tracking-[0.3em] flex items-center gap-2 uppercase">
                    <span className="size-1.5 bg-primary rounded-full animate-pulse" />
                    Synchronizing Enterprise Assets
                </div>
            </div>
        );
    }

    const menuItems = [
        { id: 'dashboard', label: 'Home', icon: Home },
        { id: 'market', label: 'Marketplace', icon: ShoppingBag },
        { id: 'listings', label: 'My Listings', icon: Store },
        { id: 'orders', label: 'Orders Received', icon: Package, badge: (auctionOrders.length + directOrders.length) || null },
        { id: 'demand', label: 'Demand Board', icon: TrendingUp },
        { id: 'crops', label: 'My Crops', icon: ClipboardList },
        { id: 'wallet', label: 'Earnings & Wallet', icon: Wallet },
        { id: 'disputes', label: 'Disputes Center', icon: ShieldAlert },
        { id: 'reviews', label: 'Feedbacks', icon: MessageSquare }
    ];

    return (
        <div className="seller-theme min-h-screen bg-slate-50 flex text-slate-900 font-sans transition-colors duration-500">
            <SEO
                title={`Seller Dashboard - ${user.name || 'Partner'} | CropManage`}
                noindex={true}
            />

            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex flex-col w-[280px] bg-white border-r border-slate-100 h-screen sticky top-0 shadow-sm z-50 overflow-y-auto custom-scrollbar">
                <div
                    onClick={() => navigate('/')}
                    className="p-10 pb-12 flex items-center gap-4 cursor-pointer group"
                >
                    <img
                        src="/vaman-favicon1.png"
                        alt="Vaman Logo"
                        className="size-11 rounded-full object-contain border border-slate-100 shadow-sm group-hover:scale-105 transition-transform"
                    />
                    <div>
                        <span className="font-bold text-slate-900 text-xl tracking-tight block leading-none group-hover:text-[#153f86] transition-colors">VAMAN</span>
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1.5 block">Seller Command</span>
                    </div>
                </div>



                <nav className="flex-1 px-6 space-y-1.5">
                    {menuItems.map(item => (
                        <button
                            key={item.id}
                            onClick={() => {
                                if (item.id === 'market') navigate('/marketplace');
                                else setActiveTab(item.id);
                            }}
                            className={`w-full flex items-center gap-3 px-5 py-2.5 rounded-xl transition-all duration-300 group ${activeTab === item.id
                                ? 'bg-[#dce6f7] text-[#153f86] shadow-sm'
                                : 'text-black hover:text-[#153f86] hover:bg-slate-50'
                                }`}
                        >
                            <item.icon size={18} className={`${activeTab === item.id ? 'text-[#153f86]' : 'text-black group-hover:scale-110 group-hover:text-[#153f86]'} transition-all`} />
                            <span className={`text-[13px] font-bold tracking-tight ${activeTab === item.id ? 'font-extrabold text-[#153f86]' : ''}`}>{item.label}</span>
                            {item.badge ? (
                                <span className={`ml-auto px-2 py-0.5 bg-[#153f86] text-white rounded-full text-[9px] font-black`}>{item.badge}</span>
                            ) : activeTab === item.id && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[#153f86] shadow-[0_0_6px_rgba(21,63,134,0.4)]" />}
                        </button>
                    ))}
                </nav>

                <div className="px-6 py-3 mt-auto">
                    <RoleSwitcher />
                </div>

                <div className="p-6 pt-3 border-t border-slate-50">
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3 w-full px-5 py-2.5 text-black hover:text-red-500 hover:bg-red-50 rounded-xl transition-all duration-300 group"
                    >
                        <div className="bg-slate-50 p-2 rounded-xl group-hover:bg-red-100 transition-colors text-black group-hover:text-red-500">
                            <LogOut size={18} />
                        </div>
                        <span className="text-[13px] font-bold">Sign Out</span>
                    </button>
                </div>
            </aside>

            {/* Main Body */}
            <div className="flex-1 flex flex-col min-w-0 min-h-screen">
                <header className="h-16 sm:h-20 lg:h-24 px-3 sm:px-6 md:px-12 bg-white/80 backdrop-blur-xl border-b border-slate-100 flex items-center justify-between sticky top-0 z-40">
                    <button className="lg:hidden p-2.5 text-slate-500 bg-slate-50 rounded-xl shrink-0" onClick={() => setIsMobileMenuOpen(true)}>
                        <Menu size={20} />
                    </button>
                    <div className="hidden lg:block">
                        <div className="flex items-center gap-3">
                            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                            </div>
                        </div>
                    </div>
                    {/* Mobile Page Title */}
                    <div className="lg:hidden flex-1 px-3">
                        <p className="text-xs font-black text-slate-500 uppercase tracking-widest truncate">
                            {menuItems.find(m => m.id === activeTab)?.label || 'Dashboard'}
                        </p>
                    </div>
                    <div className="flex items-center gap-2 sm:gap-4">
                        <WishlistBadge onClick={() => navigate('/marketplace?wishlist=true')} />
                        <NotificationBell />
                        <div className="flex items-center gap-2 sm:gap-4 pl-2 sm:pl-4 border-l border-slate-100">
                            <div className="hidden sm:flex flex-col items-end">
                                <p className="text-sm font-bold text-slate-900 leading-none flex items-center gap-1.5">
                                    {user.name || 'Partner'}
                                    {sellerProfile?.id_verified && <ShieldCheck size={14} className="text-primary" />}
                                </p>
                                <div className="mt-1 flex items-center gap-2">
                                    <div className="px-2 py-0.5 bg-slate-900 text-white rounded-md text-[10px] font-black tracking-widest flex items-center gap-1 shadow-sm">
                                        <Award size={10} className="text-primary" />
                                        SCORE: {sellerProfile?.credit_score?.score ?? 100}
                                    </div>
                                    <button
                                        onClick={() => setIsHistoryOpen(true)}
                                        className="text-[10px] font-bold text-slate-400 hover:text-primary transition-colors underline decoration-slate-200 underline-offset-2"
                                    >
                                        History
                                    </button>
                                </div>
                                <p className="text-[10px] text-slate-400 font-bold mt-1 tracking-tight">{user.mobile_number}</p>
                            </div>
                            <div className="relative">
                                <div
                                    onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                                    className="cursor-pointer select-none transition-transform active:scale-95"
                                >
                                    {(() => {
                                        let photoUrl = sellerProfile?.photo_url;
                                        if (photoUrl && photoUrl.length > 100 && !photoUrl.startsWith('data:') && !photoUrl.startsWith('http')) {
                                            photoUrl = `data:image/jpeg;base64,${photoUrl}`;
                                        }
                                        return photoUrl ? (
                                            <div className="size-9 sm:size-12 rounded-xl sm:rounded-2xl border-2 border-white ring-2 sm:ring-4 ring-slate-50 bg-center bg-cover shadow-sm transition-all overflow-hidden" style={{ backgroundImage: `url(${photoUrl})` }} />
                                        ) : (
                                            <div className="size-9 sm:size-12 rounded-xl sm:rounded-2xl bg-slate-900 flex items-center justify-center text-white font-black shadow-lg text-sm sm:text-base">
                                                {user.name?.[0]?.toUpperCase() || <UserIcon size={16} />}
                                            </div>
                                        );
                                    })()}
                                    {sellerProfile?.id_verified && (
                                        <div className="absolute bottom-0 right-0 bg-primary text-white rounded-full p-0.5 border-2 border-white shadow-lg z-10">
                                            <Check size={8} strokeWidth={4} />
                                        </div>
                                    )}
                                </div>

                                {isProfileDropdownOpen && (
                                    <>
                                        {/* Backdrop to capture click-outside */}
                                        <div className="fixed inset-0 z-40" onClick={() => setIsProfileDropdownOpen(false)} />

                                        {/* Dropdown Menu */}
                                        <div className="absolute right-0 mt-3 w-56 bg-white border border-slate-100 rounded-[2rem] shadow-xl shadow-slate-900/10 z-50 p-4 flex flex-col gap-1.5 animate-in fade-in slide-in-from-top-3 duration-200">
                                            <div className="px-2 py-1.5 border-b border-slate-100 mb-1.5">
                                                <p className="text-[9px] text-slate-400 font-black uppercase tracking-widest leading-none mb-1">Signed in as</p>
                                                <p className="text-sm font-black text-slate-900 truncate">{user.name || 'Partner'}</p>
                                                <p className="text-[8px] font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full inline-block mt-1.5 uppercase tracking-widest border border-emerald-100">
                                                    Seller Account
                                                </p>
                                            </div>

                                            <button
                                                onClick={() => {
                                                    setActiveTab('profile');
                                                    setIsProfileDropdownOpen(false);
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2.5"
                                            >
                                                <UserCheck size={14} className="text-slate-400" />
                                                Seller Profile
                                            </button>

                                            <button
                                                onClick={() => {
                                                    setActiveTab('certifications');
                                                    setIsProfileDropdownOpen(false);
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2.5"
                                            >
                                                <Award size={14} className="text-slate-400" />
                                                My Certifications
                                            </button>

                                            <button
                                                onClick={() => {
                                                    setIsProfileDropdownOpen(false);
                                                    handleLogout();
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-black text-rose-600 hover:bg-rose-50 transition-all flex items-center gap-2.5"
                                            >
                                                <LogOut size={14} className="text-rose-500" />
                                                Sign Out
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                <TrustScoreHistory isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} />

                <main className="flex-1 overflow-y-auto">
                    <AnimatePresence mode="wait">
                        {activeTab === 'listings' && (
                            <motion.div key="listings" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-4 sm:p-6 md:p-12">
                                <ListingManagement profile={sellerProfile} />
                            </motion.div>
                        )}

                        {activeTab === 'wallet' && (
                            <motion.div key="wallet" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-0">
                                <WalletView user={user} profile={sellerProfile} accessToken={accessToken} role="seller" />
                            </motion.div>
                        )}

                        {activeTab === 'disputes' && (
                            <motion.div key="disputes" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-4 sm:p-6 md:p-12">
                                <UserDisputesCenter role="seller" />
                            </motion.div>
                        )}

                        {activeTab === 'certifications' && (
                            <motion.div key="certifications" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-4 sm:p-6 md:p-12">
                                <Certifications primaryColor="#153f86" />
                            </motion.div>
                        )}
                        {activeTab === 'reviews' && (
                            <motion.div key="reviews-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-4 sm:p-6 md:p-12 max-w-5xl mx-auto">
                                <div className="mb-6 sm:mb-10 text-center">
                                    <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Community Feedback</h2>
                                    <p className="text-sm text-slate-400 font-medium mt-1">Ratings and reviews from your customers</p>
                                </div>
                                <ReviewList type="received" theme="blue" emptyMessage="You haven't received any reviews yet. Complete more orders to build your reputation!" />
                            </motion.div>
                        )}

                        {activeTab === 'demand' && (
                            <motion.div key="demand-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-4 sm:p-6 md:p-12">
                                <DemandBoard isSeller={true} />
                            </motion.div>
                        )}

                        {activeTab === 'crops' && (
                            <motion.div
                                key="crops-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                                className="max-w-7xl mx-auto p-4 sm:p-6 md:p-12"
                            >
                                <MarketIntelligenceWidget theme="seller" showTopCrops={true} showPrediction={true} />
                            </motion.div>
                        )}

                        {activeTab === 'pickup' && (
                            <motion.div key="pickup" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                                <PickupLocations />
                            </motion.div>
                        )}

                        {activeTab === 'profile' && (
                            <motion.div key="profile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-7xl mx-auto p-4 md:p-8">
                                {profileMode === 'view' && sellerProfile ? (
                                    <div className="bg-white p-4 sm:p-6 md:p-12 rounded-[1.5rem] sm:rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/50">
                                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-6 sm:mb-12 pb-4 sm:pb-8 border-b border-slate-100">
                                            <div>
                                                <h1 className="text-2xl sm:text-3xl md:text-5xl text-[#153f86] mb-2 tracking-tight">Seller Profile</h1>
                                                <p className="text-xs sm:text-sm md:text-lg text-slate-500">Professional details and business location</p>
                                            </div>
                                            <button
                                                onClick={() => setProfileMode('edit')}
                                                className="w-full md:w-auto bg-[#153f86] text-white py-3.5 px-6 sm:py-4 sm:px-8 rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-[#153f86]/20 hover:scale-[1.02] transition-transform"
                                            >
                                                <Settings size={20} /> Update Profile
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-10">
                                            {/* Identity Details */}
                                            <div className="glass-card p-5 sm:p-8 rounded-[1.5rem] sm:rounded-[2.5rem] bg-white">
                                                <div className="flex items-center gap-4 mb-6 sm:mb-8">
                                                    <div className="bg-slate-50 p-3 rounded-2xl"><UserIcon size={20} className="text-slate-400" /></div>
                                                    <h3 className="text-base sm:text-lg font-bold text-slate-900 font-sans">Identity Details</h3>
                                                </div>
                                                <div className="space-y-4 sm:space-y-6">
                                                    <DetailItem label="Full Name" value={[sellerProfile.first_name, sellerProfile.middle_name, sellerProfile.last_name].filter(Boolean).join(' ')} />
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <DetailItem label="Age" value={`${sellerProfile.age} Years`} />
                                                        <DetailItem label="Gender" value={sellerProfile.gender} />
                                                    </div>
                                                    <DetailItem label="Education" value={sellerProfile.education_level} />
                                                    <DetailItem label="Language" value={sellerProfile.preferred_language} />
                                                </div>
                                            </div>

                                            {/* Location Details */}
                                            <div className="glass-card p-5 sm:p-8 rounded-[1.5rem] sm:rounded-[2.5rem] bg-white">
                                                <div className="flex items-center gap-4 mb-6 sm:mb-8">
                                                    <div className="bg-slate-50 p-3 rounded-2xl"><MapPin size={20} className="text-slate-400" /></div>
                                                    <h3 className="text-base sm:text-lg font-bold text-slate-900 font-sans">Business Location</h3>
                                                </div>
                                                <div className="space-y-4 sm:space-y-6">
                                                    <DetailItem label="Village / Area" value={sellerProfile.village} />
                                                    <DetailItem label="District" value={sellerProfile.district} />
                                                    <DetailItem label="State & Country" value={`${sellerProfile.state}, ${sellerProfile.country}`} />
                                                    <DetailItem label="Pincode" value={sellerProfile.pincode} />
                                                </div>
                                            </div>

                                            {/* Bank & Payouts */}
                                            <div className="glass-card p-5 sm:p-8 rounded-[1.5rem] sm:rounded-[2.5rem] bg-white">
                                                <div className="flex items-center gap-4 mb-6 sm:mb-8">
                                                    <div className="bg-slate-50 p-3 rounded-2xl"><Wallet size={20} className="text-slate-400" /></div>
                                                    <h3 className="text-base sm:text-lg font-bold text-slate-900 font-sans">Bank & Payouts</h3>
                                                </div>
                                                <div className="space-y-4 sm:space-y-6">
                                                    <DetailItem label="Bank Name" value={sellerProfile.bank_name} />
                                                    <DetailItem label="IFSC Code" value={sellerProfile.ifsc_code} />
                                                    <DetailItem label="Account Number" value={`•••• •••• ${sellerProfile.bank_account_number?.slice(-4)}`} />
                                                    <div className="flex flex-col gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                                        <div className="flex items-center justify-between">
                                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Payouts</span>
                                                            <span className={`text-[10px] font-bold px-3 py-1 rounded-full ${sellerProfile.payout_enabled ? 'bg-blue-50 text-[#153f86] border border-blue-100' : 'bg-stone-200 text-slate-500'}`}>
                                                                {sellerProfile.payout_enabled ? 'Enabled' : 'Disabled'}
                                                            </span>
                                                        </div>
                                                        <div className="flex items-center justify-between pt-3 border-t border-slate-200/50">
                                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Bank Status</span>
                                                            <span className={`text-[10px] font-bold px-3 py-1 rounded-full flex items-center gap-1 ${sellerProfile.bank_verified ? 'bg-blue-50 text-[#153f86] border border-blue-100' : 'bg-amber-50 text-amber-600 border border-amber-100'}`}>
                                                                {sellerProfile.bank_verified ? <><Check size={10} strokeWidth={4} /> Verified</> : 'Pending'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* ID Verification Status */}
                                            <div className="lg:col-span-3 glass-card p-5 sm:p-8 rounded-[1.5rem] sm:rounded-[2.5rem] bg-slate-900 border-slate-800 shadow-2xl shadow-slate-950/20 text-white relative overflow-hidden">
                                                <div className="absolute top-0 right-0 size-80 bg-[#153f86]/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
                                                <div className="flex flex-col xl:flex-row items-center justify-between gap-6 sm:gap-10 relative z-10">
                                                    <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-8 text-center sm:text-left">
                                                        <div className="bg-white p-3 sm:p-4 rounded-2xl sm:rounded-3xl shadow-xl shrink-0">
                                                            <Shield size={32} className="text-slate-900" />
                                                        </div>
                                                        <div>
                                                            <h3 className="text-lg sm:text-xl font-bold text-white mb-2">Identity Verification</h3>
                                                            <p className="text-slate-400 text-xs sm:text-sm max-w-md font-medium">Your identity has been verified as per your {sellerProfile.id_type} records.</p>
                                                        </div>
                                                    </div>
                                                    <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto shrink-0">
                                                        <div className="bg-white/5 backdrop-blur-md p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-white/10 text-center w-full sm:w-auto sm:min-w-[140px]">
                                                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 sm:mb-2">ID Type</p>
                                                            <p className="text-xs sm:text-sm font-bold text-white uppercase">{sellerProfile.id_type}</p>
                                                        </div>
                                                        <div className="bg-white/5 backdrop-blur-md p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-white/10 text-center w-full sm:w-auto sm:min-w-[140px]">
                                                            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1 sm:mb-2">ID Number</p>
                                                            <p className="text-xs sm:text-sm font-bold text-white">•••• {sellerProfile.id_number?.slice(-4)}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : (!sellerProfile?.photo_verified && sellerProfile) ? (
                                    <div className="glass-card p-6 md:p-10 rounded-[2rem] border-white shadow-xl shadow-stone-900/10">
                                        <FaceVerificationFlow
                                            onVerify={async (photo, selfie) => {
                                                await sellerService.verifyFace(photo, selfie);
                                                await fetchProfile();
                                                setProfileMode('view');
                                            }}
                                            onCancel={() => setProfileMode('view')}
                                            role="Seller"
                                        />
                                    </div>
                                ) : (
                                    <div className="glass-card p-6 md:p-10 rounded-[2rem] border-white shadow-xl shadow-stone-900/10">
                                        <div className="mb-6 text-center">
                                            <div className="bg-slate-50 size-12 rounded-xl flex items-center justify-center mx-auto mb-4">
                                                <Settings size={20} className="text-[#153f86]" />
                                            </div>
                                            <h1 className="text-xl md:text-2xl font-bold text-slate-950 mb-1 font-sans">{sellerProfile ? 'Update Seller Profile' : 'Complete Seller Enrollment'}</h1>
                                            <p className="text-sm text-slate-500 font-medium">Please provide accurate business and identity information for verification.</p>
                                        </div>
                                        <SellerProfileForm
                                            initialData={sellerProfile}
                                            onSuccess={handleProfileComplete}
                                        />
                                        {sellerProfile && (
                                            <div className="mt-6 text-center">
                                                <button
                                                    className="px-8 py-3 text-slate-400 hover:text-slate-950 transition-all flex items-center gap-2 mx-auto font-bold text-sm"
                                                    onClick={() => setProfileMode('view')}
                                                >
                                                    <ChevronRight size={18} className="rotate-180" /> Discard Changes & Return
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </motion.div>
                        )}

                        {activeTab === 'orders' && (
                            <motion.div key="orders" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-4 sm:p-6 md:p-12 space-y-6 sm:space-y-8">
                                {/* Header */}
                                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between">
                                    <div>
                                        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Orders Received</h2>
                                        <p className="text-sm text-slate-400 font-medium mt-1">{(auctionOrders.length + directOrders.length)} {(auctionOrders.length + directOrders.length) === 1 ? 'order' : 'orders'} from buyers</p>
                                    </div>
                                    <div className="flex items-center gap-2 px-3 py-2 bg-primary/10 rounded-xl self-start sm:self-auto">
                                        <TrendingUp size={14} className="text-primary" />
                                        <span className="text-[10px] font-black text-primary uppercase tracking-widest">₹{[...auctionOrders, ...directOrders].reduce((sum, o) => sum + (parseFloat(o.settled_price || o.total_price || 0) - parseFloat(o.platform_fee || 0) - parseFloat(o.platform_gst || 0)), 0).toLocaleString()} Net</span>
                                    </div>
                                </div>

                                {ordersLoading ? (
                                    <div className="flex flex-col items-center justify-center py-24 gap-4">
                                        <div className="size-12 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
                                        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading Orders...</p>
                                    </div>
                                ) : (auctionOrders.length === 0 && directOrders.length === 0) ? (
                                    <div className="flex flex-col items-center justify-center py-24 gap-4 text-center">
                                        <div className="size-20 bg-slate-100 rounded-3xl flex items-center justify-center">
                                            <Package size={36} className="text-slate-300" />
                                        </div>
                                        <h3 className="text-xl font-bold text-slate-500">No Orders Yet</h3>
                                        <p className="text-sm text-slate-400 font-medium max-w-xs">When buyers purchase your listings, their orders will appear here.</p>
                                    </div>
                                ) : (() => {
                                    let activeOrders = (orderTypeTab === 'AUCTION' ? auctionOrders : directOrders);

                                    // Apply Search and Filters
                                    activeOrders = activeOrders.filter(o => {
                                        const matchesSearch = !orderSearchQuery || (o.title || '').toLowerCase().includes(orderSearchQuery.toLowerCase()) || (o.product?.name || '').toLowerCase().includes(orderSearchQuery.toLowerCase());
                                        const matchesStatus = orderStatusFilter === 'ALL' ||
                                            (orderStatusFilter === 'ACTIVE_ONLY' && !['DELIVERED', 'CONFIRMED', 'CANCELLED', 'SOLD'].includes(o.status)) ||
                                            (orderStatusFilter === 'DELIVERED' && o.status === 'CONFIRMED') ||
                                            o.status === orderStatusFilter;
                                        const matchesDate = !orderDateFilter || (o.sold_at && o.sold_at.split('T')[0] === orderDateFilter);
                                        return matchesSearch && matchesStatus && matchesDate;
                                    });

                                    const OrderCard = ({ order, idx }) => {
                                        const statusColors = {
                                            'AWAITING_SELLER_CONFIRMATION': 'bg-rose-100 text-rose-700 border-rose-200',
                                            'PAID': 'bg-blue-100 text-blue-700 border-blue-200',
                                            'ACCEPTED': 'bg-amber-100 text-amber-700 border-amber-200',
                                            'PACKED': 'bg-indigo-100 text-indigo-700 border-indigo-200',
                                            'SHIPPED': 'bg-purple-100 text-purple-700 border-purple-200',
                                            'DELIVERED': 'bg-emerald-100 text-emerald-700 border-emerald-200',
                                            'SOLD': 'bg-slate-100 text-slate-700 border-slate-200'
                                        };

                                        const hasTransporter = order?.delivery_method !== 'PICKUP' && order?.delivery;

                                        const nextActionLabel = {
                                            'AWAITING_SELLER_CONFIRMATION': 'Accept Order',
                                            'PAID': 'Accept Order',
                                            'ACCEPTED': 'Mark as Packed',
                                            ...(hasTransporter ? {} : {
                                                'PACKED': 'Mark as Shipped',
                                                'SHIPPED': 'Mark as Delivered'
                                            })
                                        };

                                        return (
                                            <motion.div
                                                key={order.id}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: idx * 0.04 }}
                                                onClick={() => {
                                                    const targetId = order.listing_id || order.id;
                                                    const oid = order.order_id || order.id;
                                                    navigate(`/marketplace/${targetId}?order_id=${oid}`);
                                                }}
                                                className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-xl hover:border-slate-200 transition-all p-4 sm:p-6 flex flex-col gap-4 cursor-pointer group/card"
                                            >
                                                <div className="flex items-start gap-4">
                                                    <div className="size-16 sm:size-20 rounded-xl sm:rounded-2xl bg-slate-100 overflow-hidden shrink-0 border border-slate-50">
                                                        {order.images?.[0] ? (
                                                            <img src={getMediaUrl(order.images[0])} alt={order.title} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center">
                                                                <Package size={24} className="text-slate-300" />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
                                                            {order.sold_at && (
                                                                <span className="text-[10px] font-bold text-slate-400 flex items-center gap-1">
                                                                    <Calendar size={10} />
                                                                    {new Date(order.sold_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}
                                                                </span>
                                                            )}
                                                            <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest border ${statusColors[order.status] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                                                                {order.status}
                                                            </span>
                                                            {order.delivery_status && (
                                                                <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest border flex items-center gap-1 ${['DELIVERED', 'CONFIRMED'].includes(order.delivery_status)
                                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                                    }`}>
                                                                    <Truck size={8} /> {order.delivery_status.replace(/_/g, ' ')}
                                                                </span>
                                                            )}
                                                            <span className="px-3 py-1 rounded-full text-[9px] font-black text-primary bg-primary/5 border border-primary/10 uppercase tracking-widest">
                                                                {order.category?.name || order.product?.category?.name || order.custom_category_name || 'Agri Product'}
                                                            </span>
                                                            {order.status === 'DELIVERED' && (
                                                                order.is_reviewed ? (
                                                                    <span className="px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest border bg-emerald-50 text-emerald-600 border-emerald-100 flex items-center gap-1 shadow-sm">
                                                                        <Star size={8} fill="currentColor" /> Feedback Given
                                                                    </span>
                                                                ) : (
                                                                    <span className="px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-widest border bg-amber-50 text-amber-600 border-amber-100 flex items-center gap-1 shadow-sm animate-pulse">
                                                                        <Star size={8} /> Leave Feedback
                                                                    </span>
                                                                )
                                                            )}
                                                        </div>
                                                        <h3 className="font-black text-slate-900 text-base sm:text-xl leading-tight truncate mb-1">
                                                            {order.product?.name || order.custom_product_name || 'Agri Product'}
                                                        </h3>
                                                        <p className="text-[10px] sm:text-[11px] font-bold text-primary/80 uppercase tracking-wider truncate">{order.title}</p>
                                                        <p className="text-xs text-slate-400 font-medium mt-1">{order.quantity} {order.unit} · {order.district}, {order.state}</p>
                                                    </div>
                                                </div>
                                                {/* Buyer Info */}
                                                <div className="flex items-center gap-3 bg-slate-50 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3">
                                                    <div className="size-9 sm:size-10 bg-white rounded-lg sm:rounded-xl flex items-center justify-center border border-slate-100 shadow-sm shrink-0">
                                                        <UserIcon size={16} className="text-slate-400" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Buyer</p>
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <p className="text-sm font-black text-slate-900 truncate">{order.buyer_name}</p>
                                                            <CreditScoreBadge
                                                                score={order.buyer_credit_score?.score}
                                                                level={order.buyer_credit_score?.level}
                                                                size="xs"
                                                                showLabel={false}
                                                            />
                                                        </div>
                                                        <p className="text-[10px] text-slate-500 font-medium">@{order.buyer_username}</p>
                                                    </div>
                                                    <a
                                                        href={`tel:${order.buyer_mobile}`}
                                                        onClick={(e) => e.stopPropagation()}
                                                        className="size-9 bg-slate-900 text-white rounded-xl flex items-center justify-center hover:bg-primary transition-all shadow-md shrink-0"
                                                        title={`Call ${order.buyer_name}`}
                                                    >
                                                        <PhoneCall size={15} />
                                                    </a>
                                                </div>
                                                {/* Action buttons row */}
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <div className="flex justify-start">
                                                        {(order.delivery_method === 'PICKUP'
                                                            ? ['ACCEPTED', 'PACKED', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CONFIRMED'].includes(order.status)
                                                            : ['SHIPPED', 'DELIVERED', 'COMPLETED', 'CONFIRMED'].includes(order.status) || (order.delivery_status && ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKED_UP', 'PICKUP_COMPLETED', 'IN_TRANSIT', 'EN_ROUTE', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CONFIRMED'].includes(order.delivery_status))
                                                        ) ? (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    window.open(`/invoice/${order.order_id || order.id}`, '_blank');
                                                                }}
                                                                className="px-4 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-md shadow-emerald-500/20 flex items-center gap-1.5"
                                                            >
                                                                <FileText size={12} /> Invoice
                                                            </button>
                                                        ) : (
                                                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                                Invoice Pending
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        {order.delivery_id && !['DELIVERED', 'CONFIRMED', 'COMPLETED'].includes(order.status) && !['DELIVERED', 'CONFIRMED', 'COMPLETED'].includes(order.delivery_status) && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setTrackingModalOrder(order);
                                                                }}
                                                                className="px-4 py-3 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-md shadow-blue-500/20 flex items-center gap-2"
                                                            >
                                                                <Navigation size={12} /> Track
                                                            </button>
                                                        )}
                                                        {order.credit_note_amount && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    window.open(`/credit-note/${order.order_id || order.id}`, '_blank');
                                                                }}
                                                                className="px-4 py-3 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-md shadow-red-500/20 flex items-center gap-1.5"
                                                            >
                                                                <ShieldAlert size={12} /> Credit Note
                                                            </button>
                                                        )}
                                                        {order.order_id && nextActionLabel[order.status] && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    handleUpdateOrderStatus(order.id, order.status);
                                                                }}
                                                                disabled={statusUpdating === order.id}
                                                                className="px-4 py-3 bg-primary text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-md shadow-primary/20 disabled:opacity-50"
                                                            >
                                                                {statusUpdating === order.id ? (
                                                                    <div className="size-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                                ) : nextActionLabel[order.status]}
                                                            </button>
                                                        )}
                                                        {hasTransporter && ['PACKED', 'SHIPPED', 'DELIVERED'].includes(order.status) && (
                                                            <span className="px-3 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5">
                                                                <Truck size={11} /> Transporter En Route
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </motion.div>
                                        );
                                    };
                                    return (
                                        <div className="space-y-6">
                                            {/* Tracking Modal */}
                                            <TransporterDetailsModal
                                                isOpen={!!trackingModalOrder}
                                                onClose={() => setTrackingModalOrder(null)}
                                                deliveryId={trackingModalOrder?.delivery_id}
                                            />
                                            {/* Search and Filters Bar */}
                                            <div className="flex flex-col gap-3">
                                                <div className="relative group">
                                                    <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-primary transition-colors" />
                                                    <input
                                                        type="text"
                                                        placeholder="Search by product name..."
                                                        value={orderSearchQuery}
                                                        onChange={(e) => setOrderSearchQuery(e.target.value)}
                                                        className="w-full pl-11 pr-4 py-3 rounded-2xl bg-white border border-slate-100 text-sm font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary/30 shadow-sm transition-all"
                                                    />
                                                </div>
                                                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full pb-1">
                                                    <div className="relative flex-1">
                                                        <Filter size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                        <select
                                                            value={orderStatusFilter}
                                                            onChange={(e) => setOrderStatusFilter(e.target.value)}
                                                            className="w-full pl-8 pr-3 py-2.5 bg-white border border-slate-100 rounded-xl text-xs font-black text-slate-600 focus:outline-none focus:ring-2 focus:ring-primary/20 appearance-none shadow-sm cursor-pointer hover:border-primary/30 transition-all"
                                                        >
                                                            {options?.order_statuses?.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                                                        </select>
                                                    </div>
                                                    <div className="relative flex-1">
                                                        <Calendar size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                        <input
                                                            type="date"
                                                            value={orderDateFilter}
                                                            onChange={(e) => setOrderDateFilter(e.target.value)}
                                                            className="w-full pl-8 pr-4 py-2.5 bg-white border border-slate-100 rounded-xl text-xs font-black text-slate-600 focus:outline-none focus:ring-2 focus:ring-primary/20 shadow-sm cursor-pointer hover:border-primary/30 transition-all"
                                                        />
                                                        {orderDateFilter && (
                                                            <button
                                                                onClick={() => setOrderDateFilter('')}
                                                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500"
                                                            >
                                                                <X size={13} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Pill Tab Switcher */}
                                            <div className="flex bg-slate-100 p-1.5 rounded-2xl gap-1.5 w-full">
                                                <button
                                                    onClick={() => setOrderTypeTab('AUCTION')}
                                                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 sm:px-5 sm:py-3 rounded-lg sm:rounded-xl font-black text-xs sm:text-sm transition-all whitespace-nowrap ${orderTypeTab === 'AUCTION'
                                                        ? 'bg-white text-amber-700 shadow-md shadow-amber-100'
                                                        : 'text-slate-400 hover:text-slate-700'
                                                        }`}
                                                >
                                                    <span className="text-sm sm:text-base">🏆</span>
                                                    <span>Auction Orders</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black ${orderTypeTab === 'AUCTION' ? 'bg-amber-100 text-amber-700' : 'bg-slate-200 text-slate-500'}`}>
                                                        {auctionOrders.length}
                                                    </span>
                                                </button>
                                                <button
                                                    onClick={() => setOrderTypeTab('FIXED')}
                                                    className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 sm:px-5 sm:py-3 rounded-lg sm:rounded-xl font-black text-xs sm:text-sm transition-all whitespace-nowrap ${orderTypeTab === 'FIXED'
                                                        ? 'bg-white text-emerald-700 shadow-md shadow-emerald-100'
                                                        : 'text-slate-400 hover:text-slate-700'
                                                        }`}
                                                >
                                                    <span className="text-sm sm:text-base">🛒</span>
                                                    <span>Direct Buy</span>
                                                    <span className={`px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-black ${orderTypeTab === 'FIXED' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
                                                        {directOrders.length}
                                                    </span>
                                                </button>
                                            </div>

                                            {/* Sub-header */}
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                                                <p className="text-xs sm:text-sm text-slate-400 font-bold">
                                                    {activeOrders.length} {orderTypeTab === 'AUCTION' ? 'auction won' : 'direct purchase'}{activeOrders.length !== 1 ? 's' : ''}
                                                </p>
                                                <p className="text-xs sm:text-sm font-black text-slate-900">
                                                    ₹{activeOrders.reduce((s, o) => s + (parseFloat(o.settled_price || o.total_price || 0) - parseFloat(o.platform_fee || 0) - parseFloat(o.platform_gst || 0)), 0).toLocaleString()} net earned
                                                </p>
                                            </div>

                                            {/* Orders */}
                                            {activeOrders.length === 0 ? (
                                                <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
                                                    <div className="size-16 bg-slate-100 rounded-3xl flex items-center justify-center text-3xl">
                                                        {orderTypeTab === 'AUCTION' ? '🏆' : '🛒'}
                                                    </div>
                                                    <h3 className="text-lg font-bold text-slate-500">No {orderTypeTab === 'AUCTION' ? 'Auction' : 'Direct Buy'} Orders Yet</h3>
                                                    <p className="text-sm text-slate-400 font-medium max-w-xs">Orders from this type will appear here once buyers complete a purchase.</p>
                                                </div>
                                            ) : (
                                                <div className="space-y-4">
                                                    {activeOrders.map((order, idx) => <OrderCard key={order.id} order={order} idx={idx} />)}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })()}
                            </motion.div>
                        )}

                        {activeTab === 'dashboard' && (
                            <motion.div
                                key="overview"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="p-4 md:p-6 space-y-6 bg-[#f5f7fb] overflow-y-auto max-h-full scrollbar-hide"
                            >
                                <div className="mx-auto w-full max-w-7xl space-y-5">
                                    {/* Row 1: Header */}
                                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                        <div className="space-y-1">
                                            <div className="inline-flex items-center gap-2 rounded-full border border-[#c9c6f2] bg-[#ecebfa] px-3.5 py-1.5 text-[9px] font-black uppercase tracking-[0.25em] text-[#153f86] w-fit shadow-sm">
                                                <span className="size-1.5 rounded-full bg-[#153f86] animate-pulse" />
                                                Enterprise Command Active
                                            </div>
                                            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight tracking-tight">
                                                {(() => {
                                                    const hour = new Date().getHours();
                                                    if (hour < 12) return 'Good Morning';
                                                    if (hour < 17) return 'Good Afternoon';
                                                    if (hour < 21) return 'Good Evening';
                                                    return 'Good Night';
                                                })()}, <span className="text-[#153f86] font-serif font-extrabold">{sellerProfile?.first_name || user.name?.split(' ')[0] || 'Partner'}</span>
                                            </h1>
                                            <p className="text-xs font-semibold text-[#5A6553] max-w-xl">Here's a comprehensive view of your enterprise's performance and status.</p>
                                        </div>
                                    </div>

                                    <WeatherIntelligenceWidget role="seller" />

                                    {/* Low Stock Alerts */}
                                    {(() => {
                                        const lowStockItems = listings.filter(l => l.low_stock_threshold > 0 && l.quantity > 0 && l.quantity <= l.low_stock_threshold);
                                        if (lowStockItems.length === 0) return null;

                                        return (
                                            <motion.div
                                                initial={{ opacity: 0, scale: 0.95 }}
                                                animate={{ opacity: 1, scale: 1 }}
                                                className="bg-amber-50 border-2 border-amber-100 rounded-3xl p-6 flex flex-col md:flex-row items-center gap-6 shadow-xl shadow-amber-900/5 relative overflow-hidden"
                                            >
                                                <div className="absolute top-0 right-0 p-12 bg-amber-200/20 rounded-full blur-3xl translate-x-1/2 -translate-y-1/2" />
                                                <div className="bg-white p-4 rounded-2xl shadow-sm shrink-0 border border-amber-100">
                                                    <AlertCircle size={24} className="text-amber-500 animate-pulse" />
                                                </div>
                                                <div className="flex-1 text-center md:text-left">
                                                    <h3 className="text-lg font-black text-amber-900 mb-1 leading-tight flex items-center gap-3 justify-center md:justify-start">
                                                        Inventory Intelligence Alert
                                                        <span className="px-3 py-1 bg-amber-500 text-white rounded-full text-[10px] font-black uppercase tracking-widest">{lowStockItems.length} {lowStockItems.length === 1 ? 'Item' : 'Items'}</span>
                                                    </h3>
                                                    <p className="text-amber-800/70 text-xs font-bold leading-relaxed max-w-2xl">
                                                        Your commercial stock is reaching critical levels for <span className="text-amber-900 font-black">"{lowStockItems[0].product?.name || lowStockItems[0].custom_product_name}"</span> {lowStockItems.length > 1 ? `and ${lowStockItems.length - 1} other listings.` : 'listing.'} Replenish now to avoid service disruption.
                                                    </p>
                                                </div>
                                                <button
                                                    onClick={() => setActiveTab('listings')}
                                                    className="w-full md:w-auto px-6 py-3 bg-amber-600 text-white rounded-xl font-black shadow-xl shadow-amber-200 hover:bg-amber-700 hover:scale-105 transition-all flex items-center justify-center gap-2 text-xs uppercase tracking-tighter"
                                                >
                                                    Manage Stock <TrendingUp size={16} />
                                                </button>
                                            </motion.div>
                                        );
                                    })()}

                                    {/* Row 2: Metrics Cards */}
                                    <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                                        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/60 bg-white px-5 py-4 shadow-sm hover:border-[#153f86]/30 transition-all">
                                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f0effc] text-[#153f86] border border-[#dbdafa]">
                                                <Store size={18} />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[9px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Listings Active</p>
                                                <p className="text-xl font-black text-slate-800">{listings.filter(l => l.status === 'ACTIVE').length}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/60 bg-white px-5 py-4 shadow-sm hover:border-[#153f86]/30 transition-all">
                                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f0effc] text-[#153f86] border border-[#dbdafa]">
                                                <TrendingUp size={18} />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[9px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Total Earned</p>
                                                <p className="text-xl font-black text-slate-800">₹{wallet?.total_earned?.toLocaleString() || '0'}</p>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/60 bg-white px-5 py-4 shadow-sm hover:border-[#153f86]/30 transition-all cursor-pointer" onClick={() => setActiveTab('wallet')}>
                                            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#f0effc] text-[#153f86] border border-[#dbdafa]">
                                                <Wallet size={18} />
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[9px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Withdrawable Balance</p>
                                                <p className="text-xl font-black text-slate-800">₹{wallet?.balance?.toLocaleString() || '0'}</p>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Row 3: Trust Score Card */}
                                    {(() => {
                                        const score = sellerProfile?.credit_score?.score ?? 95;
                                        return (
                                            <div className="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                                                {/* Left Panel: Gauge */}
                                                <div className="lg:col-span-4 flex flex-col items-center justify-center relative border-b lg:border-b-0 lg:border-r border-slate-100 pb-6 lg:pb-0 lg:pr-8">
                                                    <div className="relative size-32 flex items-center justify-center">
                                                        <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100">
                                                            <circle
                                                                cx="50"
                                                                cy="50"
                                                                r="38"
                                                                fill="none"
                                                                stroke="#F1F3F0"
                                                                strokeWidth="6"
                                                            />
                                                            <circle
                                                                cx="50"
                                                                cy="50"
                                                                r="38"
                                                                fill="none"
                                                                stroke="#153f86"
                                                                strokeWidth="6"
                                                                strokeDasharray="238.76"
                                                                strokeDashoffset={238.76 - (238.76 * score) / 100}
                                                                strokeLinecap="round"
                                                                transform="rotate(-90 50 50)"
                                                                className="transition-all duration-1000 ease-out"
                                                            />
                                                        </svg>
                                                        <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
                                                            <span className="text-3xl font-black text-slate-800 tracking-tight leading-none">{score}</span>
                                                            <span className="text-[7.5px] font-black text-[#8D9686] uppercase tracking-widest mt-1">OUT OF 100</span>
                                                        </div>
                                                    </div>
                                                    <div className="mt-3 text-center">
                                                        <span className={`text-xs font-black uppercase tracking-wider block mb-1 ${score >= 90 ? 'text-[#153f86]' : score >= 70 ? 'text-[#E2B13C]' : 'text-[#D35C5C]'}`}>
                                                            {score >= 90 ? 'EXCELLENT' : score >= 70 ? 'TRUSTED' : 'RISKY'}
                                                        </span>
                                                        <div className="flex gap-0.5 justify-center">
                                                            {[1, 2, 3].map(i => (
                                                                <Star
                                                                    key={i}
                                                                    size={10}
                                                                    fill={i <= (score >= 90 ? 3 : score >= 70 ? 2 : 1) ? '#F5B80B' : 'none'}
                                                                    className={i <= (score >= 90 ? 3 : score >= 70 ? 2 : 1) ? 'text-[#F5B80B]' : 'text-[#D5D9CC]'}
                                                                />
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Middle Panel: Indicator bar */}
                                                <div className="lg:col-span-4 flex flex-col justify-center space-y-5 px-2">
                                                    <div className="space-y-1.5">
                                                        <div className="flex items-center gap-1.5">
                                                            <h4 className="text-xs font-black text-[#153f86] uppercase tracking-widest">Trust Score</h4>
                                                            <Info size={12} className="text-[#153f86] cursor-pointer" />
                                                        </div>
                                                        <p className="text-[11px] font-medium text-[#7C8275] leading-relaxed">Your reliability and credibility on our platform</p>
                                                    </div>

                                                    {/* Dynamic slider */}
                                                    <div className="space-y-1.5 pt-2">
                                                        <div className="relative pt-3.5 pb-1">
                                                            {/* Pointer arrow above the bar */}
                                                            <div className="absolute top-0 left-0 right-0 h-3">
                                                                <div
                                                                    className="absolute bottom-0 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px] border-t-[#153f86] transition-all duration-1000 ease-out"
                                                                    style={{ left: `calc(${score}% - 5px)` }}
                                                                />
                                                            </div>
                                                            {/* The bar */}
                                                            <div className="relative h-1.5 w-full bg-[#EAECE6] rounded-full flex overflow-hidden">
                                                                <div
                                                                    className="w-[70%] h-full bg-[#D35C5C] cursor-pointer transition-all duration-300 hover:brightness-105"
                                                                    title="Risky"
                                                                    onMouseEnter={() => setHoveredSegment('risky')}
                                                                    onMouseLeave={() => setHoveredSegment(null)}
                                                                    onTouchStart={() => setHoveredSegment('risky')}
                                                                    onTouchEnd={() => setHoveredSegment(null)}
                                                                />
                                                                <div
                                                                    className="w-[20%] h-full bg-[#E2B13C] cursor-pointer transition-all duration-300 hover:brightness-105"
                                                                    title="Trusted"
                                                                    onMouseEnter={() => setHoveredSegment('trusted')}
                                                                    onMouseLeave={() => setHoveredSegment(null)}
                                                                    onTouchStart={() => setHoveredSegment('trusted')}
                                                                    onTouchEnd={() => setHoveredSegment(null)}
                                                                />
                                                                <div
                                                                    className="w-[10%] h-full bg-[#153f86] cursor-pointer transition-all duration-300 hover:brightness-105"
                                                                    title="Excellent"
                                                                    onMouseEnter={() => setHoveredSegment('excellent')}
                                                                    onMouseLeave={() => setHoveredSegment(null)}
                                                                    onTouchStart={() => setHoveredSegment('excellent')}
                                                                    onTouchEnd={() => setHoveredSegment(null)}
                                                                />
                                                            </div>
                                                        </div>
                                                        {/* Label indicators below */}
                                                        <div className="flex text-[9px] font-black uppercase tracking-wider mt-1">
                                                            <div
                                                                className={`w-[70%] text-center cursor-pointer transition-all duration-300 origin-top ${hoveredSegment === 'risky' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                                                    }`}
                                                                onMouseEnter={() => setHoveredSegment('risky')}
                                                                onMouseLeave={() => setHoveredSegment(null)}
                                                                onTouchStart={() => setHoveredSegment('risky')}
                                                                onTouchEnd={() => setHoveredSegment(null)}
                                                            >
                                                                <p className="text-[#D35C5C]">Risky</p>
                                                                <p className="text-[#8D9686] mt-0.5">0 - 70</p>
                                                            </div>
                                                            <div
                                                                className={`w-[20%] text-center cursor-pointer transition-all duration-300 origin-top ${hoveredSegment === 'trusted' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                                                    }`}
                                                                onMouseEnter={() => setHoveredSegment('trusted')}
                                                                onMouseLeave={() => setHoveredSegment(null)}
                                                                onTouchStart={() => setHoveredSegment('trusted')}
                                                                onTouchEnd={() => setHoveredSegment(null)}
                                                            >
                                                                <p className="text-[#E2B13C]">Trusted</p>
                                                                <p className="text-[#8D9686] mt-0.5">70 - 90</p>
                                                            </div>
                                                            <div
                                                                className={`w-[10%] text-center cursor-pointer transition-all duration-300 origin-top ${hoveredSegment === 'excellent' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                                                    }`}
                                                                onMouseEnter={() => setHoveredSegment('excellent')}
                                                                onMouseLeave={() => setHoveredSegment(null)}
                                                                onTouchStart={() => setHoveredSegment('excellent')}
                                                                onTouchEnd={() => setHoveredSegment(null)}
                                                            >
                                                                <p className="text-[#153f86]">Excellent</p>
                                                                <p className="text-[#8D9686] mt-0.5">90+</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Right Panel: Score Factors */}
                                                <div className="lg:col-span-4 flex flex-col justify-center space-y-4 border-t lg:border-t-0 lg:border-l border-slate-100 pt-6 lg:pt-0 lg:pl-8">
                                                    <h4 className="text-[10px] font-black text-[#8D9686] uppercase tracking-widest mb-1">Score Factors</h4>
                                                    <div className="space-y-3.5">
                                                        {[
                                                            { label: "Trade Success Rate", value: "Excellent", icon: TrendingUp },
                                                            { label: "On-time Fulfillment", value: "Excellent", icon: Calendar },
                                                            { label: "Buyer Feedback", value: "Excellent", icon: MessageSquare },
                                                            { label: "Account Standing", value: "Excellent", icon: Shield }
                                                        ].map((factor, idx) => (
                                                            <div key={idx} className="flex items-center justify-between text-xs font-bold">
                                                                <div className="flex items-center gap-2.5 text-slate-700">
                                                                    <div className="size-8 rounded-full bg-[#f0effc] border border-[#dbdafa] flex items-center justify-center text-[#153f86]">
                                                                        <factor.icon size={14} />
                                                                    </div>
                                                                    <span>{factor.label}</span>
                                                                </div>
                                                                <span className="text-[#153f86] font-extrabold">{factor.value}</span>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })()}

                                    {/* Row 4: Two-column grid (Recent Listings & Verification Status) */}
                                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                                        {/* Left Column: My Recent Listings */}
                                        <div className="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-300">
                                            <div>
                                                <div className="flex items-center justify-between mb-6">
                                                    <div className="flex flex-col">
                                                        <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-[#153f86] mb-1">Commercial Inventory</h3>
                                                        <h4 className="text-lg font-black text-slate-900 leading-none">My Recent Listings</h4>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <button onClick={() => setActiveTab('listings')} className="text-[10px] font-black uppercase text-[#153f86] tracking-widest hover:underline flex items-center gap-1">
                                                            View All <ChevronRight size={12} />
                                                        </button>
                                                        <div className="size-7 rounded-xl bg-[#f0effc] text-[#153f86] flex items-center justify-center border border-[#dbdafa]">
                                                            <Store size={14} />
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                    {listings.slice(0, 4).map(listing => (
                                                        <div key={listing.id} className="flex items-center gap-3.5 p-3.5 rounded-2xl bg-slate-50 border border-slate-100 hover:border-[#153f86]/20 transition-all group cursor-pointer" onClick={() => setActiveTab('listings')}>
                                                            <div className="size-12 rounded-xl overflow-hidden shadow-sm shrink-0">
                                                                <img
                                                                    src={listing.images?.length > 0 ? getMediaUrl(listing.images[0]) : 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?q=80&w=2045&auto=format&fit=crop'}
                                                                    className="w-full h-full object-cover"
                                                                    alt=""
                                                                />
                                                            </div>
                                                            <div className="flex-1 min-w-0">
                                                                <h4 className="text-xs font-black text-slate-800 truncate uppercase tracking-tight">{listing.title}</h4>
                                                                <p className="text-[9px] font-bold text-slate-400 uppercase">{listing.category?.name || 'Uncategorized'}</p>
                                                            </div>
                                                            <div className="text-right shrink-0">
                                                                <p className="text-xs font-black text-[#153f86]">₹{listing.base_price.toLocaleString()}</p>
                                                                <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded-md ${listing.status === 'ACTIVE' ? 'bg-[#f0effc] text-[#153f86]' : 'bg-orange-100 text-orange-600'}`}>{listing.status}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                    {listings.length === 0 && (
                                                        <div className="text-center py-10 col-span-2">
                                                            <div className="size-12 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-2 border border-slate-100">
                                                                <Store className="text-slate-350" size={24} />
                                                            </div>
                                                            <p className="text-slate-800 font-black text-xs uppercase tracking-tight">No Active Listings</p>
                                                            <p className="text-slate-450 text-[9px] font-bold uppercase tracking-widest">Start selling on the marketplace</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right Column: Security & Verification Status */}
                                        {(() => {
                                            if (sellerProfile?.profile_status === 'Rejected') {
                                                return (
                                                    <div className="rounded-3xl border-2 border-red-100 bg-red-50 p-6 flex flex-col justify-between hover:shadow-md transition-all duration-300">
                                                        <div>
                                                            <div className="flex items-center justify-between mb-6">
                                                                <div className="flex flex-col">
                                                                    <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-red-600 mb-1">Verification Rejected</h3>
                                                                    <h4 className="text-lg font-black text-red-900 leading-none">Application Disapproved</h4>
                                                                </div>
                                                                <div className="size-7 rounded-xl bg-red-100 text-red-600 flex items-center justify-center border border-red-200">
                                                                    <ShieldX size={14} />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-3">
                                                                <p className="text-red-700/80 text-xs font-bold leading-relaxed">Your merchant registration could not be verified due to mismatch or invalid documents.</p>
                                                                <div className="bg-white border border-red-200 rounded-xl p-3.5 shadow-sm">
                                                                    <p className="text-[10px] font-black uppercase tracking-widest text-red-500 mb-1">Reason for Rejection</p>
                                                                    <p className="text-xs font-medium text-red-700">"{sellerProfile?.rejection_reason || 'No specific reason provided.'}"</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => setActiveTab('profile')}
                                                            className="w-full mt-6 rounded-2xl bg-red-600 py-3.5 text-[10px] font-black uppercase tracking-widest text-white shadow-md shadow-red-200 hover:bg-red-700 hover:scale-[1.02] active:scale-[0.98] transition-all border border-red-600 flex items-center justify-center gap-1.5"
                                                        >
                                                            Fix Profile & Resubmit ➔
                                                        </button>
                                                    </div>
                                                );
                                            } else if (!sellerProfile || (!sellerProfile?.id_verified && sellerProfile?.profile_status === 'Pending' && !sellerProfile?.id_document_url) || sellerProfile?.profile_status === 'Incomplete') {
                                                return (
                                                    <div className="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-300">
                                                        <div>
                                                            <div className="flex items-center justify-between mb-6">
                                                                <div className="flex flex-col">
                                                                    <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-[#153f86] mb-1">Verification Required</h3>
                                                                    <h4 className="text-lg font-black text-slate-900 leading-none">Complete KYC Setup</h4>
                                                                </div>
                                                                <div className="size-7 rounded-xl bg-[#f0effc] text-[#153f86] flex items-center justify-center border border-[#dbdafa]">
                                                                    <AlertCircle size={14} />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-3">
                                                                <p className="text-slate-500 text-xs font-medium leading-relaxed">Unlock complete platform capabilities, unlimited listing creation, and direct payout processing by verifying your identity credentials.</p>
                                                                <div className="bg-slate-50 border border-slate-100 rounded-xl p-3.5 shadow-inner text-slate-700 text-[10px] font-bold flex flex-col gap-1.5">
                                                                    <div className="flex items-center gap-1.5"><span>🔒</span> Bank verification pending</div>
                                                                    <div className="flex items-center gap-1.5"><span>🔒</span> Government ID authentication needed</div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => {
                                                                const newParams = new URLSearchParams(searchParams);
                                                                newParams.set('tab', 'profile');
                                                                newParams.set('mode', 'edit');
                                                                setSearchParams(newParams);
                                                            }}
                                                            className="w-full mt-6 rounded-2xl bg-[#153f86] py-3.5 text-[10px] font-black uppercase tracking-widest text-white shadow-md shadow-[#153f86]/20 hover:bg-[#153f86]/90 hover:scale-[1.02] active:scale-[0.98] transition-all border border-[#153f86] flex items-center justify-center gap-1.5"
                                                        >
                                                            Start KYC Process <ChevronRight size={14} />
                                                        </button>
                                                    </div>
                                                );
                                            } else if (!sellerProfile?.id_verified) {
                                                return (
                                                    <div className="rounded-3xl border border-amber-200/60 bg-amber-50 p-6 shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-300">
                                                        <div>
                                                            <div className="flex items-center justify-between mb-6">
                                                                <div className="flex flex-col">
                                                                    <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-amber-600 mb-1">Under Review</h3>
                                                                    <h4 className="text-lg font-black text-slate-900 leading-none">Verification Pending</h4>
                                                                </div>
                                                                <div className="size-7 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center border border-amber-200">
                                                                    <Clock size={14} />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-3">
                                                                <p className="text-slate-600 text-xs font-medium leading-relaxed">Your identity documents and bank details are currently being reviewed by our team. This usually takes 1-2 business days.</p>
                                                            </div>
                                                        </div>
                                                    </div>
                                                );
                                            } else {
                                                // Success / Verified State!
                                                return (
                                                    <div className="rounded-3xl border border-slate-200/60 bg-white p-6 shadow-sm flex flex-col justify-between hover:shadow-md transition-all duration-300 group/card">
                                                        <div>
                                                            <div className="flex items-center justify-between mb-6">
                                                                <div className="flex flex-col">
                                                                    <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-[#153f86] mb-1">Identity & Bank Status</h3>
                                                                    <h4 className="text-lg font-black text-slate-900 leading-none">Verified Merchant Profile</h4>
                                                                </div>
                                                                <div className="size-7 rounded-xl bg-[#f0effc] text-[#153f86] flex items-center justify-center border border-[#dbdafa]">
                                                                    <ShieldCheck size={14} />
                                                                </div>
                                                            </div>
                                                            <div className="space-y-4">
                                                                <div className="flex items-center gap-3">
                                                                    <div className="relative shrink-0">
                                                                        {(() => {
                                                                            let photoUrl = sellerProfile?.photo_url;
                                                                            if (photoUrl && photoUrl.length > 100 && !photoUrl.startsWith('data:') && !photoUrl.startsWith('http')) {
                                                                                photoUrl = `data:image/jpeg;base64,${photoUrl}`;
                                                                            }
                                                                            return photoUrl ? (
                                                                                <div className="size-12 rounded-xl bg-center bg-cover border border-slate-100" style={{ backgroundImage: `url(${photoUrl})` }} />
                                                                            ) : (
                                                                                <div className="size-12 rounded-xl bg-slate-900 flex items-center justify-center text-white font-black text-sm">
                                                                                    {user.name?.[0]?.toUpperCase()}
                                                                                </div>
                                                                            );
                                                                        })()}
                                                                        <div className="absolute -bottom-1 -right-1 bg-[#153f86] text-white rounded-full p-0.5 border border-white">
                                                                            <Check size={8} strokeWidth={4} />
                                                                        </div>
                                                                    </div>
                                                                    <div>
                                                                        <h4 className="text-sm font-black text-slate-800 leading-none flex items-center gap-1">
                                                                            {[sellerProfile.first_name, sellerProfile.last_name].filter(Boolean).join(' ')}
                                                                        </h4>
                                                                        <p className="text-[9px] font-bold text-slate-400 uppercase mt-1">KYC Level: Premium verified</p>
                                                                    </div>
                                                                </div>

                                                                <div className="grid grid-cols-2 gap-3">
                                                                    <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 shadow-inner">
                                                                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-1 leading-none">ID Document</p>
                                                                        <p className="text-xs font-black text-slate-750 uppercase">{sellerProfile.id_type || 'AADHAAR'}</p>
                                                                        <p className="text-[9px] font-medium text-slate-400 mt-0.5">•••• {sellerProfile.id_number?.slice(-4) || '3210'}</p>
                                                                    </div>
                                                                    <div className="rounded-xl border border-slate-100 bg-slate-50/50 p-3 shadow-inner">
                                                                        <p className="text-[8px] font-black uppercase tracking-widest text-slate-400 mb-1 leading-none">Bank Payouts</p>
                                                                        <span className="inline-block bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-full px-2 py-0.5 text-[8px] font-black uppercase tracking-wider mt-0.5">
                                                                            {sellerProfile.payout_enabled ? 'Active' : 'Active'}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                                                            <div className="flex items-center gap-2">
                                                                <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Payout Account Linked</span>
                                                            </div>
                                                            <button
                                                                onClick={() => setActiveTab('profile')}
                                                                className="text-[10px] font-black uppercase text-[#153f86] tracking-widest hover:underline flex items-center gap-1"
                                                            >
                                                                View Details ➔
                                                            </button>
                                                        </div>
                                                    </div>
                                                );
                                            }
                                        })()}
                                    </div>
                                </div>
                            </motion.div>
                        )}
                        {activeTab === 'notifications' && (
                            <motion.div
                                key="notifications-view"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                            >
                                <NotificationsView />
                            </motion.div>
                        )}
                    </AnimatePresence>
                </main>
            </div>

            {/* Mobile Nav Overlay */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <div className="fixed inset-0 z-[100] lg:hidden">
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                            onClick={() => setIsMobileMenuOpen(false)}
                        />
                        <motion.div
                            className="absolute left-0 top-0 bottom-0 w-[80vw] max-w-[310px] bg-white shadow-2xl flex flex-col z-10 overflow-hidden"
                            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        >
                            {/* Mobile Menu Header */}
                            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0">
                                <div className="flex items-center gap-3">
                                    <div className="bg-[#153f86] p-2 rounded-xl shadow-md shadow-[#153f86]/20">
                                        <ShoppingBag size={18} className="text-white" />
                                    </div>
                                    <div>
                                        <span className="text-base font-bold text-slate-900 font-sans block leading-none">VAMAN</span>
                                        <span className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.2em] block">Seller Command</span>
                                    </div>
                                </div>
                                <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-slate-400 bg-slate-50 rounded-xl">
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Scrollable container for the rest of mobile menu content */}
                            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col justify-between min-h-0">
                                <div>
                                    {/* User info strip */}
                                    <div className="px-4 py-3 bg-slate-50 border-b border-slate-100 flex items-center gap-3">
                                        <div className="size-10 rounded-xl bg-slate-900 flex items-center justify-center text-white font-black text-sm shrink-0">
                                            {user.name?.[0]?.toUpperCase() || 'S'}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-sm font-black text-slate-900 truncate">{user.name || 'Partner'}</p>
                                            <p className="text-[10px] font-bold text-slate-400 truncate">{user.mobile_number}</p>
                                        </div>
                                    </div>

                                    {/* Menu items list */}
                                    <div className="px-3 py-4 space-y-1">
                                        {menuItems.map(item => (
                                            <button
                                                key={item.id}
                                                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-bold transition-all ${activeTab === item.id
                                                    ? 'bg-[#dce6f7] text-[#153f86] font-black'
                                                    : 'text-slate-700 hover:bg-slate-50'
                                                    }`}
                                                onClick={() => {
                                                    setIsMobileMenuOpen(false);
                                                    if (item.id === 'market') navigate('/marketplace');
                                                    else setActiveTab(item.id);
                                                }}
                                            >
                                                <item.icon size={18} className={`shrink-0 ${activeTab === item.id ? 'text-[#153f86]' : 'text-slate-500'}`} />
                                                <span className="font-bold tracking-tight text-[13px]">{item.label}</span>
                                                {item.badge ? (
                                                    <span className="ml-auto px-2 py-0.5 bg-[#153f86] text-white rounded-full text-[9px] font-black shrink-0">{item.badge}</span>
                                                ) : activeTab === item.id && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[#153f86] shrink-0" />}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Footer */}
                                <div className="px-4 py-4 border-t border-slate-100 space-y-3 mt-auto">
                                    <div className="px-1">
                                        <RoleSwitcher />
                                    </div>
                                    <button
                                        onClick={authLogout}
                                        className="w-full flex items-center gap-3 px-4 py-3 bg-red-50 text-red-600 rounded-2xl text-sm font-black hover:bg-red-600 hover:text-white transition-all"
                                    >
                                        <LogOut size={16} />
                                        Sign Out
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

const DetailItem = ({ label, value }) => (
    <div className="space-y-1.5">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block pl-0.5">
            {label}
        </label>
        <div className="text-base text-slate-900 font-bold leading-tight px-0.5">
            {value || <span className="text-stone-300 font-medium">Pending Update</span>}
        </div>
    </div>
);

export default SellerDashboard;
