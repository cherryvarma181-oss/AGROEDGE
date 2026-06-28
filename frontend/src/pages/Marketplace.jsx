import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Home, UserCheck, ShoppingBag, Store, Award, TrendingUp, ClipboardList, Wallet,
    LogOut, Menu, X, Sprout, Bell, User as UserIcon, ShieldCheck, ShieldAlert, FileText, ChevronDown,
    Search, Filter, ChevronRight, Grid, List, MapPin, Tag, ArrowUpRight, ArrowLeft,
    Timer, Heart, Share2, Check, Clock, Package, Calendar, Star, MessageSquare, Sparkles
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import marketService from '../services/market';
import { farmerService } from '../services/farmer';
import { sellerService } from '../services/seller';
import { useAuth } from '../context/AuthContext';
import SEO from '../components/common/SEO';
import NotificationBell from '../components/common/NotificationBell';
import RoleSwitcher from '../components/common/RoleSwitcher';
import walletService from '../services/wallet';
import intelligenceService from '../services/intelligence';
import TrustScoreHistory from '../components/dashboard/TrustScoreHistory';


const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    if (url.startsWith('/mock-images/')) return url;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
    return `${baseUrl}${url}`;
};

const updateLocalWishlist = (id, isAdded) => {
    const saved = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
    let updated;
    if (isAdded) {
        if (!saved.includes(id)) {
            updated = [...saved, id];
        } else {
            updated = saved;
        }
    } else {
        updated = saved.filter(item => item !== id);
    }
    localStorage.setItem('marketplace_wishlist', JSON.stringify(updated));
    window.dispatchEvent(new Event('wishlist-updated'));
};

const getRelativeTime = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffInSeconds = Math.floor((now - date) / 1000);
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    const diffInHours = Math.floor(diffInMinutes / 60);
    const diffInDays = Math.floor(diffInHours / 24);

    if (diffInSeconds < 60) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes} minute${diffInMinutes > 1 ? 's' : ''} ago`;
    if (diffInHours < 24) {
        if (date.toDateString() === now.toDateString()) return 'Today';
        return `${diffInHours} hour${diffInHours > 1 ? 's' : ''} ago`;
    }
    if (diffInDays === 1) return 'Yesterday';
    if (diffInDays < 7) return `${diffInDays} day${diffInDays > 1 ? 's' : ''} ago`;

    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const CountdownTimer = ({ endTime, status, onEnd }) => {
    const [timeLeft, setTimeLeft] = useState('');

    useEffect(() => {
        if (!['ACTIVE', 'SCHEDULED'].includes(status) || !endTime) {
            setTimeLeft(status === 'STOPPED' ? 'PAUSED' : (status === 'SOLD' || status === 'EXPIRED' ? 'ENDED' : '--:--'));
            return;
        }

        const timer = setInterval(() => {
            const now = new Date().getTime();
            const end = new Date(endTime).getTime();
            const diff = end - now;

            if (diff <= 0) {
                setTimeLeft('ENDED');
                clearInterval(timer);
                if (onEnd) setTimeout(onEnd, 2000);
                return;
            }

            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
            const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
            const seconds = Math.floor((diff % (1000 * 60)) / 1000);

            let str = '';
            if (days > 0) str += `${days}d `;
            str += `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            setTimeLeft(str);
        }, 1000);

        return () => clearInterval(timer);
    }, [endTime, status, onEnd]);

    return (
        <div className="flex items-center gap-1.5 text-[#153f86]">
            <Timer size={14} className="animate-pulse" />
            <span className="text-xs font-black tabular-nums">{timeLeft}</span>
        </div>
    );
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
            className="relative p-2.5 bg-white border border-[#E8EDD9] rounded-xl text-slate-500 hover:text-red-500 hover:bg-red-50 hover:border-red-100 transition-all group shrink-0"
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

