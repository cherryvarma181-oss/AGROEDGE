import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
    LayoutDashboard, LogOut, User as UserIcon,
    Phone, ShieldCheck, MapPin, Sprout,
    Home, ClipboardList, Settings, UserCheck,
    Check, Shield, Info, Menu, X, AlertCircle, ChevronRight,
    ShoppingBag, Store, Package, PhoneCall, TrendingUp, Calendar,
    Search, Filter, Wallet, Landmark, ArrowUpRight, ArrowDownRight, CreditCard, Clock, History, Plus,
    Award, Star, MessageSquare, Navigation, Heart, ShieldAlert, FileText, Truck, Tag
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import FaceVerificationFlow from '../components/common/FaceVerificationFlow';
import FarmerProfileForm from '../components/forms/FarmerProfileForm';
import { farmerService } from '../services/farmer';
import marketService from '../services/market';
import walletService from '../services/wallet';
import { logisticsService } from '../services/logistics';
import { authService } from '../services/auth';
import ListingManagement from '../components/dashboard/ListingManagement';
import SEO from '../components/common/SEO';
import { useAuth } from '../context/AuthContext';
import NotificationBell from '../components/common/NotificationBell';
import SystemSettings from '../components/dashboard/SystemSettings';
import TransporterDetailsModal from '../components/logistics/TransporterDetailsModal';
import NotificationsView from '../components/dashboard/NotificationsView';
import Certifications from '../components/certifications/FarmerCertifications';
import DemandBoard from '../components/market/DemandBoard';
import ReviewList from '../components/product/ReviewList';
import TrustGauge from '../components/common/TrustGauge';
import TrustScoreHistory from '../components/dashboard/TrustScoreHistory';
import RoleSwitcher from '../components/common/RoleSwitcher';
import CreditScoreBadge from '../components/common/CreditScoreBadge';
import FarmerWalletView from '../components/dashboard/FarmerWalletView';
import UserDisputesCenter from '../components/dashboard/UserDisputesCenter';
import MarketIntelligenceWidget from '../components/dashboard/MarketIntelligenceWidget';
import WeatherIntelligenceWidget from '../components/dashboard/WeatherIntelligenceWidget';
import { playNotificationSound, playSuccessSound } from '../utils/notificationSound';
import { useOptions } from '../hooks/useOptions';

const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    if (url.startsWith('data:')) return url;
    if (url.startsWith('/mock-images') || url.startsWith('mock-images')) return url;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
    return `${baseUrl}${url}`;
};

const deduplicateOrders = (orders) => {
    if (!orders) return [];
    const unique = [];
    const seen = new Set();
    orders.forEach(o => {
        const key = `${o.listing_id || ''}-${o.buyer_name || o.buyer_username || o.buyer_mobile || ''}-${o.quantity || ''}-${o.settled_price || ''}`;
        if (!seen.has(key)) {
            seen.add(key);
            unique.push(o);
        }
    });
    return unique;
};



const formatOrderDate = (dateStr) => {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    const day = d.getDate();
    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const month = months[d.getMonth()];
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12;
    hours = hours ? hours : 12;
    const hourStr = hours.toString().padStart(2, '0');
    return `${day} ${month} ${year}, ${hourStr}:${minutes} ${ampm}`;
};

