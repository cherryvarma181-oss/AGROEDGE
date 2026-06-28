import React, { useState, useEffect } from 'react';
import { Plus, Package, Trash2, Edit3, ExternalLink, Play, Square, Timer, CheckCircle2, ArrowUpRight, Calendar, ShieldCheck, AlertCircle, Clock, X, ChevronLeft, ChevronRight, MapPin, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import marketService from '../../services/market';
import CreateListingForm from '../forms/CreateListingForm';

const CountdownTimer = ({ endTime, status, stoppedAt, onEnd, isSeller }) => {
    const [timeLeft, setTimeLeft] = useState('');

    useEffect(() => {
        const isUpcoming = status === 'SCHEDULED';
        if ((!isUpcoming && status !== 'ACTIVE') || !endTime) {
            if (status === 'STOPPED' && endTime && stoppedAt) {
                const end = new Date(endTime).getTime();
                const stopped = new Date(stoppedAt).getTime();
                const diff = end - stopped;

                if (diff <= 0) {
                    setTimeLeft('ENDED');
                } else {
                    const hours = Math.floor(diff / (1000 * 60 * 60));
                    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
                    const seconds = Math.floor((diff % (1000 * 60)) / 1000);
                    setTimeLeft(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
                }
            } else {
                setTimeLeft(status === 'STOPPED' ? 'PAUSED' : (status === 'SOLD' || status === 'EXPIRED' ? 'ENDED' : '--:--'));
            }
            return;
        }

        const timer = setInterval(() => {
            const now = new Date().getTime();
            const end = new Date(endTime).getTime();
            const diff = end - now;

            if (diff <= 0) {
                setTimeLeft(isUpcoming ? 'STARTING...' : 'ENDING...');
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
    }, [endTime, status, onEnd, stoppedAt]);

    return (
        <div className={`flex items-center gap-1.5 ${isSeller ? 'text-[#153f86]' : 'text-[#2E760D]'}`}>
            {status === 'SCHEDULED' ? <Calendar size={14} className="text-amber-500" /> : <Timer size={14} className="animate-pulse" />}
            <span className={`text-xs font-black tabular-nums ${status === 'SCHEDULED' ? 'text-amber-600' : ''}`}>
                {status === 'SCHEDULED' && 'STARTING: '}{timeLeft}
            </span>
        </div>
    );
};

const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    if (url.startsWith('data:')) return url;
    if (url.startsWith('/mock-images') || url.startsWith('mock-images')) return url;
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
    return `${baseUrl}${url}`;
};


const ListingManagement = ({ profile }) => {
    const navigate = useNavigate();
    const isSeller = !!profile?.seller_id;
    const [listings, setListings] = useState([]);
    const [totalListings, setTotalListings] = useState(0);
    const [tabCounts, setTabCounts] = useState({ active: 0, scheduled: 0, pending: 0, rejected: 0, stopped: 0, completed: 0 });
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [editingListing, setEditingListing] = useState(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('active'); // active, scheduled, pending, rejected, stopped, completed
    const [currentPage, setCurrentPage] = useState(1);
    const [sortBy, setSortBy] = useState('latest'); // latest, oldest, priceLow, priceHigh
    const [isSortDropdownOpen, setIsSortDropdownOpen] = useState(false);
    const [activeDropdown, setActiveDropdown] = useState(null);
    const [searchQuery, setSearchQuery] = useState('');

    const itemsPerPage = 4; // Show exactly 4 items per page to trigger pagination
    const isVerified = profile?.id_verified;

    useEffect(() => {
        setCurrentPage(1);
    }, [searchQuery, activeTab]);

    const fetchCounts = async () => {
        try {
            const counts = await marketService.getMyListingCounts();
            setTabCounts(counts);
        } catch (err) {
            console.error(err);
        }
    };

    const fetchMyListings = async () => {
        setLoading(true);
        try {
            const skip = (currentPage - 1) * itemsPerPage;
            const data = await marketService.getMyListings(activeTab, skip, itemsPerPage, searchQuery, sortBy);
            setListings(data.data || []);
            setTotalListings(data.total_count || 0);
        } catch (err) {
            console.error(err);
            setListings([]);
            setTotalListings(0);
        } finally {
            setLoading(false);
        }
    };

    const handleActionSuccess = () => {
        fetchMyListings();
        fetchCounts();
    };


    const handleDelete = async (listingId) => {
        if (listingId.startsWith("fake-")) {
            setListings(prev => prev.filter(item => item.id !== listingId));
            alert("Deleted mock listing successfully.");
            return;
        }
        if (window.confirm("Are you sure you want to delete this listing?")) {
            try {
                await marketService.deleteListing(listingId);
                handleActionSuccess();
            } catch (err) {
                alert(err.response?.data?.detail || "Delete failed");
            }
        }
    };

    const handleToggleStatus = async (listingId) => {
        if (listingId.startsWith("fake-")) {
            setListings(prev => prev.map(item => {
                if (item.id === listingId) {
                    const newStatus = item.status === 'ACTIVE' ? 'STOPPED' : 'ACTIVE';
                    return { ...item, status: newStatus };
                }
                return item;
            }));
            return;
        }
        try {
            await marketService.toggleListingStatus(listingId);
            handleActionSuccess();
        } catch (err) {
            alert(err.response?.data?.detail || "Status toggle failed");
        }
    };

    const handleRequestConfirmation = async (listingId) => {
        try {
            await marketService.requestWinnerConfirmation(listingId);
            handleActionSuccess();
            alert("Confirmation request sent to winner!");
        } catch (err) {
            alert(err.response?.data?.detail || "Request failed");
        }
    };

    const handleSkipWinner = async (listingId) => {
        if (!window.confirm("Are you sure you want to reject/skip this winner? The bid will move to the next highest bidder.")) return;
        try {
            await marketService.skipCurrentWinner(listingId);
            handleActionSuccess();
            alert("Skipped current winner. Moved to the next highest bidder!");
        } catch (err) {
            alert(err.response?.data?.detail || "Skip failed");
        }
    };

    useEffect(() => {
        fetchCounts();
    }, []);

    useEffect(() => {
        const timer = setTimeout(() => {
            fetchMyListings();
        }, 300);
        return () => clearTimeout(timer);
    }, [activeTab, currentPage, sortBy, searchQuery]);

    const tabs = [
        { id: 'active', label: 'Active', count: tabCounts.active },
        { id: 'scheduled', label: 'Scheduled', count: tabCounts.scheduled },
        { id: 'pending', label: 'Under Review', count: tabCounts.pending },
        { id: 'rejected', label: 'Rejected', count: tabCounts.rejected },
        { id: 'stopped', label: 'Stopped', count: tabCounts.stopped },
        { id: 'completed', label: 'Completed', count: tabCounts.completed }
    ];

    const totalPages = Math.ceil(totalListings / itemsPerPage);

    const getTabLabel = (tabId) => {
        const tab = tabs.find(t => t.id === tabId);
        return tab ? tab.label : 'Active';
    };

    return (
        <div className="space-y-8">
            {!isVerified && (
                <motion.div
                    initial={{ opacity: 0, y: -20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`border rounded-[2.5rem] p-8 flex flex-col md:flex-row items-center gap-8 shadow-sm ${
                        isSeller 
                            ? 'bg-[#eaeffa] border-[#b3c8ee] text-[#153f86]' 
                            : 'bg-[#EFF8E0] border-[#C9E79A] text-[#2E760D]'
                    }`}
                >
                    <div className="bg-white p-5 rounded-3xl shadow-sm shrink-0">
                        <ShieldCheck size={32} className={isSeller ? 'text-[#153f86]' : 'text-[#2E760D]'} />
                    </div>
                    <div className="flex-1 text-center md:text-left">
                        <h3 className="text-xl font-black mb-2">Verification Required</h3>
                        <p className="text-slate-600 text-sm leading-relaxed max-w-2xl font-medium">
                            Your account is currently undergoing verification. You can view your existing listings, but creating new listings or managing active ones requires admin approval.
                        </p>
                    </div>
                </motion.div>
            )}

            <div className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Enterprise Inventory</h2>
                        <p className="text-slate-500 font-medium text-sm">Manage your active sales and live auctions.</p>
                    </div>

                    <button
                        onClick={() => {
                            if (isVerified) {
                                setShowCreateForm(true);
                            } else {
                                alert("Verification required to create new listings.");
                            }
                        }}
                        disabled={!isVerified}
                        className={`w-full sm:w-auto px-6 py-3.5 text-white rounded-2xl font-bold hover:scale-[1.02] transition-all flex items-center justify-center gap-2 ${
                            isSeller 
                                ? 'bg-[#0f2d63] hover:bg-[#0a1f47] shadow-lg shadow-[#0f2d63]/20' 
                                : 'bg-[#2E760D] hover:bg-[#1B5E20] shadow-lg shadow-[#2E760D]/20'
                        } ${!isVerified ? 'opacity-50 cursor-not-allowed' : ''}`}
                    >
                        <Plus size={18} /> Create New Listing
                    </button>
                </div>

                {/* Search Bar */}
                <div className="relative w-full">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                    <input
                        type="text"
                        placeholder="Search listings..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full pl-11 pr-10 py-3 bg-slate-50/50 border border-slate-200 rounded-2xl text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-100 focus:border-slate-300 transition-all shadow-inner"
                    />
                    {searchQuery && (
                        <button 
                            onClick={() => setSearchQuery('')}
                            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                            <X size={16} />
                        </button>
                    )}
                </div>
            </div>

            {/* Status Pills Tabs UI */}
            <div className="flex overflow-x-auto gap-2 items-center pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
                {tabs.map(tab => {
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`flex items-center shrink-0 px-4 py-2.5 rounded-full text-[10px] sm:text-xs font-black uppercase tracking-widest transition-all ${
                                isActive 
                                    ? `${isSeller ? 'bg-[#0f2d63] shadow-[#0f2d63]/20' : 'bg-[#2E760D] shadow-[#2E760D]/20'} text-white shadow-md scale-105` 
                                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                            }`}
                        >
                            <span>{tab.label}</span>
                            <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-black ${
                                isActive 
                                    ? `${isSeller ? 'bg-[#153f86]' : 'bg-[#2E760D]'} text-white` 
                                    : 'bg-slate-100 text-slate-600'
                            }`}>
                                {tab.count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Active Section Title & Sort By */}
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 pt-1">
                <h3 className="text-base sm:text-xl font-black text-slate-900">{getTabLabel(activeTab)} Listings</h3>
                <div className="flex items-center gap-2">
                    <span className="hidden sm:block text-[10px] font-black text-slate-400 uppercase tracking-widest">Sort by:</span>
                    <div className="relative">
                        <button
                            onClick={() => setIsSortDropdownOpen(!isSortDropdownOpen)}
                            className={`bg-white border border-slate-200 rounded-xl px-3 py-1.5 sm:py-2 text-xs font-black text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1`}
                        >
                            <span>
                                {sortBy === 'latest' && 'Latest'}
                                {sortBy === 'oldest' && 'Oldest'}
                                {sortBy === 'priceLow' && 'Price: Low to High'}
                                {sortBy === 'priceHigh' && 'Price: High to Low'}
                            </span>
                            <span className="text-[8px] opacity-60">▼</span>
                        </button>

                        {isSortDropdownOpen && (
                            <>
                                {/* Click outside backdrop */}
                                <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setIsSortDropdownOpen(false)} />
                                
                                {/* Dropdown menu directly under the button */}
                                <div className="absolute right-0 mt-1 w-44 bg-white border border-slate-200 rounded-xl shadow-xl z-50 p-2 flex flex-col gap-0.5 animate-in fade-in slide-in-from-top-1 duration-100">
                                    {[
                                        ['latest', 'Latest'],
                                        ['oldest', 'Oldest'],
                                        ['priceLow', 'Price: Low to High'],
                                        ['priceHigh', 'Price: High to Low']
                                    ].map(([val, lbl]) => (
                                        <button
                                            key={val}
                                            onClick={() => {
                                                setSortBy(val);
                                                setIsSortDropdownOpen(false);
                                            }}
                                            className={`w-full text-left px-3 py-2 rounded-lg text-xs font-bold transition-all ${
                                                sortBy === val 
                                                    ? (isSeller ? 'bg-[#dce6f7] text-[#153f86]' : 'bg-[#EFF8E0] text-[#2E760D]') 
                                                    : 'text-[#465145] hover:bg-slate-50'
                                            }`}
                                        >
                                            {lbl}
                                        </button>
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-24 gap-4 bg-white border border-slate-200 rounded-[3rem] shadow-sm">
                    <div className={`size-16 border-8 border-slate-200 rounded-full animate-spin shadow-xl ${
                        isSeller ? 'border-t-[#153f86] shadow-[#153f86]/10' : 'border-t-[#2E760D] shadow-[#2E760D]/10'
                    }`} />
                    <p className="text-sm font-bold text-slate-500 uppercase tracking-widest animate-pulse">Loading Listings...</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
                    {listings.map(item => {
                        const isOrganic = item.farming_type?.toLowerCase().includes('organic') || item.farming_type === 'Organic';
                        const isItemVerified = item.is_verified || isVerified;
                        const mainImg = item.images?.length > 0 ? getMediaUrl(item.images[0]) : 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?q=80&w=600&auto=format&fit=crop';
                        const showDropdown = activeDropdown === item.id;

                        // Display check for primary buttons
                        const isEditable = item.status !== 'SOLD' && !(item.price_type === 'AUCTION' && item.bids_count > 0 && ['EXPIRED', 'WINNER_SELECTION'].includes(item.status));
                        const isToggleable = item.status === 'ACTIVE' || item.status === 'STOPPED';

                        return (
                            <div key={item.id} className="bg-white rounded-[2rem] border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col group relative">
                                
                                {/* Image Box */}
                                <div className="relative aspect-[4/3] overflow-hidden bg-slate-50 border-b border-slate-200">
                                    <img
                                        src={mainImg}
                                        alt={item.title}
                                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                    
                                    {/* Overlay Badges */}
                                    <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
                                        {isOrganic && (
                                            <span className={`text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider border shadow-sm ${
                                                isSeller 
                                                    ? 'bg-[#eaeffa] text-[#153f86] border-[#b3c8ee]' 
                                                    : 'bg-[#EFF8E0] text-[#2E760D] border-[#C9E79A]'
                                            }`}>
                                                Organic
                                            </span>
                                        )}
                                        {isItemVerified && (
                                            <span className={`text-white text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider shadow-sm ${
                                                isSeller ? 'bg-[#153f86]' : 'bg-[#2E760D]'
                                            }`}>
                                                Verified
                                            </span>
                                        )}
                                    </div>

                                    {/* Three dots button & dropdown overlay */}
                                    <div className="absolute top-3 right-3 z-20">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setActiveDropdown(showDropdown ? null : item.id);
                                            }}
                                            className="w-8 h-8 rounded-full bg-white/95 backdrop-blur-sm shadow hover:scale-105 transition-transform flex items-center justify-center text-slate-500 hover:text-slate-800"
                                        >
                                            <span className="font-black text-xs leading-none">•••</span>
                                        </button>
                                        
                                        {showDropdown && (
                                            <>
                                                <div className="fixed inset-0 z-30" onClick={(e) => {
                                                    e.stopPropagation();
                                                    setActiveDropdown(null);
                                                }} />
                                                
                                                <div className="absolute right-0 mt-2 w-44 bg-white border border-slate-200 rounded-2xl shadow-xl z-40 p-2 flex flex-col gap-1">
                                                    <button
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setActiveDropdown(null);
                                                            if (item.id.startsWith("fake-")) {
                                                                alert("Mock item details page.");
                                                            } else {
                                                                navigate(`/marketplace/${item.id}`);
                                                            }
                                                        }}
                                                        className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all flex items-center gap-2"
                                                    >
                                                        <ArrowUpRight size={13} className="text-slate-400" />
                                                        View Page
                                                    </button>
                                                    
                                                    {item.winner?.status === 'AWAITING_SELLER_REQUEST' && (
                                                        <>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setActiveDropdown(null);
                                                                    handleRequestConfirmation(item.id);
                                                                }}
                                                                className={`w-full text-left px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                                                                    isSeller ? 'text-[#153f86] hover:bg-[#eaeffa]' : 'text-[#2E760D] hover:bg-[#EFF8E0]'
                                                                }`}
                                                            >
                                                                <CheckCircle2 size={13} className={isSeller ? 'text-[#153f86]' : 'text-[#2E760D]'} />
                                                                Confirm Bid
                                                            </button>
                                                            <button
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setActiveDropdown(null);
                                                                    handleSkipWinner(item.id);
                                                                }}
                                                                className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-rose-50 transition-all flex items-center gap-2"
                                                            >
                                                                <X size={13} className="text-red-500" />
                                                                Reject Bid
                                                            </button>
                                                        </>
                                                    )}
                                                    
                                                    {item.status !== 'SOLD' && (
                                                        <button
                                                            onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    setActiveDropdown(null);
                                                                    handleDelete(item.id);
                                                            }}
                                                            className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold text-red-600 hover:bg-rose-50 transition-all flex items-center gap-2"
                                                        >
                                                            <Trash2 size={13} className="text-red-500" />
                                                            Delete Listing
                                                        </button>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Content Details Box */}
                                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                                    <div className="space-y-1">
                                        <h4 className="text-lg font-black text-slate-900 line-clamp-1 tracking-tight leading-tight">
                                            {item.product?.name || item.custom_product_name || 'General Product'}
                                        </h4>
                                        <p className="text-xs text-slate-400 flex items-center gap-1">
                                            <MapPin size={12} className="text-slate-400 shrink-0" />
                                            <span className="truncate">
                                                {item.pickup_village ? `${item.pickup_village}, ` : ''}
                                                {item.pickup_district || item.district || 'Unknown Location'}
                                            </span>
                                        </p>
                                    </div>

                                    {/* Stock and Price details */}
                                    <div className="grid grid-cols-2 gap-4 border-t border-b border-slate-100 py-3.5 my-1">
                                        <div>
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">Stock</span>
                                            <span className="text-sm font-black text-slate-900">{item.quantity} {item.unit}</span>
                                        </div>
                                        <div>
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider block">
                                                {item.price_type === 'AUCTION' ? 'Starting Bid' : 'Price'}
                                            </span>
                                            <span className={`text-sm font-black ${isSeller ? 'text-[#153f86]' : 'text-[#2E760D]'}`}>₹{item.base_price} / {item.unit}</span>
                                        </div>
                                    </div>

                                    {/* Status Dot */}
                                    <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-slate-650">
                                        <span className={`size-2 rounded-full ${
                                            item.status === 'ACTIVE' ? (isSeller ? 'bg-[#153f86]' : 'bg-[#2E760D]') : 
                                            item.status === 'PENDING' ? 'bg-amber-500' : 
                                            item.status === 'SCHEDULED' ? 'bg-amber-500' :
                                            item.status === 'REJECTED' ? 'bg-red-500' : 
                                            item.status === 'STOPPED' ? 'bg-orange-500' : 'bg-slate-400'
                                        }`} />
                                        <span>{item.status === 'PENDING' ? 'UNDER REVIEW' : item.status}</span>
                                    </div>

                                    {/* Countdown timer (if applicable) */}
                                    {((item.status === 'SCHEDULED') || (item.price_type === 'AUCTION')) && item.status !== 'SOLD' && item.status !== 'WINNER_SELECTION' && (
                                        <div className="bg-slate-50 px-4 py-2.5 rounded-xl border border-slate-200 flex items-center justify-center">
                                            <CountdownTimer 
                                                endTime={item.status === 'SCHEDULED' ? item.scheduled_start_time : item.auction_end_time} 
                                                status={item.status} 
                                                stoppedAt={item.stopped_at} 
                                                onEnd={handleActionSuccess} 
                                                isSeller={isSeller}
                                            />
                                        </div>
                                    )}

                                    {/* Action Buttons Row */}
                                    {(isEditable || isToggleable) && (
                                        <div className="flex gap-2.5 pt-1">
                                            {isEditable && (
                                                <button
                                                    onClick={() => setEditingListing(item)}
                                                    className="flex-1 flex items-center justify-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-black text-xs px-3 py-3 rounded-xl transition"
                                                >
                                                    <Edit3 size={13} />
                                                    Edit
                                                </button>
                                            )}
                                            {isToggleable && (
                                                <button
                                                    onClick={() => handleToggleStatus(item.id)}
                                                    className="flex-1 flex items-center justify-center gap-1.5 border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 font-black text-xs px-3 py-3 rounded-xl transition"
                                                >
                                                    {item.status === 'ACTIVE' ? <Square size={12} fill="currentColor" /> : <Play size={12} fill="currentColor" />}
                                                    {item.status === 'ACTIVE' ? 'Pause' : 'Start'}
                                                </button>
                                            )}
                                        </div>
                                    )}

                                    {/* Rejection Warning */}
                                    {item.status === 'REJECTED' && (
                                        <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-red-800 text-[10px] font-bold leading-normal">
                                            <span className="font-black block uppercase tracking-wider mb-1">Reason:</span>
                                            "{item.rejection_reason || 'Check fields or contact admin.'}"
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}

                    {totalListings === 0 && !loading && (
                        <div className="col-span-full py-20 bg-white border-2 border-dashed border-slate-200 rounded-[3rem] text-center p-8">
                            <Package size={48} className="mx-auto text-slate-200 mb-4" />
                            <p className="text-slate-400 font-bold">No {activeTab} listings found.</p>
                        </div>
                    )}
                </div>
            )}

            {/* Pagination Controls */}
            {totalListings > 0 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-8 border-t border-slate-200">
                    <div className="flex items-center gap-2">
                        {totalPages > 1 && (
                            <>
                                <button
                                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                    disabled={currentPage === 1}
                                    className={`w-8 h-8 border border-slate-200 rounded-lg flex items-center justify-center text-slate-650 transition-colors ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-50'}`}
                                >
                                    <ChevronLeft size={16} />
                                </button>
                                
                                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                                    const isActive = page === currentPage;
                                    return (
                                        <button
                                            key={page}
                                            onClick={() => setCurrentPage(page)}
                                            className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs transition-colors ${
                                                isActive
                                                    ? `${isSeller ? 'bg-[#0f2d63] shadow-[#0f2d63]/20' : 'bg-[#2E760D] shadow-[#2E760D]/20'} text-white shadow-sm`
                                                    : 'border border-slate-200 text-slate-650 hover:bg-slate-50'
                                            }`}
                                        >
                                            {page}
                                        </button>
                                    );
                                })}
                                
                                <button
                                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                    disabled={currentPage === totalPages}
                                    className={`w-8 h-8 border border-slate-200 rounded-lg flex items-center justify-center text-slate-650 transition-colors ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-50'}`}
                                >
                                    <ChevronRight size={16} />
                                </button>
                            </>
                        )}
                    </div>
                    
                    <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                        Showing {totalListings > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}-{Math.min(currentPage * itemsPerPage, totalListings)} of {totalListings} listings
                    </span>
                </div>
            )}

            <AnimatePresence>
                {(showCreateForm || editingListing) && (
                    <CreateListingForm
                        onClose={() => {
                            setShowCreateForm(false);
                            setEditingListing(null);
                        }}
                        onSuccess={() => {
                            setShowCreateForm(false);
                            setEditingListing(null);
                            handleActionSuccess();
                        }}
                        initialData={editingListing}
                        listingId={editingListing?.id}
                        isVerified={isVerified}
                        isSeller={!!profile?.seller_id}
                    />
                )}
            </AnimatePresence>
        </div>
    );
};

export default ListingManagement;
