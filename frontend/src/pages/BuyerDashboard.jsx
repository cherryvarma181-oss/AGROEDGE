import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation, useSearchParams } from 'react-router-dom';
import {
    ShoppingBag, Gavel, Clock, ChevronRight,
    TrendingUp, AlertCircle, CheckCircle2, Navigation,
    Home, User as UserIcon, LogOut, Menu, X,
    Package, History, Search, Filter, Tag, MapPin, Landmark,
    ShoppingCart, UserCheck, Heart, Calendar, Check, ShieldCheck, ShieldX, XCircle, Sprout, Star, MessageSquare, Award, ArrowUpRight, Timer,
    Wallet, RefreshCcw, Info, ArrowDownRight, Shield, Settings, ShieldAlert, FileText, Truck, BarChart3
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import marketService from '../services/market';
import buyerService from '../services/buyer';
import walletService from '../services/wallet';
import intelligenceService from '../services/intelligence';
import UserDisputesCenter from '../components/dashboard/UserDisputesCenter';
import { useAuth } from '../context/AuthContext';
import { logisticsService } from '../services/logistics';
import TransporterDetailsModal from '../components/logistics/TransporterDetailsModal';
import SEO from '../components/common/SEO';
import { getFarmingIcon } from '../utils/cropIcons';
import NotificationBell from '../components/common/NotificationBell';
import NotificationsView from '../components/dashboard/NotificationsView';
import BuyerProfileForm from '../components/forms/BuyerProfileForm';
import FaceVerificationFlow from '../components/common/FaceVerificationFlow';
import MyRequirements from '../components/market/MyRequirements';
import ReviewList from '../components/product/ReviewList';
import TrustGauge from '../components/common/TrustGauge';
import TrustScoreHistory from '../components/dashboard/TrustScoreHistory';
import RoleSwitcher from '../components/common/RoleSwitcher';
import CreditScoreBadge from '../components/common/CreditScoreBadge';
import MarketIntelligenceWidget from '../components/dashboard/MarketIntelligenceWidget';
import WeatherIntelligenceWidget from '../components/dashboard/WeatherIntelligenceWidget';
import { useOptions } from '../hooks/useOptions';

const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    if (url.startsWith('data:')) return url;
    if (url.startsWith('/mock-images') || url.startsWith('mock-images')) return url;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
    return `${baseUrl}${url}`;
};

