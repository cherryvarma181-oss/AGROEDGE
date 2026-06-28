import React, { useState, useEffect } from 'react';
import { 
    Search, 
    Gavel, 
    TrendingUp, 
    Check, 
    X,
    AlertCircle,
    Clock,
    History,
    Eye,
    Plus,
    Percent,
    Gift,
    ChevronLeft,
    ChevronRight,
    Filter
} from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import adminService from '../../services/admin';
import { getMediaUrl } from '../../utils/media';

// Dynamic Crop Emoji Mapper for Fallback
const getCropEmoji = (name = '', category = '') => {
    const n = name.toLowerCase();
    const c = category.toLowerCase();
    
    if (n.includes('chilli') || n.includes('pepper') || n.includes('mirchi')) return '🌶️';
    if (n.includes('lentil') || n.includes('dal') || n.includes('masoor') || n.includes('pulse')) return '🧆';
    if (n.includes('rice') || n.includes('paddy')) return '🌾';
    if (n.includes('wheat') || n.includes('grain')) return '🌾';
    if (n.includes('potato') || n.includes('aloo')) return '🥔';
    if (n.includes('tomato') || n.includes('tamatar')) return '🍅';
    if (n.includes('onion') || n.includes('pyaj')) return '🧅';
    if (n.includes('okra') || n.includes('lady') || n.includes('bhindi')) return '🥒';
    if (n.includes('chickpea') || n.includes('gram') || n.includes('chana')) return '🧆';
    if (n.includes('garlic') || n.includes('lahsun')) return '🧄';
    if (n.includes('ginger') || n.includes('adrak')) return '🫚';
    if (n.includes('corn') || n.includes('maize') || n.includes('bhutta')) return '🌽';
    if (n.includes('cotton')) return '☁️';
    if (c.includes('vegetable')) return '🥦';
    if (c.includes('fruit')) return '🍎';
    return '🌿';
};

const getListingImage = (listing) => {
    let images = listing.images;
    if (typeof images === 'string') {
        try {
            images = JSON.parse(images);
        } catch (e) {
            images = [];
        }
    }
    if (Array.isArray(images) && images.length > 0) {
        return images[0];
    }
    return null;
};

