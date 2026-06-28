import React, { useState, useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Search, Filter, Calendar, MapPin, Package, PhoneCall,
    TrendingUp, ChevronRight, Sprout, X, User, ShieldCheck,
    MessageSquare, CheckCircle2, ArrowRight, AlertCircle, Plus,
    Clock, Shield, Star, Info
} from 'lucide-react';
import requirementService from '../../services/requirement';
import marketService from '../../services/market';


const demandCache = {
    requirements: null,
    myListings: null
};

const DemandBoard = ({ isSeller = false }) => {
    const [requirements, setRequirements] = useState(demandCache.requirements || []);
    const [myListings, setMyListings] = useState(demandCache.myListings || []);
    const [loading, setLoading] = useState(!demandCache.requirements);
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedReq, setSelectedReq] = useState(null);
    const [showMatchModal, setShowMatchModal] = useState(false);
    const [matchingListings, setMatchingListings] = useState([]);
    const [searchParams, setSearchParams] = useSearchParams();
    const navigate = useNavigate();

    const fetchData = async () => {
        if (!demandCache.requirements) {
            setLoading(true);
        }
        try {
            const [reqData, listingsData] = await Promise.all([
                requirementService.getRequirements(),
                marketService.getMyListings()
            ]);
            const finalReqs = reqData || [];
            setRequirements(finalReqs);
            setMyListings(listingsData || []);
            
            demandCache.requirements = finalReqs;
            demandCache.myListings = listingsData || [];
        } catch (err) {
            console.error('Error fetching demand board data:', err);
            if (!demandCache.requirements) {
                setRequirements([]);
                setMyListings([]);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const filteredRequirements = requirements.filter(req =>
        req.crop_name.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleFulfillClick = (req) => {
        // Find matching listings from inventory
        const matches = myListings.filter(listing => {
            const listingTitle = (listing.product?.name || listing.custom_product_name || listing.title || '').toLowerCase();
            const cropName = (req.crop_name || '').toLowerCase();
            return listingTitle.includes(cropName) || cropName.includes(listingTitle);
        });
        setMatchingListings(matches);
        setSelectedReq(req);
        setShowMatchModal(true);
    };

    const handleCreateListing = () => {
        // Route to inventory/listings tab and prompt creation mode
        setSearchParams({ tab: 'listings', action: 'new' });
    };

    if (loading) {
        return (
            <div className={`flex flex-col items-center justify-center py-24 gap-4 ${isSeller ? 'bg-slate-50' : 'bg-[#F5F6F1]'} min-h-screen`}>
                <div className={`size-12 border-4 ${isSeller ? 'border-[#153f86]/20 border-t-[#153f86]' : 'border-[#385B28]/20 border-t-[#385B28]'} rounded-full animate-spin`} />
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Scanning Market Demands...</p>
            </div>
        );
    }

    // Theme Colors Mapping
    const themeBg = isSeller ? 'bg-slate-50' : 'bg-[#F5F6F1]';
    const themeTextMain = isSeller ? 'text-slate-900' : 'text-[#172216]';
    
    // Green `#EFF5E9` -> Blue `#eaeffa`
    const themeBgLight = isSeller ? 'bg-[#eaeffa]' : 'bg-[#EFF5E9]';
    // Green `#D9E5CD` -> Blue `#b3c8ee`
    const themeBorderLight = isSeller ? 'border-[#b3c8ee]' : 'border-[#D9E5CD]';
    const themeBorderLight60 = isSeller ? 'border-[#b3c8ee]/60' : 'border-[#D9E5CD]/60';
    const themeBorderLight80 = isSeller ? 'border-[#b3c8ee]/80' : 'border-[#D9E5CD]/80';
    // Green `#385B28` -> Blue `#153f86`
    const themeTextBrand = isSeller ? 'text-[#153f86]' : 'text-[#385B28]';
    const themeBgBrand = isSeller ? 'bg-[#153f86]' : 'bg-[#385B28]';
    const themeBgBrandHover = isSeller ? 'hover:bg-[#0f2d63]' : 'hover:bg-[#2E4B20]';
    const themeShadowBrand = isSeller ? 'shadow-[#153f86]/10' : 'shadow-[#385B28]/10';
    
    // Green `#3D7A12` -> Blue `#153f86`
    const themeTextAccent = isSeller ? 'text-[#153f86]' : 'text-[#3D7A12]';
    const themeBgAccent = isSeller ? 'bg-[#153f86]' : 'bg-[#3D7A12]';
    
    // Green `#4B5344` -> Slate `text-slate-650`
    const themeTextMuted = isSeller ? 'text-slate-650' : 'text-[#4B5344]';
    
    // Off-white / light cream `#FBFCF8` -> White
    const themeBgBox = isSeller ? 'bg-white' : 'bg-[#FBFCF8]';
    const themeBgHover = isSeller ? 'hover:bg-slate-50/50' : 'hover:bg-[#F9FAF7]';

    // Calculating Stats Cards data
    const totalDemandsCount = filteredRequirements.length;
    const expiringSoonCount = filteredRequirements.filter(req => {
        if (!req.required_date) return false;
        const diffDays = Math.ceil((new Date(req.required_date) - new Date()) / (1000 * 60 * 60 * 24));
        return diffDays > 0 && diffDays <= 3;
    }).length;
    
    const uniqueBuyersCount = new Set(filteredRequirements.map(req => req.buyer_name || 'Verified Buyer')).size;

    return (
        <div className={`space-y-6 ${themeBg} min-h-screen ${themeTextMain}`}>
            
            {/* Header section */}
            <div className="flex items-start justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                    <div className={`${themeBgLight} p-3 rounded-2xl border ${themeBorderLight}/60 shrink-0`}>
                        <TrendingUp size={22} className={themeTextBrand} />
                    </div>
                    <div>
                        <h2 className={`text-2xl font-serif font-black ${themeTextMain} tracking-tight uppercase leading-none`}>
                            Demand Board
                        </h2>
                        <p className="text-xs font-semibold text-slate-450 mt-2">
                            Find active demand from verified buyers and fulfill your orders.
                        </p>
                    </div>
                </div>
                
                <div className={`flex items-center gap-2 ${themeBgLight} px-4 py-1.5 rounded-full border ${themeBorderLight}/60 shrink-0`}>
                    <div className={`size-1.5 rounded-full ${themeBgAccent} animate-pulse`} />
                    <span className={`text-[9px] font-black ${themeTextBrand} uppercase tracking-widest`}>
                        {totalDemandsCount} Active Need
                    </span>
                </div>
            </div>

            {/* Search & Filter Row */}
            <div className="flex flex-col sm:flex-row items-center gap-4">
                <div className="relative flex-1 w-full">
                    <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search by crop name (e.g. Wheat, Mango)..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className={`w-full pl-12 pr-4 h-14 bg-white border border-slate-200/60 rounded-2xl text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-none ${isSeller ? 'focus:border-[#153f86]/30' : 'focus:border-[#385B28]/30'} transition-all shadow-sm`}
                    />
                </div>
                <button className={`flex items-center gap-2 px-6 py-4 bg-white border border-slate-200/60 ${themeBgHover} rounded-2xl text-[10px] font-black uppercase tracking-widest ${themeTextMuted} transition-all shadow-sm w-full sm:w-auto shrink-0 justify-center`}>
                    <Filter size={14} className="text-slate-400" />
                    Filter
                </button>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                {/* Stat Card 1: Total Demands */}
                <div className={`bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex items-center gap-4 group ${isSeller ? 'hover:border-[#153f86]/20' : 'hover:border-[#385B28]/20'} transition-all`}>
                    <div className={`size-12 rounded-2xl ${themeBgLight} ${themeTextBrand} flex items-center justify-center shrink-0 border ${themeBorderLight}/60`}>
                        <Package size={20} />
                    </div>
                    <div>
                        <div className="flex items-baseline gap-1">
                            <span className={`text-2xl font-black ${themeTextMain}`}>{totalDemandsCount}</span>
                        </div>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1">Total Demands</p>
                        <p className="text-[8px] font-bold text-slate-400 uppercase mt-0.5 tracking-wider">Active across all crops</p>
                    </div>
                </div>

                {/* Stat Card 2: Expiring Soon */}
                <div className={`bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex items-center gap-4 group ${isSeller ? 'hover:border-[#153f86]/20' : 'hover:border-[#385B28]/20'} transition-all`}>
                    <div className="size-12 rounded-2xl bg-[#FFF6E9] text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
                        <Clock size={20} />
                    </div>
                    <div>
                        <div className="flex items-baseline gap-1">
                            <span className={`text-2xl font-black ${themeTextMain}`}>{expiringSoonCount}</span>
                        </div>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1">Expiring Soon</p>
                        <p className="text-[8px] font-bold text-slate-400 uppercase mt-0.5 tracking-wider">Within next 3 days</p>
                    </div>
                </div>

                {/* Stat Card 3: Verified Buyers */}
                <div className={`bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex items-center gap-4 group ${isSeller ? 'hover:border-[#153f86]/20' : 'hover:border-[#385B28]/20'} transition-all`}>
                    <div className="size-12 rounded-2xl bg-[#E9F3FF] text-blue-600 flex items-center justify-center shrink-0 border border-blue-100">
                        <User size={20} />
                    </div>
                    <div>
                        <div className="flex items-baseline gap-1">
                            <span className={`text-2xl font-black ${themeTextMain}`}>{uniqueBuyersCount}</span>
                        </div>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1">Verified Buyers</p>
                        <p className="text-[8px] font-bold text-slate-400 uppercase mt-0.5 tracking-wider">Active on platform</p>
                    </div>
                </div>

                {/* Stat Card 4: Secure Transactions */}
                <div className={`bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex items-center gap-4 group ${isSeller ? 'hover:border-[#153f86]/20' : 'hover:border-[#385B28]/20'} transition-all`}>
                    <div className={`size-12 rounded-2xl ${themeBgLight} ${themeTextBrand} flex items-center justify-center shrink-0 border ${themeBorderLight}/60`}>
                        <ShieldCheck size={20} />
                    </div>
                    <div>
                        <div className="flex items-baseline gap-1">
                            <span className={`text-2xl font-black ${themeTextMain}`}>100%</span>
                        </div>
                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1">Secure Transactions</p>
                        <p className="text-[8px] font-bold text-slate-400 uppercase mt-0.5 tracking-wider">Protected & verified</p>
                    </div>
                </div>
            </div>

            {/* Demands Listing Area */}
            <div className="space-y-6">
                {filteredRequirements.length === 0 ? (
                    <div className="bg-white border border-dashed border-slate-200 rounded-[2.5rem] py-24 flex flex-col items-center justify-center gap-4 text-center shadow-sm">
                        <div className="size-20 bg-slate-50 rounded-3xl flex items-center justify-center border border-slate-100">
                            <Package size={32} className="text-slate-300" />
                        </div>
                        <div>
                            <h4 className="text-lg font-bold text-slate-400">No active demands found</h4>
                            <p className="text-xs text-slate-400 max-w-xs mx-auto mt-1 leading-relaxed">Check back soon for new crop requests from verified buyers.</p>
                        </div>
                    </div>
                ) : (
                    filteredRequirements.map((req, idx) => (
                        <motion.div
                            key={req.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className="bg-white rounded-[2.5rem] p-8 md:p-10 shadow-sm border border-slate-100 space-y-8 hover:shadow-md transition-shadow relative"
                        >
                            {/* Card Top Row */}
                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
                                <div className="flex items-start gap-4">
                                    <div className={`size-14 rounded-2xl ${themeBgLight} flex items-center justify-center shrink-0 border ${themeBorderLight60} ${themeTextBrand}`}>
                                        <Sprout size={24} />
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <h3 className={`text-3xl font-serif font-black ${themeTextMain} tracking-tight leading-none uppercase`}>
                                                {req.crop_name}
                                            </h3>
                                            <span className={`px-2.5 py-1 rounded text-xs font-black uppercase tracking-wider border ${themeBgLight} ${themeTextAccent} ${themeBorderLight60}`}>
                                                {req.grade || 'Grade A'}
                                            </span>
                                        </div>
                                        <div className="text-sm font-bold text-slate-400 mt-2.5 uppercase tracking-wider flex items-center gap-1.5">
                                            <Calendar size={14} className="text-slate-400" />
                                            By {req.required_date ? new Date(req.required_date).toLocaleDateString('en-IN', { day: 'numeric', month: 'numeric', year: 'numeric' }) : '5/10/2026'}
                                        </div>
                                    </div>
                                </div>

                                <div className="flex items-start gap-3 self-start sm:self-auto ml-auto sm:ml-0 shrink-0">
                                    <div className="text-right">
                                        <p className="text-xs font-black text-slate-400 uppercase tracking-widest leading-none mb-1.5">Needed Qty</p>
                                        <p className={`text-4xl font-serif font-black ${themeTextMain} leading-none`}>
                                            {Number(req.quantity).toFixed(2)}
                                            <span className="text-sm font-bold text-slate-400 uppercase tracking-wider pl-1.5">{req.unit || 'KG'}</span>
                                        </p>
                                    </div>
                                    <button className={`size-10 rounded-full border border-slate-200 flex items-center justify-center hover:bg-slate-50 transition-colors ml-2 shrink-0 text-slate-400 ${isSeller ? 'hover:text-[#153f86]' : 'hover:text-[#385B28]'}`}>
                                        <span className="text-base leading-none">🔖</span>
                                    </button>
                                </div>
                            </div>

                            {/* Card Grid Info (4 columns) */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-slate-100">
                                <div>
                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">Price Range</p>
                                    <p className={`text-xl font-serif font-black ${themeTextAccent}`}>
                                        ₹{Number(req.min_price).toFixed(2)} - ₹{Number(req.max_price).toFixed(2)}
                                    </p>
                                    <p className="text-xs font-bold text-slate-400 uppercase mt-0.5">Per {req.unit || 'KG'}</p>
                                </div>
                                
                                <div>
                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">Delivery Location</p>
                                    <div className="flex items-start gap-1.5">
                                        <MapPin size={14} className={`${themeTextBrand} shrink-0 mt-0.5`} />
                                        <p className="text-sm font-bold text-slate-700 leading-snug line-clamp-3">
                                            {req.delivery_location || '1-1, Main Road, Dharmavaram, Prathipadu, 533430, Andhra Pradesh'}
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">Payment Terms</p>
                                    <p className={`text-sm font-extrabold ${themeTextMain}`}>Immediate Payment</p>
                                    <p className="text-xs font-bold text-slate-450 uppercase mt-0.5">After Quality Check</p>
                                </div>

                                <div>
                                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1.5">Buyer Type</p>
                                    <div className="flex items-center gap-1.5">
                                        <ShieldCheck size={14} className={`${themeTextAccent} shrink-0`} />
                                        <p className={`text-sm font-extrabold ${themeTextMain}`}>Verified Buyer</p>
                                    </div>
                                    <div className="flex items-center gap-1 text-xs font-bold text-amber-500 uppercase mt-0.5">
                                        <Star size={12} fill="currentColor" /> 4.8 Rating
                                    </div>
                                </div>
                            </div>

                            {/* Actions footer row */}
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4">
                                <button className={`px-5 py-3.5 ${themeBgLight} ${themeTextBrand} rounded-xl font-black text-xs uppercase tracking-widest ${isSeller ? 'hover:bg-[#dce6f7]' : 'hover:bg-[#E2EAD4]'} transition-all flex items-center gap-2 w-full sm:w-auto justify-center`}>
                                    <Info size={14} /> View Details
                                </button>
                                <button
                                    onClick={() => handleFulfillClick(req)}
                                    className={`px-8 py-4 ${themeBgBrand} ${themeBgBrandHover} text-white rounded-2xl font-black text-sm uppercase tracking-widest shadow-md ${themeShadowBrand} hover:scale-[1.02] active:scale-98 transition-all flex items-center gap-2 w-full sm:w-auto shrink-0 justify-center`}
                                >
                                    Fulfill This Demand <ChevronRight size={16} />
                                </button>
                            </div>
                        </motion.div>
                    ))
                )}
            </div>

            {/* Fulfill Opportunity Modal */}
            <AnimatePresence>
                {showMatchModal && selectedReq && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95, y: 15 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95, y: 15 }}
                            className="bg-white w-full max-w-3xl rounded-[2.5rem] shadow-2xl relative overflow-hidden flex flex-col max-h-[90vh] border border-slate-100"
                        >
                            {/* Close button top right */}
                            <button
                                onClick={() => setShowMatchModal(false)}
                                className={`absolute top-6 right-6 size-8 bg-slate-50 hover:bg-slate-100 flex items-center justify-center rounded-full transition-all text-slate-400 ${isSeller ? 'hover:text-slate-900' : 'hover:text-[#172216]'} z-10`}
                            >
                                <X size={16} />
                            </button>

                            <div className="p-8 md:p-10 space-y-6 overflow-y-auto">
                                {/* Modal Header */}
                                <div className="space-y-3">
                                    <div className={`flex items-center gap-2 text-[9px] font-black ${themeTextBrand} uppercase tracking-[0.25em] leading-none`}>
                                        <ShieldCheck size={14} className={themeTextAccent} /> Fulfill Opportunity
                                    </div>
                                    <h3 className="text-2xl font-serif font-black text-slate-900 tracking-tight leading-none uppercase">
                                        Demand Matching
                                    </h3>
                                    
                                    {/* Tag pills */}
                                    <div className="flex flex-wrap gap-2.5 pt-1">
                                        <span className={`px-3.5 py-1.5 ${themeBgLight} border ${themeBorderLight60} rounded-full text-[9px] font-black ${themeTextBrand} uppercase tracking-widest flex items-center gap-1.5`}>
                                            <Sprout size={12} /> {selectedReq.crop_name.toUpperCase()}
                                        </span>
                                        <span className="px-3.5 py-1.5 bg-slate-50 border border-slate-200/60 rounded-full text-[9px] font-black text-slate-650 uppercase tracking-widest flex items-center gap-1.5">
                                            <Package size={12} /> {Number(selectedReq.quantity).toFixed(2)} {selectedReq.unit || 'KG'}
                                        </span>
                                        <span className={`px-3.5 py-1.5 ${themeBgLight} border ${themeBorderLight60} rounded-full text-[9px] font-black ${themeTextBrand} uppercase tracking-widest flex items-center gap-1.5`}>
                                            ₹ {selectedReq.min_price} - {selectedReq.max_price}
                                        </span>
                                    </div>
                                </div>

                                {/* Modal content grid */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start border-t border-slate-100 pt-6">
                                    
                                    {/* Left Column: Buyer Info */}
                                    <div className="space-y-4">
                                        <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">
                                            Buyer Contact Info
                                        </h4>
                                        <div className={`${themeBgBox} rounded-[2rem] border border-slate-100 p-6 space-y-5`}>
                                            <div className="flex items-center gap-3">
                                                <div className={`size-12 rounded-xl ${themeBgLight} ${themeTextBrand} flex items-center justify-center shrink-0 border ${themeBorderLight60}`}>
                                                    <User size={20} />
                                                </div>
                                                <div>
                                                    <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Official Buyer</p>
                                                    <div className="flex items-center gap-1.5">
                                                        <p className="text-base font-black text-slate-900 leading-none">{selectedReq.buyer_name || 'Koteswara Rao'}</p>
                                                        <div className={`size-4.5 rounded-full ${themeBgLight} ${themeTextAccent} border ${themeBorderLight60} flex items-center justify-center shrink-0`}>
                                                            <CheckCircle2 size={10} fill="currentColor" className={`${themeTextAccent} ${isSeller ? 'fill-[#eaeffa]' : 'fill-[#EFF5E9]'}`} />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="space-y-3 pt-4 border-t border-slate-200/50">
                                                <div className="flex items-start gap-2.5 text-xs font-bold text-slate-600 leading-snug">
                                                    <MapPin size={14} className="text-slate-355 shrink-0 mt-0.5" />
                                                    <span>{selectedReq.delivery_location || 'GNT Market, Guntur, 522001, Andhra Pradesh'}</span>
                                                </div>
                                                <div className={`flex items-center gap-2.5 text-sm font-black ${themeTextBrand}`}>
                                                    <PhoneCall size={14} className={`${themeTextBrand} shrink-0`} />
                                                    <span>{selectedReq.buyer_mobile || '+91 94401 12233'}</span>
                                                </div>
                                            </div>

                                            {/* Action contact triggers */}
                                            <div className="flex gap-2.5 pt-1">
                                                <a
                                                    href={`tel:${selectedReq.buyer_mobile || '+919440112233'}`}
                                                    className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 ${themeBgHover} rounded-xl text-[10px] font-black uppercase tracking-widest ${themeTextMuted} transition-all`}
                                                >
                                                    <MessageSquare size={12} className="text-slate-400" /> Message
                                                </a>
                                                <a
                                                    href={`tel:${selectedReq.buyer_mobile || '+919440112233'}`}
                                                    className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-white border border-slate-200 ${themeBgHover} rounded-xl text-[10px] font-black uppercase tracking-widest ${themeTextMuted} transition-all`}
                                                >
                                                    <PhoneCall size={12} className="text-slate-400" /> Call
                                                </a>
                                            </div>
                                        </div>

                                        {/* Advisory Tip banner */}
                                        <div className={`${themeBgLight} rounded-2xl p-4 border ${themeBorderLight60} flex items-start gap-3 shadow-inner`}>
                                            <TrendingUp size={16} className={`${themeTextBrand} shrink-0 mt-0.5`} />
                                            <p className={`text-xs ${themeTextMuted} leading-relaxed font-semibold`}>
                                                Communicating directly often results in <strong>15% better deals</strong>. Contact the buyer to discuss delivery and final pricing.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Right Column: Matching Product list */}
                                    <div className="space-y-4">
                                        <h4 className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">
                                            Your Matching Product
                                        </h4>

                                        {matchingListings.length > 0 ? (
                                            <div className="space-y-3">
                                                {matchingListings.map(listing => (
                                                    <button
                                                        key={listing.id}
                                                        onClick={() => navigate(`/marketplace/${listing.id}`)}
                                                        className={`w-full flex items-center justify-between p-4 bg-white border-2 border-slate-100 rounded-3xl ${isSeller ? 'hover:border-[#153f86]/35' : 'hover:border-[#385B28]/35'} ${themeBgHover} transition-all group text-left shadow-sm`}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <div className={`p-2.5 ${themeBgLight} ${themeTextBrand} rounded-xl group-hover:scale-110 transition-transform`}>
                                                                <Sprout size={18} />
                                                            </div>
                                                            <div>
                                                                 <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest">My Active Listing</p>
                                                                <p className="text-xs font-black text-slate-900 line-clamp-1">{listing.title}</p>
                                                                <p className={`text-[10px] font-bold ${themeTextAccent} mt-0.5`}>{listing.quantity} {listing.unit || 'KG'} Available</p>
                                                            </div>
                                                        </div>
                                                        <ArrowRight size={14} className={`text-slate-200 group-hover:${themeTextBrand} transition-colors`} />
                                                    </button>
                                                ))}
                                                <button
                                                    onClick={handleCreateListing}
                                                    className={`w-full py-3.5 mt-2 ${themeBgBrand} ${themeBgBrandHover} text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-sm flex items-center justify-center gap-1.5`}
                                                >
                                                    <Plus size={14} /> Create Another Listing
                                                </button>
                                            </div>
                                        ) : (
                                            // Empty matched product state matches Second Screenshot perfectly
                                            <div className={`bg-white rounded-[2rem] border-2 border-dashed ${themeBorderLight80} p-8 text-center space-y-5 flex flex-col items-center justify-center min-h-[290px] shadow-sm`}>
                                                <div className="size-12 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center text-slate-300">
                                                    <Package size={20} />
                                                </div>
                                                <div>
                                                    <h5 className="text-sm font-black text-slate-900 leading-none">No Matching Product</h5>
                                                    <p className="text-xs text-slate-400 mt-2 font-semibold">You haven't listed this crop in your inventory yet.</p>
                                                </div>

                                                <div className="space-y-2.5 text-left w-full pt-1 border-t border-slate-100">
                                                    <div className="flex items-center gap-2">
                                                        <CheckCircle2 size={12} className={`${themeTextBrand} shrink-0`} />
                                                        <span className="text-[10px] font-bold text-slate-600">List your crop to match with this demand</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <CheckCircle2 size={12} className={`${themeTextBrand} shrink-0`} />
                                                        <span className="text-[10px] font-bold text-slate-600">Get discovered by verified buyers</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <CheckCircle2 size={12} className={`${themeTextBrand} shrink-0`} />
                                                        <span className="text-[10px] font-bold text-slate-600">Increase your chances of better deals</span>
                                                    </div>
                                                </div>

                                                <button
                                                    onClick={handleCreateListing}
                                                    className={`w-full py-3.5 ${themeBgBrand} ${themeBgBrandHover} text-white rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-sm flex items-center justify-center gap-1.5 mt-2`}
                                                >
                                                    <Plus size={14} /> Create New Listing
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default DemandBoard;