// Live Countdown Timer Component
const CountdownTimer = ({ endTime }) => {
    const [timeLeft, setTimeLeft] = React.useState('');
    const [isExpired, setIsExpired] = React.useState(false);

    React.useEffect(() => {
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
            if (days > 0) setTimeLeft(`${days}d ${hours}h ${mins}m`);
            else if (hours > 0) setTimeLeft(`${hours}h ${mins}m ${secs}s`);
            else setTimeLeft(`${mins}m ${secs}s`);
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [endTime]);

    return (
        <span className={`flex items-center gap-1.5 ${isExpired ? 'text-red-500' : 'text-blue-500'}`}>
            <Clock size={14} className={isExpired ? 'text-red-400' : 'text-blue-400'} />
            {isExpired ? '⏰ Auction Ended' : `⏳ ${timeLeft}`}
        </span>
    );
};

// Live Confirmation Countdown Timer Component
const ConfirmationCountdown = ({ endTime, onExpired }) => {
    const [timeLeft, setTimeLeft] = React.useState('');
    const [isExpired, setIsExpired] = React.useState(false);

    React.useEffect(() => {
        const update = () => {
            const now = new Date().getTime();
            const end = new Date(endTime).getTime();
            const diff = end - now;
            if (diff <= 0) {
                setTimeLeft('Expired');
                setIsExpired(true);
                if (onExpired) onExpired();
                return;
            }
            const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const secs = Math.floor((diff % (1000 * 60)) / 1000);
            setTimeLeft(`${mins}m ${secs}s`);
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [endTime]);

    return (
        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider border shadow-sm ${isExpired
            ? 'bg-red-50 text-red-500 border-red-200'
            : 'bg-amber-50 text-amber-500 border-amber-100 animate-pulse'
            }`}>
            <Clock size={10} className={isExpired ? 'text-red-400' : 'text-amber-400'} />
            {isExpired ? 'Expired' : `Time Left: ${timeLeft}`}
        </span>
    );
};

const getFarmingBadge = (listing) => {
    const fType = listing.farming_type || listing.seller?.farming_type;
    if (!fType) return null;

    const icons = {
        'Organic': '🌿',
        'Chemical / Conventional': '🧪',
        'Natural Farming': '🍃',
        'Chemical-Free (Declared)': '✅',
        'Hydroponics / Controlled': '💧',
        'Integrated Farming': '🔄',
        'Other': '✨'
    };

    return (
        <div className="flex items-center gap-1.5">
            <div className="text-[8px] font-black text-emerald-600 bg-emerald-50 px-2 py-1 rounded-md uppercase tracking-tight border border-emerald-100 shadow-sm flex items-center gap-1">
                {icons[fType] || '🌾'}
                {fType}
            </div>
            {listing.is_verified && (
                <div className="text-[8px] font-black text-white bg-emerald-500 px-2 py-1 rounded-md uppercase tracking-tight shadow-sm flex items-center gap-1" title="Certification Verified by Admin">
                    <Check size={8} strokeWidth={4} />
                    Verified
                </div>
            )}
        </div>
    );
};

const CardCountdownTimer = ({ endTime, style }) => {
    const [timeLeft, setTimeLeft] = React.useState('');
    const [isExpired, setIsExpired] = React.useState(false);

    React.useEffect(() => {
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

const WishlistBadge = ({ count, onClick }) => {
    return (
        <button
            onClick={onClick}
            className="relative p-2.5 bg-white border border-slate-100 rounded-xl text-slate-500 hover:text-red-500 hover:bg-red-50 hover:border-red-100 transition-all group shrink-0"
            title="View Wishlist"
        >
            <Heart size={20} className="group-hover:scale-110 transition-transform" />
            {count > 0 && (
                <span className="absolute -top-2 -right-2 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white ring-2 ring-white shadow-sm">
                    {count > 99 ? '99+' : count}
                </span>
            )}
        </button>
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
    let badgeBg = 'bg-emerald-500';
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
            className="bg-white rounded-3xl overflow-hidden border border-slate-100 shadow-sm hover:shadow-xl transition-all flex flex-col group cursor-pointer"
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
                        <div className="flex items-center gap-1 bg-[#F4F6EF] border border-slate-100 text-[#555D50] text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg" style={labelStyle}>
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
                            className="flex-1 bg-[#0369A1] hover:bg-[#0284C7] text-white py-3.5 px-6 rounded-2xl font-bold text-xs uppercase tracking-widest transition-colors text-center shadow-md shadow-[#0369A1]/10"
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

const BuyerDashboard = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [hoveredSegment, setHoveredSegment] = useState(null);
    const { accessToken, user, setUser, logout } = useAuth();
    const [bids, setBids] = useState(() => {
        const cached = sessionStorage.getItem('vaman_buyer_bids');
        return cached ? JSON.parse(cached) : [];
    });
    const [bidSearchQuery, setBidSearchQuery] = useState('');
    const [purchases, setPurchases] = useState(() => {
        const cached = sessionStorage.getItem('vaman_buyer_purchases');
        return cached ? JSON.parse(cached) : [];
    });
    const [listings, setListings] = useState(() => {
        const cached = sessionStorage.getItem('vaman_buyer_listings');
        return cached ? JSON.parse(cached) : [];
    });
    const [wishlist, setWishlist] = useState(() => {
        const cached = sessionStorage.getItem('vaman_buyer_wishlist');
        return cached ? JSON.parse(cached) : [];
    });
    const [loading, setLoading] = useState(() => {
        const hasCached = sessionStorage.getItem('vaman_buyer_has_cached_data');
        return hasCached ? false : true;
    });
    const [shipments, setShipments] = useState(() => {
        const cached = sessionStorage.getItem('vaman_buyer_shipments');
        return cached ? JSON.parse(cached) : [];
    });
    const [shipmentsLoading, setShipmentsLoading] = useState(false);
    const [topCrops, setTopCrops] = useState(null);

    // Read from URL or default
    const activeTab = searchParams.get('tab') || 'dashboard';

    const setActiveTab = (tab) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', tab);
        setSearchParams(newParams);
    };
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const { options } = useOptions();
    const [hasProfile, setHasProfile] = useState(() => {
        const cached = sessionStorage.getItem('vaman_buyer_has_profile');
        return cached ? JSON.parse(cached) : null;
    });
    const [buyerProfile, setBuyerProfile] = useState(() => {
        const cached = sessionStorage.getItem('vaman_buyer_profile');
        return cached ? JSON.parse(cached) : null;
    });
    const [isEditing, setIsEditing] = useState(false);
    const [updateLoading, setUpdateLoading] = useState(false);
    const [filterType, setFilterType] = useState('ALL');
    const [filterStatus, setFilterStatus] = useState('ALL');
    const [trustedOnly, setTrustedOnly] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [categories, setCategories] = useState([
        { id: "fresh-produce-mock-id", name: "Fresh Produce" },
        { id: "pulses-grains-mock-id", name: "Pulses, Grains & Oilseeds" },
        { id: "plantation-orchard-mock-id", name: "Plantation & Orchard Crops" },
        { id: "processed-val-mock-id", name: "Processed / Value-Added Products" },
        { id: "seeds-plants-mock-id", name: "Seeds, Plants & Nursery" },
        { id: "inputs-supplies-mock-id", name: "Inputs & Farm Supplies" },
        { id: "machinery-equip-mock-id", name: "Machinery & Equipment" },
        { id: "land-infra-mock-id", name: "Land & Infrastructure" },
        { id: "services-mock-id", name: "Services" }
    ]);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [sortBy, setSortBy] = useState('newest'); // newest, price-low, price-high, distance
    const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
    const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
    const [profileMode, setProfileMode] = useState('view'); // view, edit
    const [isNearMe, setIsNearMe] = useState(false);
    const [radius, setRadius] = useState(50);
    const [userLocation, setUserLocation] = useState(null);
    const [wallet, setWallet] = useState(() => {
        const cached = sessionStorage.getItem('vaman_buyer_wallet');
        return cached ? JSON.parse(cached) : null;
    });
    const [withdrawAmount, setWithdrawAmount] = useState('');
    const [withdrawing, setWithdrawing] = useState(false);
    const [withdrawSuccess, setWithdrawSuccess] = useState(false);
    const [withdrawError, setWithdrawError] = useState('');
    const [isWalletTxExpanded, setIsWalletTxExpanded] = useState(false);


    // My Orders Search/Filter State
    const [orderSearchQuery, setOrderSearchQuery] = useState('');
    const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
    const [orderDateFilter, setOrderDateFilter] = useState('');
    const [trackingModalOrder, setTrackingModalOrder] = useState(null);

    // Trust Score State
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);

    useEffect(() => {
        const handleScoreUpdate = (e) => {
            console.log("Real-time Trust Score Update Received:", e.detail);
            if (e.detail && e.detail.new_score !== undefined) {
                setBuyerProfile(prev => prev ? {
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

    const toggleWishlist = async (listing) => {
        if (String(listing.id).startsWith('mock-')) {
            const isSaved = wishlist.some(w => w.id === listing.id);
            let updated;
            if (isSaved) {
                updated = wishlist.filter(w => w.id !== listing.id);
            } else {
                updated = [...wishlist, listing];
            }
            setWishlist(updated);
            sessionStorage.setItem('vaman_buyer_wishlist', JSON.stringify(updated));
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
            const wishlistData = await marketService.getMyWishlist();
            setWishlist(wishlistData);
            sessionStorage.setItem('vaman_buyer_wishlist', JSON.stringify(wishlistData));
        } catch (err) {
            console.error("Error toggling wishlist:", err);
        }
    };

    const fetchProfileAndWallet = async () => {
        try {
            try {
                const profile = await buyerService.getProfile();
                if (profile) {
                    setBuyerProfile(profile);
                    setHasProfile(true);
                    sessionStorage.setItem('vaman_buyer_profile', JSON.stringify(profile));
                    sessionStorage.setItem('vaman_buyer_has_profile', JSON.stringify(true));
                } else {
                    setHasProfile(false);
                    sessionStorage.setItem('vaman_buyer_has_profile', JSON.stringify(false));
                }
            } catch (err) {
                if (err.response?.status === 404) {
                    setHasProfile(false);
                    sessionStorage.setItem('vaman_buyer_has_profile', JSON.stringify(false));
                } else {
                    console.error("Error fetching buyer profile:", err);
                    setHasProfile(false);
                    sessionStorage.setItem('vaman_buyer_has_profile', JSON.stringify(false));
                }
            }

            try {
                const [walletData, transactionsData] = await Promise.all([
                    walletService.getWallet('buyer'),
                    walletService.getTransactions('buyer')
                ]);
                const wObj = { ...walletData, transactions: transactionsData };
                setWallet(wObj);
                sessionStorage.setItem('vaman_buyer_wallet', JSON.stringify(wObj));
            } catch (err) {
                console.error("Error fetching wallet:", err);
            }
        } catch (err) {
            console.error("Error fetching core data:", err);
        }
    };

    const fetchListingsData = async () => {
        try {
            setLoading(true);
            const gpsParams = isNearMe && userLocation ? {
                lat: userLocation.lat,
                lng: userLocation.lng,
                radius_km: radius
            } : {};
            const [activeData, upcomingData, catsRes, topCropsRes] = await Promise.all([
                marketService.getListings({ status: 'ACTIVE', ...gpsParams }),
                marketService.getListings({ status: 'UPCOMING', ...gpsParams }),
                marketService.getCategories().catch(() => []),
                intelligenceService.getTopCrops().catch(() => null)
            ]);
            if (catsRes && catsRes.length > 0) {
                setCategories(catsRes);
            }
            if (topCropsRes) {
                setTopCrops(topCropsRes);
            }
            const userId = user?.user_id || user?.id;
            const farmerId = user?.farmer_id;
            const combinedListings = [...activeData, ...upcomingData];

            const filteredListings = combinedListings.filter(item => {
                const isOwner = String(item.seller_user_id) === String(userId) ||
                    (item.seller_id && farmerId && String(item.seller_id) === String(farmerId));
                return !isOwner;
            });

            setListings(filteredListings);
            sessionStorage.setItem('vaman_buyer_listings', JSON.stringify(filteredListings));
        } catch (err) {
            console.error("Error fetching listings:", err);
        } finally {
            setLoading(false);
        }
    };

    const fetchBidsData = async () => {
        try {
            const bidsData = await marketService.getMyBids();
            setBids(bidsData);
            sessionStorage.setItem('vaman_buyer_bids', JSON.stringify(bidsData));
        } catch {
            setBids([]);
        }
    };

    const fetchPurchasesData = async () => {
        try {
            const purchasesData = await marketService.getMyPurchases();
            setPurchases(purchasesData);
            sessionStorage.setItem('vaman_buyer_purchases', JSON.stringify(purchasesData));
        } catch {
            setPurchases([]);
        }
    };

    const fetchWishlistData = async () => {
        try {
            const wishlistData = await marketService.getMyWishlist();
            setWishlist(wishlistData);
            sessionStorage.setItem('vaman_buyer_wishlist', JSON.stringify(wishlistData));
        } catch {
            setWishlist([]);
        }
    };

    const fetchShipmentsData = async () => {
        try {
            const shipmentData = await logisticsService.getMyShipments();
            const sData = shipmentData.data || [];
            setShipments(sData);
            sessionStorage.setItem('vaman_buyer_shipments', JSON.stringify(sData));
        } catch (err) {
            console.error("Error fetching shipments:", err);
            setShipments([]);
        }
    };

    // Boot Effect for Core Identity Data
    useEffect(() => {
        if (!accessToken) {
            navigate('/login');
            return;
        }
        fetchProfileAndWallet();
        const interval = setInterval(() => {
            if (profileMode !== 'edit') {
                fetchProfileAndWallet();
            }
        }, 60000);
        return () => clearInterval(interval);
    }, [accessToken, navigate, profileMode]);

    // Tab-Aware Data Fetching Effect
    useEffect(() => {
        if (!accessToken) return;

        setLoading(true);
        if (activeTab === 'dashboard') {
            if (bids.length === 0) fetchBidsData();
            if (purchases.length === 0) fetchPurchasesData();
        } else if (activeTab === 'browse') {
            fetchListingsData();
        } else if (activeTab === 'bids') {
            fetchBidsData();
        } else if (activeTab === 'orders') {
            fetchPurchasesData();
        } else if (activeTab === 'wishlist') {
            fetchWishlistData();
        }
        
        sessionStorage.setItem('vaman_buyer_has_cached_data', 'true');
        setLoading(false);
    }, [activeTab, accessToken, isNearMe, radius, userLocation]);



    const handleNearMeToggle = (active) => {
        if (active) {
            if ('geolocation' in navigator) {
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        setUserLocation({
                            lat: position.coords.latitude,
                            lng: position.coords.longitude
                        });
                        setIsNearMe(true);
                    },
                    (error) => {
                        console.warn('Geolocation failed or timed out:', error);
                        // Fallback to demo location (Andhra Pradesh) for testing purposes
                        alert('Could not get precise location. Using Demo Region (Andhra Pradesh) for testing.');
                        setUserLocation({ lat: 17.1532, lng: 82.2474 });
                        setIsNearMe(true);
                    },
                    { timeout: 5000, enableHighAccuracy: false }
                );
            } else {
                alert('Geolocation is not supported. Using Demo Region.');
                setUserLocation({ lat: 17.1532, lng: 82.2474 });
                setIsNearMe(true);
            }
        } else {
            setIsNearMe(false);
        }
    };

    const handleUpdateProfile = async (e) => {
        e.preventDefault();
        setUpdateLoading(true);
        try {
            await buyerService.updateProfile(buyerProfile);
            setIsEditing(false);
            fetchProfileAndWallet();
        } catch (err) {
            alert(err.response?.data?.detail || "Failed to update profile");
        } finally {
            setUpdateLoading(false);
        }
    };

    const handleLogout = () => {
        Object.keys(sessionStorage).forEach(key => {
            if (key.startsWith('vaman_')) {
                sessionStorage.removeItem(key);
            }
        });
        logout();
    };

    const withdrawInputRef = React.useRef(null);

    const handleBuyerWithdraw = async (amountVal) => {
        const amt = parseFloat(amountVal);
        if (isNaN(amt) || amt <= 0) {
            setWithdrawError('Please enter a valid amount');
            return;
        }
        if (amt > parseFloat(wallet?.balance || 0)) {
            setWithdrawError('Insufficient balance');
            return;
        }
        if (!buyerProfile?.bank_account_number || !buyerProfile?.ifsc_code) {
            setWithdrawError('Please update your bank details in your profile first');
            return;
        }
        if (!buyerProfile?.bank_verified) {
            setWithdrawError('Your bank account is not verified by admin yet');
            return;
        }

        setWithdrawing(true);
        setWithdrawError('');
        setWithdrawSuccess(false);

        try {
            await walletService.requestWithdrawal(amt, 'buyer');
            setWithdrawSuccess(true);
            setWithdrawAmount('');
            setTimeout(() => setWithdrawSuccess(false), 5000);
            await fetchProfileAndWallet(); // Refresh data
        } catch (err) {
            setWithdrawError(err.response?.data?.detail || 'Withdrawal failed');
        } finally {
            setWithdrawing(false);
        }
    };

    const getTimeRemaining = (startTime) => {
        const total = Date.parse(startTime) - Date.parse(new Date());
        if (total <= 0) return null;
        const seconds = Math.floor((total / 1000) % 60);
        const minutes = Math.floor((total / 1000 / 60) % 60);
        const hours = Math.floor((total / (1000 * 60 * 60)) % 24);
        const days = Math.floor(total / (1000 * 60 * 60 * 24));
        return { total, days, hours, minutes, seconds };
    };

    const [tick, setTick] = useState(0);
    useEffect(() => {
        const interval = setInterval(() => setTick(t => t + 1), 1000);
        return () => clearInterval(interval);
    }, []);

    // Filter and Sort listings
    const filteredListings = (() => {
        const filtered = listings.filter(l => {
            const matchesType = filterType === 'ALL' ||
                (filterType === 'UPCOMING' ? l.status === 'SCHEDULED' : l.price_type === filterType);
            const matchesSearch = !searchQuery ||
                (l.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (l.product?.name || l.custom_product_name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (l.category?.name || l.product?.category?.name || l.custom_category_name || '').toLowerCase().includes(searchQuery.toLowerCase());
            const matchesTrust = !trustedOnly || (l.seller?.credit_score?.score >= 80) || ['Excellent', 'Good'].includes(l.seller?.credit_score?.level);

            // Category filtering
            const catObj = categories.find(c => c.id === selectedCategory);
            const matchesCategory = !selectedCategory ||
                (catObj && (
                    l.category_id === selectedCategory ||
                    l.category?.id === selectedCategory ||
                    (l.category?.name || l.product?.category?.name || l.custom_category_name || '').toLowerCase() === catObj.name.toLowerCase()
                ));

            return matchesType && matchesSearch && matchesTrust && matchesCategory;
        });

        // Apply Sorting
        if (sortBy === 'price-low') {
            filtered.sort((a, b) => parseFloat(a.base_price || a.price || a.settled_price || 0) - parseFloat(b.base_price || b.price || b.settled_price || 0));
        } else if (sortBy === 'price-high') {
            filtered.sort((a, b) => parseFloat(b.base_price || b.price || b.settled_price || 0) - parseFloat(a.base_price || a.price || a.settled_price || 0));
        } else if (sortBy === 'newest') {
            filtered.sort((a, b) => {
                const dateA = a.created_at ? new Date(a.created_at) : 0;
                const dateB = b.created_at ? new Date(b.created_at) : 0;
                if (dateA && dateB) return dateB - dateA;
                return parseInt(b.id || 0) - parseInt(a.id || 0);
            });
        } else if (sortBy === 'distance' && isNearMe && userLocation) {
            filtered.sort((a, b) => parseFloat(a.distance_km || 9999) - parseFloat(b.distance_km || 9999));
        }

        return filtered;
    })();

    const allMyBids = bids; // Show ALL participated auctions
    const wonBids = bids.filter(b => b.winner_status === 'PENDING' || b.winner_status === 'CONFIRMED' || b.winner_status === 'EXPIRED');

    const navItems = [
        { id: 'dashboard', label: 'Overview', icon: Home },
        { id: 'browse', label: 'Browse Products', icon: ShoppingCart },
        { id: 'intelligence', label: 'AI Intelligence', icon: BarChart3 },
        { id: 'orders', label: 'My Orders', icon: Package },
        { id: 'bids', label: 'My Bids', icon: Gavel },
        { id: 'won', label: 'Won', icon: CheckCircle2 },
        { id: 'requirements', label: 'My Requirements', icon: Sprout },
        { id: 'wallet', label: 'My Wallet', icon: History },
        { id: 'disputes', label: 'Disputes Center', icon: ShieldAlert },
        { id: 'reviews', label: 'Feedback Activity', icon: MessageSquare },
    ];

    // If profile doesn't exist yet, show onboarding
    if (hasProfile === false && activeTab !== 'browse') {
        // Auto-switch to profile tab for onboarding
    }

    return (
        <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
            <SEO title="Buyer Dashboard | CropManage" description="Browse and buy fresh produce directly from farmers" noindex={true} />

            {/* Sidebar - Desktop */}
            <aside className="hidden lg:flex w-80 bg-white border-r border-slate-100 flex-col p-8 sticky top-0 h-[100vh] overflow-y-auto">
                <div 
                    onClick={() => navigate('/')} 
                    className="mb-12 px-2 flex items-center gap-3 cursor-pointer group"
                >
                    <img 
                        src="/vaman-favicon1.png" 
                        alt="Vaman Logo" 
                        className="size-11 rounded-full object-contain border border-slate-100 shadow-sm group-hover:scale-105 transition-transform" 
                    />
                    <div>
                        <span className="text-xl font-black text-slate-900 tracking-tight block leading-none group-hover:text-[#0369A1] transition-colors">VAMAN</span>
                        <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest mt-1 block">Buyer Command</span>
                    </div>
                </div>



                <nav className="flex-1 space-y-2">
                    {navItems.map(item => (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            className={`w-full flex items-center gap-4 p-4 rounded-2xl text-sm font-bold transition-all ${activeTab === item.id
                                ? 'bg-[#E0F2FE] text-[#0369A1]'
                                : 'text-black hover:bg-slate-100'
                                }`}
                        >
                            <item.icon size={20} /> {item.label}
                        </button>
                    ))}


                    {hasProfile === false && (
                        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-100 text-amber-700 text-xs font-bold">
                            <AlertCircle size={16} className="inline mr-2" />
                            Complete your profile to unlock all features
                        </div>
                    )}
                </nav>

                <div className="px-6 py-4">
                    <RoleSwitcher />
                </div>
                <button
                    onClick={handleLogout}
                    className="mt-auto flex items-center gap-4 p-4 rounded-2xl text-sm font-bold text-red-500 hover:bg-red-50 transition-all"
                >
                    <LogOut size={20} /> Logout
                </button>
            </aside>

            {/* Main Content */}
            <div className="flex-1 flex flex-col min-h-screen">
                {/* Header */}
                <header className="bg-white/80 backdrop-blur-md border-b border-slate-100 sticky top-0 z-30 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-4 flex-1">
                        <button onClick={() => setIsMobileMenuOpen(true)} className="lg:hidden p-2 text-slate-600">
                            <Menu size={24} />
                        </button>
                        {activeTab === 'bids' ? (
                            <div className="relative w-full max-w-xs hidden md:block">
                                <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search bids..."
                                    value={bidSearchQuery}
                                    onChange={(e) => setBidSearchQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-full text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
                                />
                            </div>
                        ) : (
                            <div className="text-[10px] font-black text-slate-400 uppercase tracking-[0.32em] hidden md:block">
                                {new Date().toLocaleString('en-US', {
                                    weekday: 'long',
                                    month: 'short',
                                    day: 'numeric',
                                    hour: 'numeric',
                                    minute: '2-digit',
                                    hour12: true
                                })}
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-6">
                        {wallet && (
                            <div className="hidden md:flex items-center bg-white px-4 py-2 border border-slate-100 rounded-full shadow-sm">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider mr-1.5">Wallet:</span>
                                <span className="text-sm font-black text-[#0369A1]">₹{parseFloat(wallet.balance).toLocaleString()}</span>
                            </div>
                        )}
                        <WishlistBadge count={wishlist.length} onClick={() => setActiveTab('wishlist')} />
                        <NotificationBell />
                        {/* Profile Section Summary */}
                        <div className="flex items-center gap-4 pl-4 border-l border-slate-100">
                            <div className="hidden sm:flex flex-col items-end justify-center">
                                <p className="text-sm font-bold text-slate-900 leading-none">
                                    {buyerProfile?.first_name && buyerProfile?.last_name
                                        ? `${buyerProfile.first_name} ${buyerProfile.last_name}`
                                        : (buyerProfile?.first_name || user?.name || 'Sagar G')}
                                </p>
                                <div className="flex items-center gap-1 mt-1">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">
                                        {buyerProfile?.tier || 'BUYER TIER 1'}
                                    </span>
                                    <CheckCircle2 size={10} className="text-emerald-500" />
                                </div>
                            </div>

                            <div className="relative">
                                <div
                                    onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                                    className="cursor-pointer select-none transition-transform active:scale-95"
                                >
                                    {(() => {
                                        let photoUrl = buyerProfile?.photo_url;
                                        if (photoUrl && photoUrl.length > 100 && !photoUrl.startsWith('data:') && !photoUrl.startsWith('http')) {
                                            photoUrl = `data:image/jpeg;base64,${photoUrl}`;
                                        }
                                        return photoUrl ? (
                                            <div className="size-12 rounded-2xl border-2 border-white ring-4 ring-slate-50 bg-center bg-cover shadow-sm transition-all overflow-hidden" style={{ backgroundImage: `url(${photoUrl})` }} />
                                        ) : (
                                            <div className="size-12 rounded-2xl bg-white flex items-center justify-center border-2 border-slate-50 ring-4 ring-slate-50 text-blue-600 font-black shadow-sm">
                                                {(buyerProfile?.first_name?.[0] || user?.name?.[0] || 'B').toUpperCase()}
                                            </div>
                                        );
                                    })()}
                                    {buyerProfile?.id_verified && (
                                        <div className="absolute bottom-0 right-0 bg-emerald-500 text-white rounded-full p-0.5 border-2 border-white shadow-lg z-10">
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
                                                <p className="text-sm font-black text-slate-900 truncate">{buyerProfile?.first_name || user?.name || 'Buyer'}</p>
                                                <p className="text-[8px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full inline-block mt-1.5 uppercase tracking-widest border border-blue-100">
                                                    Buyer Account
                                                </p>
                                            </div>

                                            <button
                                                onClick={() => {
                                                    setActiveTab('profile');
                                                    setIsProfileDropdownOpen(false);
                                                }}
                                                className="w-full text-left px-3 py-2.5 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2.5"
                                            >
                                                <UserIcon size={14} className="text-slate-400" />
                                                Profile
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

                <main className="p-6 md:p-10 max-w-7xl mx-auto w-full flex-1">
                    {loading ? (
                        <div className="text-center py-20">
                            <div className="animate-spin size-10 border-4 border-blue-500 border-t-transparent rounded-full mx-auto mb-4" />
                            <p className="text-slate-400 font-bold">Loading your dashboard...</p>
                        </div>
                    ) : (
                        <AnimatePresence mode="wait">
                            {activeTab === 'dashboard' && (
                                <motion.div key="overview" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-12">
                                    {/* Greeting Banner */}
                                    <div className="space-y-3">
                                        <div className="flex items-center gap-2 text-xs font-black text-[#0369A1] uppercase tracking-[0.3em]">
                                            <span className="size-2.5 bg-[#E0F2FE]0 rounded-full animate-pulse" />
                                            • Buyer Command Active
                                        </div>
                                        <h1 className="text-2xl md:text-3xl font-black text-slate-950 tracking-tight">
                                            Hello, <span className="text-blue-600">{buyerProfile?.first_name || user?.name?.split(' ')[0] || 'Sagar'}</span>
                                        </h1>
                                        <p className="text-slate-400 font-semibold tracking-tight text-sm">Your marketplace dashboard is ready for today's procurement activities.</p>
                                    </div>

                                    <WeatherIntelligenceWidget role="buyer" />

                                    {/* Trust Score Card */}
                                    <div className="bg-white p-9 rounded-[10px] border border-slate-100 shadow-xl shadow-slate-900/5 hover:shadow-2xl transition-all group grid grid-cols-1 lg:grid-cols-12 gap-8 items-center animate-in fade-in slide-in-from-bottom-4 duration-300">
                                        {/* Left Column: Circular Ring Score */}
                                        <div className="lg:col-span-3 flex flex-col items-center justify-center lg:border-r border-slate-100 lg:pr-8 py-2">
                                            <div className="relative flex items-center justify-center size-32 rounded-full border-[8px] border-[#0369A1] shadow-inner">
                                                <div className="text-center">
                                                    <span className="text-3xl font-black text-slate-900 block leading-none">
                                                        {buyerProfile?.credit_score?.score ?? 100}
                                                    </span>
                                                    <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-1 block">
                                                        OUT OF 100
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="mt-4 text-center">
                                                <span className="text-base font-black text-[#0369A1] uppercase tracking-widest block">
                                                    {buyerProfile?.credit_score?.level || 'EXCELLENT'}
                                                </span>
                                                <div className="flex gap-0.5 mt-1.5 justify-center">
                                                    {[1, 2, 3].map(i => (
                                                        <Star key={i} size={14} fill="currentColor" className="text-amber-400" />
                                                    ))}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Center Column: Trust Slider */}
                                        <div className="lg:col-span-5 flex flex-col justify-center lg:border-r border-slate-100 lg:px-8 py-2">
                                            <div className="flex items-center gap-1.5 text-xs font-black text-slate-400 uppercase tracking-wider mb-1">
                                                <span>TRUST SCORE</span>
                                                <AlertCircle size={14} className="text-slate-300" />
                                            </div>
                                            <p className="text-xs text-slate-500 font-semibold mb-4">
                                                Your reliability and credibility on our platform
                                            </p>

                                            {/* Slider visual */}
                                            <div className="relative pt-6 pb-2">
                                                {/* Triangle Pointer */}
                                                <div
                                                    className="absolute top-2 -mt-1 transition-all duration-1000"
                                                    style={{ left: `calc(${buyerProfile?.credit_score?.score ?? 100}% - 8px)` }}
                                                >
                                                    <div className="w-0 h-0 border-l-[8px] border-l-transparent border-r-[8px] border-r-transparent border-t-[8px] border-t-[#0369A1]" />
                                                </div>
                                                {/* Color segments */}
                                                <div className="h-3.5 w-full rounded-full flex overflow-hidden">
                                                    <div 
                                                        className="w-[70%] h-full bg-red-500 cursor-pointer transition-all duration-300 hover:brightness-105" 
                                                        onMouseEnter={() => setHoveredSegment('risky')}
                                                        onMouseLeave={() => setHoveredSegment(null)}
                                                        onTouchStart={() => setHoveredSegment('risky')}
                                                        onTouchEnd={() => setHoveredSegment(null)}
                                                    />
                                                    <div 
                                                        className="w-[20%] h-full bg-amber-400 cursor-pointer transition-all duration-300 hover:brightness-105" 
                                                        onMouseEnter={() => setHoveredSegment('trusted')}
                                                        onMouseLeave={() => setHoveredSegment(null)}
                                                        onTouchStart={() => setHoveredSegment('trusted')}
                                                        onTouchEnd={() => setHoveredSegment(null)}
                                                    />
                                                    <div 
                                                        className="w-[10%] h-full bg-[#0369A1] cursor-pointer transition-all duration-300 hover:brightness-105" 
                                                        onMouseEnter={() => setHoveredSegment('excellent')}
                                                        onMouseLeave={() => setHoveredSegment(null)}
                                                        onTouchStart={() => setHoveredSegment('excellent')}
                                                        onTouchEnd={() => setHoveredSegment(null)}
                                                    />
                                                </div>
                                            </div>
                                            {/* Slider Labels */}
                                            <div className="flex justify-between text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                                                <div 
                                                    className={`flex flex-col cursor-pointer transition-all duration-300 origin-top-left ${
                                                        hoveredSegment === 'risky' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                                    }`}
                                                    onMouseEnter={() => setHoveredSegment('risky')}
                                                    onMouseLeave={() => setHoveredSegment(null)}
                                                    onTouchStart={() => setHoveredSegment('risky')}
                                                    onTouchEnd={() => setHoveredSegment(null)}
                                                >
                                                    <span className="text-red-500">RISKY</span>
                                                    <span>0-69</span>
                                                </div>
                                                <div 
                                                    className={`flex flex-col text-center cursor-pointer transition-all duration-300 origin-top ${
                                                        hoveredSegment === 'trusted' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                                    }`}
                                                    onMouseEnter={() => setHoveredSegment('trusted')}
                                                    onMouseLeave={() => setHoveredSegment(null)}
                                                    onTouchStart={() => setHoveredSegment('trusted')}
                                                    onTouchEnd={() => setHoveredSegment(null)}
                                                >
                                                    <span className="text-amber-500">TRUSTED</span>
                                                    <span>70-89</span>
                                                </div>
                                                <div 
                                                    className={`flex flex-col text-right cursor-pointer transition-all duration-300 origin-top-right ${
                                                        hoveredSegment === 'excellent' ? 'scale-110 opacity-100 font-extrabold' : 'opacity-0 scale-95 pointer-events-none'
                                                    }`}
                                                    onMouseEnter={() => setHoveredSegment('excellent')}
                                                    onMouseLeave={() => setHoveredSegment(null)}
                                                    onTouchStart={() => setHoveredSegment('excellent')}
                                                    onTouchEnd={() => setHoveredSegment(null)}
                                                >
                                                    <span className="text-[#0369A1]">EXCELLENT</span>
                                                    <span>90+</span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Right Column: Score Factors */}
                                        <div className="lg:col-span-4 flex flex-col justify-center lg:pl-8 py-2">
                                            <span className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">
                                                SCORE FACTORS
                                            </span>
                                            <div className="space-y-4">
                                                {[
                                                    { label: 'Trade Success Rate', icon: TrendingUp },
                                                    { label: 'On-time Fulfillment', icon: Calendar },
                                                    { label: 'Buyer Feedback', icon: MessageSquare },
                                                    { label: 'Account Standing', icon: ShieldCheck }
                                                ].map((factor, index) => {
                                                    const Icon = factor.icon;
                                                    return (
                                                        <div key={index} className="flex items-center justify-between">
                                                            <div className="flex items-center gap-2.5">
                                                                <div className="p-1.5 bg-[#E0F2FE] text-[#0369A1] rounded-lg">
                                                                    <Icon size={16} />
                                                                </div>
                                                                <span className="text-sm font-bold text-slate-700">
                                                                    {factor.label}
                                                                </span>
                                                            </div>
                                                            <span className="text-xs font-black text-[#0369A1] uppercase tracking-wider">
                                                                EXCELLENT
                                                            </span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                            <button 
                                                onClick={() => setIsHistoryOpen(true)}
                                                className="w-full mt-6 py-3 bg-slate-50 hover:bg-slate-100 text-slate-600 font-bold text-[10px] uppercase tracking-widest rounded-xl transition-colors border border-slate-200 flex items-center justify-center gap-2"
                                            >
                                                <Clock size={14} />
                                                View Score History
                                            </button>
                                        </div>
                                    </div>

                                    {/* Stats Grid */}
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        {/* Card 1: Identity Summary */}
                                        <div className="bg-white p-8 rounded-[10px] border border-slate-100 shadow-xl shadow-slate-900/5 hover:shadow-2xl transition-all group flex flex-col justify-between min-h-[190px]">
                                            <div className="flex justify-between items-start">
                                                <div className="p-4 bg-[#E0F2FE] text-[#0369A1] rounded-2xl">
                                                    <UserIcon size={24} />
                                                </div>
                                                <span className="inline-flex items-center gap-1 px-3 py-1 bg-[#E0F2FE] text-[#0369A1] text-[10px] font-black uppercase tracking-wider rounded-full border border-[#BAE6FD]">
                                                    <Check size={10} strokeWidth={3} /> VERIFIED
                                                </span>
                                            </div>
                                            <div className="mt-4">
                                                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Identity Summary</p>
                                                <p className="text-xl font-black text-slate-900 leading-none">
                                                    {buyerProfile?.first_name && buyerProfile?.last_name
                                                        ? `${buyerProfile.first_name} ${buyerProfile.last_name}`
                                                        : (buyerProfile?.first_name || user?.name || 'Sagar G')}
                                                </p>
                                                <span className="text-[11px] font-black text-[#0369A1] uppercase tracking-widest mt-2 block">
                                                    • TRUST SCORE: {buyerProfile?.credit_score?.level || 'EXCELLENT'}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Card 2: Total Purchases */}
                                        <div className="bg-white p-8 rounded-[10px] border border-slate-100 shadow-xl shadow-slate-900/5 hover:shadow-2xl transition-all group flex flex-col justify-between min-h-[190px]">
                                            <div className="flex justify-between items-start">
                                                <div className="p-4 bg-[#E0F2FE] text-[#0369A1] rounded-2xl">
                                                    <Package size={24} />
                                                </div>
                                            </div>
                                            <div className="mt-4">
                                                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Total Purchases</p>
                                                <p className="text-2xl font-black tracking-tight text-slate-900 leading-none">
                                                    {purchases.length} <span className="text-base font-bold text-slate-400">Orders</span>
                                                </p>
                                            </div>
                                        </div>

                                        {/* Card 3: Active Bids */}
                                        <div className="bg-white p-8 rounded-[10px] border border-slate-100 shadow-xl shadow-slate-900/5 hover:shadow-2xl transition-all group cursor-pointer flex flex-col justify-between min-h-[190px]" onClick={() => setActiveTab('bids')}>
                                            <div className="flex justify-between items-start">
                                                <div className="p-4 bg-[#E0F2FE] text-[#0369A1] rounded-2xl">
                                                    <Gavel size={24} />
                                                </div>
                                            </div>
                                            <div className="mt-4">
                                                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Active Bids</p>
                                                <p className="text-2xl font-black tracking-tight text-slate-900 leading-none">
                                                    {allMyBids.length} <span className="text-base font-bold text-slate-400">Auctions</span>
                                                </p>
                                                <div className="mt-3 text-[11px] font-black text-[#0369A1] uppercase tracking-widest flex items-center gap-1 group-hover:underline">
                                                    View Details <ChevronRight size={12} />
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Location & Delivery Information */}
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                                        {/* Logistics Profile */}
                                        <div className="lg:col-span-7 bg-white p-10 rounded-[10px] border border-slate-100 shadow-xl shadow-slate-900/5 group hover:shadow-2xl transition-all">
                                            <div className="flex items-center justify-between mb-8 border-b border-slate-50 pb-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-[#E0F2FE] text-[#0369A1] rounded-xl">
                                                        <MapPin size={20} />
                                                    </div>
                                                    <h3 className="text-base font-black text-slate-900 uppercase tracking-widest">Logistics Profile</h3>
                                                </div>
                                                <button onClick={() => setActiveTab('profile')} className="text-xs font-black text-[#0369A1] uppercase tracking-wider hover:underline">
                                                    Update
                                                </button>
                                            </div>

                                            <div className="space-y-6">
                                                <div>
                                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">Primary Shipping Address</p>
                                                    <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                                                        <p className="text-base font-bold text-slate-700 leading-relaxed">
                                                            {buyerProfile?.address || '1-1, Main Road'}
                                                        </p>
                                                        <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4 pt-4 border-t border-slate-200/50">
                                                            <div className="flex flex-col min-w-[100px]">
                                                                <span className="text-[11px] font-black text-slate-400 uppercase tracking-tighter mb-0.5">Village</span>
                                                                <span className="text-base font-black text-slate-900">{buyerProfile?.village || 'Dharamavaram'}</span>
                                                            </div>
                                                            <div className="flex flex-col min-w-[100px]">
                                                                <span className="text-[11px] font-black text-slate-400 uppercase tracking-tighter mb-0.5">District</span>
                                                                <span className="text-base font-black text-slate-900">{buyerProfile?.district || 'East Godavari'}</span>
                                                            </div>
                                                            <div className="flex flex-col min-w-[120px]">
                                                                <span className="text-[11px] font-black text-slate-400 uppercase tracking-tighter mb-0.5">State</span>
                                                                <span className="text-base font-black text-slate-900">{buyerProfile?.state || 'Andhra Pradesh'}</span>
                                                            </div>
                                                            <div className="flex flex-col min-w-[80px]">
                                                                <span className="text-[11px] font-black text-slate-400 uppercase tracking-tighter mb-0.5">Pincode</span>
                                                                <span className="text-base font-black text-[#0369A1]">{buyerProfile?.pincode || '533430'}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Security & Verification Card */}
                                        <div className="lg:col-span-5 bg-white p-10 rounded-[10px] border border-slate-100 shadow-xl shadow-slate-900/5 group hover:shadow-2xl transition-all">
                                            <div className="flex items-center justify-between mb-8 border-b border-slate-50 pb-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
                                                        <ShieldCheck size={20} />
                                                    </div>
                                                    <h3 className="text-base font-black text-slate-900 uppercase tracking-widest">Identity & Reliability</h3>
                                                </div>
                                                <span className="inline-flex items-center px-3 py-1 bg-emerald-50 text-emerald-600 border border-emerald-100 text-[10px] font-black uppercase tracking-wider rounded-full">
                                                    VERIFIED
                                                </span>
                                            </div>

                                            <div className="space-y-4">
                                                {/* Biometric Verification */}
                                                <div className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                                    <div className="flex items-center gap-4">
                                                        <div className="p-3 rounded-xl bg-emerald-100 text-emerald-600">
                                                            <UserIcon size={20} />
                                                        </div>
                                                        <div>
                                                            <p className="text-base font-black text-slate-900">Biometric Verification</p>
                                                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Identity Confirmed</p>
                                                        </div>
                                                    </div>
                                                    <CheckCircle2 className="text-emerald-500" size={22} />
                                                </div>

                                                {/* Banking & KYC */}
                                                <div className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                                    <div className="flex items-center gap-4">
                                                        <div className="p-3 rounded-xl bg-slate-200 text-slate-500">
                                                            <Landmark size={20} />
                                                        </div>
                                                        <div>
                                                            <p className="text-base font-black text-slate-900">Banking & KYC</p>
                                                            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Details Needed</p>
                                                        </div>
                                                    </div>
                                                    <div className="size-6 bg-slate-200 text-slate-600 rounded-full flex items-center justify-center font-bold text-xs">
                                                        ...
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {activeTab === 'requirements' && (
                                <motion.div key="requirements" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
                                    < MyRequirements />
                                </motion.div>
                            )}

                            {activeTab === 'reviews' && (
                                <motion.div key="feedback" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="p-6 md:p-12">
                                    <div className="mb-10 text-center flex flex-col items-center">
                                        <h2 className="text-2xl font-extrabold text-slate-900 mb-2 font-serif">Community Feedback</h2>
                                        <p className="text-sm text-slate-500 font-medium mb-5">Ratings and reviews from your farmers</p>
                                        <div className="inline-flex items-center px-5 py-2.5 bg-[#E0F2FE] text-[#0369A1] border border-[#bae6fd] rounded-full text-xs font-black uppercase tracking-widest shadow-sm select-none">
                                            {(buyerProfile?.credit_score?.level || 'EXCELLENT').toUpperCase()} SCORE: {buyerProfile?.credit_score?.score ?? 95}
                                        </div>
                                    </div>
                                    <ReviewList type="received" hideStatsHeader={true} theme="blue" emptyMessage="You haven't received any reviews from farmers yet. Complete more transactions to see them here!" />
                                </motion.div>
                            )}

                            {activeTab === 'intelligence' && (
                                <motion.div key="intelligence" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}>
                                    <MarketIntelligenceWidget theme="blue" showTopCrops={true} showPrediction={true} />
                                </motion.div>
                            )}

                            {/* BROWSE TAB — Product Discovery */}
                            {activeTab === 'browse' && (
                                <motion.div key="browse" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-8 animate-fade-in">
                                    {/* Search Row */}
                                    <div className="relative flex-1 group">
                                        <Search size={22} className="absolute left-6 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-[#0369A1] transition-colors" />
                                        <input
                                            type="text" placeholder="What are you looking for today? (e.g. Rice, Tomatoes, Machinery...)"
                                            value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                                            className="w-full pl-16 pr-48 py-6 rounded-[2rem] bg-white border border-slate-100 text-base font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-4 focus:ring-[#0369A1]/10 focus:border-[#0369A1] shadow-xl shadow-slate-200/50 transition-all"
                                        />
                                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
                                            <button
                                                onClick={() => setTrustedOnly(!trustedOnly)}
                                                className={`px-6 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 border ${trustedOnly
                                                    ? 'bg-[#0369A1] text-white border-transparent shadow-lg shadow-[#0369A1]/20'
                                                    : 'bg-slate-50 text-slate-400 border-slate-100 hover:bg-slate-100'
                                                    }`}
                                            >
                                                <ShieldCheck size={14} /> {trustedOnly ? 'Elite Sellers Only' : 'Trusted Sellers'}
                                            </button>
                                        </div>
                                    </div>

                                    {/* Trending Top Crops Widget - Placed prominently here */}
                                    <div className="pt-2 pb-6">
                                        <MarketIntelligenceWidget theme="blue" showTopCrops={true} showPrediction={false} topCropsOnly={true} />
                                    </div>

                                    {/* Browse Categories & Sort Dropdowns */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.25em] block">
                                            Browse Categories
                                        </span>
                                        
                                        <div className="flex flex-wrap items-center gap-2.5 self-end sm:self-auto">
                                            {/* Category Filter Dropdown */}
                                            <div className="relative">
                                                <button
                                                    onClick={() => {
                                                        setIsCategoryDropdownOpen(!isCategoryDropdownOpen);
                                                        setIsSortDropdownOpen(false);
                                                    }}
                                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider border transition-all ${selectedCategory !== null
                                                        ? 'bg-[#E0F2FE] border-[#bae6fd] text-[#0369A1]'
                                                        : 'bg-white border-slate-100 text-slate-500 hover:bg-slate-50'
                                                        }`}
                                                >
                                                    <Filter size={11} />
                                                    <span>
                                                        {selectedCategory === null
                                                            ? 'All Categories'
                                                            : categories.find(c => c.id === selectedCategory)?.name || 'Filtered'
                                                        }
                                                    </span>
                                                    <span className="text-[8px] opacity-60">▼</span>
                                                </button>

                                                {isCategoryDropdownOpen && (
                                                    <>
                                                        <div className="fixed inset-0 z-40" onClick={() => setIsCategoryDropdownOpen(false)} />
                                                        <div className="absolute right-0 mt-1 w-64 bg-white border border-slate-100 rounded-[1.5rem] shadow-xl z-50 p-3 flex flex-col gap-0.5 max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-1 duration-100">
                                                            <button
                                                                onClick={() => {
                                                                    setSelectedCategory(null);
                                                                    setIsCategoryDropdownOpen(false);
                                                                }}
                                                                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${selectedCategory === null
                                                                    ? 'bg-[#E0F2FE]/50 text-[#0369A1]'
                                                                    : 'text-slate-600 hover:bg-slate-50'
                                                                    }`}
                                                            >
                                                                All Categories
                                                            </button>
                                                            {categories.map(cat => (
                                                                <button
                                                                    key={cat.id}
                                                                    onClick={() => {
                                                                        setSelectedCategory(cat.id);
                                                                        setIsCategoryDropdownOpen(false);
                                                                    }}
                                                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${selectedCategory === cat.id
                                                                        ? 'bg-[#E0F2FE]/50 text-[#0369A1]'
                                                                        : 'text-slate-600 hover:bg-slate-50'
                                                                        }`}
                                                                >
                                                                    {cat.name}
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </>
                                                )}
                                            </div>

                                            {/* Sort By Dropdown */}
                                            <div className="relative">
                                                <button
                                                    onClick={() => {
                                                        setIsSortDropdownOpen(!isSortDropdownOpen);
                                                        setIsCategoryDropdownOpen(false);
                                                    }}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-100 text-slate-500 hover:bg-slate-50 rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all"
                                                >
                                                    <span className="text-[11px] leading-none">⇅</span>
                                                    <span>
                                                        {sortBy === 'newest' && 'Newest'}
                                                        {sortBy === 'price-low' && 'Price: L-H'}
                                                        {sortBy === 'price-high' && 'Price: H-L'}
                                                        {sortBy === 'distance' && 'Nearest'}
                                                    </span>
                                                    <span className="text-[8px] opacity-60">▼</span>
                                                </button>

                                                {isSortDropdownOpen && (
                                                    <>
                                                        <div className="fixed inset-0 z-40" onClick={() => setIsSortDropdownOpen(false)} />
                                                        <div className="absolute right-0 mt-1 w-48 bg-white border border-slate-100 rounded-[1.5rem] shadow-xl z-50 p-3 flex flex-col gap-0.5 animate-in fade-in slide-in-from-top-1 duration-100">
                                                            <button
                                                                onClick={() => {
                                                                    setSortBy('newest');
                                                                    setIsSortDropdownOpen(false);
                                                                }}
                                                                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${sortBy === 'newest'
                                                                    ? 'bg-[#E0F2FE]/50 text-[#0369A1]'
                                                                    : 'text-slate-600 hover:bg-slate-50'
                                                                    }`}
                                                            >
                                                                Newest First
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setSortBy('price-low');
                                                                    setIsSortDropdownOpen(false);
                                                                    }}
                                                                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${sortBy === 'price-low'
                                                                    ? 'bg-[#E0F2FE]/50 text-[#0369A1]'
                                                                    : 'text-slate-600 hover:bg-slate-50'
                                                                    }`}
                                                            >
                                                                Price: Low to High
                                                            </button>
                                                            <button
                                                                onClick={() => {
                                                                    setSortBy('price-high');
                                                                    setIsSortDropdownOpen(false);
                                                                }}
                                                                className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${sortBy === 'price-high'
                                                                    ? 'bg-[#E0F2FE]/50 text-[#0369A1]'
                                                                    : 'text-slate-600 hover:bg-slate-50'
                                                                    }`}
                                                            >
                                                                Price: High to Low
                                                            </button>
                                                            {isNearMe && (
                                                                <button
                                                                    onClick={() => {
                                                                        setSortBy('distance');
                                                                        setIsSortDropdownOpen(false);
                                                                    }}
                                                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${sortBy === 'distance'
                                                                        ? 'bg-[#E0F2FE]/50 text-[#0369A1]'
                                                                        : 'text-slate-600 hover:bg-slate-50'
                                                                        }`}
                                                                >
                                                                    Nearest Distance
                                                                </button>
                                                            )}
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Banner Grid (Hero Card + 2 Right Cards) */}
                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                        {/* Hero Card */}
                                        <div className="lg:col-span-2 bg-gradient-to-br from-[#F0F9FF] to-[#E0F2FE] border border-blue-100/50 rounded-[2rem] p-8 md:p-10 relative overflow-hidden flex flex-col justify-between min-h-[260px] group shadow-sm hover:shadow-md transition-shadow">
                                            <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-blue-950 via-sky-950 to-transparent" />

                                            <div className="space-y-4 relative z-10 max-w-lg">
                                                <div className="flex items-center gap-2">
                                                    <div className="size-2 rounded-full bg-[#0369A1]" />
                                                    <span className="text-[10px] font-black text-[#0369A1] uppercase tracking-widest">
                                                        Hyper-Local Discovery
                                                    </span>
                                                </div>
                                                <h2 className="text-xl md:text-2xl font-extrabold text-[#0C4A6E] leading-tight font-serif tracking-tight">
                                                    Find fresh harvests happening now in your district.
                                                </h2>
                                                <p className="text-xs text-[#0369A1]/80 leading-relaxed font-medium">
                                                    Our smart algorithm connects you with farmers within a 50-mile radius.
                                                </p>
                                            </div>

                                            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-6 relative z-10">
                                                <button
                                                    onClick={() => handleNearMeToggle(!isNearMe)}
                                                    className={`px-6 py-4 rounded-xl font-bold text-xs uppercase tracking-widest transition-all flex items-center gap-2 shadow-sm ${isNearMe
                                                        ? 'bg-[#0F172A] hover:bg-[#1E293B] text-white'
                                                        : 'bg-[#0369A1] hover:bg-[#0284C7] text-white'
                                                        }`}
                                                >
                                                    <MapPin size={14} className={isNearMe ? 'animate-bounce' : ''} />
                                                    {isNearMe ? 'Turn Off GPS' : 'Discovery Near Me'}
                                                    <span className="ml-1 font-sans font-bold">→</span>
                                                </button>

                                                {isNearMe && (
                                                    <motion.div
                                                        initial={{ opacity: 0, y: 10 }}
                                                        animate={{ opacity: 1, y: 0 }}
                                                        className="flex items-center gap-3 bg-white/70 backdrop-blur-md px-4 py-2.5 rounded-xl border border-blue-100/50 shadow-inner flex-1 max-w-xs"
                                                    >
                                                        <div className="flex flex-col flex-1">
                                                            <span className="text-[8px] font-black text-[#0369A1] uppercase tracking-wider">Range Radius</span>
                                                            <span className="text-xs font-black text-slate-800">{radius} km</span>
                                                        </div>
                                                        <input
                                                            type="range"
                                                            min="5"
                                                            max="2000"
                                                            step="25"
                                                            value={radius}
                                                            onChange={(e) => setRadius(parseInt(e.target.value))}
                                                            className="w-24 accent-[#0369A1] h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                                                        />
                                                    </motion.div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Right Sidebar Widgets Grid */}
                                        <div className="flex flex-col gap-6">
                                            {/* Market Price Spike Card */}
                                            <div className="bg-gradient-to-br from-[#0369A1] to-[#0C4A6E] rounded-[2rem] p-6 shadow-md shadow-[#0369A1]/10 flex flex-col justify-between flex-1 relative overflow-hidden group">
                                                <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none transform translate-x-4 translate-y-4">
                                                    <TrendingUp size={150} />
                                                </div>
                                                <div className="relative z-10">
                                                    <span className="text-[8px] font-black text-[#E0F2FE] uppercase tracking-wider block">
                                                        Top Regional Demand
                                                    </span>
                                                    {topCrops && topCrops.top_products && topCrops.top_products.length > 0 ? (
                                                        <>
                                                            <h3 className="text-2xl font-black text-white mt-1 tracking-tight">
                                                                {topCrops.top_products[0].product_name} <span className="text-[#DDF4B3] font-bold font-sans text-[10px] uppercase align-middle ml-1 bg-[#DDF4B3]/20 px-2 py-0.5 rounded-full">{topCrops.top_products[0].demand_level} Demand</span>
                                                            </h3>
                                                            {topCrops.top_products[0].future_price_range_kg && (
                                                                <p className="text-xs text-[#E0F2FE] mt-1 font-bold">Est. ₹{topCrops.top_products[0].future_price_range_kg}/kg</p>
                                                            )}
                                                        </>
                                                    ) : (
                                                        <h3 className="text-2xl font-black text-white mt-1 tracking-tight">
                                                            Wheat <span className="text-[#DDF4B3] font-bold font-sans">+12.4%</span>
                                                        </h3>
                                                    )}
                                                </div>
                                                <div className="flex gap-2.5 items-end h-10 mt-6 relative z-10">
                                                    <div className="w-full h-[15%] bg-white/10 rounded-sm" />
                                                    <div className="w-full h-[40%] bg-white/20 rounded-sm" />
                                                    <div className="w-full h-[25%] bg-white/15 rounded-sm" />
                                                    <div className="w-full h-[65%] bg-white/40 rounded-sm" />
                                                    <div className="w-full h-[95%] bg-[#DDF4B3] rounded-sm shadow-lg shadow-[#DDF4B3]/20" />
                                                </div>
                                            </div>

                                            {/* Buyer Verification Status Card */}
                                            <div className="bg-white border border-slate-100 rounded-[2rem] p-6 shadow-sm flex flex-col justify-between flex-1 hover:shadow-md transition-shadow">
                                                <div className="flex items-start justify-between">
                                                    <div className="bg-[#E0F2FE] p-2.5 rounded-xl border border-sky-100 text-[#0369A1]">
                                                        <Award size={20} />
                                                    </div>
                                                    {hasProfile ? (
                                                        <span className="px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-md text-[8px] font-black uppercase tracking-wider border border-emerald-100 shadow-sm flex items-center gap-1">
                                                            Verified Account
                                                        </span>
                                                    ) : (
                                                        <span className="px-2 py-0.5 bg-red-50 text-red-500 rounded-md text-[8px] font-black uppercase tracking-wider border border-red-100 shadow-sm flex items-center gap-1">
                                                            Action Required
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="mt-4">
                                                    <h4 className="text-sm font-black text-slate-800 tracking-tight">
                                                        Buyer Verification
                                                    </h4>
                                                    <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                                                        {hasProfile
                                                            ? "Your buyer profile is fully verified."
                                                            : "Complete your profile to verify your account."}
                                                    </p>
                                                </div>

                                                <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between">
                                                    <button
                                                        onClick={() => setActiveTab('profile')}
                                                        className="text-[10px] font-black text-[#0369A1] uppercase tracking-wider hover:underline flex items-center gap-1"
                                                    >
                                                        Manage
                                                        <ArrowUpRight size={12} />
                                                    </button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Filter Controls Row */}
                                    <div className="flex flex-wrap items-center justify-between gap-6 pt-4">
                                        <div className="flex gap-2 bg-white p-1.5 rounded-[1.5rem] border border-slate-100 shadow-sm overflow-x-auto no-scrollbar">
                                            {[
                                                { id: 'ALL', label: 'All Listings', icon: Filter },
                                                { id: 'FIXED', label: 'Fixed Price', icon: Tag },
                                                { id: 'AUCTION', label: 'Live Auctions', icon: Gavel },
                                                { id: 'UPCOMING', label: 'Upcoming', icon: Clock },
                                            ].map(f => (
                                                <button key={f.id} onClick={() => setFilterType(f.id)}
                                                    className={`flex items-center gap-2 px-6 py-3.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap ${filterType === f.id
                                                        ? 'bg-[#0369A1] text-white shadow-lg shadow-[#0369A1]/20'
                                                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                                                        }`}
                                                >
                                                    <f.icon size={14} /> {f.label}
                                                </button>
                                            ))}
                                        </div>

                                        {/* Trust Signal Legend */}
                                        <div className="flex items-center gap-4 px-6 py-3 bg-white rounded-full border border-slate-100 shadow-sm shrink-0">
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] leading-none">Market Health:</span>
                                            <div className="flex items-center gap-3">
                                                <div className="flex items-center gap-1.5" title="Score 70-100: Highly reliable">
                                                    <div className="size-2 rounded-full bg-emerald-500" />
                                                    <span className="text-[9px] font-bold text-slate-500 uppercase">Trusted</span>
                                                </div>
                                                <div className="flex items-center gap-1.5" title="Score 40-69: Moderate reliability">
                                                    <div className="size-2 rounded-full bg-amber-500" />
                                                    <span className="text-[9px] font-bold text-slate-500 uppercase">Moderate</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Product Grid */}
                                    {filteredListings.length === 0 ? (
                                        <div className="text-center py-24 bg-white rounded-[3rem] border border-slate-100">
                                            <ShoppingBag size={48} className="mx-auto text-slate-200 mb-6" />
                                            <h2 className="text-2xl font-bold text-slate-900 mb-2">No products found</h2>
                                            <p className="text-slate-400">Try adjusting your filters or check back later.</p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                            {filteredListings.map(listing => (
                                                <ListingCard
                                                    key={listing.id}
                                                    listing={listing}
                                                    isWishlisted={wishlist.some(w => w.id === listing.id || w.listing_id === listing.id)}
                                                    onToggleWishlist={toggleWishlist}
                                                    navigate={navigate}
                                                    increaseFontSize={false}
                                                />
                                            ))}
                                        </div>
                                    )}
                                </motion.div>
                            )}


                            {activeTab === 'orders' && (
                                <motion.div key="orders" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-8">
                                    {/* Tracking Modal */}
                                    <TransporterDetailsModal
                                        isOpen={!!trackingModalOrder}
                                        onClose={() => setTrackingModalOrder(null)}
                                        deliveryId={trackingModalOrder?.delivery_id}
                                    />

                                    {/* Search and Filters Bar */}
                                    <div className="flex flex-col lg:flex-row gap-4 mb-4">
                                        <div className="relative flex-1 group">
                                            <Search size={18} className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-blue-500 transition-colors" />
                                            <input
                                                type="text"
                                                placeholder="Search orders by product name..."
                                                value={orderSearchQuery}
                                                onChange={(e) => setOrderSearchQuery(e.target.value)}
                                                className="w-full pl-14 pr-6 py-4 rounded-2xl bg-white border border-slate-100 text-sm font-bold text-slate-900 placeholder:text-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-300 shadow-sm transition-all"
                                            />
                                        </div>
                                        <div className="flex flex-wrap items-center gap-3">
                                            <div className="relative">
                                                <Filter size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                <select
                                                    value={orderStatusFilter}
                                                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                                                    className="pl-10 pr-10 py-4 bg-white border border-slate-100 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 appearance-none shadow-sm cursor-pointer hover:border-blue-300 transition-all"
                                                >
                                                    {options?.order_statuses?.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
                                                </select>
                                            </div>
                                            <div className="relative">
                                                <Calendar size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                                <input
                                                    type="date"
                                                    value={orderDateFilter}
                                                    onChange={(e) => setOrderDateFilter(e.target.value)}
                                                    className="pl-10 pr-6 py-4 bg-white border border-slate-100 rounded-2xl text-xs font-black uppercase tracking-widest text-slate-600 focus:outline-none focus:ring-2 focus:ring-blue-500/20 shadow-sm cursor-pointer hover:border-blue-300 transition-all"
                                                />
                                                {orderDateFilter && (
                                                    <button
                                                        onClick={() => setOrderDateFilter('')}
                                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-red-500"
                                                    >
                                                        <X size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {(() => {
                                        const filteredPurchases = purchases.filter(o => {
                                            const matchesSearch = !orderSearchQuery || (o.title || '').toLowerCase().includes(orderSearchQuery.toLowerCase());
                                            const matchesStatus = orderStatusFilter === 'ALL' || o.status === orderStatusFilter || (orderStatusFilter === 'DELIVERED' && o.status === 'CONFIRMED');
                                            const matchesDate = !orderDateFilter || (o.purchase_date && o.purchase_date.split('T')[0] === orderDateFilter);
                                            return matchesSearch && matchesStatus && matchesDate;
                                        });

                                        if (filteredPurchases.length === 0) {
                                            return (
                                                <div className="text-center py-24 bg-white rounded-[3rem] border border-slate-100">
                                                    <Package size={48} className="mx-auto text-slate-200 mb-6" />
                                                    <h2 className="text-2xl font-bold text-slate-900 mb-2">
                                                        {purchases.length === 0 ? "No orders yet" : "No matching orders"}
                                                    </h2>
                                                    <p className="text-slate-400 mb-8">
                                                        {purchases.length === 0
                                                            ? "Items you purchase directly will appear here."
                                                            : "Try adjusting your search or filters."}
                                                    </p>
                                                    {purchases.length === 0 && (
                                                        <button onClick={() => setActiveTab('browse')} className="inline-flex items-center gap-2 px-8 py-4 bg-blue-500 text-white rounded-2xl font-bold shadow-xl shadow-blue-500/20">
                                                            Go Shopping <ChevronRight size={18} />
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        }

                                        return (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                {filteredPurchases.map(order => (
                                                    <PurchaseCard key={order.id} order={order} navigate={navigate} onTrack={() => setTrackingModalOrder(order)} />
                                                ))}
                                            </div>
                                        );
                                    })()}
                                </motion.div>
                            )}

                            {/* WISHLIST TAB */}
                            {activeTab === 'wishlist' && (
                                <motion.div key="wishlist" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                    {wishlist.length === 0 ? (
                                        <div className="text-center py-24 bg-white rounded-[3rem] border border-slate-100">
                                            <Heart size={48} className="mx-auto text-slate-200 mb-6" />
                                            <h2 className="text-2xl font-bold text-slate-900 mb-2">Your wishlist is empty</h2>
                                            <p className="text-slate-400">Products you save will appear here.</p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                            {wishlist.map(listing => (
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


                            {activeTab === 'bids' && (
                                <motion.div key="bids" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                                    {/* Page Header with Metrics */}
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-6 border-b border-slate-100">
                                        <div>
                                            <h1 className="text-2xl font-bold text-slate-900 font-display">My Bids</h1>
                                            <p className="text-sm text-slate-500 mt-1 font-medium">Manage and track your ongoing auction participations</p>
                                        </div>
                                        <div className="flex items-center gap-4">
                                            <div className="bg-white border border-slate-100 rounded-2xl px-6 py-3.5 flex flex-col items-center justify-center min-w-[120px] shadow-sm">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Current Bids</span>
                                                <span className="text-2xl font-bold text-[#0369A1]">{allMyBids.length}</span>
                                            </div>
                                            <div className="bg-white border border-slate-100 rounded-2xl px-6 py-3.5 flex flex-col items-center justify-center min-w-[140px] shadow-sm">
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1">Total Value</span>
                                                <span className="text-2xl font-bold text-[#0369A1]">
                                                    ₹{allMyBids.reduce((sum, b) => sum + (Number(b.your_highest_bid) || 0), 0).toLocaleString('en-IN')}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {(() => {
                                        const displayedBids = allMyBids.filter(bid => {
                                            const title = (bid.title || '').toLowerCase();
                                            const productName = (bid.product?.name || bid.custom_product_name || '').toLowerCase();
                                            const categoryName = (bid.category?.name || bid.custom_category_name || '').toLowerCase();
                                            const query = bidSearchQuery.toLowerCase();
                                            return title.includes(query) || productName.includes(query) || categoryName.includes(query);
                                        });

                                        if (displayedBids.length === 0) {
                                            return (
                                                <div className="text-center py-24 bg-white rounded-[3rem] border border-slate-100">
                                                    <Gavel size={48} className="mx-auto text-slate-200 mb-6" />
                                                    <h2 className="text-2xl font-bold text-slate-900 mb-2">
                                                        {allMyBids.length === 0 ? "No active bids" : "No matching bids"}
                                                    </h2>
                                                    <p className="text-slate-400 mb-8">
                                                        {allMyBids.length === 0
                                                            ? "Browse the marketplace to find products and place bids!"
                                                            : "Try adjusting your search query."}
                                                    </p>
                                                    {allMyBids.length === 0 && (
                                                        <button onClick={() => setActiveTab('browse')} className="inline-flex items-center gap-2 px-8 py-4 bg-[#0369A1] text-white rounded-2xl font-bold shadow-xl shadow-[#0369A1]/20 hover:bg-[#0284C7] transition-all">
                                                            Browse Products <ChevronRight size={18} />
                                                        </button>
                                                    )}
                                                </div>
                                            );
                                        }

                                        return (
                                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                                {displayedBids.map(bid => (
                                                    <BidCard key={bid.id} bid={bid} navigate={navigate} />
                                                ))}
                                            </div>
                                        );
                                    })()}
                                </motion.div>
                            )}

                            {/* WON TAB */}
                            {activeTab === 'won' && (
                                <motion.div key="won" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                    {wonBids.length === 0 ? (
                                        <div className="text-center py-24 bg-white rounded-[3rem] border border-slate-100">
                                            <CheckCircle2 size={48} className="mx-auto text-slate-200 mb-6" />
                                            <h2 className="text-2xl font-bold text-slate-900 mb-2">No won auctions yet</h2>
                                            <p className="text-slate-400">Winning auctions will appear here.</p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            {wonBids.map(bid => (
                                                <BidCard key={bid.id} bid={bid} navigate={navigate} />
                                            ))}
                                        </div>
                                    )}
                                </motion.div>
                            )}

                            {/* DISPUTES TAB */}
                            {activeTab === 'disputes' && (
                                <motion.div key="disputes" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-10">
                                    <UserDisputesCenter role="buyer" />
                                </motion.div>
                            )}
                            
                            {/* WALLET TAB */}
                            {activeTab === 'wallet' && (
                                <motion.div key="wallet" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-10">
                                    {/* Header */}
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                        <div>
                                            <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                                                <Wallet className="text-[#0369A1]" size={24} /> Wallet
                                            </h2>
                                            <p className="text-sm text-slate-400 font-medium mt-1">Manage your earnings and withdrawals in one place.</p>
                                        </div>
                                        <button
                                            onClick={fetchProfileAndWallet}
                                            className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 rounded-2xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-slate-600 transition-all shadow-sm group self-start sm:self-auto"
                                        >
                                            <RefreshCcw size={14} className="group-hover:rotate-180 transition-transform duration-500" /> Refresh Data
                                        </button>
                                    </div>

                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                        {/* Left 2-Column spanned content */}
                                        <div className="lg:col-span-2 space-y-8">
                                            {/* Available Balance Card */}
                                            <div className="relative rounded-[2.5rem] bg-gradient-to-br from-sky-50 via-white to-sky-50/50 p-10 border border-sky-100/50 shadow-sm flex flex-col justify-between md:flex-row items-center gap-6 overflow-hidden">
                                                {/* Background Glow */}
                                                <div className="absolute top-0 right-0 size-80 bg-sky-400/5 rounded-full blur-3xl pointer-events-none" />
                                                <div className="absolute bottom-0 left-0 size-80 bg-sky-400/5 rounded-full blur-3xl pointer-events-none" />

                                                <div className="space-y-6 flex-1 w-full text-center md:text-left">
                                                    <div>
                                                        <div className="flex items-center justify-center md:justify-start gap-1.5 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">
                                                            <span>Available Balance</span>
                                                            <Info size={12} className="text-slate-300 cursor-help" title="Rewards balance from auction participations." />
                                                        </div>
                                                        <div className="flex items-baseline justify-center md:justify-start mt-2">
                                                            <span className="text-3xl font-black text-slate-900">₹{parseFloat(wallet?.balance || 0).toFixed(0).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}</span>
                                                            <span className="text-xl font-bold text-slate-400">.{(parseFloat(wallet?.balance || 0) % 1).toFixed(2).split('.')[1]}</span>
                                                        </div>
                                                    </div>

                                                    <div className="flex justify-center md:justify-start">
                                                        <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-100/80 px-4 py-1.5 rounded-full">
                                                            <div className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                                                            <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Available for Withdrawal</span>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-col sm:flex-row items-center justify-center md:justify-start gap-4">
                                                        <button
                                                            onClick={() => {
                                                                if (withdrawInputRef.current) {
                                                                    withdrawInputRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                                    withdrawInputRef.current.focus();
                                                                }
                                                            }}
                                                            className="w-full sm:w-auto px-6 py-4 bg-[#0369A1] hover:bg-[#0284c7] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-md shadow-[#0369A1]/10 hover:shadow-lg active:scale-95 transition-all flex items-center justify-center gap-2"
                                                        >
                                                            <Wallet size={14} /> Withdraw Funds
                                                        </button>
                                                        <button
                                                            onClick={() => {
                                                                setActiveTab('profile');
                                                                setTimeout(() => {
                                                                    const newParams = new URLSearchParams(window.location.search);
                                                                    newParams.set('step', '4');
                                                                    setSearchParams(newParams);
                                                                }, 50);
                                                            }}
                                                            className="w-full sm:w-auto px-6 py-4 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 rounded-2xl font-black text-xs uppercase tracking-widest shadow-sm active:scale-95 transition-all flex items-center justify-center gap-2"
                                                        >
                                                            <Landmark size={14} /> Manage Bank
                                                        </button>
                                                    </div>
                                                </div>

                                                {/* Wallet SVG Illustration */}
                                                <motion.div
                                                    whileHover={{ y: -6, rotate: 1 }}
                                                    transition={{ type: "spring", stiffness: 300 }}
                                                    className="relative select-none pointer-events-none hidden sm:block shrink-0"
                                                >
                                                    <svg width="150" height="150" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                                                        {/* Card 1 */}
                                                        <path d="M48 24C48 21.7909 49.7909 20 52 20H88C90.2091 20 92 21.7909 92 24V44H48V24Z" fill="#FBBF24" />
                                                        {/* Card 2 */}
                                                        <path d="M44 29C44 26.7909 45.7909 25 48 25H84C86.2091 25 88 26.7909 88 29V44H44V29Z" fill="#F97316" />
                                                        {/* Card 3 */}
                                                        <path d="M40 34C40 31.7909 41.7909 30 44 30H80C82.2091 30 84 31.7909 84 34V44H40V34Z" fill="#8B5CF6" />
                                                        {/* Wallet Body */}
                                                        <rect x="25" y="44" width="70" height="46" rx="8" fill="#0369A1" />
                                                        {/* Wallet Flap */}
                                                        <path d="M85 53H95V67H85C81.134 67 78 63.866 78 60C78 56.134 81.134 53 85 53Z" fill="#0284c7" />
                                                        {/* Button */}
                                                        <circle cx="87" cy="60" r="3.5" fill="#FFFFFF" />
                                                        {/* Coins */}
                                                        <circle cx="28" cy="38" r="6" fill="#FBBF24" opacity="0.8" />
                                                        <circle cx="95" cy="80" r="8" fill="#FBBF24" opacity="0.6" />
                                                        <circle cx="92" cy="76" r="4" fill="#F59E0B" opacity="0.8" />
                                                    </svg>
                                                </motion.div>
                                            </div>

                                            {/* Statistics Cards */}
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                {/* Total Earnings */}
                                                <div className="bg-white rounded-3xl border border-slate-100 p-6 flex items-center gap-4 shadow-sm hover:shadow-md transition-all group">
                                                    <div className="size-12 rounded-2xl bg-emerald-50 text-emerald-500 flex items-center justify-center shrink-0">
                                                        <TrendingUp size={24} />
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Total Earnings</span>
                                                        <p className="text-xl font-black text-slate-900 mt-0.5">
                                                            ₹{parseFloat(wallet?.transactions ? wallet.transactions.filter(tx => tx.type === 'CREDIT' && tx.status === 'SUCCESS').reduce((sum, tx) => sum + parseFloat(tx.amount || 0), 0) : 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </p>
                                                        <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest mt-1 block">Lifetime Rewards</span>
                                                    </div>
                                                </div>

                                                {/* Pending Settlement */}
                                                <div className="bg-white rounded-3xl border border-slate-100 p-6 flex items-center gap-4 shadow-sm hover:shadow-md transition-all group">
                                                    <div className="size-12 rounded-2xl bg-amber-50 text-amber-500 flex items-center justify-center shrink-0">
                                                        <Clock size={24} />
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Pending Settlement</span>
                                                        <p className="text-xl font-black text-slate-900 mt-0.5">
                                                            ₹{parseFloat(wallet?.transactions ? wallet.transactions.filter(tx => tx.type === 'DEBIT' && tx.status === 'PENDING').reduce((sum, tx) => sum + parseFloat(tx.amount || 0), 0) : 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </p>
                                                        <span className="text-[9px] font-black text-amber-600 uppercase tracking-widest mt-1 block">Processing</span>
                                                    </div>
                                                </div>

                                                {/* Total Withdrawn */}
                                                <div className="bg-white rounded-3xl border border-slate-100 p-6 flex items-center gap-4 shadow-sm hover:shadow-md transition-all group">
                                                    <div className="size-12 rounded-2xl bg-sky-50 text-[#0369A1] flex items-center justify-center shrink-0">
                                                        <ArrowDownRight size={24} />
                                                    </div>
                                                    <div>
                                                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider block">Total Withdrawn</span>
                                                        <p className="text-xl font-black text-slate-900 mt-0.5">
                                                            ₹{parseFloat(wallet?.transactions ? wallet.transactions.filter(tx => tx.type === 'DEBIT' && tx.status === 'SUCCESS').reduce((sum, tx) => sum + parseFloat(tx.amount || 0), 0) : 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                        </p>
                                                        <span className="text-[9px] font-black text-[#0369A1] uppercase tracking-widest mt-1 block">Transferred</span>
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Recent Transactions Panel */}
                                            <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm space-y-6">
                                                <h3 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                                                    <History size={22} className="text-slate-400" /> Recent Transactions
                                                </h3>

                                                {!wallet?.transactions || wallet.transactions.length === 0 ? (
                                                    <div className="py-20 flex flex-col items-center justify-center text-center gap-4">
                                                        <div className="size-16 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 border border-slate-100">
                                                            <Clock size={28} />
                                                        </div>
                                                        <div>
                                                            <h4 className="text-base font-bold text-slate-700">No Transactions Found</h4>
                                                            <p className="text-xs text-slate-400 max-w-sm mt-1">Your reward credits and fee deductions will show up here.</p>
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-1">
                                                        {(() => {
                                                            const sortedTx = [...wallet.transactions].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
                                                            const visibleTx = isWalletTxExpanded ? sortedTx : sortedTx.slice(0, 5);
                                                            return (
                                                                <>
                                                                    {visibleTx.map(tx => (
                                                                        <div key={tx.id} className="flex items-center justify-between p-4 bg-slate-50/50 rounded-2xl border border-slate-100 hover:border-slate-200 transition-all">
                                                                            <div className="flex items-center gap-4">
                                                                                <div className={`size-10 rounded-xl flex items-center justify-center ${tx.type === 'CREDIT' ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-600'
                                                                                    }`}>
                                                                                    {tx.type === 'CREDIT' ? <ArrowDownRight size={20} /> : <ArrowUpRight size={20} />}
                                                                                </div>
                                                                                <div>
                                                                                    <div className="flex items-center gap-2 flex-wrap">
                                                                                        <h5 className="text-sm font-bold text-slate-800">
                                                                                            {tx.order_title ? tx.order_title : (tx.type === 'CREDIT' ? 'Credit Received' : 'Withdrawal Payout')}
                                                                                        </h5>
                                                                                    </div>
                                                                                    {tx.description && (
                                                                                        <p className="text-[11px] font-bold text-slate-500 mt-0.5">
                                                                                            {tx.description}
                                                                                        </p>
                                                                                    )}
                                                                                    <p className="text-[10px] font-bold text-slate-400 mt-1">
                                                                                        {new Date(tx.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                                                                                    </p>
                                                                                </div>
                                                                            </div>
                                                                            <div className="text-right">
                                                                                <span className={`text-sm font-black ${tx.type === 'CREDIT' ? 'text-emerald-600' : 'text-slate-700'}`}>
                                                                                    {tx.type === 'CREDIT' ? '+' : '-'}₹{parseFloat(tx.amount).toLocaleString('en-IN')}
                                                                                </span>
                                                                                <span className={`block text-[8px] font-black mt-0.5 tracking-wider uppercase ${tx.status === 'SUCCESS' ? 'text-emerald-500' : tx.status === 'PENDING' ? 'text-amber-500' : 'text-rose-500'
                                                                                    }`}>
                                                                                    {tx.status}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    ))}
                                                                    {sortedTx.length > 5 && (
                                                                        <div className="flex justify-center pt-2">
                                                                            <button
                                                                                onClick={() => setIsWalletTxExpanded(!isWalletTxExpanded)}
                                                                                className="flex items-center gap-2 px-5 py-2.5 bg-white border border-slate-200 hover:border-slate-300 rounded-2xl text-[10px] font-black uppercase tracking-widest text-[#0369A1] hover:text-[#0284c7] transition-all shadow-sm"
                                                                            >
                                                                                {isWalletTxExpanded ? 'View Less' : `View More (${sortedTx.length - 5} more)`}
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </>
                                                            );
                                                        })()}
                                                    </div>
                                                )}
                                            </div>
                                        </div>

                                        {/* Right Sidebar Columns */}
                                        <div className="space-y-8">
                                            {/* Withdraw Funds Panel */}
                                            <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm space-y-6">
                                                <div>
                                                    <h3 className="text-xl font-black text-slate-900 tracking-tight">Withdraw Funds</h3>
                                                    <p className="text-xs text-slate-400 font-semibold mt-1">Transfer your money directly to your bank account.</p>
                                                </div>

                                                <div className="bg-slate-50 p-4 rounded-2xl flex items-center justify-between border border-slate-100">
                                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Available Balance</span>
                                                    <span className="text-sm font-black text-slate-800">₹{parseFloat(wallet?.balance || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                </div>

                                                <div className="space-y-2">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block pl-1">Enter Amount</label>
                                                    <div className="relative">
                                                        <span className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm">₹</span>
                                                        <input
                                                            ref={withdrawInputRef}
                                                            type="number"
                                                            placeholder="Enter amount"
                                                            value={withdrawAmount}
                                                            onChange={(e) => setWithdrawAmount(e.target.value)}
                                                            className="w-full pl-10 pr-4 py-4 bg-slate-50 border border-transparent rounded-2xl text-sm font-black text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-[#0369A1] transition-all outline-none"
                                                        />
                                                    </div>
                                                </div>

                                                {withdrawError && (
                                                    <p className="text-[11px] font-bold text-rose-500 bg-rose-50 border border-rose-100 rounded-xl px-4 py-2 mt-2 flex items-center gap-1.5">
                                                        <AlertCircle size={14} /> {withdrawError}
                                                    </p>
                                                )}

                                                {withdrawSuccess && (
                                                    <p className="text-[11px] font-bold text-emerald-500 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-2 mt-2 flex items-center gap-1.5 animate-pulse">
                                                        <CheckCircle2 size={14} /> Payout initiated successfully!
                                                    </p>
                                                )}

                                                <button
                                                    onClick={() => handleBuyerWithdraw(withdrawAmount)}
                                                    disabled={withdrawing || !withdrawAmount || parseFloat(withdrawAmount) <= 0}
                                                    className="w-full py-4 bg-[#0369A1] hover:bg-[#0284c7] text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-md shadow-[#0369A1]/10 hover:shadow-lg disabled:opacity-40 disabled:hover:scale-100 disabled:shadow-none flex items-center justify-center gap-2 transition-all"
                                                >
                                                    {withdrawing ? <RefreshCcw size={14} className="animate-spin" /> : <ArrowUpRight size={14} />}
                                                    Withdraw Now
                                                </button>
                                            </div>

                                            {/* Primary Bank Account Panel */}
                                            <div className="bg-white rounded-[2.5rem] border border-slate-100 p-8 shadow-sm space-y-6">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-black text-slate-800 uppercase tracking-wider">Primary Bank Account</span>
                                                    {buyerProfile?.bank_verified ? (
                                                        <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-100 text-emerald-600 text-[8px] font-black uppercase tracking-widest rounded-full">• Verified</span>
                                                    ) : (
                                                        <span className="px-2.5 py-1 bg-amber-50 border border-amber-100 text-amber-600 text-[8px] font-black uppercase tracking-widest rounded-full">• Unverified</span>
                                                    )}
                                                </div>

                                                <div className="flex items-center gap-4 p-5 bg-slate-50/50 border border-slate-100 rounded-2xl">
                                                    <div className="size-12 rounded-xl bg-sky-50 text-[#0369A1] flex items-center justify-center shrink-0">
                                                        <Landmark size={22} />
                                                    </div>
                                                    <div className="min-w-0 w-full">
                                                        <p className="text-sm font-black text-slate-800 truncate">{buyerProfile?.bank_name || 'Not Linked'}</p>
                                                        <p className="text-xs font-semibold text-slate-400 mt-0.5 truncate">
                                                            {buyerProfile?.bank_account_number ? `•••• •••• ${buyerProfile.bank_account_number.slice(-4)}` : 'Account not set'}
                                                        </p>
                                                        <p className="text-[10px] font-black text-slate-400 mt-1.5 uppercase tracking-wider truncate">
                                                            {buyerProfile?.first_name ? `${buyerProfile.first_name} ${buyerProfile.last_name}` : 'Unknown Holder'}
                                                        </p>
                                                    </div>
                                                </div>

                                                <button
                                                    onClick={() => {
                                                        setActiveTab('profile');
                                                        setTimeout(() => {
                                                            const newParams = new URLSearchParams(window.location.search);
                                                            newParams.set('step', '4');
                                                            setSearchParams(newParams);
                                                        }, 50);
                                                    }}
                                                    className="w-full py-3.5 bg-white border border-slate-200 hover:border-slate-300 text-slate-700 hover:text-slate-800 rounded-2xl font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-1.5 transition-all shadow-sm"
                                                >
                                                    Manage Account <ChevronRight size={12} />
                                                </button>
                                            </div>

                                            {/* ESCROW/SAFETY Panel */}
                                            <div className="bg-sky-50/20 border border-sky-100/50 rounded-3xl p-6 flex gap-4 items-center">
                                                <div className="size-10 rounded-full bg-sky-50 text-[#0369A1] flex items-center justify-center shrink-0 shadow-inner">
                                                    <ShieldCheck size={20} />
                                                </div>
                                                <div>
                                                    <h5 className="text-[10px] font-black text-sky-900 tracking-wider">YOUR MONEY IS SAFE</h5>
                                                    <p className="text-[9px] font-bold text-[#0369A1] uppercase tracking-tight mt-1 leading-snug">
                                                        WE PROTECT YOUR TRANSACTIONS WITH STATE-OF-THE-ART 256-BIT ENCRYPTION ESCROW PROTOCOLS.
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
{/* PROFILE TAB */}
                            {activeTab === 'profile' && (
                                <motion.div key="profile" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                    {(hasProfile === false || profileMode === 'edit') ? (
                                        (!buyerProfile?.photo_verified && buyerProfile) ? (
                                            <div className="max-w-7xl mx-auto">
                                                <div className="glass-card p-6 md:p-10 rounded-[2rem] border-white shadow-xl shadow-stone-900/10">
                                                    <FaceVerificationFlow
                                                        onVerify={async (photo, selfie) => {
                                                            await buyerService.verifyFace(photo, selfie);
                                                            await fetchProfileAndWallet();
                                                            setProfileMode('view');
                                                        }}
                                                        onCancel={() => setProfileMode('view')}
                                                        role="Buyer"
                                                    />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="max-w-7xl mx-auto">
                                                <div className="glass-card p-6 md:p-10 rounded-[2rem] border-white shadow-xl shadow-stone-900/10">
                                                    <div className="mb-6 text-center">
                                                        <div className="bg-slate-50 size-12 rounded-xl flex items-center justify-center mx-auto mb-4">
                                                            <Settings size={20} className="text-[#0369A1]" />
                                                        </div>
                                                        <h1 className="text-xl md:text-2xl font-bold text-slate-950 mb-1 font-sans">
                                                            {buyerProfile ? 'Update Buyer Profile' : 'Complete Buyer Enrollment'}
                                                        </h1>
                                                        <p className="text-sm text-slate-500 font-medium">Please provide accurate procurement and identity information for verification.</p>
                                                    </div>
                                                    <BuyerProfileForm
                                                        onComplete={async () => {
                                                            await fetchProfileAndWallet();
                                                            // Sync the global auth user state too
                                                            if (user) {
                                                                setUser(prev => ({ ...prev, has_profile: true }));
                                                            }
                                                            setProfileMode('view');
                                                            setActiveTab('dashboard');
                                                        }}
                                                        initialData={buyerProfile}
                                                    />
                                                    {buyerProfile && (
                                                        <div className="mt-6 text-center">
                                                            <button
                                                                className="px-8 py-3 text-slate-400 hover:text-slate-955 transition-all flex items-center gap-2 mx-auto font-bold text-sm"
                                                                onClick={() => setProfileMode('view')}
                                                            >
                                                                <ChevronRight size={18} className="rotate-180" /> Discard Changes & Return
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )
                                    ) : buyerProfile ? (
                                        <div className="max-w-7xl mx-auto space-y-8">
                                            {/* Rejection Notification Banner */}
                                            {buyerProfile.profile_status === 'Rejected' && (
                                                <motion.div
                                                    initial={{ opacity: 0, y: -20 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    className="bg-red-50 border-2 border-red-100 rounded-[2.5rem] p-8 shadow-xl shadow-red-900/5 relative overflow-hidden group"
                                                >
                                                    <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                                                        <ShieldX size={80} />
                                                    </div>
                                                    <div className="flex flex-col md:flex-row items-start md:items-center gap-6 relative z-10">
                                                        <div className="size-16 bg-red-500 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-red-500/20 shrink-0">
                                                            <XCircle size={32} />
                                                        </div>
                                                        <div className="flex-1">
                                                            <h3 className="text-xl font-black text-red-900 mb-1 leading-none">Application Rejected</h3>
                                                            <p className="text-xs font-bold text-red-400 uppercase tracking-widest mb-3">Please review and fix your profile</p>
                                                            <div className="bg-white/60 backdrop-blur-sm p-4 rounded-xl border border-red-100">
                                                                <p className="text-sm font-bold text-red-700">"{buyerProfile.rejection_reason || 'No specific reason provided. Please ensure all documents are clear and valid.'}"</p>
                                                            </div>
                                                        </div>
                                                        <button
                                                            onClick={() => setProfileMode('edit')}
                                                            className="px-8 py-4 bg-red-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-red-700 hover:scale-105 active:scale-95 transition-all shadow-xl shadow-red-600/20"
                                                        >
                                                            Fix Profile Now
                                                        </button>
                                                    </div>
                                                </motion.div>
                                            )}

                                            {/* Profile Details View */}
                                            <div className="rounded-[2rem] border border-[#D5E1F2] bg-[#F4F7FB] p-4 md:p-8 shadow-[0_20px_45px_rgba(3,105,161,0.06)]">
                                                <div className="rounded-[1.5rem] border border-[#E3ECF5] bg-white p-5 md:p-8">
                                                    <div className="mb-8 flex flex-col gap-5 border-b border-[#ECEFE8] pb-6 md:flex-row md:items-center md:justify-between">
                                                        <div>
                                                            <p className="mb-2 text-xs font-bold text-[#70849E]">
                                                                Home <span className="mx-2">›</span> <span className="text-[#2A3E56]">Buyer Profile</span>
                                                            </p>
                                                            <h1 className="text-lg font-black tracking-tight text-[#0369A1] md:text-2xl">Buyer Profile</h1>
                                                            <p className="mt-2 text-[11px] text-[#536173] md:text-xs">Professional procurement and identity details.</p>
                                                        </div>
                                                        <button
                                                            onClick={() => setProfileMode('edit')}
                                                            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#0284C7] bg-[#0369A1] px-6 py-3 text-[11px] font-bold text-white shadow-[0_10px_20px_rgba(3,105,161,0.25)] transition-transform hover:scale-[1.02] md:w-auto"
                                                        >
                                                            <Settings size={18} /> Update Profile
                                                        </button>
                                                    </div>

                                                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                                                        {/* Identity Card */}
                                                        <div className="rounded-2xl border border-[#E2ECF5] bg-[#FDFEFF] p-6 shadow-[0_10px_20px_rgba(3,105,161,0.04)]">
                                                            <div className="mb-5 flex items-center gap-3">
                                                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0369A1]">
                                                                    <UserIcon size={19} />
                                                                </div>
                                                                <h3 className="text-base font-black leading-tight text-[#172D3F]">Identity Details</h3>
                                                            </div>

                                                            <div className="space-y-5">
                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Full Name</p>
                                                                    <p className="mt-1 text-lg font-extrabold text-[#1E2C3F]">
                                                                        {[buyerProfile.first_name, buyerProfile.middle_name, buyerProfile.last_name].filter(Boolean).join(' ') || 'Pending Update'}
                                                                    </p>
                                                                </div>

                                                                <div className="grid grid-cols-2 gap-4">
                                                                    <div>
                                                                        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Age</p>
                                                                        <p className="mt-1 text-base font-extrabold text-[#1E2C3F]">{buyerProfile.age ? `${buyerProfile.age} Years` : 'Pending'}</p>
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Gender</p>
                                                                        <p className="mt-1 text-base font-extrabold text-[#1E2C3F]">{buyerProfile.gender || 'Pending'}</p>
                                                                    </div>
                                                                </div>

                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Education</p>
                                                                    <p className="mt-1 text-base font-extrabold leading-tight text-[#1E2C3F]">{buyerProfile.education_level || 'Pending Update'}</p>
                                                                </div>

                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Primary Language</p>
                                                                    <p className="mt-1 text-base font-extrabold text-[#1E2C3F]">{buyerProfile.preferred_language || 'Pending Update'}</p>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Location Card */}
                                                        <div className="rounded-2xl border border-[#E2ECF5] bg-[#FDFEFF] p-6 shadow-[0_10px_20px_rgba(3,105,161,0.04)]">
                                                            <div className="mb-5 flex items-center gap-3">
                                                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0369A1]">
                                                                    <MapPin size={19} />
                                                                </div>
                                                                <h3 className="text-base font-black leading-tight text-[#172D3F]">Location Context</h3>
                                                            </div>

                                                            <div className="space-y-5">
                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Delivery Address</p>
                                                                    <p className="mt-1 text-base font-extrabold text-[#1E2C3F]">{buyerProfile.address || 'Pending Update'}</p>
                                                                </div>

                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Village / Taluk</p>
                                                                    <p className="mt-1 text-base font-extrabold text-[#1E2C3F]">{buyerProfile.village || 'Pending Update'}</p>
                                                                </div>

                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">State / Region</p>
                                                                    <p className="mt-1 text-base font-extrabold text-[#1E2C3F]">{buyerProfile.district && buyerProfile.state ? `${buyerProfile.district}, ${buyerProfile.state}` : (buyerProfile.state || 'Pending Update')}</p>
                                                                </div>

                                                                <div className="rounded-2xl border border-blue-100 bg-[#E0F2FE]/30 px-4 py-3">
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">GPS Coordinates</p>
                                                                    <p className="mt-1 text-xs font-extrabold leading-tight text-[#0369A1]">
                                                                        {buyerProfile.latitude != null && buyerProfile.longitude != null
                                                                            ? `${Number(buyerProfile.latitude).toFixed(4)}°N, ${Number(buyerProfile.longitude).toFixed(4)}°E`
                                                                            : 'Pending GPS Sync'}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        {/* Buyer Metrics Card */}
                                                        <div className="rounded-2xl border border-[#E2ECF5] bg-[#FDFEFF] p-6 shadow-[0_10px_20px_rgba(3,105,161,0.04)]">
                                                            <div className="mb-5 flex items-center gap-3">
                                                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E0F2FE] text-[#0369A1]">
                                                                    <ShoppingBag size={19} />
                                                                </div>
                                                                <h3 className="text-base font-black leading-tight text-[#172D3F]">Buyer Metrics</h3>
                                                            </div>

                                                            <div className="space-y-5">
                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Buyer Classification</p>
                                                                    <p className="mt-1 text-base font-extrabold text-[#1E2C3F]">{buyerProfile.buyer_type || 'Pending Update'}</p>
                                                                </div>

                                                                <div>
                                                                    <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Trust Score</p>
                                                                    <p className="mt-1 text-xl font-extrabold text-[#0369A1]">
                                                                        {buyerProfile.credit_score?.score ?? 100}
                                                                        <span className="ml-1 text-base font-bold text-[#8AA0B8]">Points</span>
                                                                    </p>
                                                                </div>

                                                                <div className="grid grid-cols-2 gap-4">
                                                                    <div>
                                                                        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">KYC Status</p>
                                                                        <span className={`inline-flex items-center gap-1 mt-1 rounded-md px-2 py-1 text-[10px] font-bold ${buyerProfile.id_verified ? 'border border-[#B8E3BE] bg-[#E9F9ED] text-[#2A7B37]' : 'border border-[#F2D7A2] bg-[#FFE9C7] text-[#AC6A0B]'}`}>
                                                                            {buyerProfile.id_verified ? 'Verified' : 'Pending'}
                                                                        </span>
                                                                    </div>
                                                                    <div>
                                                                        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Bank Status</p>
                                                                        <span className={`inline-flex items-center gap-1 mt-1 rounded-md px-2 py-1 text-[10px] font-bold ${buyerProfile.bank_verified ? 'border border-[#B8E3BE] bg-[#E9F9ED] text-[#2A7B37]' : 'border border-[#F2D7A2] bg-[#FFE9C7] text-[#AC6A0B]'}`}>
                                                                            {buyerProfile.bank_verified ? <><Check size={10} strokeWidth={3} /> Verified</> : 'Pending'}
                                                                        </span>
                                                                    </div>
                                                                </div>

                                                                <div className="space-y-3 border-t border-slate-100 pt-4">
                                                                    <div>
                                                                        <p className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8AA0B8]">Mobile Number</p>
                                                                        <p className="mt-1 text-base font-extrabold text-[#1E2C3F]">{buyerProfile.mobile_number || 'Pending'}</p>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Digital Identity Assurance */}
                                                    <div className="mt-8 overflow-hidden rounded-[1.5rem] bg-[#07132C] px-5 py-6 text-white shadow-[0_18px_30px_rgba(7,19,44,0.3)] md:px-7">
                                                        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                                                            <div className="flex items-start gap-4">
                                                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                                                                    <Shield size={22} />
                                                                </div>
                                                                <div>
                                                                    <h3 className="text-base font-bold text-white">Digital Identity Assurance</h3>
                                                                    <p className="mt-1 text-[11px] text-[#C4D0E9]">Your credentials are encrypted using SHA-256 and stored in compliance with enterprise data protection standards.</p>
                                                                </div>
                                                            </div>

                                                            <div className="grid grid-cols-2 gap-3 sm:w-auto">
                                                                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3">
                                                                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#94A5C7]">Document Proof</p>
                                                                    <p className="mt-1 text-[11px] font-black uppercase">{buyerProfile.id_type || 'Pending'}</p>
                                                                </div>
                                                                <div className="rounded-xl border border-white/15 bg-white/5 px-4 py-3">
                                                                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[#94A5C7]">Security ID</p>
                                                                    <p className="mt-1 text-[11px] font-black">{buyerProfile.id_number ? `•••• ${buyerProfile.id_number.slice(-4)}` : 'UNDEFINED'}</p>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="text-center py-20">
                                            <div className="animate-spin size-8 border-4 border-blue-500 border-t-transparent rounded-full mx-auto" />
                                        </div>
                                    )}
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
                    )}
                </main>
            </div >

            {/* Mobile Nav Overlay */}
            < AnimatePresence >
                {isMobileMenuOpen && (
                    <div className="fixed inset-0 z-[100] lg:hidden">
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                            onClick={() => setIsMobileMenuOpen(false)}
                        />
                        <motion.div
                            className="absolute left-0 top-0 bottom-0 w-80 bg-white shadow-2xl flex flex-col p-8 h-[100vh] overflow-y-auto"
                            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        >
                            <div className="flex items-center justify-between mb-12">
                                <div className="flex items-center gap-3">
                                    <div className="p-3 bg-[#0369A1] text-white rounded-2xl flex items-center justify-center shadow-md">
                                        <ShoppingBag size={24} />
                                    </div>
                                    <div>
                                        <span className="text-xl font-black text-slate-900 tracking-tight block leading-none">Buyer Hub</span>
                                        <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest mt-1 block">Marketplace</span>
                                    </div>
                                </div>
                                <button onClick={() => setIsMobileMenuOpen(false)} className="p-3 text-slate-400 bg-slate-50 rounded-2xl">
                                    <X size={28} />
                                </button>
                            </div>

                            <div className="flex-1 space-y-2">
                                {navItems.map(item => (
                                    <button
                                        key={item.id}
                                        className={`w-full flex items-center gap-5 p-5 rounded-3xl text-lg font-bold transition-all ${activeTab === item.id
                                            ? 'bg-[#E0F2FE] text-[#0369A1]'
                                            : 'text-black hover:bg-slate-100'
                                            }`}
                                        onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }}
                                    >
                                        <item.icon size={26} /> {item.label}
                                    </button>
                                ))}


                            </div>

                            <div className="pt-8 mt-4 border-t border-slate-100">
                                <div className="px-2 pb-6 mt-4">
                                    <RoleSwitcher />
                                </div>
                                <button
                                    onClick={handleLogout}
                                    className="w-full bg-red-50 text-red-500 p-6 rounded-[2rem] flex items-center justify-center gap-3 text-lg font-bold hover:bg-red-100 transition-colors"
                                >
                                    <LogOut size={24} /> Logout
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

// Helper Components
const ProfileDetailItem = ({ label, value }) => (
    <div className="space-y-1.5">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block pl-0.5">
            {label}
        </label>
        <div className="text-base text-slate-900 font-bold leading-tight px-0.5 break-words">
            {value || <span className="text-stone-300 font-medium">Pending Update</span>}
        </div>
    </div>
);



const CountdownText = ({ endTime }) => {
    const [timeLeft, setTimeLeft] = useState('');
    useEffect(() => {
        const update = () => {
            const now = new Date().getTime();
            const end = new Date(endTime).getTime();
            const diff = end - now;
            if (diff <= 0) {
                setTimeLeft('Ended');
                return;
            }
            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const secs = Math.floor((diff % (1000 * 60)) / 1000);
            if (days > 0) setTimeLeft(`${days}d ${hours}h`);
            else if (hours > 0) setTimeLeft(`${hours}h ${mins}m`);
            else setTimeLeft(`${mins}m ${secs}s`);
        };
        update();
        const interval = setInterval(update, 1000);
        return () => clearInterval(interval);
    }, [endTime]);
    return <span>{timeLeft}</span>;
};

const BidCard = ({ bid, navigate, onRefresh }) => {
    const [loading, setLoading] = useState(false);

    const handleNavigate = (e) => {
        e.stopPropagation();
        const targetId = bid.listing_id || bid.id;
        const queryParams = bid.order_id ? `?order_id=${bid.order_id}` : '';
        if (targetId === 'mock-1') {
            navigate(`/marketplace/tomato${queryParams}`);
        } else if (String(targetId).startsWith('mock-')) {
            navigate(`/marketplace/mock/${targetId}${queryParams}`);
        } else {
            navigate(`/marketplace/${targetId}${queryParams}`);
        }
    };

    const handleDecline = async (e) => {
        e.stopPropagation();
        if (!window.confirm("Are you sure you want to decline this auction win? It will be passed to the next highest bidder.")) return;

        setLoading(true);
        try {
            await marketService.declineAuctionWin(bid.listing_id || bid.id);
            if (onRefresh) onRefresh();
            else window.location.reload();
        } catch (error) {
            console.error('Error declining win:', error);
            alert(error?.response?.data?.detail || 'Failed to decline win');
        } finally {
            setLoading(false);
        }
    };

    const isCompleted = bid.status !== 'ACTIVE';
    const isWon = isCompleted && (bid.winner_status === 'PENDING' || bid.winner_status === 'CONFIRMED' || bid.winner_status === 'AWAITING_SELLER_REQUEST');
    const isLost = isCompleted && !isWon;

    let badgeText = 'ACTIVE';
    let badgeClass = 'bg-[#0369A1] text-white';

    if (bid.status === 'ACTIVE') {
        if (bid.user_is_winning) {
            badgeText = 'ACTIVE';
            badgeClass = 'bg-[#38BDF8] text-white';
        } else {
            badgeText = 'OUTBID';
            badgeClass = 'bg-[#E11D48] text-white';
        }
    } else if (isWon) {
        badgeText = 'WON';
        badgeClass = 'bg-[#64748B] text-white';
    } else if (isLost) {
        badgeText = 'LOST';
        badgeClass = 'bg-slate-400 text-white';
    }

    const bidLabel = isWon ? 'WINNING BID' : 'YOUR BID';

    let footerBg = 'bg-slate-50';
    let footerTextElement = null;
    let footerButtonElement = null;

    if (bid.status === 'ACTIVE') {
        if (bid.user_is_winning) {
            footerTextElement = (
                <span className="text-sm text-slate-600 font-medium">
                    Next Bid: ₹{Number(bid.current_highest_bid + 50).toLocaleString()}
                </span>
            );
            footerButtonElement = (
                <button
                    onClick={handleNavigate}
                    className="w-full sm:w-auto px-6 py-2.5 bg-[#0369A1] hover:bg-[#0284C7] text-white text-sm font-semibold rounded-full transition-colors shadow-sm text-center"
                >
                    View Details
                </button>
            );
        } else {
            footerBg = 'bg-[#FEF2F2]';
            footerTextElement = (
                <span className="text-sm text-[#DC2626] font-bold">
                    Current High: ₹{Number(bid.current_highest_bid || bid.highest_bid || 0).toLocaleString()}
                </span>
            );
            footerButtonElement = (
                <button
                    onClick={handleNavigate}
                    className="w-full sm:w-auto px-6 py-2.5 bg-[#0369A1] hover:bg-[#0284C7] text-white text-sm font-semibold rounded-full transition-colors shadow-sm text-center"
                >
                    Raise Bid
                </button>
            );
        }
    } else if (isWon) {
        if (bid.winner_status === 'PENDING') {
            footerTextElement = (
                <span className="text-sm text-blue-600 font-bold">Awaiting confirmation</span>
            );
            footerButtonElement = (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                        onClick={handleDecline}
                        disabled={loading}
                        className="flex-1 sm:flex-none px-4 py-2 bg-red-50 border border-red-200 text-red-600 hover:bg-red-100 text-sm font-bold rounded-full transition-all disabled:opacity-50 text-center"
                    >
                        {loading ? 'Processing...' : 'Reject'}
                    </button>
                    <button
                        onClick={handleNavigate}
                        className="flex-1 sm:flex-none px-6 py-2.5 bg-[#0369A1] hover:bg-[#0284C7] text-white text-sm font-semibold rounded-full transition-colors shadow-sm text-center"
                    >
                        Confirm Now
                    </button>
                </div>
            );
        } else {
            const closeDate = bid.last_bid_at ? new Date(bid.last_bid_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : 'N/A';
            footerTextElement = (
                <span className="text-sm text-slate-500 font-semibold">Bid Closed on {closeDate}</span>
            );
            const isReceived = bid.order_status === 'CONFIRMED' || bid.order_status === 'DELIVERED';
            footerButtonElement = (
                <button
                    onClick={handleNavigate}
                    className="w-full sm:w-auto px-6 py-2.5 bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] text-sm font-semibold rounded-full transition-colors text-center"
                >
                    {isReceived ? 'View Details' : 'Track Order'}
                </button>
            );
        }
    } else {
        footerTextElement = (
            <span className="text-sm text-slate-400 font-semibold">Bid Closed</span>
        );
        footerButtonElement = (
            <button
                onClick={handleNavigate}
                className="w-full sm:w-auto px-5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-full transition-colors text-center"
            >
                View
            </button>
        );
    }

    return (
        <motion.div
            layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[19px] border border-slate-100 shadow-md shadow-slate-900/5 overflow-hidden group hover:shadow-lg transition-all"
        >
            <div className="flex flex-col sm:flex-row p-4 sm:p-6 gap-4 sm:gap-6 items-stretch sm:items-start">
                <div className="w-full sm:w-24 h-40 sm:h-24 rounded-2xl overflow-hidden bg-slate-50 shrink-0 border border-slate-100 relative shadow-inner">
                    <img
                        src={bid.images?.[0] ? getMediaUrl(bid.images[0]) : 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?q=80&w=2045&auto=format&fit=crop'}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        alt={bid.title}
                    />
                    <div className={`absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${badgeClass}`}>
                        {badgeText}
                    </div>
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2 sm:mb-1">
                        <h3 className="text-xl font-bold text-[#0369A1] truncate tracking-tight">
                            {bid.product?.name || bid.custom_product_name || 'Agri Product'}
                        </h3>
                        <div className="shrink-0 flex items-center gap-1.5 text-slate-600 font-medium sm:self-auto self-start">
                            {bid.status === 'ACTIVE' && bid.auction_end_time ? (
                                <>
                                    <Clock size={14} className="text-slate-500 animate-pulse" />
                                    <span className="text-sm font-bold text-slate-600">
                                        Ends in <CountdownText endTime={bid.auction_end_time} />
                                    </span>
                                </>
                            ) : (
                                <>
                                    <CheckCircle2 size={14} className="text-slate-500" />
                                    <span className="text-sm font-bold text-slate-600">Completed</span>
                                </>
                            )}
                        </div>
                    </div>

                    <p className="text-sm text-slate-600 font-semibold mb-4">
                        ID: #BID-{(bid.id || '').split('-')[0].toUpperCase()}
                    </p>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <span className="block text-sm font-semibold text-slate-500 uppercase tracking-wider mb-1">
                                {bidLabel}
                            </span>
                            <span className="text-xl font-bold text-[#0369A1]">
                                ₹{Number(bid.your_highest_bid || 0).toLocaleString()}
                            </span>
                        </div>
                        <div>
                            <span className="block text-sm font-semibold text-slate-500 uppercase tracking-wider mb-1">
                                QUANTITY
                            </span>
                            <span className="text-base font-bold text-slate-900 flex items-center gap-1.5 mt-0.5">
                                <Package size={16} className="text-[#0369A1]" />
                                {bid.quantity} {bid.unit}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="h-px bg-slate-100 w-full" />
            <div className={`px-4 sm:px-6 py-3 sm:py-4 flex flex-col sm:flex-row gap-3 sm:gap-4 items-stretch sm:items-center justify-between ${footerBg}`}>
                <div className="flex items-center justify-start">
                    {footerTextElement}
                </div>
                <div className="flex items-center justify-end w-full sm:w-auto">
                    {footerButtonElement}
                </div>
            </div>
        </motion.div>
    );
};

// Reusable Purchase Card Component
const PurchaseCard = ({ order, navigate, onTrack }) => (
    <motion.div
        layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-[27px] border border-slate-100 shadow-xl shadow-slate-900/5 overflow-hidden group hover:shadow-2xl transition-all"
    >
        <div className="flex flex-col sm:flex-row p-4 sm:p-5 gap-4 sm:gap-5">
            <div className="w-full sm:w-28 h-40 sm:h-28 rounded-2xl overflow-hidden bg-slate-50 shrink-0 border border-slate-100 relative">
                <img
                    src={order.images?.[0] ? getMediaUrl(order.images[0]) : 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?q=80&w=2045&auto=format&fit=crop'}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    alt={order.title}
                />
            </div>
            <div className="flex-1 min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 mb-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 uppercase">
                        <Calendar size={12} className="text-slate-400" />
                        {new Date(order.purchase_date).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </div>
                    <div className="text-[10px] font-black text-slate-600 bg-slate-100 px-2 py-1 rounded-md uppercase tracking-tight border border-slate-200 shadow-sm sm:self-auto self-start">
                        {order.category?.name || order.product?.category?.name || order.custom_category_name || 'Uncategorized'}
                    </div>
                </div>

                <h3 className="text-lg font-black text-slate-950 truncate tracking-tight mb-0.5">
                    {order.product?.name || order.custom_product_name || 'Agri Product'}
                </h3>
                <p className="text-xs font-bold text-slate-500 line-clamp-1 uppercase tracking-wider mb-2">
                    {order.title}
                </p>

                <div className="flex flex-wrap items-center gap-2">
                    {order.status === 'AWAITING_SELLER_CONFIRMATION' ? (
                        <div className="px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest bg-amber-100 text-amber-700 border border-amber-200 flex items-center gap-1 animate-pulse">
                            <Clock size={10} /> Awaiting Seller Confirmation
                        </div>
                    ) : (
                        <div className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest flex items-center gap-1 ${order.status === 'PAID' || order.status === 'ACCEPTED' ? 'bg-blue-500 text-white' :
                            order.status === 'DELIVERED' ? 'bg-emerald-500 text-white' :
                                'bg-slate-500 text-white'
                            }`}>
                            <CheckCircle2 size={10} /> {order.status === 'PAID' ? 'PAYMENT SUCCESSFUL' : order.status}
                        </div>
                    )}
                    {order.delivery_status && (
                        <div className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest border flex items-center gap-1 ${
                            ['DELIVERED', 'CONFIRMED'].includes(order.delivery_status) 
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        }`}>
                            <Truck size={10} /> {order.delivery_status.replace(/_/g, ' ')}
                        </div>
                    )}
                    {order.status === 'DELIVERED' && (
                        order.is_reviewed ? (
                            <div className="px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center gap-1">
                                <Star size={10} fill="currentColor" /> Feedback Submitted
                            </div>
                        ) : (
                            <div className="px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-widest bg-amber-50 text-amber-600 border border-amber-100 flex items-center gap-1 animate-pulse shadow-sm">
                                <Star size={10} /> Leave Review
                            </div>
                        )
                    )}
                </div>
            </div>
        </div>
        <div className="px-4 sm:px-5 py-3.5 bg-slate-50/50 border-t border-slate-100 flex flex-col sm:flex-row gap-3.5 sm:gap-2 justify-between sm:items-center">
            <div className="flex items-center justify-between sm:justify-start gap-6 w-full sm:w-auto">
                <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Price Paid</p>
                    <p className="text-sm sm:text-base font-black text-slate-900">₹{Number(order.amount_paid).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-black text-[#0369A1] uppercase tracking-wider bg-sky-50 border border-sky-100/50 px-2.5 py-1 rounded-lg">
                    <Package size={12} className="text-sky-500" /> {order.quantity} {order.unit}
                </div>
            </div>
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2 w-full sm:w-auto">
                {order.delivery_id && !['DELIVERED', 'CONFIRMED', 'COMPLETED'].includes(order.status) && !['DELIVERED', 'CONFIRMED', 'COMPLETED'].includes(order.delivery_status) && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            if (onTrack) onTrack(order);
                        }}
                        className="flex-1 sm:flex-none px-4 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-700 transition-all shadow-md flex items-center justify-center gap-1.5"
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
                            window.open(`/invoice/${order.id}`, '_blank');
                        }}
                        className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-700 transition-all shadow-md flex items-center justify-center gap-1.5"
                    >
                        <FileText size={12} /> Invoice
                    </button>
                )}
                {order.credit_note_amount && (
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            window.open(`/credit-note/${order.id}`, '_blank');
                        }}
                        className="flex-1 sm:flex-none px-4 py-2.5 bg-red-600 text-white rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-red-700 transition-all shadow-md flex items-center justify-center gap-1.5"
                    >
                        <ShieldAlert size={12} /> Credit Note
                    </button>
                )}
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        const cleanOrderId = order.id?.replace('order-', '');
                        const targetId = order.listing_id;
                        if (targetId === 'mock-1') {
                            navigate(`/marketplace/tomato?order_id=${cleanOrderId}`);
                        } else if (String(targetId).startsWith('mock-')) {
                            navigate(`/marketplace/mock/${targetId}?order_id=${cleanOrderId}`);
                        } else {
                            navigate(`/marketplace/${targetId}?order_id=${cleanOrderId}`);
                        }
                    }}
                    className="flex-1 sm:flex-none px-4 py-2.5 bg-white text-slate-900 rounded-xl text-[10px] font-black uppercase tracking-widest border border-slate-200 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-all shadow-sm text-center"
                >
                    Details
                </button>
            </div>
        </div>
    </motion.div>
);

export default BuyerDashboard;