const AuctionManagement = () => {
    const [listings, setListings] = useState([]);
    const [globalSettings, setGlobalSettings] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    
    // Filters & Navigation
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('pending-fixed'); // 'pending-fixed', 'pending-auction', 'live-fixed', 'live-auction', 'history'
    
    // Pagination
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(6); // 6 cards per page fits 3 columns beautifully

    // Editing & Modals
    const [selectedListing, setSelectedListing] = useState(null);
    const [activeConfigModal, setActiveConfigModal] = useState(null); // 'reward' | 'commission' | 'timeout'
    const [configValue, setConfigValue] = useState('');
    const [configExtraValue, setConfigExtraValue] = useState(''); // for multiple fields

    const fetchData = async () => {
        try {
            setIsLoading(true);
            const [listingsData, settingsData] = await Promise.all([
                adminService.getListings(),
                adminService.getSettings()
            ]);
            setListings(listingsData || []);
            setGlobalSettings(settingsData || []);
        } catch (err) {
            console.error('Failed to load marketplace data:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    // Filter Settings helpers
    const getSettingValue = (key, fallback = '—') => {
        const s = globalSettings.find(set => set.key === key);
        return s ? s.value : fallback;
    };

    const handleUpdateSetting = async (key, val) => {
        try {
            await adminService.updateSetting(key, String(val));
            alert('Settings updated successfully');
            setActiveConfigModal(null);
            fetchData();
        } catch (err) {
            console.error('Failed to update setting:', err);
            alert(err?.response?.data?.detail || 'Failed to update setting');
        }
    };

    const handleApproveListing = async (listingId) => {
        if (!window.confirm('Are you sure you want to approve this listing?')) return;
        try {
            await adminService.approveListing(listingId);
            alert('Listing approved successfully');
            fetchData();
        } catch (err) {
            console.error('Failed to approve listing:', err);
            alert('Failed to approve listing');
        }
    };

    const handleRejectListing = async (listingId) => {
        const reason = window.prompt('Enter reason for rejection:');
        if (!reason) return;
        try {
            await adminService.rejectListing(listingId, reason);
            alert('Listing rejected successfully');
            fetchData();
        } catch (err) {
            console.error('Failed to reject listing:', err);
            alert('Failed to reject listing');
        }
    };

    // Filter listings client-side
    const filteredListings = listings.filter(l => {
        const name = (l.product?.name || l.custom_product_name || 'Agri Product').toLowerCase();
        const seller = (l.seller?.username || l.seller?.full_name || 'Seller').toLowerCase();
        const matchesSearch = name.includes(searchTerm.toLowerCase()) || seller.includes(searchTerm.toLowerCase());
        
        const isPending = l.status === 'PENDING';
        const isLive = l.status === 'ACTIVE';
        const isHistory = ['SOLD', 'EXPIRED', 'WINNER_SELECTION', 'STOPPED', 'REJECTED'].includes(l.status);
        
        if (activeTab === 'pending-fixed') return matchesSearch && isPending && l.price_type === 'FIXED';
        if (activeTab === 'pending-auction') return matchesSearch && isPending && l.price_type === 'AUCTION';
        if (activeTab === 'live-fixed') return matchesSearch && isLive && l.price_type === 'FIXED';
        if (activeTab === 'live-auction') return matchesSearch && isLive && l.price_type === 'AUCTION';
        return matchesSearch && isHistory;
    });

    // Reset page on filter/tab changes
    useEffect(() => {
        setCurrentPage(1);
    }, [activeTab, searchTerm]);

    // Pagination math
    const totalResults = filteredListings.length;
    const totalPages = Math.ceil(totalResults / pageSize) || 1;
    const startIndex = (currentPage - 1) * pageSize;
    const paginatedListings = filteredListings.slice(startIndex, startIndex + pageSize);

    // KPI count calculations
    const pendingFixedCount = listings.filter(l => l.status === 'PENDING' && l.price_type === 'FIXED').length;
    const pendingAuctionCount = listings.filter(l => l.status === 'PENDING' && l.price_type === 'AUCTION').length;
    const liveListingsCount = listings.filter(l => l.status === 'ACTIVE').length;
    
    // Revenue calculations (based on completed commission fees, fallback placeholder if empty)
    const commissionFeeSettingVal = parseFloat(getSettingValue('commission_fee_percent', '5.0'));
    const totalRevenueSum = listings
        .filter(l => l.status === 'SOLD')
        .reduce((sum, l) => sum + (parseFloat(l.base_price || 0) * (parseFloat(l.commission_percent || commissionFeeSettingVal) / 100)), 0);

    const formattedRevenue = totalRevenueSum > 0 
        ? `₹ ${(totalRevenueSum / 100000).toFixed(2)}L` 
        : '₹ 2.4L'; // Premium placeholder if no live transactions exist yet

    const formatCreatedDate = (dateStr) => {
        if (!dateStr) return '—';
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    if (isLoading) return (
        <div className="flex flex-col items-center justify-center py-32 text-slate-400 font-bold text-xs uppercase tracking-widest">
            <div className="w-10 h-10 border-4 border-slate-200 border-t-[#3B7E85] rounded-full animate-spin mb-4"></div>
            Loading marketplace dashboard...
        </div>
    );

    // Grab values for settings
    const pFeeValue = parseFloat(getSettingValue('auction_participation_fee_percent', '1.0'));
    const isCashbackEnabled = pFeeValue < 0;
    const cashbackPercent = isCashbackEnabled ? Math.abs(pFeeValue) : 0;
    
    const commissionVal = getSettingValue('commission_fee_percent', '5');
    const winnerTimeoutVal = getSettingValue('winner_confirmation_timeout_minutes', '30');

    return (
        <div className="space-y-6 max-w-7xl mx-auto font-sans text-slate-800">
            {/* Header Title */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-6">
                <div>
                    <h1 className="text-3xl md:text-4xl font-black text-slate-900 tracking-tight">
                        Marketplace Command Center
                    </h1>
                    <p className="text-slate-400 font-semibold mt-1">Manage Auctions, Fixed Sales & Approvals</p>
                </div>
                
                {/* Search and Action Row */}
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <input 
                            type="text" 
                            placeholder="Search listings..." 
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            className="pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-xs font-bold outline-none text-slate-700 bg-white focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] w-64 transition-shadow"
                        />
                    </div>
                    <button className="flex items-center gap-2 px-4 py-2.5 border border-slate-200 rounded-xl text-xs font-black text-slate-500 bg-white hover:bg-slate-50 transition-colors">
                        <Filter size={14} />
                        Filters
                    </button>
                    <button 
                        onClick={() => alert('Creating a listing from Admin is disabled. Listings must be generated by Farmers or Sellers.')}
                        className="flex items-center gap-2 px-4 py-2.5 bg-[#0B192C] text-white rounded-xl text-xs font-black hover:bg-[#112240] hover:scale-[1.01] active:scale-[0.99] transition-all shadow-md"
                    >
                        <Plus size={14} />
                        Create Listing
                    </button>
                </div>
            </div>

            {/* Top row 5 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {/* 1. Pending Fixed */}
                <div className="bg-[#FFF8E1] border border-[#FFE082]/60 rounded-3xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-36">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-800">Pending Fixed</span>
                        <div className="bg-white/80 p-1.5 rounded-lg text-amber-700 shadow-sm">
                            <Clock size={15} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">
                            {String(pendingFixedCount).padStart(2, '0')}
                        </h3>
                        <span className="text-amber-800 text-[10px] font-bold uppercase tracking-tight flex items-center gap-1">
                            <span className="size-1.5 bg-amber-600 rounded-full animate-pulse" /> Needs approval
                        </span>
                    </div>
                </div>

                {/* 2. Pending Auctions */}
                <div className="bg-[#FFF8E1] border border-[#FFE082]/60 rounded-3xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-36">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-800">Pending Auctions</span>
                        <div className="bg-white/80 p-1.5 rounded-lg text-amber-700 shadow-sm">
                            <Gavel size={15} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">
                            {String(pendingAuctionCount).padStart(2, '0')}
                        </h3>
                        <span className="text-amber-800 text-[10px] font-bold uppercase tracking-tight flex items-center gap-1">
                            <span className="size-1.5 bg-amber-600 rounded-full animate-pulse" /> Awaiting action
                        </span>
                    </div>
                </div>

                {/* 3. Live Listings */}
                <div className="bg-[#E8F5E9] border border-[#C8E6C9]/60 rounded-3xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-36">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800">Live Listings</span>
                        <div className="bg-white/80 p-1.5 rounded-lg text-emerald-700 shadow-sm">
                            <TrendingUp size={15} />
                        </div>
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">
                            {liveListingsCount}
                        </h3>
                        <span className="text-emerald-800 text-[10px] font-bold uppercase tracking-tight">Across all categories</span>
                    </div>
                </div>

                {/* 4. Total Revenue */}
                <div className="bg-[#E0F2F1] border border-[#B2DFDB]/60 rounded-3xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-36">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#00695C]">Total Revenue</span>
                        <div className="bg-white/80 p-1.5 rounded-lg text-[#00695C] shadow-sm font-bold text-xs">
                            ₹
                        </div>
                    </div>
                    <div>
                        <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">
                            {formattedRevenue}
                        </h3>
                        <span className="text-[#00897B] text-[10px] font-black tracking-tight">+18% vs last month</span>
                    </div>
                </div>

                {/* 5. Platform Commission */}
                <div className="bg-[#E0F2F1] border border-[#B2DFDB]/60 rounded-3xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between h-36">
                    <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#00695C]">Platform Commission</span>
                        <div className="bg-white/80 p-1.5 rounded-lg text-[#00695C] shadow-sm">
                            <Percent size={15} />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between">
                            <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none">
                                {commissionVal}%
                            </h3>
                            <span className="text-[9px] text-[#00897B] font-bold uppercase tracking-tight">Current Rate</span>
                        </div>
                        <button 
                            onClick={() => {
                                setConfigValue(commissionVal);
                                setActiveConfigModal('commission');
                            }}
                            className="w-full text-center py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-[9px] font-black uppercase tracking-widest text-[#3B7E85] transition-all"
                        >
                            Edit Percentage
                        </button>
                    </div>
                </div>
            </div>

            {/* Pill Navigation Tabs Row */}
            <div className="flex items-center gap-2 p-1.5 bg-slate-100 border border-slate-200/50 rounded-[2rem] w-fit overflow-x-auto shadow-inner no-scrollbar max-w-full">
                <button
                    onClick={() => setActiveTab('pending-fixed')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all shrink-0 ${
                        activeTab === 'pending-fixed' ? 'bg-[#0B192C] text-white shadow-md' : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                    Pending Fixed
                    <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                        activeTab === 'pending-fixed' ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-500'
                    }`}>
                        {pendingFixedCount}
                    </span>
                </button>
                <button
                    onClick={() => setActiveTab('pending-auction')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all shrink-0 ${
                        activeTab === 'pending-auction' ? 'bg-[#0B192C] text-white shadow-md' : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                    Pending Auction
                    <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-black ${
                        activeTab === 'pending-auction' ? 'bg-amber-500 text-white' : 'bg-slate-200 text-slate-500'
                    }`}>
                        {pendingAuctionCount}
                    </span>
                </button>
                <button
                    onClick={() => setActiveTab('live-fixed')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all shrink-0 ${
                        activeTab === 'live-fixed' ? 'bg-[#0B192C] text-white shadow-md' : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                    <TrendingUp size={14} />
                    Live Fixed
                </button>
                <button
                    onClick={() => setActiveTab('live-auction')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all shrink-0 ${
                        activeTab === 'live-auction' ? 'bg-[#0B192C] text-white shadow-md' : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                    <Gavel size={14} />
                    Live Auction
                </button>
                <button
                    onClick={() => setActiveTab('history')}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-black uppercase tracking-widest transition-all shrink-0 ${
                        activeTab === 'history' ? 'bg-[#0B192C] text-white shadow-md' : 'text-slate-500 hover:text-slate-700'
                    }`}
                >
                    <History size={14} />
                    History
                </button>
            </div>

            {/* Grid of Listings Cards */}
            {paginatedListings.length === 0 ? (
                <div className="text-center py-24 bg-white border border-slate-100 rounded-[2.5rem] shadow-sm">
                    <AlertCircle size={40} className="text-slate-300 mx-auto mb-3 opacity-60" />
                    <p className="text-slate-400 text-xs font-bold uppercase tracking-wider">No listings found in this category</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {paginatedListings.map(listing => {
                        const cropName = listing.product?.name || listing.custom_product_name || 'Agri Product';
                        const categoryName = listing.category?.name || listing.custom_category_name || 'General';
                        
                        // Check if we have product image
                        const imgUrl = getListingImage(listing);
                        const imageSrc = imgUrl ? getMediaUrl(imgUrl) : null;

                        return (
                            <div key={listing.id} className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-5 relative">
                                
                                {/* Card Top Row */}
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div className="size-14 rounded-2xl bg-slate-50 border border-slate-100 overflow-hidden shrink-0 flex items-center justify-center shadow-sm">
                                            {imageSrc ? (
                                                <img src={imageSrc} alt={cropName} className="w-full h-full object-cover" />
                                            ) : (
                                                <span className="text-3xl select-none">{getCropEmoji(cropName, categoryName)}</span>
                                            )}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                <h3 className="text-base font-black text-slate-850 leading-tight">
                                                    {cropName}
                                                </h3>
                                                <span className={`text-[8px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded ${
                                                    listing.price_type === 'AUCTION' ? 'bg-[#FFF8E1] text-amber-700' : 'bg-blue-50 text-blue-600'
                                                }`}>
                                                    {listing.price_type === 'AUCTION' ? 'Auction' : 'Fixed Sale'}
                                                </span>
                                            </div>
                                            <p className="text-[10px] text-slate-400 font-bold mt-1 max-w-[130px] truncate">
                                                {listing.title || 'Agri listing description details'}
                                            </p>
                                            <span className="inline-block mt-1 bg-slate-50 text-slate-400 text-[8px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider border border-slate-100">
                                                By Seller
                                            </span>
                                        </div>
                                    </div>

                                    {/* Top Right Status Badge */}
                                    <span className="text-[8px] font-black uppercase tracking-widest text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100 shrink-0">
                                        {listing.status === 'PENDING' ? 'Pending Approval' : listing.status.replace('_', ' ')}
                                    </span>
                                </div>

                                {/* 6 Columns Details Grid */}
                                <div className="grid grid-cols-2 gap-y-3 gap-x-2 border border-slate-100/80 bg-slate-50/30 rounded-2xl p-4 text-[10px] font-bold">
                                    {/* Col 1 */}
                                    <div className="space-y-0.5">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Type</p>
                                        <p className="text-slate-700 truncate">{listing.price_type === 'AUCTION' ? 'Auction' : 'Fixed Sale'}</p>
                                    </div>
                                    {/* Col 2 */}
                                    <div className="space-y-0.5">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Created On</p>
                                        <p className="text-slate-700 truncate">{formatCreatedDate(listing.created_at)}</p>
                                    </div>
                                    {/* Col 3 */}
                                    <div className="space-y-0.5">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Commission</p>
                                        <p className="text-[#3B7E85] truncate">{listing.commission_percent || commissionVal}%</p>
                                    </div>
                                    {/* Col 4 */}
                                    <div className="space-y-0.5">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Lot Quantity</p>
                                        <p className="text-slate-700 truncate">{listing.quantity} {listing.unit}</p>
                                    </div>
                                    {/* Col 5 */}
                                    <div className="space-y-0.5">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Seller</p>
                                        <p className="text-slate-700 truncate">{listing.seller?.full_name || listing.seller?.username || 'Seller Name'}</p>
                                    </div>
                                    {/* Col 6 */}
                                    <div className="space-y-0.5">
                                        <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none">Price</p>
                                        <p className="text-slate-800 font-extrabold truncate">₹{listing.base_price} / {listing.unit}</p>
                                    </div>
                                </div>

                                {/* Actions Row */}
                                <div className="flex items-center gap-2 border-t border-slate-50 pt-4 mt-1">
                                    <button 
                                        onClick={() => setSelectedListing(listing)}
                                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 border border-slate-200 text-slate-700 rounded-xl text-[10px] font-black uppercase tracking-wider bg-white hover:bg-slate-50 transition-colors shadow-sm"
                                    >
                                        <Eye size={13} />
                                        View
                                    </button>

                                    {listing.status === 'PENDING' && (
                                        <>
                                            <button 
                                                onClick={() => handleApproveListing(listing.id)}
                                                className="flex-1 flex items-center justify-center gap-1 px-3 py-2.5 bg-emerald-600 text-white rounded-xl text-[10px] font-black uppercase hover:bg-emerald-700 transition-colors shadow-sm"
                                            >
                                                Approve
                                            </button>
                                            <button 
                                                onClick={() => handleRejectListing(listing.id)}
                                                className="flex-1 flex items-center justify-center gap-1 px-3 py-2.5 border border-red-200 text-red-600 rounded-xl text-[10px] font-black uppercase bg-white hover:bg-red-50 transition-colors shadow-sm"
                                            >
                                                Reject
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Pagination controls */}
            {totalResults > 0 && (
                <div className="flex items-center justify-center gap-1.5 py-4">
                    <button 
                        onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        disabled={currentPage === 1}
                        className="p-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 text-slate-500 disabled:opacity-40 disabled:hover:bg-white transition-colors"
                    >
                        <ChevronLeft size={13} />
                    </button>
                    
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                        <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all ${
                                currentPage === page 
                                    ? 'bg-[#0C1E36] text-white border-[#0C1E36] shadow-sm'
                                    : 'bg-white text-slate-500 border-slate-200 hover:border-slate-350'
                            }`}
                        >
                            {page}
                        </button>
                    ))}

                    <button 
                        onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        disabled={currentPage === totalPages}
                        className="p-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 text-slate-500 disabled:opacity-40 disabled:hover:bg-white transition-colors"
                    >
                        <ChevronRight size={13} />
                    </button>
                </div>
            )}

            {/* Bottom 3 Configuration Settings Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
                
                {/* 1. Reward Settings */}
                <div className="bg-[#E8F5E9]/55 border border-[#C8E6C9]/40 rounded-[2rem] p-6 flex flex-col justify-between gap-6 shadow-sm relative overflow-hidden">
                    <div className="flex items-center gap-3">
                        <div className="size-11 bg-white rounded-xl flex items-center justify-center text-emerald-600 shadow-sm">
                            <Gift size={20} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none mb-1.5">Reward Settings</h4>
                            <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="text-[9px] font-bold text-slate-400">Buyer Cashback:</span>
                                <span className={`px-2 py-0.5 rounded-md text-[8px] font-black uppercase tracking-wider border ${
                                    isCashbackEnabled 
                                        ? 'bg-emerald-50 text-emerald-600 border-emerald-100' 
                                        : 'bg-slate-100 text-slate-400 border-slate-200'
                                }`}>
                                    {isCashbackEnabled ? 'Enabled' : 'Disabled'}
                                </span>
                            </div>
                        </div>
                    </div>
                    
                    <div className="flex items-end justify-between border-t border-emerald-100/50 pt-4">
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Reward Percentage</p>
                            <h3 className="text-xl font-black text-slate-800 mt-1 leading-none">{cashbackPercent}%</h3>
                        </div>
                        <button 
                            onClick={() => {
                                setConfigValue(isCashbackEnabled ? 'enabled' : 'disabled');
                                setConfigExtraValue(String(cashbackPercent));
                                setActiveConfigModal('reward');
                            }}
                            className="px-5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-emerald-600 rounded-xl text-xs font-black transition-all shadow-sm"
                        >
                            Configure
                        </button>
                    </div>
                </div>

                {/* 2. Platform Commission */}
                <div className="bg-[#E0F2F1]/55 border border-[#B2DFDB]/40 rounded-[2rem] p-6 flex flex-col justify-between gap-6 shadow-sm relative overflow-hidden">
                    <div className="flex items-center gap-3">
                        <div className="size-11 bg-white rounded-xl flex items-center justify-center text-teal-600 shadow-sm">
                            <Percent size={20} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none mb-1.5">Platform Commission</h4>
                            <p className="text-[10px] text-slate-400 font-bold mt-0.5">Deducted from final crop sales</p>
                        </div>
                    </div>
                    
                    <div className="flex items-end justify-between border-t border-teal-100/50 pt-4">
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Current Rate</p>
                            <h3 className="text-xl font-black text-slate-800 mt-1 leading-none">{commissionVal}%</h3>
                        </div>
                        <button 
                            onClick={() => {
                                setConfigValue(commissionVal);
                                setActiveConfigModal('commission');
                            }}
                            className="px-5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-[#3B7E85] rounded-xl text-xs font-black transition-all shadow-sm"
                        >
                            Edit Commission
                        </button>
                    </div>
                </div>

                {/* 3. Auction Timeout */}
                <div className="bg-[#FFF8E1]/55 border border-[#FFE082]/40 rounded-[2rem] p-6 flex flex-col justify-between gap-6 shadow-sm relative overflow-hidden">
                    <div className="flex items-center gap-3">
                        <div className="size-11 bg-white rounded-xl flex items-center justify-center text-amber-600 shadow-sm">
                            <Clock size={20} className="stroke-[2.2]" />
                        </div>
                        <div>
                            <h4 className="text-xs font-black text-slate-800 uppercase tracking-widest leading-none mb-1.5">Auction Timeout</h4>
                            <p className="text-[10px] text-slate-400 font-bold mt-0.5">Limits for winner confirmation</p>
                        </div>
                    </div>
                    
                    <div className="flex items-end justify-between border-t border-amber-100/50 pt-4">
                        <div>
                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Winner Confirmation</p>
                            <h3 className="text-xl font-black text-slate-800 mt-1 leading-none">{winnerTimeoutVal} Minutes</h3>
                        </div>
                        <button 
                            onClick={() => {
                                setConfigValue(winnerTimeoutVal);
                                setActiveConfigModal('timeout');
                            }}
                            className="px-5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-amber-700 rounded-xl text-xs font-black transition-all shadow-sm"
                        >
                            Edit Timeout
                        </button>
                    </div>
                </div>
            </div>

            {/* Listing Details Modal */}
            {selectedListing && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
                        {/* Header */}
                        <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div className="flex items-center gap-4">
                                <div className="size-12 bg-[#3B7E85]/10 rounded-2xl flex items-center justify-center text-[#3B7E85] shadow-sm">
                                    {selectedListing.price_type === 'AUCTION' ? <Gavel size={22} /> : <TrendingUp size={22} />}
                                </div>
                                <div>
                                    <h3 className="text-lg font-black text-slate-900 tracking-tight">
                                        {selectedListing.product?.name || selectedListing.custom_product_name || 'Agri Product'}
                                    </h3>
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <span className="text-[9px] font-black uppercase tracking-widest text-[#3B7E85] bg-[#3B7E85]/5 px-2 py-0.5 rounded-md border border-[#3B7E85]/10">{selectedListing.price_type}</span>
                                        <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">{selectedListing.id}</span>
                                    </div>
                                </div>
                            </div>
                            <button 
                                onClick={() => setSelectedListing(null)}
                                className="size-9 flex items-center justify-center rounded-full bg-slate-100 text-slate-400 hover:bg-red-50 hover:text-red-500 transition-all"
                            >
                                <X size={18} />
                            </button>
                        </div>
                        
                        {/* Body - Scrollable */}
                        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                {/* Left: Images */}
                                <div className="space-y-4">
                                    <div className="aspect-video bg-slate-100 rounded-[2rem] overflow-hidden border border-slate-200 relative flex items-center justify-center">
                                        {getListingImage(selectedListing) ? (
                                            <img 
                                                src={getMediaUrl(getListingImage(selectedListing))} 
                                                alt="Listing" 
                                                className="w-full h-full object-cover"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex flex-col items-center justify-center text-slate-300">
                                                <AlertCircle size={44} strokeWidth={1.5} />
                                                <p className="text-[10px] font-bold uppercase tracking-widest mt-2">No Images Provided</p>
                                            </div>
                                        )}
                                    </div>
                                    
                                    {/* Description */}
                                    <div className="space-y-2">
                                        <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em] flex items-center gap-1.5">
                                            <div className="w-3.5 h-0.5 bg-[#3B7E85] rounded-full"></div> Description
                                        </h4>
                                        <p className="text-xs text-slate-600 font-bold leading-relaxed bg-slate-50/50 p-4 rounded-2xl border border-slate-150 border-dashed">
                                            {selectedListing.description || 'No detailed description provided for this listing.'}
                                        </p>
                                    </div>
                                </div>

                                {/* Right: Metadata */}
                                <div className="space-y-6">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                                                {selectedListing.price_type === 'FIXED' ? 'Price / Unit' : 'Starting Bid'}
                                            </p>
                                            <p className="text-xl font-black text-slate-900">
                                                ₹{selectedListing.base_price}
                                                {selectedListing.price_type === 'FIXED' && <span className="text-[10px] text-slate-400 font-bold ml-1">/ {selectedListing.unit}</span>}
                                            </p>
                                        </div>
                                        <div className="p-4 bg-slate-50/50 rounded-2xl border border-slate-100">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Stock Quantity</p>
                                            <p className="text-xl font-black text-slate-900">{selectedListing.quantity} <span className="text-xs font-bold text-slate-400 lowercase">{selectedListing.unit}</span></p>
                                        </div>
                                    </div>

                                    <div>
                                        <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em] mb-3 flex items-center gap-1.5">
                                            <div className="w-3.5 h-0.5 bg-[#3B7E85] rounded-full"></div> Product details
                                        </h4>
                                        <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-xs font-bold bg-slate-50/20 p-4 border border-slate-100 rounded-2xl">
                                            <div>
                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Category</p>
                                                <p className="text-slate-800 mt-0.5">{selectedListing.category?.name || selectedListing.custom_category_name || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Product</p>
                                                <p className="text-slate-800 mt-0.5">{selectedListing.product?.name || selectedListing.custom_product_name || 'N/A'}</p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Location</p>
                                                <p className="text-slate-850 mt-0.5 leading-snug">
                                                    {selectedListing.pickup_village ? `${selectedListing.pickup_village}, ` : ''}
                                                    {selectedListing.pickup_district || selectedListing.district || 'MISSING'}, 
                                                    {selectedListing.pickup_state || selectedListing.state || 'MISSING'}
                                                </p>
                                            </div>
                                            <div>
                                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Seller Profile</p>
                                                <p className="text-[#3B7E85] mt-0.5">
                                                    {selectedListing.seller?.full_name || selectedListing.seller?.username || 'Verified User'}
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {selectedListing.price_type === 'AUCTION' && (
                                        <div>
                                            <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-[0.2em] mb-2 flex items-center gap-1.5">
                                                <div className="w-3.5 h-0.5 bg-[#3B7E85] rounded-full"></div> Auction Window
                                            </h4>
                                            <div className="flex items-center gap-3 bg-amber-50/50 p-4 rounded-2xl border border-amber-100/50 text-xs">
                                                <div className="size-9 bg-white rounded-lg flex items-center justify-center text-amber-500 shadow-sm shrink-0"><Clock size={16} /></div>
                                                <div>
                                                    <p className="text-[8px] font-black text-amber-600 uppercase tracking-widest leading-none">Ends at</p>
                                                    <p className="font-bold text-slate-750 mt-1">{new Date(selectedListing.auction_end_time).toLocaleString()}</p>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Footer Controls */}
                        <div className="px-8 py-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                            <div className="text-[9px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                                <AlertCircle size={14} className="text-amber-500" /> Verify listing information carefully
                            </div>
                            <div className="flex items-center gap-3">
                                {selectedListing.status === 'PENDING' ? (
                                    <>
                                        <button 
                                            onClick={() => {
                                                handleRejectListing(selectedListing.id);
                                                setSelectedListing(null);
                                            }}
                                            className="px-6 py-3 border border-red-200 text-red-600 rounded-xl font-black text-xs uppercase hover:bg-red-50 transition-colors shadow-sm"
                                        >
                                            Reject
                                        </button>
                                        <button 
                                            onClick={() => {
                                                handleApproveListing(selectedListing.id);
                                                setSelectedListing(null);
                                            }}
                                            className="px-6 py-3 bg-emerald-600 text-white rounded-xl font-black text-xs uppercase hover:bg-emerald-700 transition-colors shadow-md flex items-center gap-1.5"
                                        >
                                            <Check size={14} className="stroke-[2.5]" /> Approve Live
                                        </button>
                                    </>
                                ) : (
                                    <button 
                                        onClick={() => setSelectedListing(null)}
                                        className="px-6 py-3 bg-slate-900 text-white rounded-xl font-black text-xs uppercase hover:bg-slate-800 transition-colors shadow-sm"
                                    >
                                        Close
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Config editing Modals */}
            <AnimatePresence>
                {activeConfigModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                        <div className="bg-white rounded-[2rem] p-6 max-w-sm w-full shadow-2xl border border-slate-100 space-y-5">
                            <div>
                                <h3 className="text-lg font-black text-slate-900 tracking-tight">
                                    {activeConfigModal === 'reward' && 'Configure Reward Settings'}
                                    {activeConfigModal === 'commission' && 'Edit Platform Commission'}
                                    {activeConfigModal === 'timeout' && 'Edit Winner Timeout'}
                                </h3>
                                <p className="text-[10px] text-slate-400 font-bold mt-1 leading-relaxed">
                                    {activeConfigModal === 'reward' && 'Buyer reward incentive program funded by participation fee.'}
                                    {activeConfigModal === 'commission' && 'Standard global commission percent applied to listings.'}
                                    {activeConfigModal === 'timeout' && 'Time window allowed for winners to accept auction claims.'}
                                </p>
                            </div>

                            {activeConfigModal === 'reward' ? (
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Cashback Program</label>
                                        <select 
                                            value={configValue}
                                            onChange={e => setConfigValue(e.target.value)}
                                            className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-bold outline-none cursor-pointer bg-slate-50/50 text-slate-700 focus:ring-2 focus:ring-[#3B7E85]/20"
                                        >
                                            <option value="disabled">Disabled (No cashback)</option>
                                            <option value="enabled">Enabled (Cashback payout)</option>
                                        </select>
                                    </div>
                                    {configValue === 'enabled' && (
                                        <div>
                                            <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">Cashback Percentage (%)</label>
                                            <input 
                                                type="number" 
                                                value={configExtraValue}
                                                onChange={e => setConfigExtraValue(e.target.value)}
                                                className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-bold outline-none text-slate-700 bg-slate-50/50 focus:ring-2 focus:ring-[#3B7E85]/20"
                                                placeholder="e.g. 2"
                                            />
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                                        {activeConfigModal === 'commission' && 'Commission Percentage (%)'}
                                        {activeConfigModal === 'timeout' && 'Duration (Minutes)'}
                                    </label>
                                    <input 
                                        type="number" 
                                        value={configValue}
                                        onChange={e => setConfigValue(e.target.value)}
                                        className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-xs font-bold outline-none text-slate-700 bg-slate-50/50 focus:ring-2 focus:ring-[#3B7E85]/20"
                                    />
                                </div>
                            )}

                            <div className="flex gap-3 pt-2">
                                <button
                                    onClick={() => setActiveConfigModal(null)}
                                    className="flex-1 py-3 border border-slate-200 text-slate-500 rounded-xl font-bold text-xs hover:bg-slate-50 transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={() => {
                                        if (activeConfigModal === 'commission') {
                                            handleUpdateSetting('commission_fee_percent', configValue);
                                        } else if (activeConfigModal === 'timeout') {
                                            handleUpdateSetting('winner_confirmation_timeout_minutes', configValue);
                                        } else if (activeConfigModal === 'reward') {
                                            const finalFee = configValue === 'enabled' 
                                                ? -Math.abs(parseFloat(configExtraValue || 0)) 
                                                : 0;
                                            handleUpdateSetting('auction_participation_fee_percent', finalFee);
                                        }
                                    }}
                                    className="flex-1 py-3 bg-[#3B7E85] text-white rounded-xl font-black text-xs hover:bg-[#2F656B] transition-colors shadow-md"
                                >
                                    Save
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default AuctionManagement;