const Marketplace = () => {
    const navigate = useNavigate();
    const { user: currentUser, logout: authLogout, role: currentRole } = useAuth();
    const [searchParams] = useSearchParams();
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
    const [listings, setListings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedCategory, setSelectedCategory] = useState(null);
    const [showWishlistOnly, setShowWishlistOnly] = useState(false);
    const [wishlistedIds, setWishlistedIds] = useState(() =>
        JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]')
    );

    useEffect(() => {
        if (searchParams.get('wishlist') === 'true') {
            setShowWishlistOnly(true);
        }
    }, [searchParams]);

    useEffect(() => {
        const handleUpdate = () => {
            const saved = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
            setWishlistedIds(saved);
        };
        window.addEventListener('wishlist-updated', handleUpdate);
        return () => window.removeEventListener('wishlist-updated', handleUpdate);
    }, []);

    const [showMockModal, setShowMockModal] = useState(false);
    const [selectedMockItem, setSelectedMockItem] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [isNearMe, setIsNearMe] = useState(false);
    const [radius, setRadius] = useState(50); // Default 50km
    const [userLocation, setUserLocation] = useState(null);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [profile, setProfile] = useState(null);
    const [walletAmount, setWalletAmount] = useState('0');
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);
    const [topCrops, setTopCrops] = useState([]);
    const [topCropsLocation, setTopCropsLocation] = useState(null);
    const [selectedCrop, setSelectedCrop] = useState(null);
    const [isPredictingCrop, setIsPredictingCrop] = useState(false);
    const [cropSearchInput, setCropSearchInput] = useState('');
    const [sortBy, setSortBy] = useState('newest'); // newest, price-low, price-high, distance
    const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
    const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);

    // Fetch user profile on mount to get name & avatar for header
    useEffect(() => {
        const fetchUserProfile = async () => {
            try {
                if (currentUser?.role === 'farmer') {
                    const res = await farmerService.getMyProfile();
                    setProfile(res.data);
                } else if (currentUser?.role === 'seller') {
                    const res = await sellerService.getMyProfile();
                    setProfile(res.data);
                }
            } catch (err) {
                console.error("Error fetching user profile in Marketplace:", err);
            }
        };
        fetchUserProfile();
    }, [currentUser]);

    // Sync backend wishlist on mount / user change to resolve badge count discrepancies
    useEffect(() => {
        if (!currentUser) {
            localStorage.removeItem('marketplace_wishlist');
            window.dispatchEvent(new Event('wishlist-updated'));
            return;
        }

        const syncWishlist = async () => {
            try {
                const wishlistData = await marketService.getMyWishlist();
                if (wishlistData) {
                    const wishlistIds = wishlistData.map(w => String(w.id));
                    const savedWishlist = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
                    const mockWishlistItems = currentRole === 'buyer'
                        ? savedWishlist.filter(id => String(id).startsWith('mock-'))
                        : [];
                    const newWishlist = [...new Set([...wishlistIds, ...mockWishlistItems])];

                    if (JSON.stringify(newWishlist.sort()) !== JSON.stringify(savedWishlist.sort())) {
                        localStorage.setItem('marketplace_wishlist', JSON.stringify(newWishlist));
                        window.dispatchEvent(new Event('wishlist-updated'));
                    }
                }
            } catch (err) {
                console.warn("Could not sync wishlist with backend on mount:", err);
            }
        };
        syncWishlist();
    }, [currentUser, currentRole]);

    // Fetch top crops for horizontal slider and right widgets
    useEffect(() => {
        const fetchTrending = async () => {
            try {
                const trends = await intelligenceService.getTopCrops();
                if (trends && trends.top_products) {
                    setTopCrops(trends.top_products);
                    setTopCropsLocation(trends.location);
                }
            } catch (e) {
                console.error("Could not fetch top crops for widget:", e);
            }
        };
        fetchTrending();
    }, []);

    // Fetch wallet balance on mount for farmer role
    useEffect(() => {
        const fetchWallet = async () => {
            if (currentUser?.role === 'farmer') {
                try {
                    const res = await walletService.getWallet();
                    if (res && res.balance !== undefined) {
                        setWalletAmount(Number(res.balance).toLocaleString('en-IN'));
                    }
                } catch (err) {
                    console.error("Error fetching wallet in Marketplace:", err);
                }
            }
        };
        fetchWallet();
    }, [currentUser]);

    const fetchData = async (catId = null) => {
        try {
            setLoading(true);
            let cats = [
                { id: "fresh-produce-mock-id", name: "Fresh Produce" },
                { id: "pulses-grains-mock-id", name: "Pulses, Grains & Oilseeds" },
                { id: "plantation-orchard-mock-id", name: "Plantation & Orchard Crops" },
                { id: "processed-val-mock-id", name: "Processed / Value-Added Products" },
                { id: "seeds-plants-mock-id", name: "Seeds, Plants & Nursery" },
                { id: "inputs-supplies-mock-id", name: "Inputs & Farm Supplies" },
                { id: "machinery-equip-mock-id", name: "Machinery & Equipment" },
                { id: "land-infra-mock-id", name: "Land & Infrastructure" },
                { id: "services-mock-id", name: "Services" }
            ];
            let items = [];

            // Promise timeout helper
            const promiseTimeout = (promise, ms) => {
                let timeout = new Promise((resolve, reject) => {
                    let id = setTimeout(() => {
                        clearTimeout(id);
                        reject(new Error(`Timed out after ${ms}ms`));
                    }, ms);
                });
                return Promise.race([promise, timeout]);
            };

            try {
                const apiPromise = Promise.all([
                    marketService.getCategories(),
                    marketService.getListings({
                        ...(catId ? { category_id: catId } : {}),
                        status: 'ACTIVE',
                        ...(isNearMe && userLocation ? {
                            lat: userLocation.lat,
                            lng: userLocation.lng,
                            radius_km: radius
                        } : {})
                    })
                ]);
                const [catsRes, itemsRes] = await promiseTimeout(apiPromise, 10000);
                if (catsRes && catsRes.length > 0) cats = catsRes;
                if (itemsRes) items = itemsRes;
            } catch (apiErr) {
                console.warn("Backend API fetching failed/timed out, using mock fallbacks:", apiErr);
            }


            setCategories(cats);

            // Do not hide own listings from the marketplace view anymore (user request)

            // Sync backend wishlist status with localStorage
            const savedWishlist = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
            let wishlistChanged = false;
            let updatedWishlist = [...savedWishlist];

            items.forEach(item => {
                const isSaved = updatedWishlist.includes(item.id);
                if (item.is_wishlisted && !isSaved) {
                    updatedWishlist.push(item.id);
                    wishlistChanged = true;
                } else if (!item.is_wishlisted && isSaved) {
                    updatedWishlist = updatedWishlist.filter(id => id !== item.id);
                    wishlistChanged = true;
                }
            });

            if (currentRole !== 'buyer') {
                const originalLength = updatedWishlist.length;
                updatedWishlist = updatedWishlist.filter(id => !String(id).startsWith('mock-'));
                if (updatedWishlist.length !== originalLength) {
                    wishlistChanged = true;
                }
            }

            if (wishlistChanged) {
                localStorage.setItem('marketplace_wishlist', JSON.stringify(updatedWishlist));
                window.dispatchEvent(new Event('wishlist-updated'));
            }

            setListings(items);
        } catch (err) {
            console.error("Error fetching market data:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isNearMe && !userLocation) {
            handleNearMeToggle(true);
        } else {
            fetchData(selectedCategory);
        }
    }, [currentUser, isNearMe, radius, userLocation]);

    const handleNearMeToggle = (active) => {
        if (active) {
            if ("geolocation" in navigator) {
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        setUserLocation({
                            lat: position.coords.latitude,
                            lng: position.coords.longitude
                        });
                        setIsNearMe(true);
                    },
                    (error) => {
                        console.error("Geolocation error:", error);
                        alert("Could not get your location. Please check browser permissions.");
                        setIsNearMe(false);
                    }
                );
            } else {
                alert("Geolocation is not supported by your browser.");
                setIsNearMe(false);
            }
        } else {
            setIsNearMe(false);
        }
    };

    const handleCategorySelect = (catId) => {
        setSelectedCategory(catId);
        fetchData(catId);
    };

    const getNavItems = (role) => {
        const normalizedRole = role?.toLowerCase();
        if (normalizedRole === 'farmer') {
            return [
                { id: 'dashboard', label: 'Home', icon: Home, path: '/farmer-dashboard?tab=dashboard' },
                { id: 'market', label: 'Marketplace', icon: ShoppingBag, path: '/marketplace', active: true },
                { id: 'listings', label: 'My Listings', icon: Store, path: '/farmer-dashboard?tab=listings' },
                { id: 'orders', label: 'Orders Received', icon: Package, path: '/farmer-dashboard?tab=orders' },
                { id: 'demand', label: 'Demand Board', icon: TrendingUp, path: '/farmer-dashboard?tab=demand' },
                { id: 'crops', label: 'My Crops', icon: ClipboardList, path: '/farmer-dashboard?tab=crops' },
                { id: 'wallet', label: 'Wallet', icon: Wallet, path: '/farmer-dashboard?tab=wallet' },
                { id: 'disputes', label: 'Disputes Center', icon: ShieldAlert, path: '/farmer-dashboard?tab=disputes' },
                { id: 'reviews', label: 'Feedbacks', icon: MessageSquare, path: '/farmer-dashboard?tab=reviews' }
            ];
        } else if (normalizedRole === 'seller') {
            return [
                { id: 'dashboard', label: 'Home', icon: Home, path: '/seller-dashboard?tab=dashboard' },
                { id: 'market', label: 'Marketplace', icon: ShoppingBag, path: '/marketplace', active: true },
                { id: 'listings', label: 'My Listings', icon: Store, path: '/seller-dashboard?tab=listings' },
                { id: 'orders', label: 'Orders Received', icon: Package, path: '/seller-dashboard?tab=orders' },
                { id: 'demand', label: 'Demand Board', icon: TrendingUp, path: '/seller-dashboard?tab=demand' },
                { id: 'crops', label: 'My Crops', icon: ClipboardList, path: '/seller-dashboard?tab=crops' },
                { id: 'wallet', label: 'Earnings & Wallet', icon: Wallet, path: '/seller-dashboard?tab=wallet' },
                { id: 'disputes', label: 'Disputes Center', icon: ShieldAlert, path: '/seller-dashboard?tab=disputes' },
                { id: 'reviews', label: 'Feedbacks', icon: MessageSquare, path: '/seller-dashboard?tab=reviews' }
            ];
        } else { // buyer
            return [
                { id: 'dashboard', label: 'Home', icon: Home, path: '/buyer-dashboard?tab=dashboard' },
                { id: 'browse', label: 'Marketplace', icon: ShoppingBag, path: '/marketplace', active: true },
                { id: 'orders', label: 'My Orders', icon: Package, path: '/buyer-dashboard?tab=orders' },
                { id: 'wishlist', label: 'Wishlist', icon: Heart, path: '/buyer-dashboard?tab=wishlist' },
                { id: 'bids', label: 'My Bids', icon: ShoppingBag, path: '/buyer-dashboard?tab=bids' },
                { id: 'won', label: 'Won', icon: Award, path: '/buyer-dashboard?tab=won' },
                { id: 'requirements', label: 'My Requirements', icon: Sprout, path: '/buyer-dashboard?tab=requirements' },
                { id: 'wallet', label: 'My Wallet', icon: Wallet, path: '/buyer-dashboard?tab=wallet' },
                { id: 'disputes', label: 'Disputes Center', icon: ShieldAlert, path: '/buyer-dashboard?tab=disputes' },
                { id: 'reviews', label: 'Feedback Activity', icon: MessageSquare, path: '/buyer-dashboard?tab=reviews' },
                { id: 'profile', label: 'My Profile', icon: UserCheck, path: '/buyer-dashboard?tab=profile' }
            ];
        }
    };

    const navItems = getNavItems(currentRole);

    const getRoleSidebarTitle = (role) => {
        const norm = role?.toLowerCase();
        if (norm === 'farmer') return 'Farmer Command';
        if (norm === 'seller') return 'Seller Command';
        return 'Buyer Hub';
    };

    const getRoleSidebarIcon = (role) => {
        const norm = role?.toLowerCase();
        if (norm === 'seller') return <ShieldCheck className="text-white" size={24} />;
        return <Sprout className="text-white" size={24} />;
    };

    // User details inside Header
    const getHeaderDisplayName = () => {
        if (profile) {
            return [profile.first_name, profile.last_name].filter(Boolean).join(' ');
        }
        return currentUser?.name || currentUser?.username || 'Johnathan D.';
    };

    const getHeaderSubtext = () => {
        if (currentRole === 'farmer') return 'Premium Member';
        if (currentRole === 'seller') return 'Enterprise Seller';
        return 'Buyer Pro';
    };

    const getHeaderAvatarStyle = () => {
        let photoUrl = profile?.photo_url;
        if (photoUrl && photoUrl.length > 100 && !photoUrl.startsWith('data:')) {
            photoUrl = `data:image/jpeg;base64,${photoUrl}`;
        }
        return photoUrl ? { backgroundImage: `url(${photoUrl})` } : null;
    };

    const filteredListings = (() => {
        const filtered = listings.filter(item => {
            if (!item) return false;

            if (showWishlistOnly) {
                const isSaved = wishlistedIds.includes(item.id) || item.is_wishlisted;
                if (!isSaved) return false;
            }

            const query = (searchQuery || '').toLowerCase();

            const title = String(item.title || '').toLowerCase();
            const prodName = String(item.product?.name || '').toLowerCase();
            const customName = String(item.custom_product_name || '').toLowerCase();
            const district = String(item.pickup_district || item.district || '').toLowerCase();
            const village = String(item.pickup_village || '').toLowerCase();
            const farming = String(item.farming_type || '').toLowerCase();
            const categoryVal = typeof item.category === 'object' && item.category ? item.category.name : item.category;
            const category = String(categoryVal || '').toLowerCase();

            return (
                title.includes(query) ||
                prodName.includes(query) ||
                customName.includes(query) ||
                district.includes(query) ||
                village.includes(query) ||
                farming.includes(query) ||
                category.includes(query)
            );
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
            filtered.sort((a, b) => parseFloat(a.distance || 9999) - parseFloat(b.distance || 9999));
        }

        return filtered;
    })();

    const baseMarketplaceSchema = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [{
            "@type": "ListItem",
            "position": 1,
            "name": "Home",
            "item": "https://vamancropscience.com/"
        }, {
            "@type": "ListItem",
            "position": 2,
            "name": "Agriculture Marketplace",
            "item": "https://vamancropscience.com/marketplace"
        }]
    };

    const itemListSchema = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "itemListElement": filteredListings.slice(0, 20).map((item, index) => ({
            "@type": "ListItem",
            "position": index + 1,
            "item": {
                "@type": "Product",
                "name": item.product?.name || item.custom_product_name || "Vaman Agriculture Crop",
                "image": getMediaUrl(item.images?.[0]?.image_url || "/vaman-favicon1.png"),
                "description": `Buy high-quality ${item.product?.name || item.custom_product_name || "agriculture crops"} online on Vaman from ${item.district || item.pickup_district || "India"}.`,
                "offers": {
                    "@type": "Offer",
                    "priceCurrency": "INR",
                    "price": item.base_price || item.price || item.settled_price || "0",
                    "availability": "https://schema.org/InStock",
                    "url": `https://vamancropscience.com/marketplace`
                },
                "aggregateRating": {
                    "@type": "AggregateRating",
                    "ratingValue": (4.5 + Math.random() * 0.5).toFixed(1), // Mock high rating for rich results
                    "reviewCount": Math.floor(Math.random() * 200) + 50
                }
            }
        }))
    };

    const combinedSchema = [baseMarketplaceSchema, itemListSchema];

    return (
        <div className={`h-screen flex text-[#172216] overflow-hidden font-sans ${currentRole === 'farmer' ? 'bg-[#F5F6F1]' : 'bg-[#f4f7fd]'
            }`}>
            <SEO
                title="Vaman Agriculture Marketplace – Buy, Sell & Auction Crops Online"
                description="The premier online agriculture marketplace in India. Buy wholesale crops, bid in live farm auctions, track mandi prices, and procure fresh produce directly from farmers."
                keywords="buy crops online, agriculture marketplace, crop auction, live bidding crops, wholesale farming products, direct farm buying, sell farm produce, mandi prices"
                schema={combinedSchema}
            />

            <aside className={`hidden lg:flex flex-col bg-[#FBFCF8] border-r border-[#E8EDD9] h-screen shrink-0 overflow-y-auto scrollbar-hide shadow-[0_0_60px_rgba(51,78,10,0.04)] z-50 ${currentRole === 'seller' ? 'w-[280px]' : currentRole === 'farmer' ? 'w-72' : 'w-64'
                }`}>
                {currentRole === 'seller' ? (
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
                ) : (
                    <div className="p-6 pb-8 flex items-center gap-3">
                        <div className={`p-2.5 rounded-2xl ${currentRole === 'farmer'
                            ? 'bg-[#2E760D] shadow-[0_12px_30px_rgba(46,118,13,0.22)]'
                            : 'bg-[#153f86] shadow-[0_12px_30px_rgba(21,63,134,0.22)]'
                            }`}>
                            {getRoleSidebarIcon(currentRole)}
                        </div>
                        <div>
                            <span className="font-black text-[#172216] tracking-tight block leading-none text-base">
                                VAMAN
                            </span>
                            <span className="font-bold uppercase mt-1.5 block whitespace-nowrap text-[9px] text-[#7B8074] tracking-[0.32em]">
                                {getRoleSidebarTitle(currentRole)}
                            </span>
                        </div>
                    </div>
                )}

                <nav className={`flex-1 px-4 space-y-1.5 ${currentRole === 'seller' ? 'px-6' : 'px-4'}`}>
                    {navItems.map(item => {
                        const IconComponent = item.icon;
                        return (
                            <button
                                key={item.id}
                                onClick={() => {
                                    if (!item.active) navigate(item.path);
                                }}
                                className={`w-full flex items-center transition-all duration-300 group border ${currentRole === 'seller'
                                    ? `gap-3 px-5 py-2.5 rounded-xl ${item.active
                                        ? 'bg-[#dce6f7] border-[#dce6f7] text-[#153f86] shadow-sm'
                                        : 'text-black border-transparent hover:text-[#153f86] hover:bg-slate-50'
                                    }`
                                    : currentRole === 'farmer'
                                        ? `gap-3.5 px-4 py-3 rounded-xl ${item.active
                                            ? 'bg-[#D2F8B0] border-[#C9E79A] text-[#2E760D] shadow-[0_12px_24px_rgba(0,0,0,0.04)] font-black'
                                            : 'text-[#172216] border-transparent hover:text-[#2E760D] hover:bg-[#F7F9F3]'
                                        }`
                                        : `gap-3.5 px-4 py-3 rounded-xl ${item.active
                                            ? 'bg-[#dce6f7] border-[#b3c8ee] text-[#153f86] shadow-sm'
                                            : 'text-[#172216] border-transparent hover:text-[#153f86] hover:bg-[#eef3fc]'
                                        }`
                                    }`}
                            >
                                <IconComponent
                                    size={currentRole === 'seller' || currentRole === 'farmer' ? 18 : 16}
                                    className={`${item.active
                                        ? (currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]')
                                        : (currentRole === 'seller'
                                            ? 'text-black group-hover:text-[#153f86] group-hover:scale-110'
                                            : (currentRole === 'farmer'
                                                ? 'text-[#172216] group-hover:text-[#2E760D]'
                                                : 'text-[#172216] group-hover:text-[#153f86]'))
                                        } transition-all`}
                                />
                                <span className={`tracking-tight ${currentRole === 'seller'
                                    ? `text-[13px] font-bold ${item.active ? 'font-extrabold text-[#153f86]' : 'text-black font-bold'}`
                                    : currentRole === 'farmer'
                                        ? `text-sm font-semibold ${item.active ? 'font-black text-[#2E760D]' : ''}`
                                        : `text-xs font-semibold ${item.active ? 'font-black text-[#153f86]' : ''}`
                                    }`}>
                                    {item.label}
                                </span>
                            </button>
                        );
                    })}
                </nav>

                <div className={`${currentRole === 'seller' ? 'px-6 py-3' : 'px-4 py-3'} mt-auto`}>
                    <RoleSwitcher />
                </div>

                <div className={`p-6 pt-3 border-t ${currentRole === 'seller'
                    ? 'border-slate-100'
                    : currentRole === 'farmer'
                        ? 'border-[#EEF2E7]'
                        : 'border-[#dce6f7]'
                    }`}>
                    <button
                        onClick={authLogout}
                        className={`flex items-center w-full transition-all duration-300 group ${currentRole === 'seller'
                            ? 'gap-3 px-5 py-2.5 text-black hover:text-red-500 hover:bg-red-50 rounded-xl'
                            : currentRole === 'farmer'
                                ? 'gap-3.5 px-4 py-3 text-[#8A8F83] hover:text-red-600 hover:bg-red-50 rounded-xl'
                                : 'gap-3.5 px-4 py-3 text-[#8A8F83] hover:text-red-600 hover:bg-red-50 rounded-xl'
                            }`}
                    >
                        <div className={`p-2 rounded-xl transition-colors ${currentRole === 'seller'
                            ? 'bg-slate-50 text-black group-hover:bg-red-100 group-hover:text-red-500'
                            : 'bg-[#F4F6EF] group-hover:bg-red-100'
                            }`}>
                            <LogOut size={18} />
                        </div>
                        <span className="text-xs font-bold">Sign Out</span>
                    </button>
                    {currentRole === 'farmer' && (
                        <div className="mt-3 pt-3 border-t border-slate-50 px-2 text-center">
                            <div className="inline-flex items-center gap-2 text-[#8A8F83]">
                                <div className="size-1.5 rounded-full bg-[#2E760D] animate-pulse" />
                                <span className="text-[9px] font-bold uppercase tracking-[0.28em] text-[#8A8F83]">System Live</span>
                            </div>
                        </div>
                    )}
                </div>
            </aside>

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
                {/* Header (Matching Design Layout) */}
                <header className={`px-6 md:px-12 backdrop-blur-xl border-b flex items-center justify-between sticky top-0 z-40 ${currentRole === 'seller'
                    ? 'h-24 bg-white/80 border-slate-100'
                    : 'h-20 bg-[#FBFCF8]/90 border-[#E8EDD9]'
                    }`}>
                    <button
                        className={`lg:hidden p-3 rounded-2xl ${currentRole === 'seller' ? 'text-slate-500 bg-slate-50' : 'text-[#6E7366] bg-[#F4F6EF]'}`}
                        onClick={() => setIsMobileMenuOpen(true)}
                    >
                        <Menu size={24} />
                    </button>

                    <div className="flex items-center gap-3 flex-1 max-w-xl">
                        <div className={`text-[10px] font-bold uppercase tracking-widest hidden md:block ${currentRole === 'seller' ? 'text-slate-400' : 'text-[#8A8F83] font-black tracking-[0.32em]'}`}>
                            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                        </div>
                    </div>

                    <div className={`flex items-center ${currentRole === 'seller' ? 'gap-6' : 'gap-4'}`}>
                        {currentRole === 'farmer' && (
                            <button
                                onClick={() => navigate('/farmer-dashboard?tab=wallet')}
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
                        )}
                        <WishlistBadge onClick={() => setShowWishlistOnly(true)} />
                        <NotificationBell />

                        {/* Profile Info Badge */}
                        <div className={`flex items-center gap-4 pl-4 border-l ${currentRole === 'seller' ? 'border-slate-50' : 'border-[#EEF1E6]'}`}>
                            {currentRole === 'farmer' || currentRole === 'seller' ? (
                                <div className="hidden sm:flex flex-col items-end">
                                    <p className="text-sm font-bold leading-none flex items-center gap-1.5 text-[#172216] font-black">
                                        {getHeaderDisplayName()}
                                        {profile?.id_verified && (
                                            <ShieldCheck size={14} className={currentRole === 'seller' ? "text-emerald-500" : "text-[#3D7A12]"} />
                                        )}
                                    </p>
                                    <div className="mt-1 flex items-center gap-2">
                                        <div className="px-2 py-0.5 bg-[#172216] text-white rounded-md text-[10px] font-black tracking-widest flex items-center gap-1 shadow-sm">
                                            <Award size={10} className={currentRole === 'seller' ? "text-emerald-400" : "text-[#DDF4B3]"} />
                                            SCORE: {profile?.credit_score?.score ?? 100}
                                        </div>
                                        <button
                                            onClick={() => setIsHistoryOpen(true)}
                                            className={`text-[10px] font-black text-[#8A8F83] transition-colors underline underline-offset-2 ${currentRole === 'seller'
                                                ? 'hover:text-[#153f86] decoration-slate-200'
                                                : 'hover:text-[#3D7A12] decoration-[#D8DFC8]'
                                                }`}
                                        >
                                            History
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="hidden sm:flex flex-col items-end">
                                    <p className={`text-sm font-bold leading-none ${currentRole === 'seller' ? 'text-slate-900' : 'text-[#172216] font-black'}`}>
                                        {getHeaderDisplayName()}
                                    </p>
                                    <span className={`text-[9px] font-bold uppercase tracking-[0.16em] mt-1.5 ${currentRole === 'seller' ? 'text-slate-400 font-black tracking-widest' : 'text-[#8A8F83] font-black'}`}>
                                        {getHeaderSubtext()}
                                    </span>
                                </div>
                            )}

                            <div className="relative">
                                {getHeaderAvatarStyle() ? (
                                    <div className={`size-12 rounded-2xl border-2 border-white bg-center bg-cover shadow-sm transition-all ${currentRole === 'seller' ? 'ring-4 ring-slate-50' : 'ring-4 ring-[#EEF1E6]'}`} style={getHeaderAvatarStyle()} />
                                ) : (
                                    <div className={`size-12 rounded-2xl flex items-center justify-center border-2 border-white shadow-sm uppercase font-black ${currentRole === 'seller'
                                        ? 'bg-slate-900 text-white ring-4 ring-slate-50'
                                        : currentRole === 'farmer'
                                            ? 'bg-[#D2F8B0] text-[#2E760D] ring-4 ring-[#EEF1E6]'
                                            : 'bg-[#dce6f7] text-[#153f86] ring-4 ring-[#EEF1E6]'
                                        }`}>
                                        {getHeaderDisplayName()[0]}
                                    </div>
                                )}
                                {(currentRole === 'farmer' || currentRole === 'seller') && profile?.id_verified && (
                                    <div className={`absolute bottom-0 right-0 rounded-full p-0.5 border-2 border-white shadow-lg z-10 ${currentRole === 'seller' ? 'bg-emerald-500 text-white' : 'bg-[#3D7A12] text-white'
                                        }`}>
                                        <Check size={8} strokeWidth={4} />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </header>

                {/* Mobile Search Row */}
                <div className="p-4 bg-white border-b border-[#E8EDD9] md:hidden">
                    <div className="relative w-full">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search crops, buyers, or locations..."
                            className={`w-full pl-12 pr-4 py-2.5 bg-[#F4F6EF]/60 border border-[#E8EDD9] rounded-2xl focus:outline-none focus:bg-white transition-all text-sm font-medium ${currentRole === 'farmer' ? 'focus:border-[#2E760D]' : 'focus:border-[#153f86]'
                                }`}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                {/* Main Scroll Container */}
                <main className="flex-1 overflow-y-auto p-6 md:p-10 space-y-10">



                    {/* Trending Top Crops Slider (Swiggy Style) */}
                    {topCrops && topCrops.length > 0 && (
                        <div className="mb-4">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
                                <div className="flex items-center gap-2">
                                    <Sparkles size={16} className={currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'} />
                                    <span className="text-sm font-black uppercase tracking-widest text-slate-800">
                                        🔥 Top Demand In {topCropsLocation || 'Your Region'}
                                    </span>
                                </div>
                                <div className="relative w-full md:w-72">
                                    <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none">
                                        {isPredictingCrop ? (
                                            <div className="size-4 border-2 border-slate-300 border-t-slate-600 rounded-full animate-spin" />
                                        ) : (
                                            <Search size={16} className="text-slate-400" />
                                        )}
                                    </div>
                                    <input
                                        type="text"
                                        placeholder="Crop not listed? Search here..."
                                        value={cropSearchInput}
                                        onChange={e => setCropSearchInput(e.target.value)}
                                        onKeyDown={async (e) => {
                                            if (e.key === 'Enter' && cropSearchInput.trim() && !isPredictingCrop) {
                                                setIsPredictingCrop(true);
                                                try {
                                                    const res = await intelligenceService.predictFuture(cropSearchInput.trim());
                                                    setSelectedCrop({
                                                        product_name: res.product_name || cropSearchInput.trim(),
                                                        trade_trend: res.trend || 'STABLE',
                                                        demand_level: res.reasoning ? "AI Analyzed" : "Moderate",
                                                        future_price_range_kg: res.predicted_future_price_range_kg || String(res.current_mandi_price_kg || 0),
                                                        sell_advice: res.reasoning || "Based on current market conditions."
                                                    });
                                                } catch (err) {
                                                    console.error(err);
                                                    alert("Could not fetch AI prediction. Please try again.");
                                                } finally {
                                                    setIsPredictingCrop(false);
                                                }
                                            }
                                        }}
                                        className={`w-full pl-10 pr-4 py-2 bg-white border rounded-xl text-xs font-bold text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all shadow-sm ${currentRole === 'farmer' ? 'border-[#E8EDD9] focus:ring-[#2E760D]/20 focus:border-[#2E760D]' : 'border-[#e8eef8] focus:ring-[#153f86]/20 focus:border-[#153f86]'}`}
                                    />
                                </div>
                            </div>
                            <div className="overflow-hidden pb-4 -mx-4 sm:-mx-8 relative" style={{ maskImage: 'linear-gradient(to right, transparent, black 5%, black 95%, transparent)', WebkitMaskImage: 'linear-gradient(to right, transparent, black 5%, black 95%, transparent)' }}>
                                <motion.div
                                    className="flex w-max"
                                    animate={{ x: ["0%", "-50%"] }}
                                    transition={{ ease: "linear", duration: Math.max(15, topCrops.length * 3), repeat: Infinity }}
                                >
                                    {/* First Set */}
                                    <div className="flex gap-4 pr-4">
                                        {topCrops.map((crop, i) => (
                                            <motion.div
                                                key={`set1-${i}`}
                                                whileHover={{ y: -4, scale: 1.02 }}
                                                onClick={() => setSelectedCrop(crop)}
                                                className="shrink-0 w-[240px] p-5 rounded-[1.5rem] flex flex-col justify-between cursor-pointer relative overflow-hidden group shadow-sm hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] transition-all border"
                                                style={{
                                                    background: `linear-gradient(135deg, ${currentRole === 'farmer' ? '#EFF8E0' : '#dce6f7'} 0%, white 100%)`,
                                                    borderColor: currentRole === 'farmer' ? '#D4EDAA' : '#b3c9ec'
                                                }}
                                            >
                                                <div className="absolute -right-4 -bottom-4 opacity-[0.04] pointer-events-none transform group-hover:scale-110 transition-transform">
                                                    <Sparkles size={100} />
                                                </div>
                                                <div className="flex items-start justify-between mb-4 relative z-10">
                                                    <div className={`size-8 bg-white/80 backdrop-blur rounded-xl flex items-center justify-center text-xs font-black shadow-sm ${currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'}`}>
                                                        #{i + 1}
                                                    </div>
                                                    <div className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider shadow-sm ${crop.demand_level === 'Very High' || crop.demand_level === 'High' ? 'bg-emerald-100 text-emerald-700' : crop.demand_level === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                                                        {crop.demand_level}
                                                    </div>
                                                </div>
                                                <div className="relative z-10">
                                                    <div className="text-lg font-black text-slate-800 leading-tight tracking-tight mb-1">{crop.product_name || crop.commodity || crop}</div>
                                                    {crop.future_price_range_kg ? (
                                                        <div className="text-[11px] font-bold text-slate-500 tracking-wide">Est. ₹{crop.future_price_range_kg}/kg</div>
                                                    ) : (
                                                        <div className="text-[11px] font-bold text-slate-500 tracking-wide">Select for details</div>
                                                    )}
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                    {/* Second Set (Duplicate for seamless loop) */}
                                    <div className="flex gap-4 pr-4">
                                        {topCrops.map((crop, i) => (
                                            <motion.div
                                                key={`set2-${i}`}
                                                whileHover={{ y: -4, scale: 1.02 }}
                                                onClick={() => setSelectedCrop(crop)}
                                                className="shrink-0 w-[240px] p-5 rounded-[1.5rem] flex flex-col justify-between cursor-pointer relative overflow-hidden group shadow-sm hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] transition-all border"
                                                style={{
                                                    background: `linear-gradient(135deg, ${currentRole === 'farmer' ? '#EFF8E0' : '#dce6f7'} 0%, white 100%)`,
                                                    borderColor: currentRole === 'farmer' ? '#D4EDAA' : '#b3c9ec'
                                                }}
                                            >
                                                <div className="absolute -right-4 -bottom-4 opacity-[0.04] pointer-events-none transform group-hover:scale-110 transition-transform">
                                                    <Sparkles size={100} />
                                                </div>
                                                <div className="flex items-start justify-between mb-4 relative z-10">
                                                    <div className={`size-8 bg-white/80 backdrop-blur rounded-xl flex items-center justify-center text-xs font-black shadow-sm ${currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'}`}>
                                                        #{i + 1}
                                                    </div>
                                                    <div className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider shadow-sm ${crop.demand_level === 'Very High' || crop.demand_level === 'High' ? 'bg-emerald-100 text-emerald-700' : crop.demand_level === 'Medium' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'}`}>
                                                        {crop.demand_level}
                                                    </div>
                                                </div>
                                                <div className="relative z-10">
                                                    <div className="text-lg font-black text-slate-800 leading-tight tracking-tight mb-1">{crop.product_name || crop.commodity || crop}</div>
                                                    {crop.future_price_range_kg ? (
                                                        <div className="text-[11px] font-bold text-slate-500 tracking-wide">Est. ₹{crop.future_price_range_kg}/kg</div>
                                                    ) : (
                                                        <div className="text-[11px] font-bold text-slate-500 tracking-wide">Select for details</div>
                                                    )}
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                </motion.div>
                            </div>
                        </div>
                    )}

                    {/* Banner Grid (Hero Card + 2 Right Cards) */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                        {/* Hero Card */}
                        <div className={`lg:col-span-2 border border-[#E8EDD9] rounded-[2rem] p-8 md:p-10 relative overflow-hidden flex flex-col justify-between min-h-[260px] group shadow-sm hover:shadow-md transition-shadow ${currentRole === 'farmer'
                            ? 'bg-gradient-to-br from-[#f4fbe9] to-[#dcf9bf]'
                            : 'bg-gradient-to-br from-[#e8eef8] to-[#dce6f7]'
                            }`}>
                            {/* Watermark field visual lines background */}
                            <div className="absolute inset-0 opacity-[0.03] pointer-events-none bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-stone-900 via-emerald-950 to-transparent" />

                            <div className="space-y-4 relative z-10 max-w-lg">
                                <div className="flex items-center gap-2">
                                    <div className={`size-2 rounded-full ${currentRole === 'farmer' ? 'bg-[#2E760D]' : 'bg-[#153f86]'}`} />
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'
                                        }`}>
                                        Hyper-Local Discovery
                                    </span>
                                </div>
                                <h2 className="text-3xl md:text-4xl font-extrabold text-[#172216] leading-tight font-serif tracking-tight">
                                    Find fresh harvests happening now in your district.
                                </h2>
                                <p className="text-xs text-[#555D50] leading-relaxed font-medium">
                                    Our smart algorithm connects you with farmers within a 50-mile radius.
                                </p>
                            </div>

                            <div className="mt-8 flex flex-col sm:flex-row sm:items-center gap-6 relative z-10">
                                <button
                                    onClick={() => handleNearMeToggle(!isNearMe)}
                                    className={`px-6 py-4 rounded-xl font-bold text-xs uppercase tracking-widest transition-all flex items-center gap-2 shadow-sm ${isNearMe
                                        ? 'bg-[#172216] hover:bg-black text-white'
                                        : currentRole === 'farmer'
                                            ? 'bg-[#2E760D] hover:bg-[#205309] text-white'
                                            : 'bg-[#0f2d63] hover:bg-[#0a1f47] text-white'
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
                                        className="flex items-center gap-3 bg-white/70 backdrop-blur-md px-4 py-2.5 rounded-xl border border-[#E8EDD9] shadow-inner flex-1 max-w-xs"
                                    >
                                        <div className="flex flex-col flex-1">
                                            <span className={`text-[8px] font-black uppercase tracking-wider ${currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'
                                                }`}>Range Radius</span>
                                            <span className="text-xs font-black text-slate-800">{radius} km</span>
                                        </div>
                                        <input
                                            type="range"
                                            min="5"
                                            max="300"
                                            step="5"
                                            value={radius}
                                            onChange={(e) => setRadius(parseInt(e.target.value))}
                                            className={`w-24 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer ${currentRole === 'farmer' ? 'accent-[#2E760D]' : 'accent-[#153f86]'
                                                }`}
                                        />
                                    </motion.div>
                                )}
                            </div>
                        </div>

                        {/* Right Sidebar Widgets Grid */}
                        <div className="flex flex-col gap-6">
                            {/* Market Price Spike Card */}
                            <div className={`rounded-[2rem] p-6 flex flex-col justify-between flex-1 relative overflow-hidden group shadow-md ${currentRole === 'farmer'
                                ? 'bg-gradient-to-br from-[#2E760D] to-[#1C4B08] shadow-[#2E760D]/10'
                                : 'bg-gradient-to-br from-[#153f86] to-[#0f2d63] shadow-[#153f86]/10'
                                }`}>
                                <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none transform translate-x-4 translate-y-4">
                                    <TrendingUp size={150} />
                                </div>
                                <div className="relative z-10">
                                    <span className={`text-[8px] font-black uppercase tracking-wider block ${currentRole === 'farmer' ? 'text-[#D2F8B0]' : 'text-[#bdd4f5]'
                                        }`}>
                                        Trending Top Crop
                                    </span>
                                    <h3 className="text-2xl font-black text-white mt-1 tracking-tight flex flex-col">
                                        {topCrops[0] ? topCrops[0].product_name : 'Wheat'}
                                        <span className={currentRole === 'farmer' ? 'text-[#D2F8B0] font-bold font-sans text-lg mt-1' : 'text-[#bdd4f5] font-bold font-sans text-lg mt-1'}>
                                            {topCrops[0]?.future_price_range_kg ? `Expected: ₹${topCrops[0].future_price_range_kg}/kg` : '+12.4%'}
                                        </span>
                                    </h3>
                                </div>
                                {/* Visual Bar Chart */}
                                <div className="flex gap-2.5 items-end h-10 mt-6 relative z-10">
                                    <div className="w-full h-[15%] bg-white/10 rounded-sm" />
                                    <div className="w-full h-[40%] bg-white/20 rounded-sm" />
                                    <div className="w-full h-[25%] bg-white/15 rounded-sm" />
                                    <div className="w-full h-[65%] bg-white/40 rounded-sm" />
                                    <div className={`w-full h-[95%] rounded-sm shadow-lg ${currentRole === 'farmer'
                                        ? 'bg-[#D2F8B0] shadow-[#D2F8B0]/20'
                                        : 'bg-[#bdd4f5] shadow-[#bdd4f5]/20'
                                        }`} />
                                </div>
                            </div>

                            {/* AI Insight Card */}
                            <div className="bg-white border border-[#E8EDD9] rounded-[2rem] p-6 shadow-sm flex flex-col justify-between flex-1 hover:shadow-md transition-shadow relative overflow-hidden">
                                <div className="absolute -right-4 -top-4 opacity-[0.03] pointer-events-none">
                                    <Sprout size={100} />
                                </div>
                                <div className="flex items-start justify-between relative z-10">
                                    <div className={`p-2.5 rounded-xl border ${currentRole === 'farmer'
                                        ? 'bg-[#EFF8E0] border-[#C9E79A] text-[#2E760D]'
                                        : 'bg-[#eaeffa] border-[#b3c8ee] text-[#153f86]'
                                        }`}>
                                        <TrendingUp size={20} />
                                    </div>
                                    <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider border shadow-sm flex items-center gap-1 ${topCrops[0]?.trade_trend === 'UP'
                                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                                        : topCrops[0]?.trade_trend === 'DOWN'
                                            ? 'bg-red-50 text-red-500 border-red-100'
                                            : 'bg-amber-50 text-amber-500 border-amber-100'
                                        }`}>
                                        {topCrops[0]?.trade_trend === 'UP' ? 'Bullish' : topCrops[0]?.trade_trend === 'DOWN' ? 'Bearish' : 'Stable'}
                                    </span>
                                </div>

                                <div className="mt-4 relative z-10">
                                    <h4 className="text-[10px] font-black uppercase tracking-widest text-[#8A8F83]">
                                        AI Market Insight
                                    </h4>
                                    <p className="text-sm font-bold text-[#172216] mt-1 leading-snug">
                                        {topCrops[0]?.product_name ? `${topCrops[0].product_name} is showing ${topCrops[0].demand_level?.toLowerCase()} demand.` : 'Loading intelligence...'}
                                    </p>
                                    <p className={`text-[11px] mt-2 font-black ${topCrops[0]?.sell_advice?.includes('Hold') ? 'text-amber-600' : 'text-[#3D7A12]'
                                        }`}>
                                        Suggestion: {topCrops[0]?.sell_advice || 'Monitoring market...'}
                                    </p>
                                </div>

                                <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between relative z-10">
                                    <button
                                        onClick={() => navigate(currentRole === 'seller' ? '/seller-dashboard?tab=crops' : (currentRole === 'farmer' ? '/farmer-dashboard?tab=crops' : '/buyer-dashboard?tab=intelligence'))}
                                        className={`text-[10px] font-black uppercase tracking-wider hover:underline flex items-center gap-1 ${currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'
                                            }`}
                                    >
                                        View Full Report
                                        <ArrowUpRight size={12} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Featured Listings Header */}
                    <div className="space-y-6 pt-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <h2 className="text-2xl font-black text-[#172216] font-sans tracking-tight">
                                {showWishlistOnly ? "My Wishlist" : "Featured Live Listings"}
                            </h2>

                            <div className="flex flex-wrap items-center gap-2.5 self-end sm:self-auto">
                                {/* Category Filter Dropdown */}
                                <div className="relative">
                                    <button
                                        onClick={() => {
                                            setIsCategoryDropdownOpen(!isCategoryDropdownOpen);
                                            setIsSortDropdownOpen(false);
                                        }}
                                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider border transition-all ${selectedCategory !== null
                                            ? (currentRole === 'farmer'
                                                ? 'bg-[#EFF8E0] border-[#D4EDAA] text-[#2E760D]'
                                                : 'bg-[#eaeffa] border-[#b3c8ee] text-[#153f86]')
                                            : 'bg-white border-[#E8EDD9] text-[#555D50] hover:bg-[#F4F6EF]'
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
                                            {/* Click outside backdrop */}
                                            <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setIsCategoryDropdownOpen(false)} />

                                            {/* Dropdown menu directly under the button */}
                                            <div className="absolute left-0 sm:left-auto sm:right-0 mt-1 w-52 bg-white border border-[#E8EDD9] rounded-xl shadow-xl z-50 p-2 flex flex-col gap-0.5 max-h-60 overflow-y-auto animate-in fade-in slide-in-from-top-1 duration-100">
                                                <button
                                                    onClick={() => {
                                                        handleCategorySelect(null);
                                                        setIsCategoryDropdownOpen(false);
                                                    }}
                                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${selectedCategory === null
                                                        ? (currentRole === 'farmer' ? 'bg-[#D2F8B0]/50 text-[#2E760D]' : 'bg-[#dce6f7]/50 text-[#153f86]')
                                                        : 'text-[#465145] hover:bg-[#F4F6EF]'
                                                        }`}
                                                >
                                                    All Categories
                                                </button>
                                                {categories.map(cat => (
                                                    <button
                                                        key={cat.id}
                                                        onClick={() => {
                                                            handleCategorySelect(cat.id);
                                                            setIsCategoryDropdownOpen(false);
                                                        }}
                                                        className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${selectedCategory === cat.id
                                                            ? (currentRole === 'farmer' ? 'bg-[#D2F8B0]/50 text-[#2E760D]' : 'bg-[#dce6f7]/50 text-[#153f86]')
                                                            : 'text-[#465145] hover:bg-[#F4F6EF]'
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
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-[#E8EDD9] text-[#555D50] hover:bg-[#F4F6EF] rounded-xl text-[10px] font-bold uppercase tracking-wider transition-all"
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
                                            {/* Click outside backdrop */}
                                            <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setIsSortDropdownOpen(false)} />

                                            {/* Dropdown menu directly under the button */}
                                            <div className="absolute right-0 mt-1 w-44 bg-white border border-[#E8EDD9] rounded-xl shadow-xl z-50 p-2 flex flex-col gap-0.5 animate-in fade-in slide-in-from-top-1 duration-100">
                                                <button
                                                    onClick={() => {
                                                        setSortBy('newest');
                                                        setIsSortDropdownOpen(false);
                                                    }}
                                                    className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${sortBy === 'newest'
                                                        ? (currentRole === 'farmer' ? 'bg-[#D2F8B0]/50 text-[#2E760D]' : 'bg-[#dce6f7]/50 text-[#153f86]')
                                                        : 'text-[#465145] hover:bg-[#F4F6EF]'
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
                                                        ? (currentRole === 'farmer' ? 'bg-[#D2F8B0]/50 text-[#2E760D]' : 'bg-[#dce6f7]/50 text-[#153f86]')
                                                        : 'text-[#465145] hover:bg-[#F4F6EF]'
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
                                                        ? (currentRole === 'farmer' ? 'bg-[#D2F8B0]/50 text-[#2E760D]' : 'bg-[#dce6f7]/50 text-[#153f86]')
                                                        : 'text-[#465145] hover:bg-[#F4F6EF]'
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
                                                            ? (currentRole === 'farmer' ? 'bg-[#D2F8B0]/50 text-[#2E760D]' : 'bg-[#dce6f7]/50 text-[#153f86]')
                                                            : 'text-[#465145] hover:bg-[#F4F6EF]'
                                                            }`}
                                                    >
                                                        Nearest Distance
                                                    </button>
                                                )}
                                            </div>
                                        </>
                                    )}
                                </div>

                                <div className="h-4 w-px bg-slate-200 mx-1 hidden sm:block" />

                                {showWishlistOnly ? (
                                    <button
                                        onClick={() => setShowWishlistOnly(false)}
                                        className={`text-xs font-black uppercase tracking-wider hover:underline flex items-center gap-1 decoration-2 underline-offset-4 whitespace-nowrap ${currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'
                                            }`}
                                    >
                                        ← Back to Browse
                                    </button>
                                ) : (
                                    <button
                                        onClick={() => {
                                            setSearchQuery('');
                                            handleCategorySelect(null);
                                        }}
                                        className={`text-xs font-black uppercase tracking-wider hover:underline flex items-center gap-1 decoration-2 underline-offset-4 whitespace-nowrap ${currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'
                                            }`}
                                    >
                                        View All
                                        <span className="font-sans font-bold">→</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Loading / Results Grid */}
                        {loading ? (
                            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-8">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className="h-96 bg-white border border-[#E8EDD9] rounded-3xl animate-pulse" />
                                ))}
                            </div>
                        ) : filteredListings.length === 0 ? (
                            showWishlistOnly ? (
                                <div className="text-center py-20 bg-white border border-[#E8EDD9] rounded-[2rem] p-8 max-w-md mx-auto">
                                    <div className="bg-[#F4F6EF] size-16 rounded-2xl flex items-center justify-center mx-auto mb-4 text-red-500">
                                        <Heart size={28} fill="currentColor" />
                                    </div>
                                    <h3 className="text-lg font-bold text-slate-800">Your Wishlist is Empty</h3>
                                    <p className="text-xs text-slate-400 font-medium mt-1 mb-6">
                                        Explore the marketplace and tap the heart icon on any product to save it here.
                                    </p>
                                    <button
                                        onClick={() => setShowWishlistOnly(false)}
                                        className={`px-6 py-3 text-white rounded-xl text-xs font-bold uppercase tracking-widest transition-colors shadow-md ${currentRole === 'farmer'
                                            ? 'bg-[#2E760D] hover:bg-[#205309] shadow-[#2E760D]/10'
                                            : 'bg-[#0f2d63] hover:bg-[#0a1f47] shadow-[#0f2d63]/10'
                                            }`}
                                    >
                                        Browse Products
                                    </button>
                                </div>
                            ) : (
                                <div className="text-center py-20 bg-white border border-[#E8EDD9] rounded-[2rem] p-8 max-w-md mx-auto">
                                    <div className="bg-[#F4F6EF] size-16 rounded-2xl flex items-center justify-center mx-auto mb-4 text-[#8A8F83]">
                                        <Package size={28} />
                                    </div>
                                    <h3 className="text-lg font-bold text-slate-800">No Listings Found</h3>
                                    <p className="text-xs text-slate-400 font-medium mt-1">
                                        We couldn't find any products matching your filters. Try selecting a different category or search keyword.
                                    </p>
                                </div>
                            )
                        ) : (
                            <div className="grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-8">
                                {filteredListings.map(item => (
                                    <ListingCard
                                        key={item.id}
                                        listing={item}
                                        refresh={fetchData}
                                        onMockClick={(mockItem) => {
                                            setSelectedMockItem(mockItem);
                                            setShowMockModal(true);
                                        }}
                                    />
                                ))}
                            </div>
                        )}
                    </div>
                </main>
            </div>

            {/* Mobile Sliding Sidebar Menu */}
            <AnimatePresence>
                {isMobileMenuOpen && (
                    <div className="fixed inset-0 z-[100] lg:hidden">
                        <motion.div
                            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                            onClick={() => setIsMobileMenuOpen(false)}
                        />
                        <motion.div
                            className="absolute left-0 top-0 bottom-0 w-[80vw] max-w-[310px] bg-[#FBFCF8] shadow-2xl flex flex-col z-10 overflow-hidden"
                            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }}
                            transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                        >
                            {/* Fixed Header */}
                            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 shrink-0 bg-[#FBFCF8]">
                                {currentRole === 'seller' ? (
                                    <div
                                        onClick={() => {
                                            setIsMobileMenuOpen(false);
                                            navigate('/');
                                        }}
                                        className="flex items-center gap-3 cursor-pointer"
                                    >
                                        <img
                                            src="/vaman-favicon1.png"
                                            alt="Vaman Logo"
                                            className="size-11 rounded-full object-contain border border-slate-100 shadow-sm"
                                        />
                                        <div>
                                            <span className="font-bold text-slate-900 text-base tracking-tight block leading-none">VAMAN</span>
                                            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-[0.2em] mt-1 block">Seller Command</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex items-center gap-4">
                                        <div className={`p-2.5 rounded-2xl ${currentRole === 'farmer'
                                            ? 'bg-[#2E760D] shadow-[0_12px_30px_rgba(46,118,13,0.22)]'
                                            : 'bg-[#153f86] shadow-[0_12px_30px_rgba(21,63,134,0.22)]'
                                            }`}>
                                            {getRoleSidebarIcon(currentRole)}
                                        </div>
                                        <span className="text-lg font-bold text-[#172216] font-sans">
                                            VAMAN
                                        </span>
                                    </div>
                                )}
                                <button onClick={() => setIsMobileMenuOpen(false)} className="p-2 text-slate-400 bg-slate-50 rounded-xl">
                                    <X size={20} />
                                </button>
                            </div>

                            {/* Scrollable container for nav items and footer */}
                            <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col justify-between min-h-0">
                                <div className="px-3 py-4">
                                    <nav className="space-y-1">
                                        {navItems.map(item => (
                                            <button
                                                key={item.id}
                                                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-bold transition-all ${item.active
                                                    ? (currentRole === 'farmer'
                                                        ? 'bg-[#D2F8B0] text-[#2E760D] shadow-sm font-black'
                                                        : 'bg-[#dce6f7] text-[#153f86] shadow-sm')
                                                    : (currentRole === 'seller'
                                                        ? 'text-[#172216] hover:text-[#153f86] hover:bg-[#F4F6EF]/60'
                                                        : currentRole === 'farmer'
                                                            ? 'text-[#172216] hover:bg-[#F7F9F3] hover:text-[#2E760D]'
                                                            : 'text-[#172216] hover:bg-[#eef3fc]')
                                                    }`}
                                                onClick={() => {
                                                    setIsMobileMenuOpen(false);
                                                    if (!item.active) navigate(item.path);
                                                }}
                                            >
                                                <item.icon size={18} className={
                                                    item.active
                                                        ? (currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]')
                                                        : (currentRole === 'seller'
                                                            ? 'text-black'
                                                            : (currentRole === 'farmer' ? 'text-[#172216] group-hover:text-[#2E760D]' : 'text-[#172216]'))
                                                } />
                                                <span className={`tracking-tight ${item.active
                                                    ? (currentRole === 'seller' ? 'text-[#153f86] font-extrabold' : currentRole === 'farmer' ? 'text-[#2E760D] font-black' : 'text-[#153f86] font-extrabold')
                                                    : ''
                                                    }`}>{item.label}</span>
                                            </button>
                                        ))}
                                    </nav>
                                </div>

                                <div className="px-5 py-4 border-t border-slate-100 space-y-3 mt-auto bg-[#FBFCF8]">
                                    <div className="px-1">
                                        <RoleSwitcher />
                                    </div>
                                    <button
                                        onClick={() => {
                                            setIsMobileMenuOpen(false);
                                            authLogout();
                                        }}
                                        className="w-full flex items-center justify-center gap-3 py-3 bg-red-50 text-red-600 rounded-xl text-sm font-bold hover:bg-red-100 transition-colors"
                                    >
                                        <LogOut size={16} /> Log Out
                                    </button>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Mock Listing Demo Modal */}
            <AnimatePresence>
                {showMockModal && selectedMockItem && (
                    <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-[#172216]/50 backdrop-blur-md"
                            onClick={() => {
                                setShowMockModal(false);
                                setSelectedMockItem(null);
                            }}
                        />
                        <motion.div
                            initial={{ opacity: 0, scale: 0.9, y: 20 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.9, y: 20 }}
                            transition={{ type: 'spring', damping: 25, stiffness: 350 }}
                            className="bg-[#FBFCF8] border border-[#E8EDD9] rounded-[2.5rem] p-8 max-w-lg w-full relative z-10 shadow-2xl flex flex-col gap-6"
                        >
                            <button
                                onClick={() => {
                                    setShowMockModal(false);
                                    setSelectedMockItem(null);
                                }}
                                className="absolute top-6 right-6 p-2 text-[#6E7366] hover:text-[#172216] bg-[#F4F6EF] hover:bg-[#dce6f7] rounded-full transition-all"
                            >
                                <X size={18} />
                            </button>

                            <div className="flex items-center gap-4">
                                <div className="bg-[#dce6f7] p-3 rounded-2xl text-[#153f86]">
                                    <Sprout size={28} />
                                </div>
                                <div>
                                    <span className="text-[10px] font-black text-[#153f86] uppercase tracking-[0.25em] block">
                                        Grower Demo Card
                                    </span>
                                    <h3 className="text-2xl font-black text-[#172216] font-sans tracking-tight">
                                        {selectedMockItem.title}
                                    </h3>
                                </div>
                            </div>

                            <div className="border-t border-b border-[#E8EDD9] py-4 my-2 space-y-3">
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-[#6E7366] font-semibold">Farming Practice</span>
                                    <span className="font-bold text-[#172216]">{selectedMockItem.farming_type}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-[#6E7366] font-semibold">Premium Price</span>
                                    <span className="font-black text-slate-900">₹{selectedMockItem.base_price} / {selectedMockItem.unit.toUpperCase()}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-[#6E7366] font-semibold">Location</span>
                                    <span className="font-bold text-[#172216]">{selectedMockItem.pickup_village}, {selectedMockItem.pickup_district}</span>
                                </div>
                                <div className="flex justify-between items-center text-sm">
                                    <span className="text-[#6E7366] font-semibold">Seller Trust Rating</span>
                                    <span className="font-bold text-[#153f86]">{selectedMockItem.seller.credit_score.score}% Score</span>
                                </div>
                            </div>

                            <p className="text-xs text-[#555D50] leading-relaxed font-medium">
                                This featured listing is a mockup showcasing our marketplace design guidelines. For real items in the database, clicking will take you directly to their interactive bidding/negotiation screen.
                            </p>

                            <button
                                onClick={() => {
                                    setShowMockModal(false);
                                    setSelectedMockItem(null);
                                }}
                                className="w-full bg-[#0f2d63] hover:bg-[#0a1f47] text-white py-4 rounded-2xl font-bold text-xs uppercase tracking-widest transition-colors shadow-md shadow-[#0f2d63]/10"
                            >
                                Back
                            </button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            {/* Selected Crop Modal */}
            <AnimatePresence>
                {selectedCrop && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                            onClick={() => setSelectedCrop(null)}
                        />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="bg-white rounded-[2rem] p-8 max-w-md w-full relative z-10 shadow-2xl border border-slate-100 overflow-hidden"
                        >
                            <div className="absolute top-0 right-0 p-6">
                                <button onClick={() => setSelectedCrop(null)} className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-600 rounded-full transition-colors">
                                    <ChevronDown size={20} />
                                </button>
                            </div>

                            <div className="flex items-center gap-4 mb-6">
                                <div className={`size-14 rounded-2xl flex items-center justify-center shadow-inner ${currentRole === 'farmer' ? 'bg-[#EFF8E0]' : 'bg-[#dce6f7]'}`}>
                                    <Sparkles size={24} className={currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'} />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-slate-900 tracking-tight leading-none">{selectedCrop.product_name}</h3>
                                    <div className="flex items-center gap-2 mt-2">
                                        <span className={`text-[10px] font-black uppercase tracking-widest inline-block px-2 py-0.5 rounded-full ${selectedCrop.trade_trend === 'UP' ? 'bg-emerald-100 text-emerald-700' : selectedCrop.trade_trend === 'DOWN' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'}`}>
                                            {selectedCrop.trade_trend === 'UP' ? 'Bullish Trend' : selectedCrop.trade_trend === 'DOWN' ? 'Bearish Trend' : 'Stable Trend'}
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1 uppercase tracking-widest">
                                            <MapPin size={12} /> {topCropsLocation || 'Your Region'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3 mb-8">
                                <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex justify-between items-center">
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Demand Level</span>
                                    <span className="text-sm font-black text-slate-900">{selectedCrop.demand_level}</span>
                                </div>
                                <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex justify-between items-center">
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Est. Future Range</span>
                                    <span className="text-sm font-black text-slate-900">₹{selectedCrop.future_price_range_kg}/kg</span>
                                </div>
                                {currentRole !== 'buyer' && (
                                    <div className={`p-4 rounded-2xl flex flex-col gap-1 border ${currentRole === 'farmer' ? 'bg-[#EFF8E0] border-[#D4EDAA]' : 'bg-[#dce6f7] border-[#b3c9ec]'}`}>
                                        <span className={`text-[10px] font-black uppercase tracking-widest ${currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'}`}>AI Action Plan</span>
                                        <span className="text-sm font-black text-slate-900">{selectedCrop.sell_advice}</span>
                                    </div>
                                )}
                            </div>

                            <button onClick={() => setSelectedCrop(null)} className={`w-full py-4 rounded-xl text-white text-xs font-black uppercase tracking-widest shadow-md transition-transform hover:scale-[1.02] ${currentRole === 'farmer' ? 'bg-[#2E760D]' : 'bg-[#153f86]'}`}>
                                Close Intelligence
                            </button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>

            <TrustScoreHistory isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} />
        </div>
    );
};

const ListingCard = ({ listing, refresh, onMockClick }) => {
    const navigate = useNavigate();
    const { user, role: currentRole } = useAuth();
    const [wishlistLoading, setWishlistLoading] = useState(false);
    const [isWishlisted, setIsWishlisted] = useState(() => {
        const saved = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
        return saved.includes(listing.id) || listing.is_wishlisted;
    });

    const toggleWishlist = async (e) => {
        e.stopPropagation();
        const nextStatus = !isWishlisted;
        if (listing.is_mock) {
            setIsWishlisted(nextStatus);
            updateLocalWishlist(listing.id, nextStatus);
            return;
        }
        setWishlistLoading(true);
        try {
            const res = await marketService.toggleWishlist(listing.id);
            const isAdded = res.is_wishlisted !== undefined ? res.is_wishlisted : (res.status === 'added');
            setIsWishlisted(isAdded);
            updateLocalWishlist(listing.id, isAdded);
        } catch (err) {
            console.error('Failed to toggle wishlist:', err);
        } finally {
            setWishlistLoading(false);
        }
    };

    // Determine badge text
    const badgeText = listing.price_type === 'AUCTION'
        ? 'Live Auction'
        : (listing.quantity > 0 ? 'In Stock' : 'Out of Stock');

    // Get farming badge label
    const fType = listing.farming_type || listing.seller?.farming_type || 'Organic';
    const farmingLabel = fType === 'Chemical / Conventional' ? 'Conventional' : fType;

    // Trust percent
    const trustScore = listing.seller?.credit_score?.score || 95;

    return (
        <motion.div
            whileHover={{ y: -6 }}
            onClick={() => {
                if (listing.id === 'mock-1') {
                    navigate('/marketplace/tomato');
                } else if (listing.is_mock) {
                    navigate(`/marketplace/mock/${listing.id}`);
                } else {
                    navigate(`/marketplace/${listing.id}`);
                }
            }}
            className="bg-white rounded-2xl sm:rounded-3xl overflow-hidden border border-[#E8EDD9] shadow-sm hover:shadow-xl hover:shadow-primary/5 transition-all flex flex-col group cursor-pointer"
        >
            <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                <img
                    src={listing.images?.length > 0 ? getMediaUrl(listing.images[0]) : 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?q=80&w=2045&auto=format&fit=crop'}
                    alt={listing.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute top-2 right-2 sm:top-4 sm:right-4">
                    <span className="px-2 py-1 sm:px-4 sm:py-1.5 bg-white text-[#172216] text-[8px] sm:text-[10px] font-black rounded-full shadow-md uppercase tracking-wider">
                        {badgeText}
                    </span>
                </div>
            </div>

            <div className="p-3.5 sm:p-6 flex-1 flex flex-col justify-between">
                <div>
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-1.5 sm:gap-4 mb-2">
                        <h3 className="text-sm sm:text-xl font-bold text-[#172216] leading-tight font-sans tracking-tight line-clamp-2">
                            {listing.product?.name || listing.custom_product_name || 'Agri Product'}
                        </h3>
                        <div className="text-left sm:text-right shrink-0">
                            <span className="text-base sm:text-lg font-black text-slate-900 block leading-none">
                                ₹{Number(listing.base_price).toLocaleString()}
                            </span>
                            <span className="text-[8px] sm:text-[9px] font-bold text-[#8A8F83] uppercase tracking-widest block mt-0.5 sm:mt-1">
                                PER {listing.unit?.toUpperCase() || 'KG'}
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-1.5 text-[10px] sm:text-xs text-slate-500 mb-3 sm:mb-4">
                        <MapPin size={11} className="text-slate-400 shrink-0" />
                        <span className="truncate">
                            {listing.pickup_village ? `${listing.pickup_village}, ` : ''}
                            {listing.pickup_district || listing.district || listing.seller?.district || 'Unknown Location'}
                        </span>
                    </div>

                    <div className="flex flex-wrap gap-1 sm:gap-2 mb-4 sm:mb-6">
                        {/* Trust badge */}
                        <div className={`flex items-center gap-0.5 sm:gap-1 border text-[8px] sm:text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-md sm:rounded-lg ${currentRole === 'farmer'
                            ? 'bg-[#EFF8E0] border-[#C9E79A] text-[#2E760D]'
                            : 'bg-blue-50 border-blue-100 text-[#153f86]'
                            }`}>
                            <Check size={8} strokeWidth={3} className={currentRole === 'farmer' ? 'text-[#2E760D]' : 'text-[#153f86]'} />
                            {trustScore}% Trust
                        </div>
                        {/* Farming badge */}
                        <div className="flex items-center gap-0.5 sm:gap-1 bg-[#F4F6EF] border border-[#E8EDD9] text-[#555D50] text-[8px] sm:text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-md sm:rounded-lg">
                            <Tag size={8} className="text-slate-400" />
                            {farmingLabel}
                        </div>
                        {/* Quantity badge */}
                        <div className="flex items-center gap-0.5 sm:gap-1 bg-[#F4F6EF] border border-[#E8EDD9] text-[#555D50] text-[8px] sm:text-[9px] font-black uppercase tracking-widest px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-md sm:rounded-lg">
                            <Package size={8} className="text-slate-400" />
                            <span className="truncate">{listing.quantity} {listing.unit || 'KG'} left</span>
                        </div>
                    </div>
                </div>

                <div className="flex gap-2 sm:gap-3 items-center">
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            if (listing.id === 'mock-1') {
                                navigate('/marketplace/tomato');
                            } else if (listing.is_mock) {
                                navigate(`/marketplace/mock/${listing.id}`);
                            } else {
                                navigate(`/marketplace/${listing.id}`);
                            }
                        }}
                        className={`flex-1 text-white py-2.5 sm:py-3.5 px-3 sm:px-6 rounded-xl sm:rounded-2xl font-bold text-[10px] sm:text-xs uppercase tracking-widest transition-colors text-center shadow-md ${currentRole === 'farmer'
                            ? 'bg-[#2E760D] hover:bg-[#205309] shadow-[#2E760D]/10'
                            : 'bg-[#0f2d63] hover:bg-[#0a1f47] shadow-[#0f2d63]/10'
                            }`}
                    >
                        Buy Now
                    </button>
                    <button
                        onClick={toggleWishlist}
                        disabled={wishlistLoading}
                        className={`p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border border-slate-200 transition-colors flex items-center justify-center ${isWishlisted
                            ? 'bg-red-50 text-red-500 border-red-100'
                            : 'bg-white text-slate-400 hover:text-red-500 hover:bg-slate-50'
                            }`}
                    >
                        <Heart size={14} fill={isWishlisted ? "currentColor" : "none"} className={wishlistLoading ? 'animate-pulse' : ''} />
                    </button>
                </div>
            </div>
        </motion.div>
    );
};

export default Marketplace;


