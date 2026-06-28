import React, { useState, useEffect } from 'react';
import { 
    Gavel, 
    Package, 
    MapPin, 
    Star, 
    Truck, 
    Send, 
    Loader2, 
    RefreshCw, 
    TrendingDown, 
    Award, 
    CheckCircle2,
    Search,
    SlidersHorizontal,
    ChevronLeft,
    ChevronRight,
    Bell,
    Plus,
    X
} from 'lucide-react';
import { logisticsService } from '../../services/logistics';
import { toast } from 'react-hot-toast';

const LoadBoard = ({ profile, onJobAccepted }) => {
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedJob, setSelectedJob] = useState(null);
    const [bids, setBids] = useState([]);
    const [bidAmount, setBidAmount] = useState('');
    const [bidMessage, setBidMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [loadingBids, setLoadingBids] = useState(false);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Filter states
    const [searchQuery, setSearchQuery] = useState('');
    const [pickupLocation, setPickupLocation] = useState('');
    const [dropLocation, setDropLocation] = useState('');
    const [vehicleType, setVehicleType] = useState('');
    const [dateFilter, setDateFilter] = useState('');

    const fetchBiddingJobs = async () => {
        try {
            const res = await logisticsService.getAvailableJobs();
            const biddingJobs = (res.data || []).filter(
                j => j.dispatch_stage === 'BIDDING'
            );
            setJobs(biddingJobs);
        } catch (err) {
            console.error('Failed to fetch bidding jobs:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchBids = async (deliveryId) => {
        setLoadingBids(true);
        try {
            const res = await logisticsService.getBids(deliveryId);
            setBids(res.data || []);
        } catch (err) {
            console.error('Failed to fetch bids:', err);
        } finally {
            setLoadingBids(false);
        }
    };

    useEffect(() => {
        fetchBiddingJobs();
        const interval = setInterval(() => {
            if (!document.hidden) fetchBiddingJobs();
        }, 15000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (selectedJob) {
            fetchBids(selectedJob.id);
            const interval = setInterval(() => {
                if (!document.hidden) fetchBids(selectedJob.id);
            }, 15000);
            return () => clearInterval(interval);
        }
    }, [selectedJob]);

    const handleSubmitBid = async () => {
        if (!selectedJob || !bidAmount) return;
        const amount = parseFloat(bidAmount);
        if (isNaN(amount) || amount <= 0) {
            toast.error('Enter a valid bid amount');
            return;
        }

        setSubmitting(true);
        try {
            await logisticsService.submitBid(selectedJob.id, amount, bidMessage || null);
            toast.success(`Bid of ₹${amount} submitted!`);
            setBidAmount('');
            setBidMessage('');
            fetchBids(selectedJob.id);
        } catch (err) {
            const msg = err.response?.data?.detail || 'Failed to submit bid';
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    const lowestBid = bids.length > 0 ? Math.min(...bids.map(b => b.amount)) : null;
    const myBid = bids.find(b => b.transporter_id === profile?.id);

    // Dynamic lists for filters
    const uniquePickups = Array.from(new Set(jobs.map(j => j.order_details?.pickup_address).filter(Boolean)));
    const uniqueDrops = Array.from(new Set(jobs.map(j => j.order_details?.dropoff_address).filter(Boolean)));
    const uniqueVehicles = Array.from(new Set(jobs.map(j => j.order_details?.vehicle_type).filter(Boolean)));

    // Filtering jobs
    const filteredJobs = jobs.filter(job => {
        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            const pName = (job.order_details?.product_name || '').toLowerCase();
            const jobId = String(job.id).toLowerCase();
            if (!pName.includes(query) && !jobId.includes(query)) return false;
        }
        if (pickupLocation && job.order_details?.pickup_address !== pickupLocation) return false;
        if (dropLocation && job.order_details?.dropoff_address !== dropLocation) return false;
        if (vehicleType && job.order_details?.vehicle_type !== vehicleType) return false;
        if (dateFilter) {
            const jobDate = job.order_details?.pickup_date || job.pickup_date;
            if (jobDate && !jobDate.startsWith(dateFilter)) return false;
        }
        return true;
    });

    const handleApplyFilters = () => {
        toast.success("Filters applied!");
    };

    if (loading) {
        return (
            <div className="h-64 flex flex-col items-center justify-center">
                <div className="size-12 border-4 border-black/10 border-t-black rounded-full animate-spin mb-4" />
                <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading Load Board...</p>
            </div>
        );
    }

    return (
        <div className="space-y-10">
            {/* Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-serif font-black text-slate-900 tracking-tight leading-none">
                        Load Board
                    </h2>
                    <p className="text-xs font-semibold text-slate-500 mt-2">
                        Find and accept available shipment loads across different regions.
                    </p>
                </div>
            </div>

            {/* Filters Card */}
            <div className="bg-white rounded-[12px] p-8 shadow-sm border border-slate-200 flex flex-col md:flex-row flex-wrap items-end gap-6 w-full hover:shadow-md transition-all duration-300">
                {/* Search */}
                <div className="flex-1 min-w-[200px] text-left w-full">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Search</label>
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Search loads..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-black focus:outline-none focus:border-[#E05C1A] transition-colors"
                        />
                        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    </div>
                </div>

                {/* Pickup Location */}
                <div className="w-full md:w-[180px] text-left">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Pickup Location</label>
                    <select
                        value={pickupLocation}
                        onChange={e => setPickupLocation(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-black focus:outline-none focus:border-[#E05C1A] transition-colors cursor-pointer"
                    >
                        <option value="">All Locations</option>
                        {uniquePickups.map(loc => (
                            <option key={loc} value={loc}>{loc}</option>
                        ))}
                    </select>
                </div>

                {/* Drop Location */}
                <div className="w-full md:w-[180px] text-left">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Drop Location</label>
                    <select
                        value={dropLocation}
                        onChange={e => setDropLocation(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-black focus:outline-none focus:border-[#E05C1A] transition-colors cursor-pointer"
                    >
                        <option value="">All Locations</option>
                        {uniqueDrops.map(loc => (
                            <option key={loc} value={loc}>{loc}</option>
                        ))}
                    </select>
                </div>

                {/* Vehicle Type */}
                <div className="w-full md:w-[160px] text-left">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Vehicle Type</label>
                    <select
                        value={vehicleType}
                        onChange={e => setVehicleType(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-black focus:outline-none focus:border-[#E05C1A] transition-colors cursor-pointer"
                    >
                        <option value="">All Types</option>
                        {uniqueVehicles.map(t => (
                            <option key={t} value={t}>{t}</option>
                        ))}
                    </select>
                </div>

                {/* Date */}
                <div className="w-full md:w-[160px] text-left">
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Date</label>
                    <input
                        type="date"
                        value={dateFilter}
                        onChange={e => setDateFilter(e.target.value)}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl text-xs font-bold text-slate-400 focus:outline-none focus:border-[#E05C1A] transition-colors cursor-pointer"
                    />
                </div>

                {/* Apply Filters */}
                <button
                    onClick={handleApplyFilters}
                    className="w-full md:w-auto px-6 py-3 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 transition-all shadow-md shadow-orange-100"
                >
                    <SlidersHorizontal size={14} />
                    Apply Filters
                </button>
            </div>

            {/* Loads Table Card */}
            <div className="bg-white rounded-[12px] p-8 shadow-sm border border-slate-200 w-full text-left hover:shadow-md transition-all duration-300">
                {filteredJobs.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-24 text-center">
                        <div className="bg-slate-50 size-20 rounded-[2rem] flex items-center justify-center mb-6 text-slate-300 border border-slate-100">
                            <Gavel size={36} />
                        </div>
                        <p className="text-sm font-black text-slate-400 uppercase tracking-widest">
                            No active loads found on the board.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-black/5 pb-4">
                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Load Details</th>
                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Route</th>
                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Distance</th>
                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Material & Vehicle</th>
                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Weight / Payment</th>
                                    <th className="pb-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Pickup & Delivery</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredJobs.map(job => (
                                    <tr 
                                        key={job.id} 
                                        onClick={() => { setSelectedJob(job); setBids([]); setIsModalOpen(true); }}
                                        className="border-b border-black/[0.02] hover:bg-slate-50/50 cursor-pointer transition-all group"
                                    >
                                        <td className="py-5">
                                            <div className="flex items-center gap-3">
                                                <div className="size-10 rounded-xl bg-slate-50 border border-black/5 flex items-center justify-center text-slate-400 group-hover:bg-[#FFF1EE] group-hover:text-[#E05C1A] transition-colors">
                                                    <Package size={18} />
                                                </div>
                                                <div>
                                                    <p className="font-serif font-black text-sm text-[#1B254B] uppercase tracking-tight">
                                                        {job.order_details?.product_name || 'Agri Cargo'}
                                                    </p>
                                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">
                                                        #{String(job.id).substring(0, 8)}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-5">
                                            <div className="max-w-[200px] truncate">
                                                <p className="text-xs font-bold text-black uppercase">{job.order_details?.pickup_address || 'N/A'}</p>
                                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-1">
                                                    → {job.order_details?.dropoff_address || 'N/A'}
                                                </p>
                                            </div>
                                        </td>
                                        <td className="py-5">
                                            <p className="text-xs font-extrabold text-black">
                                                {job.order_details?.distance || job.distance || '340'} KM
                                            </p>
                                        </td>
                                        <td className="py-5">
                                            <p className="text-xs font-bold text-black uppercase">{job.order_details?.product_name || 'Agri Cargo'}</p>
                                            <p className="text-[9px] font-black text-[#E05C1A] uppercase tracking-widest mt-1 bg-[#FFF1EE] px-2 py-0.5 rounded-full inline-block">
                                                {job.order_details?.vehicle_type || 'Any Truck'}
                                            </p>
                                        </td>
                                        <td className="py-5">
                                            <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                                                {job.order_details?.quantity ? `${job.order_details.quantity} kg` : 'N/A'}
                                            </p>
                                            <p className="text-sm font-extrabold text-emerald-600 mt-0.5">
                                                ₹{job.estimated_price || '0'}
                                            </p>
                                        </td>
                                        <td className="py-5">
                                            <div className="flex items-center justify-between gap-4">
                                                <div>
                                                    <p className="text-xs font-bold text-black">{job.order_details?.pickup_date || 'Immediate'}</p>
                                                    <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-0.5">
                                                        {job.order_details?.delivery_time || 'Standard Delivery'}
                                                    </p>
                                                </div>
                                                <button 
                                                    onClick={(e) => { 
                                                        e.stopPropagation();
                                                        setSelectedJob(job); 
                                                        setBids([]); 
                                                        setIsModalOpen(true);
                                                    }}
                                                    className="px-4 py-2 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-sm"
                                                >
                                                    BID
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {/* Table Footer */}
                <div className="flex items-center justify-between border-t border-black/5 pt-6 mt-6">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Showing {filteredJobs.length > 0 ? 1 : 0} to {filteredJobs.length} of {filteredJobs.length} loads
                    </p>
                    <div className="flex items-center gap-2">
                        <button className="p-2 border border-slate-100 rounded-lg text-slate-400 hover:bg-slate-50 transition-colors">
                            <ChevronLeft size={14} />
                        </button>
                        <button className="size-8 bg-[#E05C1A] text-white rounded-lg text-xs font-black flex items-center justify-center shadow-sm">
                            1
                        </button>
                        <button className="p-2 border border-slate-100 rounded-lg text-slate-400 hover:bg-slate-50 transition-colors">
                            <ChevronRight size={14} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Bottom Row: Today's Overview & High Demand Zones */}
            <div className="flex flex-col lg:flex-row gap-8 w-full">
                {/* Today's Overview */}
                <div className="bg-white rounded-[12px] p-8 shadow-sm border border-slate-200 flex-1 text-left hover:-translate-y-1 hover:shadow-md hover:border-slate-300 transition-all duration-300">
                    <h3 className="text-lg font-serif font-black text-slate-900 tracking-tight mb-8">
                        Today's Overview
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        {/* Available Loads */}
                        <div className="flex items-center gap-5">
                            <div className="size-14 rounded-2xl bg-[#FFF1EE] text-[#E05C1A] flex items-center justify-center flex-shrink-0">
                                <Gavel size={24} />
                            </div>
                            <div>
                                <p className="text-2xl font-black text-slate-900 leading-none">{jobs.length}</p>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-2 leading-none">AVAILABLE LOADS</p>
                            </div>
                        </div>
                        {/* Active Routes */}
                        <div className="flex items-center gap-5">
                            <div className="size-14 rounded-2xl bg-[#FFF1EE] text-[#E05C1A] flex items-center justify-center flex-shrink-0">
                                <MapPin size={24} />
                            </div>
                            <div>
                                <p className="text-2xl font-black text-slate-900 leading-none">6</p>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-2 leading-none">ACTIVE ROUTES</p>
                            </div>
                        </div>
                        {/* Earnings Potential */}
                        <div className="flex items-center gap-5">
                            <div className="size-14 rounded-2xl bg-[#FFF1EE] text-[#E05C1A] flex items-center justify-center flex-shrink-0">
                                <TrendingDown size={24} />
                            </div>
                            <div>
                                <p className="text-2xl font-black text-slate-900 leading-none">₹0</p>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-2 leading-none">EARNINGS POTENTIAL</p>
                            </div>
                        </div>
                        {/* Average Distance */}
                        <div className="flex items-center gap-5">
                            <div className="size-14 rounded-2xl bg-[#FFF1EE] text-[#E05C1A] flex items-center justify-center flex-shrink-0">
                                <Truck size={24} />
                            </div>
                            <div>
                                <p className="text-2xl font-black text-slate-900 leading-none">340 KM</p>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mt-2 leading-none">AVERAGE DISTANCE</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Nearby High Demand Zones */}
                <div className="bg-white rounded-[12px] p-8 shadow-sm border border-slate-200 w-full lg:w-[420px] text-left flex flex-col justify-between hover:-translate-y-1 hover:shadow-md hover:border-slate-300 transition-all duration-300">
                    <div className="flex justify-between items-center mb-6">
                        <h3 className="text-lg font-serif font-black text-slate-900 tracking-tight">
                            Nearby High Demand Zones
                        </h3>
                        <span className="text-[10px] font-black text-[#E05C1A] uppercase tracking-widest hover:underline cursor-pointer flex-shrink-0">
                            View All Zones &gt;
                        </span>
                    </div>
                    <div className="space-y-4">
                        {/* Zone 1 */}
                        <div className="flex items-center justify-between p-3.5 bg-slate-50/50 rounded-2xl border border-black/[0.01]">
                            <div className="flex items-center gap-3">
                                <div className="size-1.5 rounded-full bg-[#E05C1A]" />
                                <p className="text-xs font-bold text-black uppercase">Bangalore, Karnataka</p>
                            </div>
                            <span className="px-2.5 py-1 bg-red-50 text-red-600 border border-red-100 rounded-full text-[8px] font-black uppercase tracking-widest">
                                HIGH DEMAND
                            </span>
                        </div>
                        {/* Zone 2 */}
                        <div className="flex items-center justify-between p-3.5 bg-slate-50/50 rounded-2xl border border-black/[0.01]">
                            <div className="flex items-center gap-3">
                                <div className="size-1.5 rounded-full bg-[#E05C1A]" />
                                <p className="text-xs font-bold text-black uppercase">Pune, Maharashtra</p>
                            </div>
                            <span className="px-2.5 py-1 bg-red-50 text-red-600 border border-red-100 rounded-full text-[8px] font-black uppercase tracking-widest">
                                HIGH DEMAND
                            </span>
                        </div>
                        {/* Zone 3 */}
                        <div className="flex items-center justify-between p-3.5 bg-slate-50/50 rounded-2xl border border-black/[0.01]">
                            <div className="flex items-center gap-3">
                                <div className="size-1.5 rounded-full bg-[#E05C1A]" />
                                <p className="text-xs font-bold text-black uppercase">Hyderabad, Telangana</p>
                            </div>
                            <span className="px-2.5 py-1 bg-amber-50 text-amber-600 border border-amber-100 rounded-full text-[8px] font-black uppercase tracking-widest">
                                MEDIUM DEMAND
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom Alert Banner */}
            <div className="bg-[#FFF1EE] p-6 rounded-[12px] border border-[#E05C1A]/20 flex flex-col md:flex-row items-center justify-between gap-4 w-full text-left hover:shadow-sm transition-all duration-300">
                <div className="flex items-center gap-4">
                    <div className="size-10 rounded-full bg-white flex items-center justify-center text-[#E05C1A] shadow-sm shrink-0">
                        <Bell size={16} />
                    </div>
                    <div>
                        <p className="text-xs font-black text-slate-800 uppercase tracking-tight">
                            More fresh loads are added every hour.
                        </p>
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                            Keep checking the load board to get the best opportunities.
                        </p>
                    </div>
                </div>
                <button className="flex items-center gap-2 px-5 py-3 border border-[#E05C1A] text-[#E05C1A] bg-white hover:bg-[#FFF1EE] rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shrink-0 shadow-sm">
                    <Bell size={12} />
                    Enable Alerts
                </button>
            </div>

            {/* Bidding Details Modal Overlay */}
            {isModalOpen && selectedJob && (
                <div className="fixed inset-0 z-[150] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in duration-200">
                    <div className="bg-white rounded-[12px] border-2 border-slate-200 shadow-2xl w-full max-w-4xl overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col text-left">
                        {/* Modal Header */}
                        <div className="p-8 border-b border-black/5 bg-slate-50/50 flex justify-between items-start">
                            <div>
                                <span className="text-[10px] font-black text-[#E05C1A] uppercase tracking-widest bg-[#FFF1EE] px-3 py-1 rounded-full">
                                    Bidding Session
                                </span>
                                <h3 className="text-2xl font-serif font-black text-[#1B254B] uppercase tracking-tight mt-3">
                                    {selectedJob.order_details?.product_name || 'Agri Cargo'}
                                </h3>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">
                                    Order #{String(selectedJob.order_id).substring(0, 12)}
                                </p>
                            </div>
                            <button 
                                onClick={() => setIsModalOpen(false)}
                                className="p-2 hover:bg-slate-100 rounded-full text-slate-400 hover:text-black transition-colors"
                            >
                                <X size={20} />
                            </button>
                        </div>

                        {/* Modal Content - Scrollable */}
                        <div className="flex-1 overflow-y-auto p-8 space-y-8">
                            {/* Details Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="flex items-center gap-4 px-6 py-4 bg-slate-50 rounded-2xl border border-black/5">
                                    <MapPin size={18} className="text-rose-500 shrink-0" />
                                    <div className="min-w-0">
                                        <p className="text-[8px] font-black text-slate-400 uppercase">Pickup Location</p>
                                        <p className="text-sm font-bold text-black truncate mt-0.5">{selectedJob.order_details?.seller_name || 'Seller'}</p>
                                        <p className="text-[10px] font-medium text-slate-500 truncate leading-tight mt-0.5">{selectedJob.order_details?.pickup_address || 'Address'}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4 px-6 py-4 bg-slate-50 rounded-2xl border border-black/5">
                                    <MapPin size={18} className="text-emerald-500 shrink-0" />
                                    <div className="min-w-0">
                                        <p className="text-[8px] font-black text-slate-400 uppercase">Delivery Destination</p>
                                        <p className="text-sm font-bold text-black truncate mt-0.5">{selectedJob.order_details?.buyer_name || 'Buyer'}</p>
                                        <p className="text-[10px] font-medium text-slate-500 truncate leading-tight mt-0.5">{selectedJob.order_details?.dropoff_address || 'Address'}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Bidding Payout Info */}
                            <div className="flex justify-between items-center bg-[#FFF1EE] p-6 rounded-2xl border border-[#FFF1EE]/50">
                                <div>
                                    <p className="text-[10px] font-black text-[#E05C1A] uppercase tracking-widest leading-none">TARGET PAYOUT</p>
                                    <p className="text-2xl font-black text-slate-900 mt-2">₹{selectedJob.estimated_price}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">CARGO WEIGHT</p>
                                    <p className="text-lg font-black text-slate-800 mt-2">{selectedJob.order_details?.quantity ? `${selectedJob.order_details.quantity} kg` : 'N/A'}</p>
                                </div>
                            </div>

                            {/* Submit Bid Form */}
                            <div className="border border-slate-200 p-6 rounded-[12px] bg-white space-y-4">
                                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2 leading-none">
                                    <Send size={12} className="text-[#E05C1A]" /> Submit Your Bid Price
                                </h4>
                                <div className="flex flex-col md:flex-row gap-4">
                                    <div className="relative flex-1">
                                        <span className="absolute left-5 top-1/2 -translate-y-1/2 text-lg font-black text-slate-300">₹</span>
                                        <input
                                            type="number"
                                            value={bidAmount}
                                            onChange={(e) => setBidAmount(e.target.value)}
                                            placeholder="Your bid amount"
                                            className="w-full pl-12 pr-6 py-4 bg-slate-50 border border-black/5 rounded-2xl text-lg font-black text-black focus:outline-none focus:border-[#E05C1A] transition-colors"
                                        />
                                    </div>
                                    <input
                                        type="text"
                                        value={bidMessage}
                                        onChange={(e) => setBidMessage(e.target.value)}
                                        placeholder="Note for seller (optional)"
                                        className="flex-1 px-6 py-4 bg-slate-50 border border-black/5 rounded-2xl text-xs font-bold text-black focus:outline-none focus:border-[#E05C1A] transition-colors"
                                    />
                                    <button
                                        onClick={handleSubmitBid}
                                        disabled={submitting || !bidAmount}
                                        className="px-8 py-4 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-2xl font-black uppercase tracking-widest text-[10px] hover:shadow-lg shadow-md transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 justify-center"
                                    >
                                        {submitting ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                                        Bid
                                    </button>
                                </div>
                                {myBid && (
                                    <div className="flex items-center gap-3 px-5 py-3 bg-[#E8F8EE] border border-[#E8F8EE]/50 rounded-2xl">
                                        <CheckCircle2 size={16} className="text-[#10B981]" />
                                        <p className="text-[10px] font-black text-[#10B981] uppercase tracking-widest">
                                            Your current bid: ₹{myBid.amount} · Status: {myBid.status}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Bids List */}
                            <div className="space-y-4">
                                <div className="flex items-center justify-between border-t border-black/5 pt-6">
                                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                        <TrendingDown size={12} /> Bidding Activity ({bids.length})
                                    </h4>
                                    {lowestBid && (
                                        <div className="px-4 py-1.5 bg-[#E8F8EE] text-[#10B981] rounded-full text-[10px] font-black uppercase tracking-widest border border-[#E8F8EE]">
                                            Lowest Bid: ₹{lowestBid}
                                        </div>
                                    )}
                                </div>

                                {loadingBids ? (
                                    <div className="flex items-center justify-center py-12">
                                        <Loader2 size={24} className="animate-spin text-slate-300" />
                                    </div>
                                ) : bids.length === 0 ? (
                                    <div className="text-center py-12 border-2 border-dashed border-black/5 rounded-2xl">
                                        <p className="text-slate-300 font-black uppercase tracking-widest text-[10px]">
                                            No bids yet — submit first!
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {bids.map((bid, idx) => (
                                            <div
                                                key={bid.id}
                                                className={`flex items-center justify-between px-6 py-4 rounded-2xl border transition-all ${
                                                    bid.transporter_id === profile?.id
                                                        ? 'border-[#E05C1A]/20 bg-[#FFF1EE]/50'
                                                        : bid.amount === lowestBid
                                                        ? 'border-[#10B981]/20 bg-[#E8F8EE]/50'
                                                        : 'border-black/5 bg-slate-50/50'
                                                }`}
                                            >
                                                <div className="flex items-center gap-4">
                                                    <div className="flex items-center justify-center size-8 rounded-xl bg-white border border-black/5 text-xs font-black text-slate-400">
                                                        {idx + 1}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className="text-sm font-black text-black uppercase tracking-tight">
                                                                {bid.transporter_id === profile?.id ? 'You' : (bid.transporter_name || 'Transporter')}
                                                            </p>
                                                            {bid.amount === lowestBid && (
                                                                <Award size={14} className="text-[#10B981]" />
                                                            )}
                                                        </div>
                                                        <div className="flex items-center gap-3 mt-1">
                                                            {bid.transporter_rating && (
                                                                <span className="flex items-center gap-1 text-[9px] font-bold text-amber-600">
                                                                    <Star size={10} fill="currentColor" /> {bid.transporter_rating}
                                                                </span>
                                                            )}
                                                            {bid.transporter_trips != null && (
                                                                <span className="text-[9px] font-bold text-slate-400">
                                                                    {bid.transporter_trips} trips
                                                                </span>
                                                            )}
                                                            {bid.message && (
                                                                <span className="text-[9px] font-bold text-slate-400">
                                                                    "{bid.message}"
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-lg font-black text-black">₹{bid.amount}</p>
                                                    <p className={`text-[9px] font-black uppercase tracking-widest ${
                                                        bid.status === 'ACCEPTED' ? 'text-emerald-600' : 
                                                        bid.status === 'REJECTED' ? 'text-rose-500' : 'text-slate-400'
                                                    }`}>
                                                        {bid.status}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LoadBoard;