const FarmerDashboard = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const { accessToken, user: authUser, setUser: setAuthUser, logout: authLogout } = useAuth();

    // Read from URL or default
    const activeTab = searchParams.get('tab') || 'dashboard';
    const profileMode = searchParams.get('mode') || 'view';
    const [headerSearchQuery, setHeaderSearchQuery] = useState('');
    const [wishlistItems, setWishlistItems] = useState([]);

    const fetchWishlist = async () => {
        try {
            const res = await marketService.getMyWishlist();
            setWishlistItems(res || []);
        } catch (err) {
            console.error("Error fetching wishlist:", err);
        }
    };

    const toggleWishlist = async (listing) => {
        if (String(listing.id).startsWith('mock-')) {
            const isSaved = wishlistItems.some(w => w.id === listing.id);
            let updated;
            if (isSaved) {
                updated = wishlistItems.filter(w => w.id !== listing.id);
            } else {
                updated = [...wishlistItems, listing];
            }
            setWishlistItems(updated);
            const savedLocal = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
            let updatedLocal;
            if (isSaved) {
                updatedLocal = savedLocal.filter(id => id !== listing.id);
            } else {
                updatedLocal = [...savedLocal, listing.id];
            }
            localStorage.setItem('marketplace_wishlist', JSON.stringify(updatedLocal));
            window.dispatchEvent(new Event('wishlist-updated'));
            return;
        }

        try {
            await marketService.toggleWishlist(listing.id);
            await fetchWishlist();
            window.dispatchEvent(new Event('wishlist-updated'));
        } catch (err) {
            console.error("Error toggling wishlist:", err);
        }
    };

    useEffect(() => {
        fetchWishlist();
        const handleWishlistUpdate = () => {
            fetchWishlist();
        };
        window.addEventListener('wishlist-updated', handleWishlistUpdate);
        return () => window.removeEventListener('wishlist-updated', handleWishlistUpdate);
    }, []);

    // Redirect admins attempting to visit the farmer dashboard
    useEffect(() => {
        if (authUser?.role === 'admin') {
            navigate('/admin/dashboard', { replace: true });
        } else if (authUser?.role === 'buyer') {
            navigate('/buyer-dashboard', { replace: true });
        } else if (authUser?.role === 'seller') {
            navigate('/seller-dashboard', { replace: true });
        }
        if (activeTab === 'market') {
            navigate('/marketplace');
        }
    }, [authUser, navigate, activeTab]);

    // Use user data from AuthContext (in-memory, never localStorage)
    const [user, setUser] = useState(authUser || {});
    const [farmerProfile, setFarmerProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [auctionOrders, setAuctionOrders] = useState([]);
    const [directOrders, setDirectOrders] = useState([]);
    const [ordersLoading, setOrdersLoading] = useState(false);
    const [orderTypeTab, setOrderTypeTab] = useState('AUCTION');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [statusUpdating, setStatusUpdating] = useState(null); // id of order being updated
    const [wallet, setWallet] = useState(null);
    const [listings, setListings] = useState([]);
    const { options } = useOptions();
    const [listingsLoading, setListingsLoading] = useState(false);
    const [shipments, setShipments] = useState([]);
    const [shipmentsLoading, setShipmentsLoading] = useState(false);

    // Trust Score State
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
    const [hoveredSegment, setHoveredSegment] = useState(null);

    useEffect(() => {
        const handleScoreUpdate = (e) => {
            console.log("Real-time Trust Score Update Received:", e.detail);
            if (e.detail && e.detail.new_score !== undefined) {
                setFarmerProfile(prev => prev ? {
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

    // Search and Filter State for Orders Received
    const [orderSearchQuery, setOrderSearchQuery] = useState('');
    const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
    const [orderDateFilter, setOrderDateFilter] = useState('');
    const [dateFocused, setDateFocused] = useState(false);
    const [trackingModalOrder, setTrackingModalOrder] = useState(null);

    const setActiveTab = (tab) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', tab);
        // When switching tabs, clear the mode and step to ensure we land on the default view
        if (tab !== activeTab) {
            newParams.delete('mode');
            newParams.delete('step');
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
            const res = await farmerService.getMyProfile();
            if (res.data) {
                setFarmerProfile(res.data);
                if (!searchParams.get('mode')) {
                    setProfileMode('view');
                }
                // Update name in AuthContext
                const fullName = [res.data.first_name, res.data.middle_name, res.data.last_name].filter(Boolean).join(' ');
                const updatedUser = { ...user, has_profile: true, name: fullName };
                setUser(updatedUser);
                setAuthUser(updatedUser);
            } else {
                console.log("New user - no profile found yet. Switching to setup mode.");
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

    const fetchWallet = async () => {
        try {
            const res = await walletService.getWallet();
            setWallet(res);
        } catch (err) {
            console.error("Error fetching wallet:", err);
        }
    };

    const fetchListings = async () => {
        setListingsLoading(true);
        try {
            const data = await marketService.getMyListings();
            setListings(data || []);
        } catch (err) {
            console.error("Error fetching listings:", err);
        } finally {
            setListingsLoading(false);
        }
    };

    useEffect(() => {
        fetchProfile();
        fetchWallet();
        fetchListings();
    }, []);

    useEffect(() => {
        if (activeTab === 'orders') {
            if (auctionOrders.length === 0 && directOrders.length === 0) {
                setOrdersLoading(true);
                setShipmentsLoading(true);
            }

            Promise.all([
                marketService.getMySellerAuctionOrders(),
                marketService.getMySellerFixedOrders(),
                logisticsService.getMyShipments()
            ])
                .then(([auctionData, fixedData, shipmentData]) => {
                    console.log('Auction orders received:', auctionData);
                    console.log('Fixed orders received:', fixedData);
                    console.log('Shipments received:', shipmentData.data);
                    setAuctionOrders(deduplicateOrders(auctionData || []));
                    setDirectOrders(deduplicateOrders(fixedData || []));
                    // Filter shipments that are still active or recently completed
                    setShipments(shipmentData.data || []);
                })
                .catch(err => {
                    console.error('Error fetching seller orders/shipments:', err?.response?.data || err.message);
                })
                .finally(() => {
                    setOrdersLoading(false);
                    setShipmentsLoading(false);
                });
        }
    }, [activeTab]);

    const handleUpdateOrderStatus = async (orderId, currentStatus) => {
        if (orderId && orderId.startsWith('order-fake-')) {
            const nextStatusMap = {
                'AWAITING_SELLER_CONFIRMATION': 'ACCEPTED',
                'PAID': 'ACCEPTED',
                'ACCEPTED': 'PACKED',
                'PACKED': 'SHIPPED',
                'SHIPPED': 'DELIVERED'
            };
            const nextStatus = nextStatusMap[currentStatus];
            if (!nextStatus) return;
            if (!window.confirm(`Mark this order as ${nextStatus.toLowerCase()}?`)) return;

            setDirectOrders(prev => prev.map(o => {
                if (o.id === orderId) {
                    return { ...o, status: nextStatus };
                }
                return o;
            }));
            return;
        }

        if (currentStatus === 'AWAITING_SELLER_CONFIRMATION' || currentStatus === 'PAID') {
            if (!window.confirm("Accept this order? This will notify the transporter to start the pickup.")) return;
            setStatusUpdating(orderId);
            try {
                await marketService.acceptOrder(orderId);
                // Refresh orders
                const [auctionData, fixedData] = await Promise.all([
                    marketService.getMySellerAuctionOrders(),
                    marketService.getMySellerFixedOrders()
                ]);
                setAuctionOrders(deduplicateOrders(auctionData || []));
                setDirectOrders(deduplicateOrders(fixedData || []));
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
            // Refresh orders
            const [auctionData, fixedData] = await Promise.all([
                marketService.getMySellerAuctionOrders(),
                marketService.getMySellerFixedOrders()
            ]);
            setAuctionOrders(deduplicateOrders(auctionData || []));
            setDirectOrders(deduplicateOrders(fixedData || []));
            playSuccessSound(); // ✓ Status updated chime
        } catch (err) {
            console.error('Error updating order status:', err);
            alert(err.response?.data?.detail || 'Failed to update status');
        } finally {
            setStatusUpdating(null);
        }
    };

    const handleLogout = () => {
        authLogout(); // clears localStorage and redirects to /login
    };

    const handleProfileComplete = () => {
        fetchProfile();
        // Navigate to profile view mode after saving
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', 'profile');
        newParams.set('mode', 'view');
        newParams.delete('step');
        setSearchParams(newParams, { replace: true });
    };

    const cropCount = farmerProfile?.crops_familiar_with?.length || 0;
    const listingCount = listings.length;
    const walletAmount = wallet ? Math.max(0, Number(wallet.balance)).toLocaleString('en-IN') : '0';

    if (loading) {
        return (
            <div className="min-h-screen bg-[#F5F6F1] flex flex-col items-center justify-center p-6 text-center">
                <div className="size-16 border-8 border-[#DDE9C7] border-t-[#3D7A12] rounded-full animate-spin mb-8 shadow-xl shadow-[#3D7A12]/10" />
                <h2 className="text-2xl text-[#172216] tracking-tighter mb-2">Syncing your crops</h2>
                <div className="text-[#3D7A12] text-[10px] tracking-[0.3em] flex items-center gap-2 uppercase font-black">
                    <span className="size-1.5 bg-[#3D7A12] rounded-full animate-pulse" />
                    Preparing Intelligence Dashboard
                </div>
            </div>
        );
    }

    return (
        <div className="h-screen bg-[#F5F6F1] flex text-[#172216] overflow-hidden">
            <SEO
                title={`Dashboard - ${user.name || 'Farmer'} | CropManage`}
                description="Manage your farm profile, track crops, and view your agronomic insights."
                noindex={true}
            />

            {/* Desktop Sidebar */}
            <aside className="hidden lg:flex flex-col w-72 bg-[#FBFCF8] border-r border-[#E8EDD9] h-[100vh] shrink-0 overflow-y-auto shadow-[0_0_60px_rgba(51,78,10,0.04)] z-50">
                <div 
                    onClick={() => navigate('/')} 
                    className="p-6 pb-8 flex items-center gap-3 cursor-pointer group"
                >
                    <img 
                        src="/vaman-favicon1.png" 
                        alt="Vaman Logo" 
                        className="size-11 rounded-full object-contain border border-[#E8EDD9] shadow-sm group-hover:scale-105 transition-transform" 
                    />
                    <div>
                        <span className="font-black text-[#172216] text-base tracking-tight block leading-none group-hover:text-[#2E760D] transition-colors">VAMAN</span>
                        <span className="text-[9px] text-[#7B8074] font-bold uppercase tracking-[0.32em] mt-1.5 block">Farmer Command</span>
                    </div>
                </div>

                {/* removed Current Role small card as requested */}



                <nav className="flex-1 px-4 space-y-1.5">
                    {[
                        { id: 'dashboard', label: 'Home', icon: Home },
                        { id: 'market', label: 'Marketplace', icon: ShoppingBag },
                        { id: 'listings', label: 'My Listings', icon: Store, farmerOnly: true },
                        { id: 'orders', label: 'Orders Received', icon: Package, badge: (auctionOrders.length + directOrders.length) || null, farmerOnly: true },
                        { id: 'demand', label: 'Demand Board', icon: TrendingUp },
                        { id: 'crops', label: 'My Crops', icon: ClipboardList, farmerOnly: true },
                        { id: 'wallet', label: 'Wallet', icon: Wallet, farmerOnly: true },
                        { id: 'disputes', label: 'Disputes Center', icon: ShieldAlert },
                        { id: 'reviews', label: 'Feedbacks', icon: MessageSquare }
                    ].filter(item => !item.farmerOnly || user.role === 'farmer').map(item => (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            className={`w-full flex items-center gap-3.5 px-4 py-3 rounded-xl transition-all duration-300 group border ${activeTab === item.id
                                ? 'bg-[#D2F8B0] border-[#C9E79A] text-[#2E760D] shadow-[0_12px_24px_rgba(0,0,0,0.04)]'
                                : 'text-[#172216] border-transparent hover:text-[#2E760D] hover:bg-[#F7F9F3]'
                                }`}
                        >
                            <item.icon size={18} className={`${activeTab === item.id ? 'text-[#2E760D]' : 'text-[#172216] group-hover:text-[#2E760D]'} transition-all`} />
                            <span className={`text-sm font-semibold tracking-tight ${activeTab === item.id ? 'font-black text-[#2E760D]' : ''}`}>{item.label}</span>
                            {item.badge ? (
                                <span className="ml-auto px-2 py-0.5 bg-[#2E760D] text-white rounded-full text-[9px] font-black">{item.badge}</span>
                            ) : activeTab === item.id && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_6px_rgba(0,0,0,0.08)]" />}
                        </button>
                    ))}
                </nav>

                <div className="px-4 py-3 mt-auto">
                    <RoleSwitcher />
                </div>

                <div className="p-6 pt-3 border-t border-[#EEF2E7]">
                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-3.5 w-full px-4 py-3 text-[#8A8F83] hover:text-red-600 hover:bg-red-50 rounded-xl transition-all duration-300 group"
                    >
                        <div className="bg-[#F4F6EF] p-2 rounded-xl group-hover:bg-red-100 transition-colors">
                            <LogOut size={18} />
                        </div>
                        <span className="text-xs font-bold">Sign Out</span>
                    </button>
                    <div className="mt-3 pt-3 border-t border-slate-50 px-2 text-center">
                        <div className="inline-flex items-center gap-2 text-[#8A8F83]">
                            <div className="size-1.5 rounded-full bg-[#2E760D] animate-pulse" />
                            <span className="text-[9px] font-bold uppercase tracking-[0.28em] text-[#8A8F83]">System Live</span>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Content Body */}
            <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
                {/* Top Header */}
                <header className="h-20 px-6 md:px-8 bg-[#FBFCF8]/90 backdrop-blur-xl border-b border-[#E8EDD9] flex items-center justify-between sticky top-0 z-40">
                    <button
                        className="lg:hidden p-3 text-[#6E7366] bg-[#F4F6EF] rounded-2xl"
                        onClick={() => setIsMobileMenuOpen(true)}
                    >
                        <Menu size={24} />
                    </button>

                    <div className="hidden lg:block">
                        <div className="flex items-center gap-3">
                            <div className="text-[10px] font-black text-[#8A8F83] uppercase tracking-[0.32em]">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setActiveTab('wallet')}
                            className="flex items-center gap-2.5 px-4 py-2 bg-white border border-[#E8EDD9] hover:border-[#3D7A12]/30 hover:shadow-md rounded-full transition-all shadow-sm shrink-0 group"
                        >
                            <div className="size-6 rounded-full bg-[#EFF5E9] flex items-center justify-center shrink-0 border border-[#D9E5CD]/60">
                                <Wallet size={12} className="text-[#3D7A12]" />
                            </div>
                            <div className="text-left hidden sm:block">
                                <p className="text-[8px] font-black text-[#8A8F83] uppercase tracking-wider leading-none mb-0.5">Wallet Balance</p>
                                <p className="text-xs font-black text-[#3D7A12] leading-none">₹{walletAmount}</p>
                            </div>
                            <div className="sm:hidden text-xs font-black text-[#3D7A12]">
                                ₹{walletAmount}
                            </div>
                        </button>
                        {/* Wishlist Header Pill */}
                        <button
                            onClick={() => setActiveTab('wishlist')}
                            className="relative size-10 bg-white border border-[#E8EDD9] hover:bg-[#FFF0F2] hover:border-rose-200 rounded-xl flex items-center justify-center transition-all shadow-sm shrink-0 group"
                            title="My Wishlist"
                        >
                            <Heart size={16} className="text-[#8A8F83] group-hover:text-rose-500 group-hover:fill-rose-500 transition-colors" />
                            {wishlistItems.length > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white text-[8px] font-black rounded-full size-4.5 flex items-center justify-center animate-bounce">
                                    {wishlistItems.length}
                                </span>
                            )}
                        </button>
                        <NotificationBell />
                        {/* Profile Section Summary */}
                        <div className="flex items-center gap-4 pl-4 border-l border-[#EEF1E6]">
                            <div className="hidden sm:flex flex-col items-end">
                                <p className="text-sm font-black text-[#172216] leading-none flex items-center gap-1.5">
                                    {user.name || 'Farmer Guest'}
                                    {farmerProfile?.id_verified && <ShieldCheck size={14} className="text-[#3D7A12]" />}
                                </p>
                                <div className="mt-1 flex items-center gap-2">
                                    <div className="px-2 py-0.5 bg-[#172216] text-white rounded-md text-[10px] font-black tracking-widest flex items-center gap-1 shadow-sm">
                                        <Award size={10} className="text-[#DDF4B3]" />
                                        SCORE: {farmerProfile?.credit_score?.score ?? 100}
                                    </div>
                                    <button
                                        onClick={() => setIsHistoryOpen(true)}
                                        className="text-[10px] font-black text-[#8A8F83] hover:text-[#3D7A12] transition-colors underline decoration-[#D8DFC8] underline-offset-2"
                                    >
                                        History
                                    </button>
                                </div>
                            </div>

                            <div className="relative">
                                <div
                                    onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                                    className="cursor-pointer select-none transition-transform active:scale-95"
                                >
                                    {(() => {
                                        let photoUrl = farmerProfile?.photo_url;
                                        if (photoUrl && photoUrl.length > 100 && !photoUrl.startsWith('data:') && !photoUrl.startsWith('http')) {
                                            photoUrl = `data:image/jpeg;base64,${photoUrl}`;
                                        }
                                        return photoUrl ? (
                                            <div className="size-12 rounded-2xl border-2 border-white ring-4 ring-[#EEF1E6] bg-center bg-cover shadow-sm transition-all overflow-hidden" style={{ backgroundImage: `url(${photoUrl})` }} />
                                        ) : (
                                            <div className="size-12 rounded-2xl bg-white flex items-center justify-center border-2 border-[#EEF1E6] ring-4 ring-[#EEF1E6] text-[#3D7A12] font-black shadow-sm">
                                                {user.name?.[0]?.toUpperCase() || <UserIcon size={20} className="text-[#BCC5AF]" />}
                                            </div>
                                        );
                                    })()}
                                    {farmerProfile?.id_verified && (
                                        <div className="absolute bottom-0 right-0 bg-[#3D7A12] text-white rounded-full p-0.5 border-2 border-white shadow-lg z-10">
                                            <Check size={8} strokeWidth={4} />
                                        </div>
                                    )}
                                </div>

                                {isProfileDropdownOpen && (
                                    <>
                                        {/* Backdrop to capture click-outside */}
                                        <div className="fixed inset-0 z-40" onClick={() => setIsProfileDropdownOpen(false)} />

                                        {/* Dropdown Menu */}
                                        <div className="absolute right-0 mt-3 w-56 bg-white border border-[#E8EDD9] rounded-[2rem] shadow-xl shadow-[#172216]/10 z-50 p-4 flex flex-col gap-1.5 animate-in fade-in slide-in-from-top-3 duration-200">
                                            <div className="px-2 py-1.5 border-b border-[#E8EDD9] mb-1.5">
                                                <p className="text-[9px] text-[#8A8F83] font-black uppercase tracking-widest leading-none mb-1">Signed in as</p>
                                                <p className="text-sm font-black text-[#172216] truncate">{user.name || 'Farmer'}</p>
                                                <p className="text-[8px] font-black text-[#3D7A12] bg-[#EFF8E0] px-2 py-0.5 rounded-full inline-block mt-1.5 uppercase tracking-widest border border-[#D9E8B8]">
                                                    Farmer Account
                                                </p>
                                            </div>

                                            <button
                                                onClick={() => {
                                                    setActiveTab('profile');
                                                    setIsProfileDropdownOpen(false);
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-[#465145] hover:bg-[#F4F6EF] transition-all flex items-center gap-2.5"
                                            >
                                                <UserIcon size={14} className="text-[#A3A796]" />
                                                Profile
                                            </button>

                                            {user.role === 'farmer' && (
                                                <button
                                                    onClick={() => {
                                                        setActiveTab('certifications');
                                                        setIsProfileDropdownOpen(false);
                                                    }}
                                                    className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-[#465145] hover:bg-[#F4F6EF] transition-all flex items-center gap-2.5"
                                                >
                                                    <Award size={14} className="text-[#A3A796]" />
                                                    Certifications
                                                </button>
                                            )}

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

                <main className="flex-1 overflow-y-auto min-h-0">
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
                                    className="absolute left-0 top-0 bottom-0 w-80 bg-white shadow-2xl flex flex-col h-[100vh] overflow-y-auto p-8"
                                    initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                                >
                                    <div className="flex items-center justify-between mb-12">
                                        <div className="flex items-center gap-4">
                                            <div className="bg-primary p-2.5 rounded-2xl shadow-lg shadow-primary/20">
                                                <Sprout size={24} className="text-white" />
                                            </div>
                                            <span className="text-xl font-bold text-slate-900 font-sans">CropManage</span>
                                        </div>
                                        <button onClick={() => setIsMobileMenuOpen(false)} className="p-3 text-slate-400 bg-slate-50 rounded-2xl">
                                            <X size={28} />
                                        </button>
                                    </div>

                                    <div className="flex-1 space-y-2">
                                        {[
                                            { id: 'dashboard', label: 'Home', icon: Home },
                                            { id: 'market', label: 'Marketplace', icon: ShoppingBag },
                                            { id: 'listings', label: 'My Listings', icon: Store, farmerOnly: true },
                                            { id: 'orders', label: 'Orders Received', icon: Package, badge: (auctionOrders.length + directOrders.length) || null, farmerOnly: true },
                                            { id: 'demand', label: 'Demand Board', icon: TrendingUp },
                                            { id: 'crops', label: 'My Crops', icon: ClipboardList, farmerOnly: true },
                                            { id: 'wallet', label: 'Wallet', icon: Wallet, farmerOnly: true },
                                            { id: 'disputes', label: 'Disputes Center', icon: ShieldAlert },
                                            { id: 'reviews', label: 'Feedbacks', icon: MessageSquare }
                                        ].filter(item => !item.farmerOnly || user.role === 'farmer').map(item => (
                                            <button
                                                key={item.id}
                                                className={`w-full flex items-center gap-5 p-5 rounded-3xl text-lg font-bold transition-all ${activeTab === item.id
                                                    ? 'bg-[#D2F8B0] text-[#2E760D] shadow-xl shadow-[#C9E79A]/20'
                                                    : 'text-[#172216] hover:bg-slate-50'
                                                    }`}
                                                onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }}
                                            >
                                                <item.icon size={24} className={`${activeTab === item.id ? 'text-[#2E760D]' : 'text-[#172216]'}`} /> {item.label}
                                            </button>
                                        ))}


                                    </div>

                                    <div className="pt-8 mt-4 border-t border-slate-100">
                                        <div className="px-2 pb-6 mt-4">
                                            <RoleSwitcher />
                                        </div>
                                        <div className="flex justify-center">
                                            <button
                                                onClick={authLogout}
                                                className="w-full px-6 py-2.5 bg-red-50 text-red-600 rounded-xl text-xs font-black uppercase tracking-widest hover:bg-red-600 hover:text-white transition-all shadow-sm text-center font-bold"
                                            >
                                                Log Out
                                            </button>
                                        </div>
                                    </div>
                                </motion.div>
                            </div>
                        )}
                    </AnimatePresence>

                    {/* Dynamic Content Area */}
                    <AnimatePresence mode="wait">

                        {activeTab === 'market' && (
                            <motion.div key="market" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                <div className="p-20 text-center font-bold text-slate-400">Redirecting to Marketplace...</div>
                            </motion.div>
                        )}

                        {activeTab === 'reviews' && (
                            <motion.div key="reviews-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-6 md:p-12">
                                <div className="mb-10 text-center flex flex-col items-center">
                                    <h2 className="text-4xl font-extrabold text-[#172216] mb-2 font-serif">Community Feedback</h2>
                                    <p className="text-sm text-slate-500 font-medium mb-5">Ratings and reviews from your customers</p>
                                    <div className="inline-flex items-center px-5 py-2.5 bg-[#D2F8B0] text-[#256308] border border-[#b8f08a] rounded-full text-xs font-black uppercase tracking-widest shadow-sm select-none">
                                        {farmerProfile?.credit_score?.level || 'Moderate'} Score: {farmerProfile?.credit_score?.score ?? 50}
                                    </div>
                                </div>
                                <ReviewList type="received" hideStatsHeader={true} emptyMessage="You haven't received any reviews yet. Complete more orders to build your reputation!" />
                            </motion.div>
                        )}

                        {activeTab === 'certifications' && (
                            <motion.div key="certifications" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-6 md:p-12">
                                <Certifications />
                            </motion.div>
                        )}

                        {activeTab === 'listings' && (
                            <motion.div key="listings-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-6 md:p-12">
                                <ListingManagement profile={farmerProfile} />
                            </motion.div>
                        )}


                        {activeTab === 'demand' && (
                            <motion.div key="demand-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-6 md:p-12">
                                <DemandBoard />
                            </motion.div>
                        )}

                        {activeTab === 'orders' && (
                            <motion.div key="orders-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-8 md:p-10 max-w-7xl mx-auto space-y-8">
                                {/* Header */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div>
                                        <h2 className="text-[2.25rem] font-serif font-black text-[#172216] tracking-tight leading-none">Orders Received</h2>
                                        <p className="text-sm text-slate-500 font-semibold mt-2">
                                            {(auctionOrders.length + directOrders.length)} completed {(auctionOrders.length + directOrders.length) === 1 ? 'order' : 'orders'} from buyers
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 px-4 py-2.5 bg-[#EFF8E0] text-[#2E760D] border border-[#C9E79A] rounded-xl self-start sm:self-auto shadow-sm">
                                        <TrendingUp size={16} className="text-[#2E760D]" />
                                        <span className="text-xs font-black uppercase tracking-wider">
                                            {[...auctionOrders, ...directOrders].reduce((sum, o) => sum + parseFloat(o.settled_price || 0), 0).toLocaleString()} TOTAL
                                        </span>
                                    </div>
                                </div>

                                {ordersLoading ? (
                                    <div className="flex flex-col items-center justify-center py-24 gap-4">
                                        <div className="size-12 border-4 border-[#2E760D]/20 border-t-[#2E760D] rounded-full animate-spin" />
                                        <p className="text-sm font-bold text-slate-400 uppercase tracking-widest animate-pulse">Loading Orders...</p>
                                    </div>
                                ) : (auctionOrders.length === 0 && directOrders.length === 0) ? (
                                    <div className="flex flex-col items-center justify-center py-24 gap-4 text-center bg-white border border-[#E2E8F0] rounded-[3rem]">
                                        <div className="size-20 bg-slate-50 rounded-3xl flex items-center justify-center border border-[#E2E8F0]">
                                            <Package size={36} className="text-slate-350" />
                                        </div>
                                        <h3 className="text-xl font-black text-slate-700">No Orders Yet</h3>
                                        <p className="text-sm text-slate-500 font-medium max-w-xs leading-relaxed">When buyers purchase your listings, their orders will appear here.</p>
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
                                            'AWAITING_SELLER_CONFIRMATION': 'bg-rose-50 text-rose-700 border-rose-100',
                                            'PAID': 'bg-blue-50 text-blue-700 border-blue-100',
                                            'ACCEPTED': 'bg-[#EFF8E0] text-[#2E760D] border-[#D4EDAA]',
                                            'PACKED': 'bg-indigo-50 text-indigo-700 border-indigo-100',
                                            'SHIPPED': 'bg-purple-50 text-purple-700 border-purple-100',
                                            'DELIVERED': 'bg-[#EFF8E0] text-[#2E760D] border-[#D4EDAA]',
                                            'SOLD': 'bg-slate-50 text-slate-700 border-slate-100'
                                        };

                                        const hasTransporter = order?.delivery_method !== 'PICKUP' && order?.delivery;

                                        const nextActionLabel = {
                                            'AWAITING_SELLER_CONFIRMATION': 'ACCEPT ORDER',
                                            'PAID': 'ACCEPT ORDER',
                                            'ACCEPTED': 'MARK AS PACKED',
                                            ...(hasTransporter ? {} : {
                                                'PACKED': 'MARK AS SHIPPED',
                                                'SHIPPED': 'MARK AS DELIVERED'
                                            })
                                        };

                                        return (
                                            <motion.div
                                                key={order.id}
                                                initial={{ opacity: 0, y: 10 }}
                                                animate={{ opacity: 1, y: 0 }}
                                                transition={{ delay: idx * 0.04 }}
                                                className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm hover:shadow-md transition-all p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 cursor-pointer group/card"
                                                onClick={() => {
                                                    const targetId = order.listing_id || order.id;
                                                    const oid = order.order_id || order.id;
                                                    navigate(`/marketplace/${targetId}?order_id=${oid}`);
                                                }}
                                            >
                                                <div className="flex flex-col md:flex-row items-start md:items-center gap-6 flex-1 min-w-0">
                                                    {/* Image box */}
                                                    <div className="w-28 h-28 rounded-2xl bg-[#F8F9FA] overflow-hidden shrink-0 border border-[#E2E8F0] flex items-center justify-center relative">
                                                        {order.images?.[0] ? (
                                                            <img src={getMediaUrl(order.images[0])} alt={order.title} className="w-full h-full object-cover" />
                                                        ) : (
                                                            <div className="w-full h-full flex items-center justify-center bg-[#F8F9FA]">
                                                                <svg className="w-10 h-10 text-slate-400 stroke-[1.5]" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                                                                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                                                                    <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
                                                                    <line x1="12" y1="22.08" x2="12" y2="12" />
                                                                </svg>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Text content details */}
                                                    <div className="flex-1 min-w-0 space-y-2">
                                                        {order.sold_at && (
                                                            <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5 uppercase tracking-widest">
                                                                <Calendar size={12} className="text-slate-400 shrink-0" />
                                                                {formatOrderDate(order.sold_at)}
                                                            </div>
                                                        )}
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border ${statusColors[order.status] || 'bg-slate-50 text-slate-500 border-slate-100'}`}>
                                                                {order.status === 'AWAITING_SELLER_CONFIRMATION' ? 'PENDING' : order.status}
                                                            </span>
                                                            <span className="px-2 py-0.5 rounded text-[8px] font-black text-slate-500 bg-slate-100 border border-slate-200/50 uppercase tracking-widest">
                                                                {(order.category?.name || order.product?.category?.name || order.custom_category_name || 'Agri Product').toUpperCase()}
                                                            </span>
                                                            {order.delivery_status && (
                                                                <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border flex items-center gap-1 ${
                                                                    ['DELIVERED', 'CONFIRMED'].includes(order.delivery_status) 
                                                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                                                    : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                                                }`}>
                                                                    <Truck size={8} /> {order.delivery_status.replace(/_/g, ' ')}
                                                                </span>
                                                            )}
                                                            {order.status === 'DELIVERED' && (
                                                                order.is_reviewed ? (
                                                                    <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border bg-emerald-50 text-emerald-600 border-emerald-100 flex items-center gap-1 shadow-sm">
                                                                        <Star size={8} fill="currentColor" /> Feedback Given
                                                                    </span>
                                                                ) : (
                                                                    <span className="px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border bg-amber-50 text-amber-600 border-amber-100 flex items-center gap-1 shadow-sm animate-pulse">
                                                                        <Star size={8} /> Leave Feedback
                                                                    </span>
                                                                )
                                                            )}
                                                        </div>

                                                        <h3 className="font-serif font-bold text-[#172216] text-[1.45rem] tracking-tight leading-none mt-1">
                                                            {order.product?.name || order.custom_product_name || 'Agri Product'}
                                                        </h3>
                                                        <p className="text-[11px] font-extrabold text-[#2E760D] uppercase tracking-wider leading-none">
                                                            {order.title}
                                                        </p>
                                                        <p className="text-xs font-semibold text-slate-400">
                                                            {Number(order.quantity).toFixed(2)} {order.unit} · {order.district}, {order.state}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex flex-wrap lg:flex-nowrap items-center gap-6 shrink-0 w-full lg:w-auto justify-between lg:justify-end">
                                                    {/* Buyer details container */}
                                                    <div className="flex items-center gap-3 bg-[#F8F9FA] border border-[#E2E8F0] rounded-2xl px-5 py-3.5 shrink-0">
                                                        <div className="size-9 bg-white rounded-full flex items-center justify-center border border-[#E2E8F0] shadow-sm">
                                                            <UserIcon size={16} className="text-slate-450" />
                                                        </div>
                                                        <div>
                                                            <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Buyer</p>
                                                            <div className="flex items-center gap-1.5">
                                                                <p className="text-xs font-black text-slate-800">{order.buyer_name}</p>
                                                                {order.buyer_credit_score?.score && (
                                                                    <CreditScoreBadge
                                                                        score={order.buyer_credit_score?.score}
                                                                        level={order.buyer_credit_score?.level}
                                                                        size="xs"
                                                                        showLabel={false}
                                                                    />
                                                                )}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Settled Price */}
                                                    <div className="shrink-0 min-w-[5.5rem]">
                                                        <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mb-1">Settled Price</p>
                                                        <p className="text-2xl font-black text-[#172216]">₹{Number(order.settled_price).toLocaleString()}</p>
                                                    </div>

                                                    {/* Actions block */}
                                                    <div className="flex items-center gap-2.5 shrink-0">
                                                        {order.delivery_id && !['DELIVERED', 'CONFIRMED', 'COMPLETED'].includes(order.status) && !['DELIVERED', 'CONFIRMED', 'COMPLETED'].includes(order.delivery_status) && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setTrackingModalOrder(order);
                                                                }}
                                                                className="px-4 py-3.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-md shadow-blue-500/20 flex items-center gap-2 h-12"
                                                            >
                                                                <Navigation size={12} /> Track
                                                            </button>
                                                        )}
                                                        {(order.delivery_method === 'PICKUP'
                                                            ? ['ACCEPTED', 'PACKED', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CONFIRMED'].includes(order.status)
                                                            : ['SHIPPED', 'DELIVERED', 'COMPLETED', 'CONFIRMED'].includes(order.status) || (order.delivery_status && ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKED_UP', 'PICKUP_COMPLETED', 'IN_TRANSIT', 'EN_ROUTE', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CONFIRMED'].includes(order.delivery_status))
                                                        ) && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    window.open(`/invoice/${order.order_id || order.id}`, '_blank');
                                                                }}
                                                                className="px-4 py-3.5 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-md shadow-emerald-500/20 flex items-center gap-1.5 h-12"
                                                            >
                                                                <FileText size={12} /> Invoice
                                                            </button>
                                                        )}
                                                        {order.credit_note_amount && (
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    window.open(`/credit-note/${order.order_id || order.id}`, '_blank');
                                                                }}
                                                                className="px-4 py-3.5 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all shadow-md shadow-red-500/20 flex items-center gap-1.5 h-12"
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
                                                                className="px-6 py-3.5 bg-[#1B5E20] hover:bg-[#15360A] text-white rounded-xl text-[10.5px] font-black uppercase tracking-wider transition-all shadow-sm shadow-[#1B5E20]/25 disabled:opacity-50 h-12 flex items-center justify-center"
                                                            >
                                                                {statusUpdating === order.id ? (
                                                                    <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                                                ) : nextActionLabel[order.status]}
                                                            </button>
                                                        )}
                                                        {hasTransporter && ['PACKED', 'SHIPPED', 'DELIVERED'].includes(order.status) && (
                                                            <span className="px-3 py-2 bg-blue-50 border border-blue-200 text-blue-700 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-1.5 h-12">
                                                                <Truck size={11} /> Transporter En Route
                                                            </span>
                                                        )}
                                                        <a
                                                            href={`tel:${order.buyer_mobile}`}
                                                            onClick={(e) => e.stopPropagation()}
                                                            className="size-12 bg-white hover:bg-[#F4F6EF] text-[#4B5344] border border-[#E2E8F0] rounded-xl flex items-center justify-center transition-all shadow-sm"
                                                            title={`Call ${order.buyer_name}`}
                                                        >
                                                            <Phone size={16} />
                                                        </a>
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
                                            <div className="flex flex-col md:flex-row items-center gap-4">
                                                <div className="relative flex-1 group w-full md:w-auto">
                                                    <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-[#2E760D] transition-colors" />
                                                    <input
                                                        type="text"
                                                        placeholder="Search by product name..."
                                                        value={orderSearchQuery}
                                                        onChange={(e) => setOrderSearchQuery(e.target.value)}
                                                        className="w-full pl-12 pr-4 h-14 bg-white border border-[#E2E8F0] rounded-xl text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#2E760D] transition-colors shadow-sm"
                                                    />
                                                </div>
                                                <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                                                    <div className="relative w-full sm:w-auto">
                                                        <Filter size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                        <select
                                                            value={orderStatusFilter}
                                                            onChange={(e) => setOrderStatusFilter(e.target.value)}
                                                            className="w-full sm:w-auto pl-11 pr-10 h-14 bg-white border border-[#E2E8F0] rounded-xl text-xs font-black uppercase tracking-widest text-slate-700 focus:outline-none focus:border-[#2E760D] appearance-none shadow-sm cursor-pointer transition-all"
                                                        >
                                                            {options?.order_statuses?.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                                                        </select>
                                                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none text-[8px]">▼</span>
                                                    </div>
                                                    <div className="relative w-full sm:w-auto">
                                                        <input
                                                            type={dateFocused || orderDateFilter ? "date" : "text"}
                                                            placeholder="DD - MM - YYYY"
                                                            value={orderDateFilter}
                                                            onFocus={() => setDateFocused(true)}
                                                            onBlur={() => setDateFocused(false)}
                                                            onChange={(e) => setOrderDateFilter(e.target.value)}
                                                            className="w-full sm:w-auto pl-5 pr-11 h-14 bg-white border border-[#E2E8F0] rounded-xl text-xs font-black uppercase tracking-widest text-slate-700 focus:outline-none focus:border-[#2E760D] shadow-sm cursor-pointer transition-all placeholder:text-slate-400"
                                                        />
                                                        <Calendar size={16} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                        {orderDateFilter && (
                                                            <button
                                                                onClick={() => setOrderDateFilter('')}
                                                                className="absolute right-10 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500"
                                                            >
                                                                <X size={14} />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Pill Tab Switcher */}
                                            <div className="flex items-center gap-1.5 bg-[#F1F3F5] border border-[#E2E8F0] p-1 rounded-2xl w-fit">
                                                <button
                                                    onClick={() => setOrderTypeTab('AUCTION')}
                                                    className={`flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-xl transition-all ${orderTypeTab === 'AUCTION'
                                                            ? 'bg-white text-slate-800 shadow-sm border border-[#E2E8F0] scale-105'
                                                            : 'text-slate-500 hover:text-slate-800'
                                                        }`}
                                                >
                                                    <span className="flex items-center gap-1.5">
                                                        <span>🏆</span>
                                                        <span>Auction Orders</span>
                                                    </span>
                                                    <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${orderTypeTab === 'AUCTION' ? 'bg-[#D2F8B0] text-[#2E760D]' : 'bg-[#E9ECEF] text-slate-500'
                                                        }`}>
                                                        {auctionOrders.length}
                                                    </span>
                                                </button>
                                                <button
                                                    onClick={() => setOrderTypeTab('FIXED')}
                                                    className={`flex items-center gap-2 px-5 py-2.5 text-xs font-bold uppercase tracking-wider rounded-xl transition-all ${orderTypeTab === 'FIXED'
                                                            ? 'bg-white text-slate-800 shadow-sm border border-[#E2E8F0] scale-105'
                                                            : 'text-slate-500 hover:text-slate-800'
                                                        }`}
                                                >
                                                    <span className="flex items-center gap-1.5">
                                                        <span>🛒</span>
                                                        <span>Direct Buy</span>
                                                    </span>
                                                    <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${orderTypeTab === 'FIXED' ? 'bg-[#D2F8B0] text-[#2E760D]' : 'bg-[#E9ECEF] text-slate-500'
                                                        }`}>
                                                        {directOrders.length}
                                                    </span>
                                                </button>
                                            </div>

                                            {/* Sub-header info banner */}
                                            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-4 pt-2">
                                                <p className="text-xs font-bold text-slate-555 uppercase tracking-wider">
                                                    {activeOrders.length} {orderTypeTab === 'AUCTION' ? 'auction purchases' : 'direct purchases'}
                                                </p>
                                                <p className="text-xs font-black text-slate-850 uppercase tracking-wider">
                                                    ₹{activeOrders.reduce((s, o) => s + parseFloat(o.settled_price || 0), 0).toLocaleString()} earned
                                                </p>
                                            </div>

                                            {/* Orders list container */}
                                            {activeOrders.length === 0 ? (
                                                <div className="flex flex-col items-center justify-center py-20 gap-4 text-center bg-white border border-[#E2E8F0] rounded-[3rem]">
                                                    <div className="size-16 bg-[#F4F6EF] border border-[#E2E8F0] rounded-3xl flex items-center justify-center text-2xl">
                                                        {orderTypeTab === 'AUCTION' ? '🏆' : '🛒'}
                                                    </div>
                                                    <h3 className="text-lg font-black text-[#172216]">No {orderTypeTab === 'AUCTION' ? 'Auction' : 'Direct Buy'} Orders Yet</h3>
                                                    <p className="text-sm text-slate-500 font-medium max-w-xs leading-relaxed">Orders from this type will appear here once buyers complete a purchase.</p>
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
                                key="dashboard"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="p-4 md:p-6 space-y-6 bg-[#F6F8F3] overflow-y-auto max-h-full scrollbar-hide"
                            >
                                {!farmerProfile ? (
                                    <div className="mx-auto my-6 max-w-2xl overflow-hidden rounded-[2.5rem] border border-[#E4E9D8] bg-white p-8 text-center shadow-[0_24px_80px_rgba(23,34,22,0.06)] relative">
                                        <div className="absolute top-0 left-0 size-64 bg-[#DDF4B3]/40 rounded-full blur-3xl -translate-x-1/2 -translate-y-1/2" />
                                        <div className="relative">
                                            <div className="mx-auto mb-5 flex size-20 items-center justify-center rounded-2xl bg-[#F4F6EF] shadow-sm">
                                                <UserIcon size={36} className="text-[#BCC5AF]" />
                                            </div>
                                            <h2 className="mb-2 text-xl md:text-2xl font-black text-[#172216]">Welcome, Pioneer</h2>
                                            <p className="mb-6 text-sm leading-relaxed text-[#6F7569]">Your journey to data-driven farming starts here. Complete your professional profile to unlock tailored insights and secure verification.</p>
                                            <button
                                                onClick={() => {
                                                    const newParams = new URLSearchParams(searchParams);
                                                    newParams.set('tab', 'profile');
                                                    newParams.set('mode', 'edit');
                                                    newParams.delete('step');
                                                    setSearchParams(newParams);
                                                }}
                                                className="mx-auto flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#385B28] px-8 py-4 font-black text-white shadow-[0_14px_30px_rgba(56,91,40,0.22)] transition-all hover:scale-[1.02] active:scale-95 md:w-auto text-sm"
                                            >
                                                Initialize My Profile <ChevronRight size={18} />
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mx-auto w-full max-w-7xl space-y-5">
                                        {/* Row 1: Header */}
                                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                                            <div className="space-y-1">
                                                <div className="inline-flex items-center gap-2 rounded-full border border-[#D4DFBE] bg-[#EAF2DF] px-3.5 py-1.5 text-[9px] font-black uppercase tracking-[0.25em] text-[#395A2B] w-fit shadow-sm">
                                                    <span className="size-1.5 rounded-full bg-[#395A2B] animate-pulse" />
                                                    Intelligence Command Active
                                                </div>
                                                <h1 className="text-2xl md:text-3xl font-extrabold text-[#1D271B] leading-tight tracking-tight">
                                                    {(() => {
                                                        const hour = new Date().getHours();
                                                        if (hour < 12) return 'Good Morning';
                                                        if (hour < 17) return 'Good Afternoon';
                                                        if (hour < 21) return 'Good Evening';
                                                        return 'Good Night';
                                                    })()}, <span className="text-[#385B28] font-serif font-extrabold">{farmerProfile.first_name}</span>
                                                </h1>
                                                <p className="text-xs font-semibold text-[#5A6553] max-w-xl">Here's a comprehensive view of your farm's performance and status.</p>
                                            </div>
                                            
                                            </div>

                                        <WeatherIntelligenceWidget role="farmer" />

                                        {/* Row 2: Metrics Cards */}
                                        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                                            <div className="flex items-center gap-4 rounded-2xl border border-[#E8EDE0] bg-white px-5 py-4 shadow-sm">
                                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF5E9] text-[#385B28] border border-[#E2EAD4]">
                                                    <ClipboardList size={18} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[9px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Listings Active</p>
                                                    <p className="text-xl font-black text-[#222D1E]">{listingCount}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-4 rounded-2xl border border-[#E8EDE0] bg-white px-5 py-4 shadow-sm">
                                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF5E9] text-[#385B28] border border-[#E2EAD4]">
                                                    <Sprout size={18} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[9px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Crops Familiar</p>
                                                    <p className="text-xl font-black text-[#222D1E]">{cropCount}</p>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-4 rounded-2xl border border-[#E8EDE0] bg-white px-5 py-4 shadow-sm">
                                                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#EFF5E9] text-[#385B28] border border-[#E2EAD4]">
                                                    <Wallet size={18} />
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-[9px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Withdrawable Balance</p>
                                                    <p className="text-xl font-black text-[#222D1E]">₹{walletAmount}</p>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Row 3: Trust Score Card */}
                                        {(() => {
                                            const score = farmerProfile?.credit_score?.score ?? 100;
                                            return (
                                                <div className="rounded-3xl border border-[#E8EDE0] bg-white p-6 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                                                    {/* Left Panel: Gauge */}
                                                    <div className="lg:col-span-4 flex flex-col items-center justify-center relative border-b lg:border-b-0 lg:border-r border-[#EAEFE2] pb-6 lg:pb-0 lg:pr-8">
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
                                                                    stroke="#2E760D"
                                                                    strokeWidth="6"
                                                                    strokeDasharray="238.76"
                                                                    strokeDashoffset={238.76 - (238.76 * score) / 100}
                                                                    strokeLinecap="round"
                                                                    transform="rotate(-90 50 50)"
                                                                    className="transition-all duration-1000 ease-out"
                                                                />
                                                            </svg>
                                                            <div className="absolute inset-0 flex flex-col items-center justify-center select-none">
                                                                <span className="text-3xl font-black text-[#222D1E] tracking-tight leading-none">{score}</span>
                                                                <span className="text-[7.5px] font-black text-[#8D9686] uppercase tracking-widest mt-1">OUT OF 100</span>
                                                            </div>
                                                        </div>
                                                        <div className="mt-3 text-center">
                                                            <span className={`text-xs font-black uppercase tracking-wider block mb-1 ${score >= 90 ? 'text-[#2E760D]' : score >= 70 ? 'text-[#E2B13C]' : 'text-[#D35C5C]'}`}>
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
                                                                <h4 className="text-xs font-black text-[#2E760D] uppercase tracking-widest">Trust Score</h4>
                                                                <Info size={12} className="text-[#2E760D] cursor-pointer" />
                                                            </div>
                                                            <p className="text-[11px] font-medium text-[#7C8275] leading-relaxed">Your reliability and credibility on our platform</p>
                                                        </div>

                                                        {/* Dynamic slider */}
                                                        <div className="space-y-1.5 pt-2">
                                                            <div className="relative pt-3.5 pb-1">
                                                                {/* Pointer arrow above the bar */}
                                                                <div className="absolute top-0 left-0 right-0 h-3">
                                                                    <div 
                                                                        className="absolute bottom-0 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-t-[7px] border-t-[#2E760D] transition-all duration-1000 ease-out"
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
                                                                        className="w-[10%] h-full bg-[#2E760D] cursor-pointer transition-all duration-300 hover:brightness-105" 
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
                                                                    className={`w-[70%] text-center cursor-pointer transition-all duration-300 origin-top ${
                                                                        hoveredSegment === 'risky' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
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
                                                                    className={`w-[20%] text-center cursor-pointer transition-all duration-300 origin-top ${
                                                                        hoveredSegment === 'trusted' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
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
                                                                    className={`w-[10%] text-center cursor-pointer transition-all duration-300 origin-top ${
                                                                        hoveredSegment === 'excellent' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                                                    }`}
                                                                    onMouseEnter={() => setHoveredSegment('excellent')}
                                                                    onMouseLeave={() => setHoveredSegment(null)}
                                                                    onTouchStart={() => setHoveredSegment('excellent')}
                                                                    onTouchEnd={() => setHoveredSegment(null)}
                                                                >
                                                                    <p className="text-[#2E760D]">Excellent</p>
                                                                    <p className="text-[#8D9686] mt-0.5">90+</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Right Panel: Score Factors */}
                                                    <div className="lg:col-span-4 flex flex-col justify-center space-y-4 border-t lg:border-t-0 lg:border-l border-[#EAEFE2] pt-6 lg:pt-0 lg:pl-8">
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
                                                                        <div className="size-8 rounded-full bg-[#EFF5E9] border border-[#E2EAD4] flex items-center justify-center text-[#2E760D]">
                                                                            <factor.icon size={14} />
                                                                        </div>
                                                                        <span>{factor.label}</span>
                                                                    </div>
                                                                    <span className="text-[#2E760D] font-extrabold">{factor.value}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })()}

                                        {/* Row 4: 4 Bottom Cards */}
                                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5 auto-rows-fr items-stretch">
                                            {/* Column 1: Identity Summary */}
                                            <div className="rounded-3xl border border-[#E8EDD9] bg-white p-6 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-[#385B28]/25 hover:scale-[1.01] transition-all duration-300 group/card cursor-pointer">
                                                <div>
                                                    <div className="mb-4 flex items-center justify-between">
                                                        <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-[#385B28]">Identity Verification</h3>
                                                        <div className="size-7 rounded-xl bg-[#EFF5E9] text-[#385B28] flex items-center justify-center border border-[#D9E5CD]/60">
                                                            <UserIcon size={14} />
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3.5">
                                                        <div className="relative">
                                                            <div 
                                                                className="size-14 shrink-0 rounded-2xl border-2 border-white ring-2 ring-[#EFF5E9] bg-[#F6F8F2] bg-center bg-cover shadow-sm overflow-hidden" 
                                                                style={farmerProfile.photo_url ? { backgroundImage: `url(${farmerProfile.photo_url.length > 100 && !farmerProfile.photo_url.startsWith('data:') && !farmerProfile.photo_url.startsWith('http') ? `data:image/jpeg;base64,${farmerProfile.photo_url}` : farmerProfile.photo_url})` } : {}} 
                                                            />
                                                            {farmerProfile.id_verified && (
                                                                <div className="absolute -bottom-1 -right-1 bg-[#3D7A12] text-white rounded-full p-0.5 border border-white shadow-md">
                                                                    <Check size={8} strokeWidth={4} />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="truncate text-sm font-black text-[#222D1E] leading-tight flex items-center gap-1">
                                                                {[farmerProfile.first_name, farmerProfile.last_name].filter(Boolean).join(' ')}
                                                            </div>
                                                            <div className="mt-1 text-[9px] font-black uppercase tracking-widest text-[#8A8F83]">
                                                                {farmerProfile.gender || 'MALE'} · {farmerProfile.age || '28'} Yrs
                                                            </div>
                                                            <div className="mt-0.5 text-[8px] font-black text-[#385B28] uppercase tracking-wider flex items-center gap-1">
                                                                <span>●</span> {farmerProfile.id_verified ? 'Verified Member' : 'Under Review'}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="mt-5 flex items-center gap-3.5 rounded-2xl border border-[#EFF3E8] bg-[#F7F9F5] p-3 shadow-inner">
                                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#385B28] border border-[#E2EAD4] shadow-sm">
                                                        <Phone size={13} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-[8px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Primary Contact</p>
                                                        <p className="truncate text-xs font-black text-[#222D1E]">{farmerProfile.mobile_number || 'Not Linked'}</p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Column 2: Asset Footprint */}
                                            <div className="rounded-3xl border border-[#E8EDD9] bg-white p-6 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-[#385B28]/25 hover:scale-[1.01] transition-all duration-300 group/card cursor-pointer">
                                                <div>
                                                    <div className="mb-4 flex items-center justify-between">
                                                        <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-[#385B28]">Cultivation Footprint</h3>
                                                        <div className="size-7 rounded-xl bg-[#EFF5E9] text-[#385B28] flex items-center justify-center border border-[#D9E5CD]/60">
                                                            <MapPin size={14} />
                                                        </div>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-2.5">
                                                        <div className="rounded-2xl border border-[#EFF3E8] bg-[#F7F9F5] p-3 text-center shadow-inner">
                                                            <p className="text-[8px] font-black uppercase tracking-widest text-[#8D9686] mb-1 leading-none">Total Area</p>
                                                            <p className="text-lg font-serif font-black text-[#222D1E]">{farmerProfile.total_landholding || '10.00'}<span className="ml-1 text-[8px] font-bold text-[#8D9686] uppercase">Acres</span></p>
                                                        </div>
                                                        <div className="rounded-2xl border border-[#EFF3E8] bg-[#F7F9F5] p-3 text-center flex flex-col justify-center shadow-inner">
                                                            <p className="text-[8px] font-black uppercase tracking-widest text-[#8D9686] mb-1 leading-none">Irrigation</p>
                                                            <span className="inline-block bg-[#EFF5E9] text-[#385B28] border border-[#D9E5CD]/60 rounded-full px-2 py-0.5 text-[8px] font-black uppercase tracking-wider mx-auto truncate max-w-full">
                                                                {farmerProfile.irrigation_type || 'Rainfed'}
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="mt-5 flex items-center gap-3.5 rounded-2xl border border-[#EFF3E8] bg-[#F7F9F5] p-3 shadow-inner">
                                                    <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#385B28] border border-[#E2EAD4] shadow-sm">
                                                        <MapPin size={13} />
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-[8px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Farm Location</p>
                                                        <p className="truncate text-xs font-black text-[#222D1E]">{farmerProfile.village || 'Dharamavaram'}, {farmerProfile.district || 'East Godavari'}</p>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Column 3: Crop Specialization */}
                                            <div className="rounded-3xl border border-[#E8EDD9] bg-white p-6 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-[#385B28]/25 hover:scale-[1.01] transition-all duration-300 group/card cursor-pointer">
                                                <div>
                                                    <div className="mb-4 flex items-center justify-between">
                                                        <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-[#385B28]">Agronomic Profile</h3>
                                                        <div className="size-7 rounded-xl bg-[#EFF5E9] text-[#385B28] flex items-center justify-center border border-[#D9E5CD]/60">
                                                            <Sprout size={14} />
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-3.5 rounded-2xl border border-[#EFF3E8] bg-[#F7F9F5] p-3 shadow-inner">
                                                        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#385B28] border border-[#E2EAD4] shadow-sm">
                                                            <Sprout size={13} />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <p className="text-[8px] font-black uppercase tracking-widest text-[#8D9686] mb-0.5">Cultivation Practice</p>
                                                            <p className="truncate text-xs font-black text-[#222D1E]">{farmerProfile.farming_experience_years || '8'} Years Practiced</p>
                                                        </div>
                                                    </div>
                                                    <div className="mt-3.5 flex items-center justify-between border-b border-slate-100 pb-1.5">
                                                        <p className="text-[8px] font-black uppercase tracking-widest text-[#8D9686]">Farming Type</p>
                                                        <span className="bg-[#EFF5E9] text-[#385B28] border border-[#D9E5CD]/60 rounded px-2 py-0.5 text-[8px] font-black uppercase tracking-wider">
                                                            {farmerProfile.farming_type || 'Organic'}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="mt-3 space-y-2">
                                                    <p className="text-[8px] font-black uppercase tracking-widest text-[#8D9686]">Primary Crops</p>
                                                    <div className="flex flex-wrap gap-1">
                                                        {farmerProfile.crops_familiar_with?.slice(0, 3).map(crop => (
                                                            <span key={crop} className="rounded-full bg-[#EFF5E9] px-2.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-[#385B28] border border-[#E2EAD4] flex items-center gap-1 shadow-sm">
                                                                <span>🌿</span> {crop}
                                                            </span>
                                                        )) || (
                                                            <>
                                                                <span className="rounded-full bg-[#EFF5E9] px-2.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-[#385B28] border border-[#E2EAD4] flex items-center gap-1 shadow-sm">🌿 BARLEY</span>
                                                                <span className="rounded-full bg-[#EFF5E9] px-2.5 py-0.5 text-[8px] font-black uppercase tracking-wider text-[#385B28] border border-[#E2EAD4] flex items-center gap-1 shadow-sm">🌿 BANANA</span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Column 4: Revenue Status */}
                                            <div className="rounded-3xl border border-[#E8EDD9] bg-white p-6 shadow-sm flex flex-col justify-between hover:shadow-md hover:border-[#385B28]/25 hover:scale-[1.01] transition-all duration-300 group/card cursor-pointer">
                                                <div>
                                                    <div className="mb-4 flex items-center justify-between">
                                                        <h3 className="text-[10px] font-black uppercase tracking-[0.15em] text-[#385B28]">Financial Standing</h3>
                                                        <div className="size-7 rounded-xl bg-[#EFF5E9] text-[#385B28] flex items-center justify-center border border-[#D9E5CD]/60">
                                                            <Wallet size={14} />
                                                        </div>
                                                    </div>
                                                    <div className="space-y-1 bg-[#F7F9F5] border border-[#EFF3E8] p-4 rounded-2xl shadow-inner">
                                                        <p className="text-[8px] font-black uppercase tracking-widest text-[#8D9686] leading-none mb-1">Withdrawable</p>
                                                        <div className="flex items-baseline gap-1.5 leading-none">
                                                            <span className="text-2xl font-serif font-black tracking-tight text-[#172216]">₹{wallet ? Number(wallet.balance).toLocaleString('en-IN') : '100'}</span>
                                                            <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 pl-0.5">INR</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="mt-5 space-y-3">
                                                    <button
                                                        onClick={() => setActiveTab('wallet')}
                                                        className="w-full rounded-2xl bg-[#385B28] py-3.5 text-[10px] font-black uppercase tracking-widest text-white shadow-md shadow-[#385B28]/15 hover:bg-[#2E4B20] hover:scale-[1.02] active:scale-[0.98] transition-all border border-[#385B28] flex items-center justify-center gap-1.5"
                                                    >
                                                        Manage Funds ➔
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Row 5: Bottom Verification Banner */}
                                        <div className="rounded-2xl border border-[#E8EDE0] bg-white p-4 shadow-sm">
                                            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                                                <div className="flex items-center gap-4">
                                                    <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#385B28] text-white">
                                                        <ShieldCheck size={22} strokeWidth={2.5} />
                                                    </div>
                                                    <div>
                                                        <h3 className="text-sm font-black text-[#222D1E]">Intelligence Verified Profile</h3>
                                                        <p className="mt-0.5 max-w-2xl text-[11px] font-medium text-[#7C8275] leading-normal">Your profile is authenticated via blockchain with real-time agricultural field validation markers.</p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2.5 shrink-0 self-end md:self-auto">
                                                    <div className="rounded-xl border border-[#E8EDE0] bg-white px-4 py-2.5 shadow-sm min-w-[110px] text-center">
                                                        <p className="mb-0.5 text-[8px] font-black uppercase tracking-widest text-[#8D9686]">KYC Level</p>
                                                        <p className="text-xs font-black text-[#385B28]">{farmerProfile.id_verified ? 'Verified' : 'Pending'}</p>
                                                    </div>
                                                    <div className="flex items-center gap-2 bg-[#385B28] text-white rounded-xl px-4 py-2.5 shadow-sm border border-[#385B28] min-w-[130px] justify-center">
                                                        <div className="size-4.5 rounded-full bg-white flex items-center justify-center text-[#385B28] shrink-0">
                                                            <Check size={10} strokeWidth={4} />
                                                        </div>
                                                        <div className="text-left">
                                                            <p className="text-[8px] font-black uppercase tracking-widest text-[#EAF2DF] leading-none mb-0.5">Status</p>
                                                            <p className="text-xs font-black text-white">{farmerProfile.profile_status === 'Approved' || farmerProfile.id_verified ? 'Completed' : 'Pending'}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </motion.div>
                        )}

                        {activeTab === 'profile' && (
                            <motion.div
                                key="profile"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className="max-w-7xl mx-auto p-4 md:p-8"
                            >
                                {profileMode === 'view' && farmerProfile ? (
                                    <div className="rounded-[2rem] border border-[#E5E8E0] bg-[#F6F7F4] p-4 md:p-8 shadow-[0_20px_45px_rgba(22,37,15,0.06)]">
                                        <div className="rounded-[1.5rem] border border-[#E8EDE1] bg-white p-5 md:p-8">
                                            <div className="mb-8 flex flex-col gap-5 border-b border-[#ECEFE8] pb-6 md:flex-row md:items-center md:justify-between">
                                                <div>
                                                    <p className="mb-2 text-xs font-bold text-[#7C8772]">
                                                        Home <span className="mx-2">›</span> <span className="text-[#2F3E2B]">Farmer Profile</span>
                                                    </p>
                                                    <h1 className="text-lg font-black tracking-tight text-[#1E6B17] md:text-2xl">Farmer Profile</h1>
                                                    <p className="mt-2 text-[11px] text-[#5E6856] md:text-xs">Comprehensive agricultural data and personal identification overview.</p>
                                                </div>
                                                <button
                                                    onClick={() => setProfileMode('edit')}
                                                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#16550F] bg-[#1F7D13] px-6 py-3 text-[11px] font-bold text-white shadow-[0_10px_20px_rgba(31,125,19,0.25)] transition-transform hover:scale-[1.02] md:w-auto"
                                                >
                                                    <Settings size={18} /> Update Profile
                                                </button>
                                            </div>

                                            <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                                                <div className="rounded-2xl border border-[#E3E8DD] bg-[#FDFEFC] p-6 shadow-[0_10px_20px_rgba(22,37,15,0.04)]">
                                                    <div className="mb-5 flex items-center gap-3">
                                                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D8F1B9] text-[#1D6B16]">
                                                            <UserIcon size={19} />
                                                        </div>
                                                        <h3 className="text-base font-black leading-tight text-[#173827]">Identity Details</h3>
                                                    </div>

                                                    <div className="space-y-5">
                                                        <div>
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Full Name</p>
                                                            <p className="mt-1 text-lg font-extrabold text-[#1E2820]">
                                                                {[farmerProfile.first_name, farmerProfile.middle_name, farmerProfile.last_name].filter(Boolean).join(' ') || 'Pending Update'}
                                                            </p>
                                                        </div>

                                                        <div className="grid grid-cols-2 gap-4">
                                                            <div>
                                                                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Age</p>
                                                                <p className="mt-1 text-base font-extrabold text-[#1E2820]">{farmerProfile.age ? `${farmerProfile.age} Years` : 'Pending'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Gender</p>
                                                                <p className="mt-1 text-base font-extrabold text-[#1E2820]">{farmerProfile.gender || 'Pending'}</p>
                                                            </div>
                                                        </div>

                                                        <div>
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Education</p>
                                                            <p className="mt-1 text-base font-extrabold leading-tight text-[#1E2820]">{farmerProfile.education_level || 'Pending Update'}</p>
                                                        </div>

                                                        <div>
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Primary Language</p>
                                                            <p className="mt-1 text-base font-extrabold text-[#1E2820]">{farmerProfile.preferred_language || 'Pending Update'}</p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="rounded-2xl border border-[#E3E8DD] bg-[#FDFEFC] p-6 shadow-[0_10px_20px_rgba(22,37,15,0.04)]">
                                                    <div className="mb-5 flex items-center gap-3">
                                                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D8F1B9] text-[#1D6B16]">
                                                            <MapPin size={19} />
                                                        </div>
                                                        <h3 className="text-base font-black leading-tight text-[#173827]">Location Context</h3>
                                                    </div>

                                                    <div className="space-y-5">
                                                        <div>
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Village / Taluk</p>
                                                            <p className="mt-1 text-lg font-extrabold text-[#1E2820]">{farmerProfile.village || 'Pending Update'}</p>
                                                        </div>

                                                        <div>
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Administrative District</p>
                                                            <p className="mt-1 text-base font-extrabold text-[#1E2820]">{farmerProfile.district || 'Pending Update'}</p>
                                                        </div>

                                                        <div>
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">State / Region</p>
                                                            <p className="mt-1 text-base font-extrabold text-[#1E2820]">{farmerProfile.state || 'Pending Update'}</p>
                                                        </div>

                                                        <div className="rounded-2xl border border-[#D4D9CF] bg-[#EEF1EA] px-4 py-3">
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">GPS Coordinates</p>
                                                            <p className="mt-1 text-xs font-extrabold leading-tight text-[#245345]">
                                                                {farmerProfile.latitude != null && farmerProfile.longitude != null
                                                                    ? `${farmerProfile.latitude.toFixed(4)}°N, ${farmerProfile.longitude.toFixed(4)}°E`
                                                                    : 'Pending GPS Sync'}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="rounded-2xl border border-[#E3E8DD] bg-[#FDFEFC] p-6 shadow-[0_10px_20px_rgba(22,37,15,0.04)]">
                                                    <div className="mb-5 flex items-center gap-3">
                                                        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#D8F1B9] text-[#1D6B16]">
                                                            <Sprout size={19} />
                                                        </div>
                                                        <h3 className="text-base font-black leading-tight text-[#173827]">Farm Metrics</h3>
                                                    </div>

                                                    <div className="space-y-5">
                                                        <div>
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Professional Experience</p>
                                                            <p className="mt-1 text-base font-extrabold text-[#1E2820]">
                                                                {farmerProfile.farming_experience_years != null
                                                                    ? `${farmerProfile.farming_experience_years} Cultivation Years`
                                                                    : 'Pending Update'}
                                                            </p>
                                                        </div>

                                                        <div>
                                                            <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Total Land Area</p>
                                                            <p className="mt-1 text-xl font-extrabold text-[#0E5A38]">
                                                                {farmerProfile.total_landholding != null ? Number(farmerProfile.total_landholding).toFixed(2) : '0.00'}
                                                                <span className="ml-1 text-base font-bold text-[#4A5645]">Acres</span>
                                                            </p>
                                                        </div>

                                                        <div className="grid grid-cols-2 gap-4">
                                                            <div>
                                                                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Irrigation</p>
                                                                <p className="mt-1 text-base font-extrabold text-[#1E2820]">{farmerProfile.irrigation_type || 'Pending'}</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Farming Type</p>
                                                                <p className="mt-1 text-base font-extrabold text-[#1E2820]">{farmerProfile.farming_type || 'Pending'}</p>
                                                            </div>
                                                        </div>

                                                        <div className="space-y-3 border-t border-[#E8ECE2] pt-4">
                                                            <div className="flex items-center justify-between gap-3">
                                                                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Soil Test Status</p>
                                                                <span className={`rounded-md px-2 py-1 text-[10px] font-bold ${farmerProfile.soil_test_history ? 'border border-[#B8E3BE] bg-[#E9F9ED] text-[#2A7B37]' : 'bg-[#E8EBE4] text-[#636F60]'}`}>
                                                                    {farmerProfile.soil_test_history ? 'Tested' : 'Not Tested'}
                                                                </span>
                                                            </div>

                                                            <div className="flex items-center justify-between gap-3">
                                                                <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8A9382]">Bank Status</p>
                                                                <span className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold ${farmerProfile.bank_verified ? 'border border-[#B8E3BE] bg-[#E9F9ED] text-[#2A7B37]' : 'border border-[#F2D7A2] bg-[#FFE9C7] text-[#AC6A0B]'}`}>
                                                                    {farmerProfile.bank_verified ? <><Check size={10} strokeWidth={3} /> Verified</> : 'Pending'}
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="mt-8 overflow-hidden rounded-[1.5rem] bg-[#07132C] px-5 py-6 text-white shadow-[0_18px_30px_rgba(7,19,44,0.3)] md:px-7">
                                                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                                                    <div className="flex items-start gap-4">
                                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                                                            <Shield size={22} />
                                                        </div>
                                                        <div>
                                                            <h3 className="text-base font-bold text-white">Digital Identity Assurance</h3>
                                                            <p className="mt-1 text-[11px] text-[#C4D0E9]">Your credentials are encrypted using SHA-256 and stored in compliance with agricultural data protection standards.</p>
                                                        </div>
                                                    </div>

                                                    <div className="grid grid-cols-2 gap-3 sm:w-auto">
                                                        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3">
                                                            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#94A5C7]">Document Proof</p>
                                                            <p className="mt-1 text-[11px] font-black uppercase">{farmerProfile.id_type || 'Pending'}</p>
                                                        </div>
                                                        <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3">
                                                            <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#94A5C7]">Security ID</p>
                                                            <p className="mt-1 text-[11px] font-black">{farmerProfile.id_number ? `•••• ${farmerProfile.id_number.slice(-4)}` : 'UNDEFINED'}</p>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="w-full">
                                        <FarmerProfileForm
                                            onComplete={handleProfileComplete}
                                            initialData={farmerProfile}
                                            onDiscard={() => setProfileMode('view')}
                                        />
                                    </div>
                                )}
                            </motion.div>
                        )}

                        {activeTab === 'crops' && (
                            <motion.div
                                key="crops-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                                className="max-w-7xl mx-auto p-6 md:p-12"
                            >
                                <MarketIntelligenceWidget theme="green" showTopCrops={true} showPrediction={true} />
                            </motion.div>
                        )}
                        {activeTab === 'wishlist' && (
                            <motion.div
                                key="wishlist-view" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                                className="max-w-7xl mx-auto p-6 md:p-12 animate-fade-in"
                            >
                                <div className="mb-10 text-center flex flex-col items-center">
                                    <h2 className="text-4xl font-extrabold text-[#172216] mb-2 font-serif">My Wishlist</h2>
                                    <p className="text-sm text-[#7B8074] font-medium mb-5">Crops and products you've wishlisted from the marketplace</p>
                                </div>
                                {wishlistItems.length === 0 ? (
                                    <div className="flex flex-col items-center justify-center py-24 gap-4 text-center bg-white border border-[#E8EDD9] rounded-[3rem] shadow-sm">
                                        <div className="size-20 bg-slate-50 rounded-3xl flex items-center justify-center border border-[#E8EDD9] text-[#8A8F83]">
                                            <Heart size={36} />
                                        </div>
                                        <h3 className="text-xl font-black text-slate-700">Your Wishlist is Empty</h3>
                                        <p className="text-sm text-slate-500 font-medium max-w-xs leading-relaxed">Crops you save in the marketplace will appear here.</p>
                                        <button onClick={() => navigate('/marketplace')} className="mt-4 px-6 py-3 bg-[#2E760D] text-white rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-[#1B5E20] transition-colors shadow-md">
                                            Go to Marketplace
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {wishlistItems.map(listing => (
                                            <ListingCard
                                                key={listing.id}
                                                listing={listing}
                                                isWishlisted={true}
                                                onToggleWishlist={toggleWishlist}
                                                navigate={navigate}
                                            />
                                        ))}
                                    </div>
                                )}
                            </motion.div>
                        )}
                        {activeTab === 'wallet' && (
                            <motion.div
                                key="wallet-view"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="max-w-7xl mx-auto p-4 md:p-8"
                            >
                                <FarmerWalletView user={user} profile={farmerProfile} accessToken={accessToken} />
                            </motion.div>
                        )}
                        {activeTab === 'disputes' && (
                            <motion.div
                                key="disputes-view"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                className="max-w-7xl mx-auto p-4 md:p-8"
                            >
                                <UserDisputesCenter role="farmer" />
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

const CardCountdownTimer = ({ endTime, style }) => {
    const [timeLeft, setTimeLeft] = useState('');
    const [isExpired, setIsExpired] = useState(false);

    useEffect(() => {
        const update = () => {
            const now = new Date().getTime();
            const end = new Date(endTime).getTime();
            const diff = end - now;
            if (diff <= 0) {
                setTimeLeft('Ended');
                setIsExpired(true);
                return;
            }
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const secs = Math.floor((diff % (1000 * 60)) / 1000);

            let parts = [];
            if (days > 0) parts.push(`${days}d`);
            if (hours > 0) parts.push(`${hours}h`);
            parts.push(`${mins}m`);
            if (days === 0 && hours === 0) parts.push(`${secs}s`);

            setTimeLeft(parts.join(' '));
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [endTime]);

    return (
        <div className="flex items-center gap-1.5 text-slate-500 text-xs font-semibold" style={style}>
            <Clock size={14} className={isExpired ? 'text-red-400' : 'text-slate-400'} />
            <span className="tabular-nums">{isExpired ? 'Auction Ended' : timeLeft}</span>
        </div>
    );
};

const ListingCard = ({ listing, isWishlisted, onToggleWishlist, navigate, increaseFontSize }) => {
    const [wishlistLoading, setWishlistLoading] = useState(false);

    const baseStyle = increaseFontSize ? { fontSize: '17px' } : {};
    const titleStyle = increaseFontSize ? { fontSize: '25px' } : {};
    const priceStyle = increaseFontSize ? { fontSize: '23px' } : {};
    const labelStyle = increaseFontSize ? { fontSize: '14px' } : {};
    const cardStyle = increaseFontSize ? {
        width: 'calc(100% - 50px)',
        height: 'calc(100% - 50px)',
        margin: '25px auto'
    } : {};
    const buttonStyle = increaseFontSize ? {
        ...baseStyle,
        marginRight: '30px'
    } : baseStyle;

    const handleWishlistClick = async (e) => {
        e.stopPropagation();
        setWishlistLoading(true);
        try {
            await onToggleWishlist(listing);
        } finally {
            setWishlistLoading(false);
        }
    };

    let badgeText = 'Buy Now';
    let badgeBg = 'bg-[#2E760D]';
    if (listing.status === 'SCHEDULED') {
        badgeText = 'Upcoming';
        badgeBg = 'bg-slate-900/90 backdrop-blur-md border border-white/10';
    } else if (listing.price_type === 'AUCTION') {
        badgeText = 'Live Auction';
        badgeBg = 'bg-amber-500';
    }

    const fType = listing.farming_type || listing.seller?.farming_type || 'Organic';
    const farmingLabel = fType === 'Chemical / Conventional' ? 'Conventional' : fType;

    const trustScore = listing.seller?.credit_score?.score || 95;

    return (
        <motion.div
            whileHover={{ y: -6 }}
            onClick={() => {
                if (listing.id === 'mock-1') {
                    navigate('/marketplace/tomato');
                } else if (String(listing.id).startsWith('mock-')) {
                    navigate(`/marketplace/mock/${listing.id}`);
                } else {
                    navigate(`/marketplace/${listing.id}`);
                }
            }}
            className="bg-white rounded-3xl overflow-hidden border border-[#E8EDD9] shadow-sm hover:shadow-xl transition-all flex flex-col group cursor-pointer"
            style={cardStyle}
        >
            <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                <img
                    src={listing.images?.length > 0 ? getMediaUrl(listing.images[0]) : 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?q=80&w=2045&auto=format&fit=crop'}
                    alt={listing.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute top-4 right-4">
                    <span className={`px-4 py-1.5 text-white text-[10px] font-black rounded-full shadow-md uppercase tracking-wider ${badgeBg}`} style={labelStyle}>
                        {badgeText}
                    </span>
                </div>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                    <div className="flex justify-between items-start gap-4 mb-2">
                        <h3 className="text-xl font-bold text-[#172216] leading-tight font-sans tracking-tight line-clamp-2" style={titleStyle}>
                            {listing.product?.name || listing.custom_product_name || 'Agri Product'}
                        </h3>
                        <div className="text-right shrink-0">
                            <span className="text-lg font-black text-slate-900 block leading-none" style={priceStyle}>
                                ₹{Number(listing.base_price || listing.price).toLocaleString()}
                            </span>
                            <span className="text-[9px] font-bold text-[#8A8F83] uppercase tracking-widest block mt-1" style={labelStyle}>
                                PER {listing.unit?.toUpperCase() || 'KG'}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-4" style={baseStyle}>
                        <MapPin size={14} className="text-slate-400 shrink-0" />
                        <span className="truncate">
                            {listing.pickup_village ? `${listing.pickup_village}, ` : ''}
                            {listing.pickup_district || listing.district || listing.seller?.district || 'Unknown Location'}
                        </span>
                    </div>

                    <div className="flex flex-wrap gap-2 mb-6">
                        <div className="flex items-center gap-1 bg-emerald-50 border border-emerald-100 text-emerald-700 text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg" style={labelStyle}>
                            <Check size={10} strokeWidth={3} className="text-emerald-600" />
                            {trustScore}% Trust
                        </div>
                        <div className="flex items-center gap-1 bg-[#F4F6EF] border border-[#E8EDD9] text-[#555D50] text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg" style={labelStyle}>
                            <Tag size={10} className="text-slate-400" />
                            {farmingLabel}
                        </div>
                    </div>
                </div>

                <div>
                    <div className="flex gap-3 items-center">
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                if (listing.id === 'mock-1') {
                                    navigate('/marketplace/tomato');
                                } else if (String(listing.id).startsWith('mock-')) {
                                    navigate(`/marketplace/mock/${listing.id}`);
                                } else {
                                    navigate(`/marketplace/${listing.id}`);
                                }
                            }}
                            className="flex-1 bg-[#2E760D] hover:bg-[#1B5E20] text-white py-3.5 px-6 rounded-2xl font-bold text-xs uppercase tracking-widest transition-colors text-center shadow-md shadow-[#2E760D]/10"
                            style={buttonStyle}
                        >
                            {listing.price_type === 'AUCTION' ? 'Bid Now' : 'Buy Now'}
                        </button>
                        <button
                            onClick={handleWishlistClick}
                            disabled={wishlistLoading}
                            className={`p-3 rounded-2xl border border-slate-200 transition-colors flex items-center justify-center ${isWishlisted
                                ? 'bg-red-50 text-red-500 border-red-100'
                                : 'bg-white text-slate-400 hover:text-red-500 hover:bg-slate-50'
                                }`}
                        >
                            <Heart size={16} fill={isWishlisted ? "currentColor" : "none"} className={wishlistLoading ? 'animate-pulse' : ''} />
                        </button>
                    </div>
                    {listing.price_type === 'AUCTION' && listing.auction_end_time && (
                        <div className="mt-4 pt-3 border-t border-slate-100 flex justify-center">
                            <CardCountdownTimer endTime={listing.auction_end_time} style={baseStyle} />
                        </div>
                    )}
                </div>
            </div>
        </motion.div>
    );
};

export default FarmerDashboard;
