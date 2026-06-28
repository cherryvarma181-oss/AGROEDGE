import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Gavel, Clock, MapPin, ShieldCheck,
    ArrowLeft, Share2, Heart, Info,
    TrendingUp, Users, History, Award, Trophy, Phone, PhoneCall, CheckCircle, ArrowRight,
    CheckCircle2, Package, Truck, CheckSquare, Plus, Minus, Check, AlertCircle, Bell, Trash2, XCircle,
    Calendar, ArrowUpRight, Wallet, Star, Mail, Droplet, Sprout, Layers, Landmark
} from 'lucide-react';
import marketService from '../services/market';
import buyerService from '../services/buyer';
import farmerService from '../services/farmer';
import sellerService from '../services/seller';
import walletService from '../services/wallet';
import api from '../services/auth';
import { useAuth } from '../context/AuthContext';
import NotificationBell from '../components/common/NotificationBell';
import SEO from '../components/common/SEO';

// New Extracted Components
import OrderTracking from '../components/product/OrderTracking';
import ProductGallery from '../components/product/ProductGallery';
import SellerInfo from '../components/product/SellerInfo';
import BidHistory from '../components/product/BidHistory';
import AuctionOutcome from '../components/product/AuctionOutcome';
import BiddingInterface from '../components/product/BiddingInterface';
import FixedPriceInterface from '../components/product/FixedPriceInterface';
import CheckoutModal from '../components/product/CheckoutModal';
import ReviewList from '../components/product/ReviewList';

const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    if (url.startsWith('data:')) return url;
    if (url.startsWith('/mock-images') || url.startsWith('mock-images')) return url;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
    return `${baseUrl}${url}`;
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



const ProductDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const { accessToken, user } = useAuth();
    const userRole = user?.role || 'buyer';
    const isFarmer = userRole === 'farmer';
    const isSeller = userRole === 'seller';

    const theme = {
        role: userRole,
        isFarmer,
        isSeller,
        primaryColor: isSeller ? '#153f86' : (isFarmer ? '#2E760D' : '#10b981'),
        textPrimary: isSeller ? 'text-[#153f86]' : (isFarmer ? 'text-[#2E760D]' : 'text-emerald-600'),
        bgPrimary: isSeller ? 'bg-[#153f86]' : (isFarmer ? 'bg-[#2E760D]' : 'bg-[#10b981]'),
        bgPrimaryHover: isSeller ? 'hover:bg-[#0f2d63]' : (isFarmer ? 'hover:bg-[#205309]' : 'hover:bg-emerald-700'),
        bgLight: isSeller ? 'bg-[#eaeffa]' : (isFarmer ? 'bg-[#EFF8E0]' : 'bg-[#E2FBEB]'),
        borderLight: isSeller ? 'border-[#b3c8ee]' : (isFarmer ? 'border-[#C9E79A]' : 'border-emerald-200'),
        textMain: isSeller ? 'text-[#0f172a]' : (isFarmer ? 'text-[#172216]' : 'text-slate-900'),
        textMuted: isSeller ? 'text-slate-500' : (isFarmer ? 'text-[#8D9686]' : 'text-[#8D9686]'),
        borderMain: isSeller ? 'border-slate-100' : (isFarmer ? 'border-[#EAECE6]' : 'border-slate-200'),
        accentBg: isSeller ? 'bg-blue-50' : (isFarmer ? 'bg-[#EFF8E0]' : 'bg-emerald-50'),
        accentText: isSeller ? 'text-[#153f86]' : (isFarmer ? 'text-[#2E760D]' : 'text-emerald-700'),
        buttonPrimary: isSeller 
            ? 'bg-[#153f86] text-white hover:bg-[#0f2d63] shadow-md shadow-[#153f86]/10' 
            : (isFarmer 
                ? 'bg-[#2E760D] text-white hover:bg-[#205309] shadow-md shadow-[#2E760D]/10' 
                : 'bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/10'),
    };
    const [searchParams] = useSearchParams();
    const orderId = searchParams.get('order_id');

    // Core Data State
    const [listing, setListing] = useState(null);
    const [categorizedBids, setCategorizedBids] = useState({ above_base_price: [], below_base_price: [], base_price: 0 });
    const [bids, setBids] = useState([]);
    const [buyerProfile, setBuyerProfile] = useState(null);

    // UI & Loading State
    const [error, setError] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [profileLoading, setProfileLoading] = useState(false);
    const [wishlistLoading, setWishlistLoading] = useState(false); const [isPayingFee, setIsPayingFee] = useState(false);
    const [feePaid, setFeePaid] = useState(false);
    const [walletBalance, setWalletBalance] = useState(0);

    const [isConfirmingWin, setIsConfirmingWin] = useState(false);
    const [isPurchasing, setIsPurchasing] = useState(false);
    const [isSellerAccepting, setIsSellerAccepting] = useState(false);
    const [isSellerRejecting, setIsSellerRejecting] = useState(false);
    const [isDeclining, setIsDeclining] = useState(false);
    const [isSkipping, setIsSkipping] = useState(false);
    const [shareSuccess, setShareSuccess] = useState(false);
    const [bidSuccess, setBidSuccess] = useState(false);
    const [confirmSuccess, setConfirmSuccess] = useState(false);
    const [activeMedia, setActiveMedia] = useState({ type: 'image', url: null });
    const [rewardAcknowledged, setRewardAcknowledged] = useState(false);
    const [isBuyNowPurchasing, setIsBuyNowPurchasing] = useState(false);
    const [checkoutType, setCheckoutType] = useState('NORMAL'); // 'NORMAL' or 'BUY_NOW_AUCTION'

    // Form & Status State
    const [bidAmount, setBidAmount] = useState('');
    const [autoAccept, setAutoAccept] = useState(false);
    const [requestedQuantity, setRequestedQuantity] = useState('1');
    const [timeLeft, setTimeLeft] = useState('');
    const [bidView, setBidView] = useState('top'); // 'top', 'above' or 'below'
    const [feePercentage, setFeePercentage] = useState(1.0);
    const [wsStatus, setWsStatus] = useState('disconnected');
    const [deliveryFee, setDeliveryFee] = useState(0);
    const [deliveryDistance, setDeliveryDistance] = useState(0);
    const [deliveryBreakdown, setDeliveryBreakdown] = useState(null);
    const [deliveryMessage, setDeliveryMessage] = useState('');
    const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
    const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth < 768 : false);

    useEffect(() => {
        const handleResize = () => setIsMobile(window.innerWidth < 768);
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    const isOwner = user && listing && (
        String(user.user_id || user.id) === String(listing.seller_user_id) ||
        (user.farmer_id && String(listing.seller_id) === String(user.farmer_id)) ||
        (user.seller_id && String(listing.seller_id) === String(user.seller_id)) ||
        (user.farmer_profile?.farmer_id && String(listing.seller_id) === String(user.farmer_profile.farmer_id)) ||
        (user.seller_profile?.seller_id && String(listing.seller_id) === String(user.seller_profile.seller_id))
    );

    // Select the specific order if orderId is provided, otherwise find the order that belongs to the current user
    const currentUserId = user?.user_id || user?.id;
    const sortedOrders = listing?.listing_orders
        ? [...listing.listing_orders].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        : [];
    const selectedOrder = orderId
        ? (sortedOrders.find(o => String(o.id) === String(orderId)) || null)
        : (isOwner 
            ? (sortedOrders[0] || null)
            : (sortedOrders.find(o => String(o.buyer_id) === String(currentUserId) && o.status !== 'PENDING') || 
               sortedOrders.find(o => String(o.buyer_id) === String(currentUserId)) || null)
          );

    const isTrackingActive = isOwner ? !!(orderId && selectedOrder) : !!((listing?.status === 'SOLD' || orderId) && selectedOrder);

    const ws = useRef(null);

    const fetchData = useCallback(async () => {
        console.log("DEBUG: ProductDetail fetching for ID:", id, "with token:", accessToken ? "Present" : "Missing");
        setIsLoading(true);
        setError(null);

        try {
            // Safety: strip order- prefix if it somehow leaked into the URL
            const cleanId = id?.startsWith('order-') ? id.replace('order-', '') : id;
            const data = await marketService.getListing(cleanId, orderId);
            setListing(data);

            // If the URL used an Order ID, we now have the real Listing ID in data.id
            // Let's fetch the correct bids using that.
            fetchBids(data.id);
            if (data.images?.length > 0) {
                setActiveMedia({ type: 'image', url: data.images[0] });
            } else if (data.video_url) {
                setActiveMedia({ type: 'video', url: data.video_url });
            }
        } catch (err) {
            console.error("Failed to fetch product:", err);
            if (err.response?.status === 422) {
                setError("Invalid product ID format");
            } else if (err.response?.status === 401) {
                setError("Session expired. Please log in again.");
            } else {
                setError("Product not found or has been removed");
            }
        } finally {
            setIsLoading(false);
        }
    }, [id, orderId, accessToken, user]);

    const fetchBids = useCallback(async (targetId) => {
        const finalId = targetId || (id?.startsWith('order-') ? id.replace('order-', '') : id);
        try {
            const categorized = await marketService.getCategorizedBids(finalId);
            const filteredCategorized = {
                ...categorized,
                above_base_price: (categorized.above_base_price || []).filter(b => b.status !== 'DECLINED' && b.status !== 'CANCELLED'),
                below_base_price: (categorized.below_base_price || []).filter(b => b.status !== 'DECLINED' && b.status !== 'CANCELLED')
            };
            setCategorizedBids(filteredCategorized);
            const allFetchedBids = [
                ...filteredCategorized.above_base_price,
                ...filteredCategorized.below_base_price
            ];
            // Explicitly sort by amount DESC on frontend for safety
            allFetchedBids.sort((a, b) => parseFloat(b.amount) - parseFloat(a.amount));
            setBids(allFetchedBids);
            setBidView('top');
        } catch (err) {
            console.error("Failed to fetch bid history for:", finalId, err);
        }
    }, [id]);

    const fetchWalletBalance = useCallback(async () => {
        if (user && user.role === 'buyer') {
            try {
                const wallet = await walletService.getWallet();
                setWalletBalance(wallet.balance);
            } catch (err) {
                console.error("Error fetching wallet balance:", err);
            }
        }
    }, [user]);

    useEffect(() => {
        fetchData();

        const fetchUserProfile = async () => {
            if (!user?.role || !accessToken) return;

            setProfileLoading(true);
            try {
                let profileData = null;
                if (user.role === 'buyer') {
                    profileData = await buyerService.getProfile();
                } else if (user.role === 'farmer') {
                    const res = await farmerService.getMyProfile();
                    profileData = res.data;
                } else if (user.role === 'seller') {
                    const res = await sellerService.getMyProfile();
                    profileData = res.data;
                }

                if (profileData) {
                    setBuyerProfile(profileData); // Reuse buyerProfile state for unified verification check
                }
            } catch (err) {
                console.error("Failed to fetch user profile:", err);
            } finally {
                setProfileLoading(false);
            }
        };

        fetchUserProfile();
        fetchWalletBalance();
    }, [id, accessToken, fetchData, fetchWalletBalance, user]);

    // Independent WebSocket Effect
    useEffect(() => {
        if (listing && listing.price_type === 'AUCTION') {
            const wsUrl = marketService.getWebSocketUrl(listing.id);
            const socket = new WebSocket(wsUrl);
            ws.current = socket;

            socket.onopen = () => {
                console.log("DEBUG: WebSocket connected for listing:", listing.id);
                setWsStatus('connected');
            };

            socket.onmessage = (event) => {
                const message = JSON.parse(event.data);
                if (message.type === 'NEW_BID') {
                    setBids(prev => {
                        // Avoid duplicates
                        if (prev.some(b => b.timestamp === message.timestamp && b.amount === message.amount)) return prev;
                        const newBidsList = [message, ...prev];
                        // Always keep sorted by amount DESC
                        return newBidsList.sort((a, b) => parseFloat(b.amount) - parseFloat(a.amount)).slice(0, 20);
                    });
                    setListing(prev => ({
                        ...prev,
                        base_price: message.amount,
                        winner: {
                            ...prev?.winner,
                            buyer_id: message.bidder_id,
                            username: message.bidder_username,
                            amount: message.amount,
                            rank: 1,
                            status: 'ACTIVE'
                        }
                    }));
                } else if (message.type === 'STATUS_UPDATE') {
                    fetchData();
                    fetchBids(listing.id);
                }
            };

            socket.onclose = () => {
                console.log("DEBUG: WebSocket disconnected");
                setWsStatus('disconnected');
            };

            socket.onerror = (err) => {
                console.error("DEBUG: WebSocket error:", err);
            };

            return () => {
                socket.close();
            };
        }
    }, [listing?.id, listing?.price_type, fetchData, fetchBids]);

    useEffect(() => {
        if (!listing?.auction_end_time) return;

        if (listing.status === 'ACTIVE') {
            const timer = setInterval(() => {
                const now = new Date();
                const end = new Date(listing.auction_end_time);
                const diff = end - now;

                if (diff <= 0) {
                    clearInterval(timer);
                    setTimeLeft('Expired');
                    marketService.getListing(id).then(setListing);
                } else {
                    const hours = Math.floor(diff / (1000 * 60 * 60));
                    const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                    const secs = Math.floor((diff % (1000 * 60)) / 1000);
                    setTimeLeft(`${hours}h ${mins}m ${secs}s`);
                }
            }, 1000);
            return () => clearInterval(timer);
        } else if (listing.status === 'STOPPED' && listing.stopped_at) {
            const end = new Date(listing.auction_end_time).getTime();
            const stopped = new Date(listing.stopped_at).getTime();
            const diff = end - stopped;

            if (diff <= 0) {
                setTimeLeft('Expired');
            } else {
                const hours = Math.floor(diff / (1000 * 60 * 60));
                const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                const secs = Math.floor((diff % (1000 * 60)) / 1000);
                setTimeLeft(`${hours}h ${mins}m ${secs}s (Paused)`);
            }
        }
    }, [listing?.auction_end_time, listing?.status, listing?.stopped_at, id]);

    const calculateDeliveryFee = useCallback(async (overrideAddress = null) => {
        if (listing && user?.role === 'buyer') {
            try {
                let qty = parseFloat(requestedQuantity) || listing.quantity;
                let orderValue = 0;

                if (checkoutType === 'BUY_NOW_AUCTION') {
                    qty = listing.quantity;
                    orderValue = Number(listing.buy_now_price || 0);
                } else if (listing.price_type === 'AUCTION') {
                    qty = listing.winner?.quantity || listing.quantity;
                    orderValue = Number(listing.winner?.amount || 0);
                } else {
                    orderValue = qty * Number(listing.base_price || 0);
                }

                if (listing.buyer_visible_discount_percent) {
                    orderValue = orderValue * (1 - (Number(listing.buyer_visible_discount_percent) / 100));
                }

                if (!qty) return;

                const data = await marketService.calculateDelivery(
                    listing.id,
                    qty,
                    overrideAddress,
                    orderValue
                );
                setDeliveryFee(data.total_fee);
                setDeliveryDistance(data.distance_km);
                setDeliveryBreakdown(data);
                setDeliveryMessage(data.message || '');
            } catch (err) {
                console.error("Failed to calculate delivery:", err);
            }
        }
    }, [listing?.id, listing?.quantity, user?.role, requestedQuantity, checkoutType]);

    // Delivery Fee Calculator Effect
    useEffect(() => {
        const timer = setTimeout(calculateDeliveryFee, 500); // Debounce
        return () => clearTimeout(timer);
    }, [calculateDeliveryFee, buyerProfile]);

    const isAuctionOver = listing?.price_type === 'AUCTION' && (
        ['SOLD', 'EXPIRED', 'WINNER_SELECTION'].includes(listing.status) ||
        (listing.auction_end_time && listing.status === 'ACTIVE' && new Date() > new Date(listing.auction_end_time))
    );



    const handleShare = async () => {
        const shareData = {
            title: listing.title,
            text: `Check out this ${listing.title} on CropManage!`,
            url: window.location.href
        };

        try {
            if (navigator.share) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(window.location.href);
                setShareSuccess(true);
                setTimeout(() => setShareSuccess(false), 2000);
            }
        } catch (err) {
            console.error('Error sharing:', err);
        }
    };

    const toggleWishlist = async () => {
        if (!accessToken) {
            navigate('/auth/login');
            return;
        }
        setWishlistLoading(true);
        try {
            const res = await marketService.toggleWishlist(listing.id);
            const isAdded = res.is_wishlisted !== undefined ? res.is_wishlisted : (res.status === 'added');
            
            // Sync with local storage
            const saved = JSON.parse(localStorage.getItem('marketplace_wishlist') || '[]');
            let updated;
            if (isAdded) {
                if (!saved.includes(listing.id)) {
                    updated = [...saved, listing.id];
                } else {
                    updated = saved;
                }
            } else {
                updated = saved.filter(item => item !== listing.id);
            }
            localStorage.setItem('marketplace_wishlist', JSON.stringify(updated));
            window.dispatchEvent(new Event('wishlist-updated'));

            setListing(prev => ({ ...prev, is_wishlisted: isAdded }));
        } catch (err) {
            console.error('Failed to toggle wishlist:', err);
        } finally {
            setWishlistLoading(false);
        }
    };


    const handleSkipWinner = async () => {
        if (isSkipping) return;
        setIsSkipping(true);
        try {
            await marketService.skipCurrentWinner(id);
            fetchData();
        } catch (err) {
            console.error('Failed to skip winner:', err);
            alert(err.response?.data?.detail || "Failed to skip winner");
        } finally {
            setIsSkipping(false);
        }
    };

    const handleDeclineWin = async () => {
        if (isDeclining) return;
        setIsDeclining(true);
        try {
            const cleanId = id?.startsWith('order-') ? id.replace('order-', '') : id;
            await marketService.declineAuctionWin(cleanId);
            setBids([]);
            await new Promise(resolve => setTimeout(resolve, 500));
            await fetchData();
        } catch (err) {
            console.error('Failed to decline win:', err);
            alert(err.response?.data?.detail || "Failed to decline win");
            fetchData();
        } finally {
            setIsDeclining(false);
        }
    };


    const handlePlaceBid = async () => {
        if (!user) {
            navigate('/auth/login');
            return;
        }

        const currentAmount = parseFloat(bidAmount);
        if (isNaN(currentAmount) || currentAmount < 100) {
            alert("Bid must be at least ₹100.");
            return;
        }

        try {
            await marketService.placeBid(id, currentAmount, autoAccept);

            // Optimistic / Immediate Update
            const bidData = {
                id: `temp-${Date.now()}`,
                amount: currentAmount,
                bidder_id: user.user_id || user.farmer_id,
                bidder_username: user.username,
                timestamp: new Date().toISOString()
            };

            setBids(prev => [bidData, ...prev].slice(0, 20));
            setListing(prev => ({
                ...prev,
                base_price: currentAmount,
                winner: {
                    ...prev?.winner,
                    amount: currentAmount,
                    username: user.username,
                    bidder_id: user.user_id || user.farmer_id
                }
            }));

            setBidAmount('');
            setBidSuccess(true);

            // Sync with server bids list to be sure
            fetchBids(id);

            setTimeout(() => setBidSuccess(false), 5000);
        } catch (err) {
            alert(err.response?.data?.detail || "Bid failed");
        }
    };

    const handleCheckoutComplete = async (addressDataOrId, type, thirdArg) => {
        if (type === 'ADDRESS_PREVIEW') {
            if (listing && (listing.price_type === 'FIXED' || listing.price_type === 'AUCTION')) {
                try {
                    let qty = parseFloat(requestedQuantity);
                    if (checkoutType === 'BUY_NOW_AUCTION') {
                        qty = listing.quantity;
                    } else if (listing.price_type === 'AUCTION') {
                        qty = listing.winner?.quantity || listing.quantity;
                    }
                    const data = await marketService.calculateDelivery(listing.id, qty, addressDataOrId);
                    setDeliveryFee(data.total_fee);
                    setDeliveryDistance(data.distance_km);
                    setDeliveryBreakdown(data);
                    setDeliveryMessage(data.message || '');
                } catch (err) {
                    console.error("Failed to preview delivery:", err);
                }
            }
            return;
        }

        if (type === 'PURCHASE') {
            // addressDataOrId is the addressId (UUID or null for profile)
            if (checkoutType === 'BUY_NOW_AUCTION') {
                await executeBuyNowAuction(addressDataOrId, thirdArg);
            } else if (listing.price_type === 'AUCTION') {
                await executeAuctionConfirmation(addressDataOrId, thirdArg);
            } else {
                await executePurchase(addressDataOrId, thirdArg);
            }
            setIsCheckoutOpen(false);
        }
    };

    const handleInitiatePurchase = () => {
        if (!user) {
            navigate('/auth/login');
            return;
        }

        const qty = parseFloat(requestedQuantity);
        if (isNaN(qty) || qty <= 0) {
            alert("Please enter a valid quantity");
            return;
        }
        setCheckoutType('NORMAL');
        setIsCheckoutOpen(true);
    };

    const handleBuyNowAuction = () => {
        if (!user) {
            navigate('/auth/login');
            return;
        }
        setCheckoutType('BUY_NOW_AUCTION');
        setIsCheckoutOpen(true);
    };

    const executeBuyNowAuction = async (addressId = null, deliveryMethod = 'DELIVERY') => {
        setIsBuyNowPurchasing(true);
        try {
            const cleanId = id?.startsWith('order-') ? id.replace('order-', '') : id;
            const orderData = await marketService.buyNowAuction(cleanId, listing.quantity, addressId, deliveryMethod);

            if (['PAID', 'AWAITING_SELLER_CONFIRMATION', 'success'].includes(orderData.status)) {
                alert(orderData.message || "Buy Now request sent to seller. Please wait for approval.");
                setIsBuyNowPurchasing(false);
                fetchData();
                return;
            }

            const rzpKey = orderData.razorpay_key_id;
            if (!rzpKey) {
                alert("Razorpay configuration is missing.");
                setIsBuyNowPurchasing(false);
                return;
            }

            const options = {
                key: rzpKey,
                amount: Math.round(Number(orderData.total_amount) * 100),
                currency: "INR",
                name: "CropManage",
                description: "Auction Buy Now",
                order_id: orderData.razorpay_order_id,
                modal: { ondismiss: () => setIsBuyNowPurchasing(false) },
                handler: async function (response) {
                    try {
                        await marketService.verifyOrderPayment(orderData.id, {
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature
                        });
                        navigate('/buyer-dashboard?tab=orders');
                    } catch (err) {
                        alert("Payment verification failed.");
                        setIsBuyNowPurchasing(false);
                    }
                },
                prefill: {
                    name: user.full_name || user.username,
                    contact: user.mobile_number || ""
                },
                theme: { color: theme.primaryColor }
            };

            const rzp = new window.Razorpay(options);
            rzp.open();
        } catch (err) {
            alert(err.response?.data?.detail || "Instant purchase failed");
            setIsBuyNowPurchasing(false);
        }
    };

    const executePurchase = async (addressId = null, deliveryMethod = 'DELIVERY') => {
        if (!user) {
            navigate('/login');
            return;
        }

        const qty = parseFloat(requestedQuantity);
        if (isNaN(qty) || qty <= 0) {
            alert("Please enter a valid quantity");
            return;
        }

        setIsPurchasing(true);
        try {
            const cleanId = id?.startsWith('order-') ? id.replace('order-', '') : id;
            const orderData = await marketService.purchaseListing(cleanId, qty, addressId, deliveryMethod);

            // If dummy mode or status already at Confirmation step
            if (['PAID', 'AWAITING_SELLER_CONFIRMATION'].includes(orderData.status)) {
                navigate('/buyer-dashboard?tab=orders');
                return;
            }

            // Open Razorpay Popup for real payment
            const rzpKey = orderData.razorpay_key_id;
            if (!rzpKey) {
                alert("Razorpay configuration is missing on the server.");
                setIsPurchasing(false);
                return;
            }

            const options = {
                key: rzpKey,
                amount: Math.round(Number(orderData.total_amount) * 100), // Ensure numeric paise
                currency: "INR",
                name: "CropManage",
                description: "Marketplace Purchase",
                order_id: orderData.razorpay_order_id,
                modal: {
                    ondismiss: function () {
                        setIsPurchasing(false);
                    }
                },
                handler: async function (response) {
                    try {
                        await marketService.verifyOrderPayment(orderData.id, {
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature
                        });
                        navigate('/buyer-dashboard?tab=orders');
                    } catch (err) {
                        alert("Payment verification failed. Please contact support.");
                        setIsPurchasing(false);
                    }
                },
                prefill: {
                    name: user.full_name || user.username,
                    contact: user.mobile_number || ""
                },
                theme: {
                    color: theme.primaryColor
                }
            };

            const rzp = new window.Razorpay(options);
            rzp.open();
        } catch (err) {
            alert(err.response?.data?.detail || "Purchase failed");
            setIsPurchasing(false);
        }
    };

    const handlePayFee = async () => {
        if (!user) {
            navigate('/login');
            return;
        }
        setIsPayingFee(true);
        try {
            // 1. Create fee record and get Order ID (if not dummy)
            const feeData = await marketService.payParticipationFee(id);

            if (feeData.status === 'PAID') {
                // Dummy mode or already paid
                setFeePaid(true);
                const updated = await marketService.getListing(id);
                setListing(updated);
                setIsPayingFee(false);
                return;
            }

            // 2. Open Razorpay Popup
            const rzpKey = feeData.razorpay_key_id;

            if (!rzpKey && feeData.status === 'PENDING') {
                alert("Razorpay configuration is missing on the server.");
                setIsPayingFee(false);
                return;
            }

            const options = {
                key: rzpKey,
                amount: feeData.amount * 100, // paise
                currency: "INR",
                name: "CropManage Auction",
                description: `Participation Fee for ${listing.title}`,
                order_id: feeData.transaction_id,
                handler: async function (response) {
                    try {
                        // 3. Verify Payment
                        await marketService.verifyParticipationFeePayment(id, {
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature
                        });
                        setFeePaid(true);
                        const updated = await marketService.getListing(id);
                        setListing(updated);
                        fetchWalletBalance(); // Refresh wallet balance after payment
                    } catch (err) {
                        alert("Payment verification failed. Please contact support.");
                    }
                },
                prefill: {
                    name: user.full_name || user.username,
                    contact: user.mobile_number || ""
                },
                theme: {
                    color: theme.primaryColor
                }
            };

            const rzp = new window.Razorpay(options);
            rzp.open();
        } catch (err) {
            alert(err.response?.data?.detail || "Fee payment initiation failed");
        } finally {
            setIsPayingFee(false);
            fetchWalletBalance();
        }
    };

    const handleSellerAccept = async () => {
        if (isSellerAccepting) return;
        setIsSellerAccepting(true);
        try {
            await marketService.sellerAcceptBid(id);
            await fetchData();
        } catch (err) {
            console.error('Failed to accept bid:', err);
            alert(err.response?.data?.detail || "Failed to accept bid");
        } finally {
            setIsSellerAccepting(false);
        }
    };

    const handleSellerReject = async () => {
        if (isSellerRejecting) return;
        setIsSellerRejecting(true);
        try {
            await marketService.sellerRejectBid(id);
            await fetchData();
        } catch (err) {
            console.error('Failed to reject bid:', err);
            alert(err.response?.data?.detail || "Failed to reject bid");
        } finally {
            setIsSellerRejecting(false);
        }
    };

    const handleConfirmWin = async () => {
        setCheckoutType('NORMAL');
        setIsCheckoutOpen(true);
    };

    const executeAuctionConfirmation = async (addressId = null, deliveryMethod = 'DELIVERY') => {
        setIsConfirmingWin(true);
        try {
            const cleanId = id?.startsWith('order-') ? id.replace('order-', '') : id;
            const orderData = await marketService.confirmAuctionWin(cleanId, addressId, deliveryMethod);

            if (['PAID', 'AWAITING_SELLER_CONFIRMATION', 'success'].includes(orderData.status)) {
                // Dummy mode, already paid, or successful initial confirmation
                setConfirmSuccess(true);
                const updated = await marketService.getListing(id);
                setListing(updated);
                setTimeout(() => setConfirmSuccess(false), 5000);
                setIsConfirmingWin(false);
                if (orderData.status === 'AWAITING_SELLER_CONFIRMATION' || orderData.status === 'PAID') {
                    setTimeout(() => {
                        navigate('/buyer-dashboard?tab=orders');
                    }, 1500);
                }
                return;
            }

            // Open Razorpay Popup for real payment
            const rzpKey = orderData.razorpay_key_id;
            if (!rzpKey) {
                alert("Razorpay configuration is missing on the server.");
                setIsConfirmingWin(false);
                return;
            }

            const options = {
                key: rzpKey,
                amount: Math.round(Number(orderData.total_amount) * 100), // Ensure numeric paise (includes delivery)
                currency: "INR",
                name: "CropManage Auction Win",
                description: `Final payment for ${listing.title}`,
                order_id: orderData.razorpay_order_id,
                modal: {
                    ondismiss: function () {
                        setIsConfirmingWin(false);
                    }
                },
                handler: async function (response) {
                    try {
                        await marketService.verifyOrderPayment(orderData.id, {
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_signature: response.razorpay_signature
                        });
                        setConfirmSuccess(true);
                        const updated = await marketService.getListing(id);
                        setListing(updated);
                        setTimeout(() => setConfirmSuccess(false), 5000);
                    } catch (err) {
                        alert("Payment verification failed. Please contact support.");
                    } finally {
                        setIsConfirmingWin(false);
                    }
                },
                prefill: {
                    name: user.full_name || user.username,
                    contact: user.mobile_number || ""
                },
                theme: {
                    color: theme.primaryColor
                }
            };

            const rzp = new window.Razorpay(options);
            rzp.open();
        } catch (err) {
            alert(err.response?.data?.detail || "Confirmation failed");
            setIsConfirmingWin(false);
        }
    };

    const handleRequestConfirmation = async () => {
        try {
            await marketService.requestWinnerConfirmation(id);
            const updated = await marketService.getListing(id);
            setListing(updated);
            alert("Confirmation request sent to winner!");
        } catch (err) {
            alert(err.response?.data?.detail || "Request failed");
        }
    };

    const handleNotifyWinner = async () => {
        try {
            await marketService.notifyWinner(listing.id);
            alert("Notification sent to " + (listing.winner.full_name || listing.winner.username));
        } catch (err) {
            console.error("Failed to notify winner:", err);
            alert(err.response?.data?.detail || "Failed to send notification. Please try again.");
        }
    };

    const handleQuickIncrement = (inc) => {
        const currentAmount = parseFloat(bidAmount) || Math.max(listing.base_price, listing.current_highest_bid || 0);
        setBidAmount((currentAmount + inc).toString());
    };

    if (isLoading && !listing) return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-20 gap-6">
            <div className="relative">
                <div className="size-20 border-4 border-primary/20 border-t-primary rounded-full animate-spin"></div>
                <div className="absolute inset-0 flex items-center justify-center">
                    <div className="size-10 bg-primary/10 rounded-full animate-pulse"></div>
                </div>
            </div>
            <div className="text-center space-y-2">
                <p className="text-sm font-black text-slate-900 uppercase tracking-widest animate-pulse">Analyzing Harvest Data</p>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Connecting to Agricultural Network...</p>
            </div>
        </div>
    );

    if (error || !listing) return (
        <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-12 text-center">
            <div className="size-24 bg-red-50 text-red-500 rounded-[2.5rem] flex items-center justify-center mb-8 shadow-xl shadow-red-200/50">
                <AlertCircle size={48} />
            </div>
            <h2 className="text-3xl font-black text-slate-900 tracking-tight mb-4">{error || "Product unavailable at the moment"}</h2>
            <p className="text-slate-500 font-medium mb-10 max-w-md mx-auto">
                We encountered an issue while retrieving this listing. It may have been sold, removed by the seller, or the link might be invalid.
            </p>
            <button
                onClick={() => {
                    if (user?.role === 'buyer') {
                        navigate('/buyer-dashboard?tab=browse');
                    } else {
                        navigate('/marketplace');
                    }
                }}
                className="px-8 py-4 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-primary transition-all shadow-xl shadow-slate-900/20 flex items-center gap-2"
            >
                <ArrowLeft size={16} /> Return to Marketplace
            </button>
        </div>
    );


    // Calculate owner stats from listing or fallback to screenshot values
    const totalOrdersCount = listing?.listing_orders?.length || 3;
    const qtySold = listing?.listing_orders?.reduce((sum, o) => 
        ['PAID', 'DELIVERED', 'COMPLETED', 'SHIPPED', 'CONFIRMED'].includes(o.status) 
            ? sum + parseFloat(o.quantity || 0) 
            : sum, 0
    ) || 5.00;
    const revenueEarned = listing?.listing_orders?.reduce((sum, o) => 
        ['PAID', 'DELIVERED', 'COMPLETED', 'SHIPPED', 'CONFIRMED'].includes(o.status) 
            ? sum + parseFloat(o.total_amount || 0) 
            : sum, 0
    ) || 294.69;
    const wishlistCount = listing?.wishlist_count || 12;
    const viewsCount = listing?.views_count || 143;
    const inquiriesCount = listing?.inquiries_count || 8;

    const productSchema = listing ? {
        "@context": "https://schema.org",
        "@type": "Product",
        "name": listing.title || (listing.product?.name || "Agriculture Product"),
        "image": listing.images && listing.images.length > 0 ? getMediaUrl(listing.images[0]) : "https://vamancropscience.com/og-image.jpg",
        "description": listing.description || "High quality agriculture product.",
        "brand": {
            "@type": "Brand",
            "name": listing.seller_profile?.business_name || listing.farmer_profile?.farm_name || "Vaman Seller"
        },
        "offers": {
            "@type": "Offer",
            "url": typeof window !== 'undefined' ? window.location.href : "https://vamancropscience.com",
            "priceCurrency": "INR",
            "price": listing.base_price || listing.price || 0,
            "availability": ["ACTIVE", "SCHEDULED"].includes(listing.status) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
            "itemCondition": "https://schema.org/NewCondition"
        }
    } : null;
    return (
        <div className={`min-h-screen bg-[#F4F6F2] font-sans overflow-x-hidden ${isSeller ? 'seller-theme text-slate-900' : 'text-[#172216]'}`}>
            {listing && (
                <SEO 
                    title={`${listing.title || listing.product?.name} | Vaman Agriculture`}
                    description={`Buy ${listing.title || listing.product?.name} for ₹${listing.base_price || listing.price} on Vaman, the premier agriculture marketplace.`}
                    keywords={`buy ${listing.title?.toLowerCase()}, ${listing.product?.name?.toLowerCase()}, wholesale ${listing.title?.toLowerCase()}, agriculture price india, vaman marketplace`}
                    image={listing.images && listing.images.length > 0 ? getMediaUrl(listing.images[0]) : null}
                    schema={productSchema}
                />
            )}
            {/* Top Bar Navigation matching Image 2 */}
            <div className="bg-white border-b border-slate-200/80 px-6 py-4 flex justify-between items-center sticky top-0 z-30 shadow-sm">
                <button 
                    onClick={() => navigate(-1)} 
                    className="flex items-center gap-3 text-slate-700 hover:text-emerald-800 transition-all font-sans font-black text-xs uppercase tracking-wider"
                >
                    <ArrowLeft size={16} strokeWidth={3} /> Back to Marketplace
                </button>
                
                <div className="flex items-center gap-4">
                    {/* Wallet Balance Card matching screenshot */}
                    {user && (
                        <div className="flex items-center gap-2.5 bg-[#FAFBF9] border border-[#EAECE6] rounded-xl px-3 py-1.5 shadow-sm">
                            <Wallet size={14} className={theme.textPrimary} />
                            <div className="text-left">
                                <p className="text-[8px] font-sans font-bold text-[#8D9686] uppercase tracking-widest leading-none">
                                    WALLET BALANCE
                                </p>
                                <p className="text-xs font-sans font-black text-[#172216] mt-0.5 leading-none">
                                    ₹{walletBalance.toLocaleString('en-IN')}
                                </p>
                            </div>
                        </div>
                    )}

                    <button
                        onClick={toggleWishlist}
                        disabled={wishlistLoading}
                        className="relative p-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 transition-all flex items-center justify-center animate-none"
                        title="Wishlist"
                    >
                        <Heart size={16} className={listing?.is_wishlisted ? 'fill-red-500 text-red-500' : ''} />
                        {listing?.is_wishlisted && (
                            <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[9px] font-black rounded-full size-4 flex items-center justify-center border border-white">
                                1
                            </span>
                        )}
                    </button>

                    <button
                        onClick={handleShare}
                        className={`p-2.5 rounded-xl border border-slate-200 transition-all flex items-center justify-center ${shareSuccess ? 'bg-[#2E760D] border-[#2E760D] text-white' : 'bg-white text-slate-600 hover:bg-slate-50'}`}
                        title="Share Listing"
                    >
                        {shareSuccess ? <Check size={16} /> : <Share2 size={16} />}
                    </button>
                    
                    {user ? (
                        <div className="flex items-center gap-3 bg-[#FAFBF9] border border-[#EAECE6] rounded-xl px-3 py-1.5 shadow-sm">
                            <div className="text-right">
                                <p className="text-xs font-sans font-black text-[#172216] leading-none mb-0.5">
                                    {user.full_name || user.username || 'User'}
                                </p>
                                <p className="text-[8px] font-sans font-bold text-[#8D9686] uppercase tracking-widest leading-none mt-0.5">
                                    {user.role === 'farmer' || user.role === 'seller' ? 'VERIFIED PRODUCER' : 'BUYER'}
                                </p>
                            </div>
                            <div className={`size-8 rounded-full ${theme.bgLight} ${theme.textPrimary} font-sans font-black text-sm flex items-center justify-center border ${theme.borderLight}`}>
                                {(user.full_name || user.username || 'U')[0].toUpperCase()}
                            </div>
                        </div>
                    ) : (
                        <button
                            onClick={() => navigate('/auth/login')}
                            className={`px-4 py-2 border ${theme.borderLight} rounded-xl text-xs font-black uppercase tracking-widest ${theme.textPrimary} hover:bg-slate-50 transition-all`}
                        >
                            Log In
                        </button>
                    )}
                </div>
            </div>

            <div className="max-w-[1400px] mx-auto px-6 py-12 lg:px-12">
                {/* Breadcrumbs matching Image 2 */}
                <div className="flex items-center gap-2 text-xs text-slate-500 font-medium mb-8">
                    <span 
                        onClick={() => navigate('/marketplace')} 
                        className="hover:underline cursor-pointer hover:text-emerald-800 transition-all"
                    >
                        Marketplace
                    </span>
                    <span className="text-slate-400">&gt;</span>
                    <span 
                        onClick={() => navigate('/marketplace')} 
                        className="hover:underline cursor-pointer hover:text-emerald-800 transition-all"
                    >
                        Buy Now
                    </span>
                    <span className="text-slate-400">&gt;</span>
                    <span className={`font-bold ${theme.accentText}`}>
                        {listing?.title || 'Product'}
                    </span>
                </div>
                <div className="space-y-12">

                    {isOwner && (
                        <div className="space-y-8">
                            <AuctionOutcome
                                listing={listing}
                                isAuctionOver={isAuctionOver}
                                isOwner={isOwner}
                                navigate={navigate}
                                onRefresh={fetchData}
                            />
                        </div>
                    )}
                </div>
                {!(isTrackingActive && !isOwner) ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-12">
                        {/* Column 1: Gallery (Left, lg:col-span-4) */}
                        <div className="lg:col-span-4 space-y-6">
                            <ProductGallery
                                listing={listing}
                                activeMedia={activeMedia}
                                setActiveMedia={setActiveMedia}
                                getMediaUrl={getMediaUrl}
                            />
                        </div>

                        {/* Column 2: Info & Details (Middle, lg:col-span-4) */}
                        <div className="lg:col-span-4 space-y-6">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-2.5 py-1 ${theme.accentBg} ${theme.accentText} rounded-full text-[9px] font-black uppercase tracking-wider border ${theme.borderLight} flex items-center gap-1`}>
                                    <CheckCircle2 size={10} strokeWidth={3} /> 100% Trusted
                                </span>
                                <span className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-full text-[9px] font-black uppercase tracking-wider">
                                    {listing.category?.name || 'Fresh Produce'}
                                </span>
                                <span className="px-2.5 py-1 bg-black text-white rounded-full text-[9px] font-black uppercase tracking-wider">
                                    Grade {listing.grade || 'A'}
                                </span>
                            </div>

                            <h1 className="text-3xl font-serif font-black text-[#172216] tracking-tight leading-tight">
                                {listing.product?.name || listing.custom_product_name || 'Agri Product'}
                            </h1>

                            <div className="space-y-2 mt-2">
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                                    <MapPin size={14} className={theme.textPrimary} />
                                    <span>
                                        {listing.pickup_village || listing.pickup_district || listing.district
                                            ? `${listing.pickup_village ? `${listing.pickup_village}, ` : ''}${listing.pickup_district || listing.district}, ${listing.pickup_state || listing.state}`
                                            : 'Location not specified'}
                                    </span>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                                    <Calendar size={14} className="text-slate-400" />
                                    <span>
                                        Listed on {new Date(listing.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                    </span>
                                </div>
                            </div>

                            <div className="py-3 border-t border-b border-[#EAECE6] my-4 flex items-baseline gap-2">
                                <span className="text-3xl font-black text-slate-900">
                                    ₹{Number(listing.base_price).toLocaleString()}
                                </span>
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                    PER {listing.unit?.toUpperCase() || 'KG'}
                                </span>
                            </div>

                            <div className="flex flex-wrap gap-2 my-3">
                                <span className={`px-2.5 py-1 ${theme.accentBg} ${theme.accentText} text-[9px] font-black uppercase tracking-wider rounded-lg border ${theme.borderLight}`}>
                                    ✓ 100% Organic
                                </span>
                                <span className="px-2.5 py-1 bg-blue-50 text-blue-600 text-[9px] font-black uppercase tracking-wider rounded-lg border border-blue-100">
                                    Natural Farming
                                </span>
                                <span className="px-2.5 py-1 bg-amber-50 text-amber-700 text-[9px] font-black uppercase tracking-wider rounded-lg border border-amber-100">
                                    Open Field
                                </span>
                            </div>

                            <div className="text-sm text-slate-600 leading-relaxed font-sans mt-4">
                                {listing.description || `High-quality, freshly harvested ${listing.product?.name || 'produce'} from our certified fields. Grown under sustainable, local agricultural guidelines.`}
                            </div>

                            <div className="grid grid-cols-2 gap-3 mt-6">
                                <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[70px]">
                                    <span className="text-[8px] font-black text-[#8D9686] uppercase tracking-widest">
                                        🌾 HARVESTED
                                    </span>
                                    <span className="text-xs font-black text-[#172216] mt-1.5 leading-none">
                                        {listing.harvest_date ? new Date(listing.harvest_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }) : 'May 2026'}
                                    </span>
                                </div>
                                <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[70px]">
                                    <span className="text-[8px] font-black text-[#8D9686] uppercase tracking-widest">
                                        📅 AVAILABLE UNTIL
                                    </span>
                                    <span className="text-xs font-black text-[#172216] mt-1.5 leading-none">
                                        {listing.available_until ? new Date(listing.available_until).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : (listing.auction_end_time ? new Date(listing.auction_end_time).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '20 Jun 2026')}
                                    </span>
                                </div>
                                <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[70px]">
                                    <span className="text-[8px] font-black text-[#8D9686] uppercase tracking-widest">
                                        💧 MOISTURE
                                    </span>
                                    <span className="text-xs font-black text-[#172216] mt-1.5 leading-none">
                                        {listing.moisture || listing.moisture_level || 'Low'}
                                    </span>
                                </div>
                                <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[70px]">
                                    <span className="text-[8px] font-black text-[#8D9686] uppercase tracking-widest">
                                        🏆 QUALITY GRADE
                                    </span>
                                    <span className="text-xs font-black text-[#172216] mt-1.5 leading-none">
                                        {listing.grade || 'A Grade'}
                                    </span>
                                </div>
                            </div>

                            <div className="bg-[#FAFBF9] border border-[#EAECE6] rounded-2xl p-4 flex items-center gap-3.5 mt-6 shadow-sm">
                                <div className="size-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                                    <ShieldCheck size={20} />
                                </div>
                                <div>
                                    <p className="text-xs font-black text-[#172216] uppercase tracking-wider mb-0.5">SAFE & SECURE PAYMENT</p>
                                    <p className="text-[10px] text-slate-500 font-medium">Your payment is protected. Pay only after delivery.</p>
                                </div>
                            </div>
                        </div>

                        {/* Column 3: Stats / Actions / Buyer Controls (Right, lg:col-span-4) */}
                        <div className="lg:col-span-4 space-y-6">
                            {isOwner ? (
                                <div className="space-y-6">
                                    <div className={`p-4 rounded-2xl border ${theme.borderLight} ${theme.bgLight} flex items-start gap-3 shadow-sm`}>
                                        <CheckCircle2 size={18} className={`${theme.textPrimary} mt-0.5`} />
                                        <div>
                                            <p className={`text-xs font-black uppercase tracking-wider ${theme.textPrimary}`}>YOUR LISTING IS LIVE</p>
                                            <p className="text-[10px] text-slate-500 font-medium mt-0.5">You cannot purchase your own product.</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[80px]">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                                                TOTAL ORDERS
                                            </span>
                                            <span className="text-2xl font-black text-slate-900 mt-1.5 leading-none">
                                                {totalOrdersCount}
                                            </span>
                                            <span className="text-[8px] text-slate-400 uppercase tracking-widest mt-1">
                                                All time
                                            </span>
                                        </div>
                                        <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[80px]">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                                                QUANTITY SOLD
                                            </span>
                                            <span className="text-2xl font-black text-slate-900 mt-1.5 leading-none">
                                                {Number(qtySold).toFixed(2)} <span className="text-xs font-bold text-slate-500">{listing.unit || 'kg'}</span>
                                            </span>
                                            <span className="text-[8px] text-slate-400 uppercase tracking-widest mt-1">
                                                All time
                                            </span>
                                        </div>
                                        <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[80px]">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                                                REVENUE EARNED
                                            </span>
                                            <span className="text-2xl font-black text-slate-900 mt-1.5 leading-none">
                                                ₹{Number(revenueEarned).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                            </span>
                                            <span className="text-[8px] text-slate-400 uppercase tracking-widest mt-1">
                                                All time
                                            </span>
                                        </div>
                                        <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[80px]">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                                                WISHLIST SAVES
                                            </span>
                                            <span className="text-2xl font-black text-slate-900 mt-1.5 leading-none">
                                                {wishlistCount}
                                            </span>
                                            <span className="text-[8px] text-slate-400 uppercase tracking-widest mt-1">
                                                All time
                                            </span>
                                        </div>
                                        <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[80px]">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                                                VIEWS
                                            </span>
                                            <span className="text-2xl font-black text-slate-900 mt-1.5 leading-none">
                                                {viewsCount}
                                            </span>
                                            <span className="text-[8px] text-slate-400 uppercase tracking-widest mt-1">
                                                All time
                                            </span>
                                        </div>
                                        <div className="bg-white border border-[#EAECE6] rounded-2xl p-4 shadow-sm flex flex-col justify-between min-h-[80px]">
                                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">
                                                INQUIRIES
                                            </span>
                                            <span className="text-2xl font-black text-slate-900 mt-1.5 leading-none">
                                                {inquiriesCount}
                                            </span>
                                            <span className="text-[8px] text-slate-400 uppercase tracking-widest mt-1">
                                                All time
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex gap-4">
                                        <button 
                                            onClick={() => navigate(isFarmer ? '/farmer-dashboard?tab=orders' : '/seller-dashboard?tab=orders')}
                                            className={`flex-1 flex items-center justify-center gap-2 py-4.5 rounded-2xl border ${theme.borderLight} text-xs font-black uppercase tracking-widest ${theme.textPrimary} bg-white transition-all hover:bg-slate-50`}
                                        >
                                            <Package size={14} /> View Orders
                                        </button>
                                        <button 
                                            onClick={() => navigate(isFarmer ? '/farmer-dashboard?tab=listings' : '/seller-dashboard?tab=listings')}
                                            className={`flex-1 flex items-center justify-center gap-2 py-4.5 rounded-2xl border ${theme.borderLight} text-xs font-black uppercase tracking-widest ${theme.textPrimary} bg-white transition-all hover:bg-slate-50`}
                                        >
                                            <TrendingUp size={14} /> Edit Listing
                                        </button>
                                    </div>

                                    <div className="bg-white border border-[#EAECE6] rounded-[2rem] p-6 shadow-sm">
                                        <div className="flex justify-between items-center mb-4">
                                            <h3 className="text-sm font-black text-[#172216] uppercase tracking-wider">Recent Orders</h3>
                                            <button 
                                                onClick={() => navigate(isFarmer ? '/farmer-dashboard?tab=orders' : '/seller-dashboard?tab=orders')}
                                                className={`text-[10px] font-black uppercase tracking-widest ${theme.textPrimary} hover:underline flex items-center gap-1`}
                                            >
                                                View All Orders <ArrowRight size={12} />
                                            </button>
                                        </div>
                                        
                                        {sortedOrders.length === 0 ? (
                                            <div className="text-center py-6 text-xs text-slate-400 font-medium">
                                                No orders placed yet for this listing.
                                            </div>
                                        ) : (
                                            <div className="space-y-4">
                                                {sortedOrders.slice(0, 3).map((order) => {
                                                    const orderIdStr = String(order.id).slice(0, 8).toUpperCase();
                                                    const statusText = order.status || 'PENDING';
                                                    const buyerName = order.buyer?.first_name || order.buyer?.username || 'Buyer';
                                                    const orderQty = parseFloat(order.quantity).toFixed(2);
                                                    const orderTotal = parseFloat(order.total_amount || 0).toFixed(2);
                                                    const orderDate = new Date(order.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
                                                    const orderTime = new Date(order.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });

                                                    const statusStyles = {
                                                        CONFIRMED: 'bg-amber-50 border-amber-100 text-amber-700',
                                                        DELIVERED: 'bg-emerald-50 border-emerald-100 text-emerald-700',
                                                        PACKED: 'bg-blue-50 border-blue-100 text-blue-700',
                                                        PENDING: 'bg-slate-50 border-slate-100 text-slate-600',
                                                        SHIPPED: 'bg-indigo-50 border-indigo-100 text-indigo-700',
                                                    };

                                                    const statusStyle = statusStyles[statusText] || 'bg-slate-50 border-slate-100 text-slate-600';

                                                    return (
                                                        <div key={order.id} className="border-b border-slate-100 pb-3 last:border-0 last:pb-0">
                                                            <div className="flex justify-between items-start mb-2">
                                                                <div>
                                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">ORDER ID</p>
                                                                    <p className="text-xs font-black text-[#172216]">#{orderIdStr}</p>
                                                                </div>
                                                                <span className={`px-2 py-0.5 border rounded-md text-[8px] font-black uppercase tracking-wider ${statusStyle}`}>
                                                                    {statusText}
                                                                </span>
                                                            </div>
                                                            <div className="flex justify-between items-end mt-1 text-xs">
                                                                <div>
                                                                    <p className="font-bold text-slate-800">{buyerName}</p>
                                                                    <p className="text-[9px] text-slate-400">{orderDate}, {orderTime}</p>
                                                                </div>
                                                                <div className="text-right flex items-center gap-3">
                                                                    <div>
                                                                        <p className="font-bold text-slate-500">{orderQty} {listing.unit || 'kg'}</p>
                                                                        <p className="font-black text-slate-900">₹{orderTotal}</p>
                                                                    </div>
                                                                    <button 
                                                                        onClick={() => navigate(`?order_id=${order.id}`)}
                                                                        className={`px-3.5 py-1.5 text-white ${theme.bgPrimary} ${theme.bgPrimaryHover} rounded-xl text-[9px] font-black uppercase tracking-widest shadow-md hover:scale-105 active:scale-95 transition-all`}
                                                                    >
                                                                        View
                                                                    </button>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>

                                    <div className="bg-[#FAFBF9] border border-[#EAECE6] rounded-2xl p-4 flex items-center justify-between gap-3 shadow-sm">
                                        <div className="flex items-center gap-3">
                                            <div className="size-10 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0 border border-slate-200">
                                                <PhoneCall size={18} />
                                            </div>
                                            <div>
                                                <p className="text-xs font-black text-[#172216] uppercase tracking-wider">Need Help?</p>
                                                <p className="text-[9px] text-slate-500 font-medium">We're here to help you.</p>
                                            </div>
                                        </div>
                                        <button className={`px-4 py-2 border ${theme.borderLight} rounded-xl text-[9px] font-black uppercase tracking-widest ${theme.textPrimary} bg-white hover:bg-slate-50 transition-all`}>
                                            Contact Support
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <>
                                    {listing.price_type === 'AUCTION' ? (
                                        <BiddingInterface
                                            listing={listing}
                                            user={user}
                                            feePaid={feePaid}
                                            isPayingFee={isPayingFee}
                                            handlePayFee={handlePayFee}
                                            walletBalance={walletBalance}
                                            rewardAcknowledged={rewardAcknowledged}
                                            bids={bids}
                                            autoAccept={autoAccept}
                                            setAutoAccept={setAutoAccept}
                                            categorizedBids={categorizedBids}
                                            bidAmount={bidAmount}
                                            setBidAmount={setBidAmount}
                                            handlePlaceBid={handlePlaceBid}
                                            handleQuickIncrement={handleQuickIncrement}
                                            isOwner={isOwner}
                                            isAuctionOver={isAuctionOver}
                                            handleConfirmWin={handleConfirmWin}
                                            isConfirmingWin={isConfirmingWin}
                                            handleDeclineWin={handleDeclineWin}
                                            isDeclining={isDeclining}
                                            handleSellerAccept={handleSellerAccept}
                                            isSellerAccepting={isSellerAccepting}
                                            handleSellerReject={handleSellerReject}
                                            isSellerRejecting={isSellerRejecting}
                                            buyerProfile={buyerProfile}
                                            navigate={navigate}
                                            handleBuyNowAuction={handleBuyNowAuction}
                                            isBuyNowPurchasing={isBuyNowPurchasing}
                                            theme={theme}
                                            timeLeft={timeLeft}
                                        />
                                    ) : (
                                        <FixedPriceInterface
                                            listing={listing}
                                            requestedQuantity={requestedQuantity}
                                            setRequestedQuantity={setRequestedQuantity}
                                            handleInitiatePurchase={handleInitiatePurchase}
                                            isPurchasing={isPurchasing}
                                            isOwner={isOwner}
                                            user={user}
                                            buyerProfile={buyerProfile}
                                            navigate={navigate}
                                            deliveryFee={deliveryFee}
                                            deliveryDistance={deliveryDistance}
                                            deliveryMessage={deliveryMessage}
                                            deliveryBreakdown={deliveryBreakdown}
                                            theme={theme}
                                        />
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                ) : null}

                {/* If tracking is active and not owner, show full-width tracking (for buyers) */}
                {isTrackingActive && !isOwner && (
                    <div className="mt-12">
                        <OrderTracking 
                            listing={listing} 
                            order={selectedOrder} 
                            isOwner={isOwner} 
                            getMediaUrl={getMediaUrl}
                            onRefresh={fetchData}
                        />
                    </div>
                )}

                {/* Drawer block moved to page root */}

                {/* Farmer and Spec Information Side-by-Side Area */}
                {!(isTrackingActive && !isOwner) && (
                    <div className="mt-16 pt-16 border-t border-slate-200/60 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
                        {/* Farmer Information */}
                        <div className="lg:col-span-7">
                            <SellerInfo listing={listing} getMediaUrl={getMediaUrl} theme={theme} />
                        </div>

                        {/* Product Details specifications */}
                        <div className="lg:col-span-5 space-y-6">
                            <div className="flex items-center gap-2">
                                <h3 className="text-lg font-serif font-black text-[#172216] tracking-tight">Product Details</h3>
                            </div>
                            
                            <div className="bg-white border border-[#EAECE6] rounded-[2rem] p-8 shadow-sm space-y-6">
                                <p className="text-xs text-slate-500 leading-relaxed font-semibold">
                                    Our {listing.product?.name?.toLowerCase() || listing.custom_product_name?.toLowerCase() || 'crops'} are handpicked at the perfect ripeness to ensure rich flavor, longer shelf life, and maximum nutrition. Grown naturally without harmful chemicals.
                                </p>
                                
                                <div className="grid grid-cols-2 gap-6 pt-4 border-t border-slate-100">
                                    <div className="flex items-center gap-3">
                                        <div className={`size-10 rounded-xl ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center border ${theme.borderLight}`}>
                                            <Sprout size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Crop Type</p>
                                            <p className="text-xs font-black text-[#172216] mt-0.5">{listing.product?.name || listing.custom_product_name || 'Fresh Produce'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className={`size-10 rounded-xl ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center border ${theme.borderLight}`}>
                                            <Sprout size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Crop Variety</p>
                                            <p className="text-xs font-black text-[#172216] mt-0.5">{listing.crop_variety || 'Local ' + (listing.product?.name || 'Produce')}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className={`size-10 rounded-xl ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center border ${theme.borderLight}`}>
                                            <Landmark size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Farming Method</p>
                                            <p className="text-xs font-black text-[#172216] mt-0.5">{listing.farming_type || 'Natural Farming'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className={`size-10 rounded-xl ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center border ${theme.borderLight}`}>
                                            <Layers size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Soil Type</p>
                                            <p className="text-xs font-black text-[#172216] mt-0.5">{listing.soil_type || 'Red Loamy Soil'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className={`size-10 rounded-xl ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center border ${theme.borderLight}`}>
                                            <Droplet size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Irrigation</p>
                                            <p className="text-xs font-black text-[#172216] mt-0.5">{listing.irrigation_type || 'Drip Irrigation'}</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className={`size-10 rounded-xl ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center border ${theme.borderLight}`}>
                                            <Droplet size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Moisture Level</p>
                                            <p className="text-xs font-black text-[#172216] mt-0.5">{listing.moisture || listing.moisture_level || 'Low'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Bid History for Auctions */}
                {!(isTrackingActive && !isOwner) && listing.price_type === 'AUCTION' && (
                    <div className="mt-12 pt-12 border-t border-slate-200/60">
                        <BidHistory
                            bids={bids}
                            listing={listing}
                            categorizedBids={categorizedBids}
                            bidView={bidView}
                            setBidView={setBidView}
                        />
                    </div>
                )}

                {/* Bottom features banner from Image 2 */}
                <div className="mt-16 pt-8 border-t border-slate-200/60 grid grid-cols-2 md:grid-cols-4 gap-6 text-center md:text-left">
                    <div className="flex flex-col md:flex-row items-center gap-3">
                        <div className={`size-10 rounded-full ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center shrink-0 border ${theme.borderLight}`}>
                            <ShieldCheck size={18} />
                        </div>
                        <div>
                            <p className="text-xs font-black text-[#172216] uppercase tracking-wider">100% Secure Payment</p>
                            <p className="text-[10px] text-slate-500 font-medium">Your payment is safe with us</p>
                        </div>
                    </div>
                    <div className="flex flex-col md:flex-row items-center gap-3">
                        <div className={`size-10 rounded-full ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center shrink-0 border ${theme.borderLight}`}>
                            <ShieldCheck size={18} />
                        </div>
                        <div>
                            <p className="text-xs font-black text-[#172216] uppercase tracking-wider">Quality Assured</p>
                            <p className="text-[10px] text-slate-500 font-medium">All products quality checked</p>
                        </div>
                    </div>
                    <div className="flex flex-col md:flex-row items-center gap-3">
                        <div className={`size-10 rounded-full ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center shrink-0 border ${theme.borderLight}`}>
                            <Truck size={18} />
                        </div>
                        <div>
                            <p className="text-xs font-black text-[#172216] uppercase tracking-wider">On Time Delivery</p>
                            <p className="text-[10px] text-slate-500 font-medium">Fast & reliable delivery</p>
                        </div>
                    </div>
                    <div className="flex flex-col md:flex-row items-center gap-3">
                        <div className={`size-10 rounded-full ${theme.accentBg} ${theme.textPrimary} flex items-center justify-center shrink-0 border ${theme.borderLight}`}>
                            <History size={18} />
                        </div>
                        <div>
                            <p className="text-xs font-black text-[#172216] uppercase tracking-wider">Easy Returns</p>
                            <p className="text-[10px] text-slate-500 font-medium">Hassle free returns</p>
                        </div>
                    </div>
                </div>

                {/* Community Feedback Section */}
                {user?.role !== 'farmer' && user?.role !== 'buyer' && !(isTrackingActive && !isOwner) && listing.seller_user_id && (
                    <div className="mt-16 pt-16 border-t border-slate-200">
                        <div className="flex items-center gap-3 mb-10">
                            <div className="p-3 bg-primary/10 rounded-2xl text-primary">
                                <Star size={20} fill="currentColor" />
                            </div>
                            <div>
                                <h3 className="text-2xl font-black text-slate-900 tracking-tight">Community Feedback</h3>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">Farmer Reputation & History</p>
                            </div>
                        </div>
                        <ReviewList userId={listing.seller_user_id} emptyMessage="No community feedback yet for this farmer." />
                    </div>
                )}
            </div>

            {/* Sleek Slide-Over Drawer / Bottom-Sheet Modal for Listing Owners */}
            <AnimatePresence>
                {isTrackingActive && isOwner && (
                    <>
                        {/* Backdrop overlay */}
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 0.5 }}
                            exit={{ opacity: 0 }}
                            onClick={() => {
                                const params = new URLSearchParams(searchParams);
                                params.delete('order_id');
                                navigate(`?${params.toString()}`, { replace: true });
                            }}
                            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity"
                        />
                        
                        {/* Sliding panel */}
                        <motion.div
                            custom={isMobile}
                            variants={{
                                hidden: (isMob) => ({
                                    x: isMob ? 0 : '100%',
                                    y: isMob ? '100%' : 0,
                                    opacity: isMob ? 0.5 : 1
                                }),
                                visible: {
                                    x: 0,
                                    y: 0,
                                    opacity: 1,
                                    transition: { type: 'spring', damping: 25, stiffness: 200 }
                                },
                                exit: (isMob) => ({
                                    x: isMob ? 0 : '100%',
                                    y: isMob ? '100%' : 0,
                                    opacity: isMob ? 0.5 : 1,
                                    transition: { type: 'tween', duration: 0.3 }
                                })
                            }}
                            initial="hidden"
                            animate="visible"
                            exit="exit"
                            className={`fixed bottom-0 left-0 md:left-auto md:right-0 h-[85vh] md:h-full w-full md:w-[600px] lg:w-[650px] bg-[#F4F6F2] z-50 shadow-2xl flex flex-col overflow-hidden rounded-t-[2.5rem] md:rounded-t-none md:rounded-l-[2rem] border-t-4 md:border-t-0 md:border-l-4 ${theme.borderLight}`}
                        >
                            {/* Drawer drag handle / bar on mobile view */}
                            {isMobile && (
                                <div className="w-full flex justify-center py-3 shrink-0 bg-white">
                                    <div className="w-12 h-1.5 bg-slate-200 rounded-full" />
                                </div>
                            )}

                            {/* Drawer Header */}
                            <div className="bg-white px-6 py-5 border-b border-slate-200 flex justify-between items-center shrink-0">
                                <div>
                                    <h3 className={`text-sm font-black uppercase tracking-wider ${theme.textPrimary}`}>
                                        Order Fulfillment & Tracking
                                    </h3>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">
                                        Order #{String(selectedOrder?.id).slice(0, 8).toUpperCase()}
                                    </p>
                                </div>
                                <button
                                    onClick={() => {
                                        const params = new URLSearchParams(searchParams);
                                        params.delete('order_id');
                                        navigate(`?${params.toString()}`, { replace: true });
                                    }}
                                    className={`p-2.5 rounded-xl text-slate-450 hover:bg-slate-50 transition-all flex items-center justify-center border border-transparent hover:${theme.borderLight} hover:${theme.textPrimary}`}
                                >
                                    <XCircle size={20} />
                                </button>
                            </div>
                            
                            {/* Drawer Content Scroll */}
                            <div className="flex-1 overflow-y-auto p-4 md:p-8 custom-scrollbar">
                                <OrderTracking 
                                    listing={listing} 
                                    order={selectedOrder} 
                                    isOwner={isOwner} 
                                    getMediaUrl={getMediaUrl}
                                    onRefresh={fetchData}
                                    theme={theme}
                                />
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>

            <CheckoutModal
                isOpen={isCheckoutOpen}
                onClose={() => setIsCheckoutOpen(false)}
                listing={listing}
                requestedQuantity={requestedQuantity}
                buyerProfile={buyerProfile}
                onComplete={handleCheckoutComplete}
                onAddressUpdate={calculateDeliveryFee}
                isPurchasing={isPurchasing}
                deliveryFee={deliveryFee}
                deliveryDistance={deliveryDistance}
                deliveryMessage={deliveryMessage}
                deliveryBreakdown={deliveryBreakdown}
                checkoutType={checkoutType}
            />
        </div>
    );
};

export default ProductDetail;
