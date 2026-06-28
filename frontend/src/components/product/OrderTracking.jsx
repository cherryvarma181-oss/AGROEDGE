import React from 'react';
import { motion } from 'framer-motion';
import { 
    CheckSquare, Package, Truck, CheckCircle2, MapPin, 
    Phone, Receipt, ShoppingBag, Landmark,
    ShieldCheck, Calendar, Info, User, PhoneCall,
    Star, Clock, X, Navigation as NavIcon, AlertTriangle
} from 'lucide-react';
import ReviewForm from './ReviewForm';
import marketService from '../../services/market';
import { logisticsService } from '../../services/logistics';
import TrackingExperience from '../logistics/TrackingExperience';
import RaiseDisputeModal from '../disputes/RaiseDisputeModal';

const OrderTracking = ({ listing, order, isOwner, getMediaUrl, onRefresh, theme }) => {
    const themeBgPrimary = theme?.bgPrimary || 'bg-emerald-600';
    const themeTextPrimary = theme?.textPrimary || 'text-emerald-600';
    const themeBgLight = theme?.bgLight || 'bg-emerald-50';
    const themeBorderLight = theme?.borderLight || 'border-emerald-100';
    const themePrimaryColor = theme?.primaryColor || '#10b981';

    // 1. Resolve Status (Priority: Delivery Status -> Order Status -> Listing)
    const orderStatus = order?.status || 'PENDING';
    const deliveryStatus = order?.delivery?.status;
    const finalStatus = (deliveryStatus && deliveryStatus !== 'PENDING') ? deliveryStatus : orderStatus;
    
    const date = order?.created_at || listing.sold_at || listing.created_at;

    // 2. Resolve Buyer/Farmer Details
    const buyer_name = order?.delivery_name || 'Buyer';
    
    // Resolve formatted address from relationship or snapshot
    let buyer_address = order?.delivery_address || 'Address not available';
    if (order?.delivery_address_rel) {
        const addr = order.delivery_address_rel;
        buyer_address = `${addr.street_address}, ${addr.area ? addr.area + ', ' : ''}${addr.city}, ${addr.district}, ${addr.state} - ${addr.pincode}`;
    }

    const buyer_mobile = order?.buyer_mobile || order?.delivery_mobile || 'N/A';
    const farmer_name = listing.seller?.full_name || listing.farmer_name || 'Farmer';

    // 3. Define Status Steps for the Timeline
    const steps = [
        {
            label: 'Order Placed',
            icon: CheckSquare,
            date: order?.created_at || date,
            desc: 'Your payment was successful and order is placed.',
            completed: ['AWAITING_SELLER_CONFIRMATION', 'PAID', 'ACCEPTED', 'PACKED', 'TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKED_UP', 'PICKUP_COMPLETED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT', 'EN_ROUTE', 'DELIVERED', 'CONFIRMED'].includes(finalStatus)
        },
        {
            label: 'Accepted',
            icon: Landmark,
            date: order?.accepted_at || order?.updated_at || order?.created_at || date,
            desc: 'Farmer or Transporter has accepted the order.',
            completed: ['ACCEPTED', 'PACKED', 'TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKED_UP', 'PICKUP_COMPLETED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT', 'EN_ROUTE', 'DELIVERED', 'CONFIRMED'].includes(finalStatus)
        },
        {
            label: 'Packed / Picked Up',
            icon: Package,
            date: order?.packed_at || order?.delivery?.picked_up_at || order?.delivery?.updated_at || order?.updated_at || order?.created_at || date,
            desc: 'Produce has been picked up by the transporter.',
            completed: ['PACKED', 'PICKED_UP', 'PICKUP_COMPLETED', 'SHIPPED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT', 'EN_ROUTE', 'DELIVERED', 'CONFIRMED'].includes(finalStatus)
        },
        {
            label: 'Shipped',
            icon: Truck,
            date: order?.shipped_at || order?.delivery?.dispatched_at || order?.delivery?.updated_at || order?.updated_at || order?.created_at || date,
            desc: 'Order is on the way to your location.',
            completed: ['SHIPPED', 'OUT_FOR_DELIVERY', 'IN_TRANSIT', 'EN_ROUTE', 'DELIVERED', 'CONFIRMED'].includes(finalStatus)
        },
        {
            label: 'Delivered',
            icon: CheckCircle2,
            date: order?.delivered_at || order?.delivery?.delivered_at || order?.delivery?.updated_at || order?.updated_at || order?.created_at || date,
            desc: 'Fresh produce delivered to your doorstep.',
            completed: ['DELIVERED', 'CONFIRMED'].includes(finalStatus)
        },
    ];

    const currentStatusText = finalStatus.replace(/_/g, ' ');

    const [isConfirming, setIsConfirming] = React.useState(false);
    const [showLiveTracking, setShowLiveTracking] = React.useState(false);
    const [deliveryBids, setDeliveryBids] = React.useState([]);
    const [loadingBids, setLoadingBids] = React.useState(false);
    const [acceptingBidId, setAcceptingBidId] = React.useState(null);
    const [rejectingBidId, setRejectingBidId] = React.useState(null);
    const [showDisputeModal, setShowDisputeModal] = React.useState(false);

    React.useEffect(() => {
        if (order?.delivery?.id && order?.delivery?.dispatch_stage === 'BIDDING') {
            const fetchBids = async () => {
                if (document.hidden) return; // Throttle
                setLoadingBids(true);
                try {
                    const res = await logisticsService.getBids(order.delivery.id);
                    setDeliveryBids(res.data || []);
                } catch (err) {
                    console.error('Failed to fetch transporter bids:', err);
                } finally {
                    setLoadingBids(false);
                }
            };
            fetchBids();
            const interval = setInterval(fetchBids, 15000);
            return () => clearInterval(interval);
        }
    }, [order?.delivery?.id, order?.delivery?.dispatch_stage]);

    const handleAcceptBid = async (bidId) => {
        if (!order?.delivery?.id) return;
        if (!window.confirm("Are you sure you want to accept this transporter's bid and assign them to this delivery?")) return;
        
        setAcceptingBidId(bidId);
        try {
            const res = await logisticsService.acceptBid(order.delivery.id, bidId);
            
            if (res.data && res.data.status === 'payment_required') {
                const payData = res.data;
                const rzpKey = payData.razorpay_key_id;
                
                if (!rzpKey) {
                    alert("Razorpay configuration is missing on the server.");
                    setAcceptingBidId(null);
                    return;
                }
                
                const options = {
                    key: rzpKey,
                    amount: Math.round(Number(payData.amount) * 100),
                    currency: "INR",
                    name: "CropManage",
                    description: "Additional Delivery Charge",
                    order_id: payData.razorpay_order_id,
                    handler: async function (response) {
                        try {
                            await logisticsService.verifyAdditionalPayment(order.delivery.id, bidId, {
                                razorpay_payment_id: response.razorpay_payment_id,
                                razorpay_order_id: response.razorpay_order_id,
                                razorpay_signature: response.razorpay_signature
                            });
                            alert("Payment successful and transporter assigned!");
                            if (onRefresh) onRefresh();
                        } catch (err) {
                            alert("Payment verification failed.");
                        }
                    },
                    modal: {
                        ondismiss: function () {
                            alert("Payment cancelled. Transporter was not assigned.");
                            if (onRefresh) onRefresh();
                        }
                    },
                    prefill: {
                        name: order.buyer_name || "Buyer",
                        contact: order.buyer_mobile || ""
                    },
                    theme: { color: "#10b981" }
                };
                
                const rzp = new window.Razorpay(options);
                rzp.open();
            } else {
                if (onRefresh) onRefresh();
            }
        } catch (err) {
            console.error('Failed to accept transporter bid:', err);
            alert(err.response?.data?.detail || 'Failed to accept bid');
        } finally {
            setAcceptingBidId(null);
        }
    };

    const handleRejectBid = async (bidId) => {
        if (!order?.delivery?.id) return;
        if (!window.confirm("Are you sure you want to reject this transporter's bid?")) return;
        
        setRejectingBidId(bidId);
        try {
            await logisticsService.rejectBid(order.delivery.id, bidId);
            if (onRefresh) onRefresh();
        } catch (err) {
            console.error('Failed to reject transporter bid:', err);
            alert(err.response?.data?.detail || 'Failed to reject bid');
        } finally {
            setRejectingBidId(null);
        }
    };

    const handleConfirmDelivery = async () => {
        try {
            setIsConfirming(true);
            await marketService.confirmDelivery(order.id);
            if (onRefresh) onRefresh();
        } catch (error) {
            console.error('Failed to confirm delivery:', error);
            alert('Could not confirm delivery at this time. Please try again.');
        } finally {
            setIsConfirming(false);
        }
    };

    // Fee calculations
    const itemTotal = parseFloat(order?.settled_price || order?.total_price || (listing.price_type === 'AUCTION' ? listing.winner?.amount : listing.base_price) || 0);
    const deliveryFee = parseFloat(order?.delivery_fee || 0);
    const platformFee = parseFloat(order?.platform_fee || 0);
    const platformGst = parseFloat(order?.platform_gst || 0);
    const logisticsGst = parseFloat(order?.logistics_gst || 0);
    const grandTotal = parseFloat(order?.total_amount || (itemTotal + deliveryFee) || 0);

    return (
        <div className="space-y-8 max-w-7xl mx-auto">
            {/* Top Status Banner */}
            <div className="bg-white rounded-3xl p-5 md:p-8 border border-slate-100 shadow-xl shadow-slate-200/50 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden">
                <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
                    <ShoppingBag size={120} />
                </div>
                <div className="space-y-2 relative z-10">
                    <div className="flex items-center gap-3">
                        <div className={`size-10 ${themeBgLight} ${themeTextPrimary} rounded-2xl flex items-center justify-center`}>
                            <ShieldCheck size={20} />
                        </div>
                        <div>
                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] leading-none mb-1">Order Transaction Secure</h4>
                            <p className="text-xl font-black text-slate-900 tracking-tight">ID: <span className={`${themeTextPrimary} uppercase font-sans font-black`}>#{(order?.id || listing.id || "0000").toString().slice(0, 8)}</span></p>
                        </div>
                    </div>
                </div>
                <div className="flex flex-col md:items-end gap-1 relative z-10">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Current Status</span>
                    <div className={`px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center gap-2 ${
                        ['DELIVERED', 'CONFIRMED'].includes(finalStatus) ? 'bg-emerald-500 text-white' : 
                        ['PAID', 'ACCEPTED', 'PACKED', 'PICKED_UP'].includes(finalStatus) ? 'bg-blue-600 text-white' : 'bg-slate-900 text-white'
                    }`}>
                        <div className="size-2 bg-white rounded-full animate-pulse" />
                        {currentStatusText}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Left Side: Journey */}
                <div className="bg-white rounded-3xl p-5 md:p-8 border border-slate-100 shadow-xl shadow-slate-200/50 space-y-8">
                    <div className="flex items-center gap-3 pb-6 border-b border-slate-50">
                        <div className={`p-2 ${themeBgLight} ${themeTextPrimary} rounded-xl`}>
                            <Package size={20} />
                        </div>
                        <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Order Summary</h3>
                    </div>

                    {/* Product Row */}
                    <div className="flex gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <div className="size-16 rounded-xl overflow-hidden bg-white shrink-0 border border-slate-100">
                            <img 
                                src={listing.images?.[0] ? getMediaUrl(listing.images[0]) : 'https://images.unsplash.com/photo-1592982537447-7440770cbfc9?q=80&w=2045&auto=format&fit=crop'} 
                                className="w-full h-full object-cover"
                                alt={listing.title}
                            />
                        </div>
                        <div className="min-w-0 flex-1">
                            <h4 className="text-sm font-black text-slate-900 line-clamp-1">{listing.product?.name || listing.custom_product_name || 'Agri Product'}</h4>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                                {order?.quantity || listing.quantity} {order?.unit || listing.unit} Ordered
                            </p>
                            <p className="text-[10px] font-bold text-blue-600 mt-0.5">₹{Number(order?.unit_price || listing.base_price || 0).toLocaleString()} per unit avg</p>
                        </div>
                    </div>

                    <div className="relative pl-4 pt-4 border-t border-slate-50">
                        <div className="space-y-10">
                            {steps.map((step, idx) => (
                                <div key={idx} className="flex gap-6 items-start relative z-10">
                                    {/* Icon Column with Dynamic Timeline Segments */}
                                    <div className="relative flex flex-col items-center shrink-0 self-stretch w-12">
                                        {/* Top Half Line */}
                                        {idx > 0 && (
                                            <div className={`w-0.5 absolute top-0 h-6 -z-10 ${
                                                (steps[idx-1].completed && step.completed) ? (theme?.bgPrimary || 'bg-emerald-500') : 'bg-slate-100'
                                            }`} />
                                        )}
                                        {/* Bottom Half Line */}
                                        {idx < steps.length - 1 && (
                                            <div className={`w-0.5 absolute top-6 bottom-0 -z-10 ${
                                                (step.completed && steps[idx+1].completed) ? (theme?.bgPrimary || 'bg-emerald-500') : 'bg-slate-100'
                                            }`} />
                                        )}
                                        
                                        {/* Circle Icon */}
                                        <div className={`size-12 rounded-2xl flex items-center justify-center border shadow-sm transition-all relative z-10 ${
                                            step.completed 
                                                ? `${theme?.bgPrimary || 'bg-emerald-500'} text-white ${theme?.borderLight || 'border-emerald-500'} shadow-lg scale-105` 
                                                : 'bg-white text-slate-300 border-slate-100'
                                        }`}>
                                            {step.completed ? <CheckCircle2 size={20} /> : <step.icon size={20} />}
                                        </div>
                                    </div>

                                    {/* Step Label & Details */}
                                    <div className="flex-1 pt-1 min-w-0">
                                        <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                                            <p className={`text-xs font-black uppercase tracking-widest flex items-center gap-1.5 ${step.completed ? (theme?.textPrimary || 'text-emerald-600') : 'text-slate-300'} break-words min-w-0`}>
                                                {step.label}
                                                {step.completed && <CheckCircle2 size={14} className={`${theme?.textPrimary || 'text-emerald-500'} animate-bounce shrink-0`} />}
                                            </p>
                                            {step.completed && step.date && (
                                                <span className={`text-[9px] font-black tabular-nums ${theme?.textPrimary || 'text-emerald-600'} ${theme?.bgLight || 'bg-emerald-50'} px-2 py-0.5 rounded-md border ${theme?.borderLight || 'border-emerald-100'} shadow-sm shrink-0`}>
                                                    {new Date(step.date).toLocaleDateString()}
                                                </span>
                                            )}
                                        </div>
                                        <p className={`text-[10px] font-medium leading-relaxed ${step.completed ? 'text-slate-600' : 'text-slate-400'}`}>
                                            {step.desc}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>


                {/* Right Side: Address & Payment */}
                <div className="space-y-8">
                    {/* Shipping Address */}
                    <div className="bg-white rounded-3xl p-5 md:p-8 border border-slate-100 shadow-xl shadow-slate-200/50">
                        <div className="flex items-center gap-3 mb-6">
                            <div className={`p-2 ${themeBgLight} ${themeTextPrimary} rounded-xl`}>
                                <MapPin size={20} />
                            </div>
                            <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Shipping Details</h3>
                        </div>
                        <div className="space-y-4">
                            <div className="bg-slate-50 p-5 rounded-2xl border border-slate-100">
                                <p className="text-sm font-black text-slate-900 mb-1">{buyer_name}</p>
                                <p className="text-xs text-slate-500 font-medium leading-relaxed">
                                    {buyer_address}
                                </p>
                                <div className="mt-4 pt-4 border-t border-slate-200/50 flex items-center gap-2 text-xs font-bold text-slate-900">
                                    <Phone size={14} className={themeTextPrimary} />
                                    {buyer_mobile}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Logistics & Delivery Information */}
                    {order?.delivery_method !== 'PICKUP' && (
                        <div className="bg-white rounded-3xl p-5 md:p-8 border border-slate-100 shadow-xl shadow-slate-200/50">
                            <div className="flex items-center gap-3 mb-6">
                                <div className={`p-2 ${themeBgLight} ${themeTextPrimary} rounded-xl`}>
                                    <Truck size={20} />
                                </div>
                                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Logistics & Delivery</h3>
                            </div>
                            
                            {order?.delivery?.transporter ? (
                                <div className="space-y-6">
                                    <div className={`flex items-center gap-4 p-4 ${themeBgLight} rounded-2xl border ${themeBorderLight}`}>
                                        <div className={`size-12 rounded-xl ${themeBgPrimary} text-white flex items-center justify-center font-black`}>
                                            {order.delivery.transporter.name?.[0] || order.delivery.transporter.first_name?.[0] || 'T'}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-black text-slate-900 truncate">
                                                {order.delivery.transporter.name || `${order.delivery.transporter.first_name} ${order.delivery.transporter.last_name}`}
                                            </p>
                                            <p className={`text-[10px] font-bold ${themeTextPrimary} uppercase tracking-tight`}>
                                                {order.delivery.transporter.vehicle_type} • {order.delivery.transporter.vehicle_number}
                                            </p>
                                        </div>
                                        <a 
                                            href={`tel:${order.delivery.transporter.mobile}`}
                                            className={`size-10 rounded-xl bg-white ${themeTextPrimary} flex items-center justify-center shadow-sm border ${themeBorderLight} hover:${themeBgPrimary} hover:text-white transition-all`}
                                        >
                                            <Phone size={18} />
                                        </a>
                                    </div>

                                    {order?.delivery?.id && ['PICKED_UP', 'SHIPPED', 'EN_ROUTE', 'OUT_FOR_DELIVERY', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKUP_COMPLETED'].includes(finalStatus) && (
                                        <button 
                                            onClick={() => setShowLiveTracking(true)}
                                            className="w-full mt-4 py-4 bg-slate-900 text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-xl shadow-slate-200 hover:scale-[1.02] transition-all flex items-center justify-center gap-2 group"
                                        >
                                            <div className="size-2 bg-emerald-400 rounded-full animate-pulse group-hover:animate-ping" />
                                            Live Tracking Radar
                                        </button>
                                    )}
                                </div>
                            ) : order?.delivery?.dispatch_stage === 'BIDDING' ? (
                                <div className="space-y-6">
                                    <div className="flex items-center justify-between">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Bids ({deliveryBids.length})</p>
                                        {loadingBids && <div className="size-4 border-2 border-slate-300 border-t-black rounded-full animate-spin" />}
                                    </div>
                                    {deliveryBids.length === 0 ? (
                                        <div className="text-center py-8 bg-slate-50 rounded-[2rem] border border-slate-100 border-dashed">
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Waiting for transporter bids...</p>
                                            <p className="text-[9px] text-slate-300 px-6 mt-1">Transporters are reviewing the delivery details and placing bids.</p>
                                        </div>
                                    ) : (
                                        <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                                            {deliveryBids.map(bid => {
                                                const isRejected = bid.status === 'REJECTED';
                                                return (
                                                    <div key={bid.id} className={`p-4 md:p-5 border rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                                                        isRejected 
                                                            ? 'bg-slate-50/50 border-slate-100 opacity-60' 
                                                            : 'bg-white border-slate-100 hover:border-blue-200'
                                                    }`}>
                                                        <div>
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <p className="text-sm font-black text-slate-900">{bid.transporter_name || 'Transporter'}</p>
                                                                {bid.transporter_rating && (
                                                                    <span className="px-2 py-0.5 bg-amber-50 text-amber-600 rounded-lg text-[9px] font-black flex items-center gap-1 border border-amber-100">
                                                                        ★ {bid.transporter_rating.toFixed(1)}
                                                                    </span>
                                                                )}
                                                                {isRejected && (
                                                                    <span className="px-2 py-0.5 bg-rose-50 text-rose-600 rounded-lg text-[9px] font-black border border-rose-100 uppercase tracking-widest">
                                                                        Rejected
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">
                                                                Vehicle: {bid.transporter_vehicle || '—'}
                                                            </p>
                                                            {bid.message && (
                                                                <p className="text-[10px] text-slate-500 font-medium mt-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100 inline-block">
                                                                    "{bid.message}"
                                                                </p>
                                                            )}
                                                        </div>
                                                        <div className="flex flex-wrap items-center justify-between md:justify-end gap-4 w-full md:w-auto">
                                                            <div className="text-right">
                                                                <p className="text-[9px] font-black text-slate-300 uppercase tracking-widest">Delivery Charge</p>
                                                                <p className={`text-lg font-black ${themeTextPrimary}`}>₹{bid.amount}</p>
                                                            </div>
                                                            {!isOwner ? (
                                                                <div className="flex items-center gap-2">
                                                                    {!isRejected && (
                                                                        <>
                                                                            <button
                                                                                onClick={() => handleRejectBid(bid.id)}
                                                                                disabled={acceptingBidId !== null || rejectingBidId !== null}
                                                                                className="px-3 py-2.5 md:px-4 md:py-3 border border-rose-200 hover:bg-rose-50 text-rose-600 rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 disabled:opacity-50"
                                                                            >
                                                                                {rejectingBidId === bid.id ? (
                                                                                    <div className="size-3.5 border-2 border-rose-300 border-t-rose-600 rounded-full animate-spin mx-auto" />
                                                                                ) : (
                                                                                    'Reject'
                                                                                )}
                                                                            </button>
                                                                            <button
                                                                                onClick={() => handleAcceptBid(bid.id)}
                                                                                disabled={acceptingBidId !== null || rejectingBidId !== null}
                                                                                className={`px-4 py-2.5 md:px-5 md:py-3 ${themeBgPrimary} ${theme?.bgPrimaryHover || 'hover:bg-[#205309]'} text-white rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 shadow-md disabled:opacity-50`}
                                                                            >
                                                                                {acceptingBidId === bid.id ? (
                                                                                    <div className="size-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin mx-auto" />
                                                                                ) : (
                                                                                    'Accept'
                                                                                )}
                                                                            </button>
                                                                        </>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <span className="px-3 py-1.5 bg-slate-50 text-slate-400 rounded-xl text-[9px] font-black uppercase tracking-widest border border-slate-100">
                                                                    {isRejected ? 'Rejected' : 'Bidding'}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <div className="text-center py-6 bg-slate-50 rounded-[2rem] border border-slate-100 border-dashed">
                                    <div className="animate-pulse flex flex-col items-center">
                                        <Truck size={32} className="text-blue-200 mb-2" />
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Assigning Transporter...</p>
                                        <p className="text-[9px] text-slate-300 px-8 mt-1">We're finding the best professional transporter for your route.</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {order?.delivery_method === 'PICKUP' && (
                        <div className={`${themeBgLight} rounded-3xl p-5 md:p-8 border ${themeBorderLight} shadow-xl shadow-emerald-200/50`}>
                            <div className="flex items-center gap-3 mb-4">
                                <div className={`p-2 ${themeBgPrimary} text-white rounded-xl`}>
                                    <ShoppingBag size={20} />
                                </div>
                                <h3 className={`text-sm font-black ${themeTextPrimary} uppercase tracking-widest`}>Self-Pickup Order</h3>
                            </div>
                            <p className={`text-xs ${themeTextPrimary} font-medium leading-relaxed`}>
                                You have selected to pick up this produce directly from the farmer's location. Please coordinate with the farmer using the contact details below.
                            </p>
                        </div>
                    )}

                    {/* Payment Summary */}
                    <div className="bg-slate-900 rounded-3xl p-5 md:p-8 text-white shadow-2xl shadow-blue-900/10">
                        <div className="flex items-center gap-3 mb-8">
                            <div className="p-2 bg-white/10 text-white rounded-xl">
                                <Receipt size={20} />
                            </div>
                            <h3 className="text-sm font-black uppercase tracking-widest text-white/60">Payment Breakdown</h3>
                        </div>
                        
                        <div className="space-y-4 mb-8">
                            <div className="flex justify-between items-center text-xs font-bold text-white/70">
                                <span>Item Total ({order?.quantity || listing.quantity} {order?.unit || listing.unit})</span>
                                <span>₹{itemTotal.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between items-center text-xs font-bold text-white/70">
                                <span>Shipping Fee</span>
                                <span className={deliveryFee === 0 ? 'text-emerald-400' : ''}>
                                    {deliveryFee === 0 ? 'FREE' : `+ ₹${deliveryFee.toLocaleString()}`}
                                </span>
                            </div>
                            {platformFee > 0 && (
                                <div className="flex justify-between items-center text-xs font-bold text-white/50">
                                    <span>Platform Fee</span>
                                    <span>+ ₹{platformFee.toFixed(2)}</span>
                                </div>
                            )}
                            {platformGst > 0 && (
                                <div className="flex justify-between items-center text-xs font-bold text-white/50">
                                    <span>Platform GST</span>
                                    <span>+ ₹{platformGst.toFixed(2)}</span>
                                </div>
                            )}
                            {logisticsGst > 0 && (
                                <div className="flex justify-between items-center text-xs font-bold text-white/50">
                                    <span>Logistics GST</span>
                                    <span>+ ₹{logisticsGst.toFixed(2)}</span>
                                </div>
                            )}
                            <div className="h-px bg-white/10 my-4" />
                            <div className="flex justify-between items-center">
                                <span className="text-sm font-black uppercase tracking-widest">Total Paid</span>
                                <span className={`text-2xl font-black ${theme?.isSeller ? 'text-blue-400' : 'text-emerald-400'}`}>₹{grandTotal.toLocaleString()}</span>
                            </div>
                        </div>

                        <div className="flex items-center gap-3 p-4 bg-white/5 rounded-2xl border border-white/10 text-[10px] font-bold text-white/50 leading-relaxed mb-4">
                            <Info size={16} className="shrink-0" />
                            Secure payment handled by CropManage Escrow. Funds will be released to {isOwner ? 'you' : 'the farmer'} after delivery verification.
                        </div>

                        {order?.id && (
                            order?.delivery_method === 'PICKUP'
                                ? ['ACCEPTED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CONFIRMED'].includes(finalStatus)
                                : ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKED_UP', 'PICKUP_COMPLETED', 'SHIPPED', 'IN_TRANSIT', 'EN_ROUTE', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CONFIRMED'].includes(finalStatus)
                        ) && (
                            <button 
                                onClick={() => window.open(`/invoice/${order.id}`, '_blank')}
                                className={`w-full mt-2 py-4 ${themeBgPrimary} text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-xl hover:scale-[1.02] transition-all flex items-center justify-center gap-2 group hover:opacity-90`}
                            >
                                <Receipt size={16} />
                                View Full Invoice
                            </button>
                        )}
                    </div>

                    {/* Contact Farmer */}
                    {!isOwner && (
                        <div className="bg-white rounded-3xl p-5 md:p-8 border border-slate-100 shadow-xl shadow-slate-200/50">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
                                        <User size={20} />
                                    </div>
                                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Farmer Contact</h3>
                                </div>
                                <div className="px-2 py-0.5 bg-emerald-100 text-emerald-600 rounded-lg text-[8px] font-black uppercase">Verified</div>
                            </div>
                            
                            <div className="flex items-center gap-4">
                                <div className="size-12 rounded-2xl bg-slate-100 flex items-center justify-center text-blue-600 font-black shrink-0 relative">
                                    {farmer_name[0]?.toUpperCase() || 'F'}
                                    <div className="absolute -bottom-1 -right-1 bg-emerald-500 size-4 rounded-full border-2 border-white flex items-center justify-center">
                                        <ShieldCheck size={10} className="text-white" />
                                    </div>
                                </div>
                                <div className="flex-1 min-w-0">
                                    <p className="text-sm font-black text-slate-900 truncate">
                                        {farmer_name}
                                    </p>
                                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                                        {listing.pickup_address ? (
                                            `${listing.pickup_address.area || listing.pickup_address.city}, ${listing.pickup_address.district}`
                                        ) : (
                                            `${listing.district}, ${listing.state}`
                                        )}
                                    </p>
                                </div>
                                <a 
                                    href={`tel:${listing.seller?.mobile_number}`}
                                    className="size-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-lg shadow-blue-200 hover:scale-110 active:scale-95 transition-all"
                                >
                                    <PhoneCall size={20} />
                                </a>
                            </div>
                        </div>
                    )}

                    {/* Support / Dispute Button */}
                    {(() => {
                        if (isOwner || !order?.id) return null;

                        // Only show dispute/help options after delivery
                        if (!['DELIVERED', 'CONFIRMED'].includes(finalStatus) && !['DELIVERED', 'CONFIRMED'].includes(orderStatus)) {
                            return null;
                        }

                        const deliveredAt = order?.delivery?.actual_delivery_time || order?.delivered_at || order?.updated_at;
                        let isDisputeWindowClosed = false;

                        if (finalStatus === 'CONFIRMED' || orderStatus === 'CONFIRMED') {
                            isDisputeWindowClosed = true;
                        } else if (['DELIVERED'].includes(finalStatus) && deliveredAt) {
                            const deliveryDate = new Date(deliveredAt);
                            const now = new Date();
                            const diffInHours = (now - deliveryDate) / (1000 * 60 * 60);
                            if (diffInHours > 24) {
                                isDisputeWindowClosed = true;
                            }
                        }

                        if (isDisputeWindowClosed) {
                            return (
                                <button
                                    disabled
                                    className="w-full mt-6 py-4 bg-slate-50 text-slate-400 rounded-[1.5rem] font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 border border-slate-200 cursor-not-allowed opacity-75"
                                >
                                    <AlertTriangle size={18} />
                                    Dispute Window Closed
                                </button>
                            );
                        }

                        return (
                            <button
                                onClick={() => setShowDisputeModal(true)}
                                className="w-full mt-6 py-4 bg-orange-50 hover:bg-orange-100 text-orange-600 rounded-[1.5rem] font-black text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 border border-orange-200 shadow-sm"
                            >
                                <AlertTriangle size={18} />
                                Report Issue / Get Help
                            </button>
                        );
                    })()}
                </div>
            </div>

            {/* Review Section */}
            {['DELIVERED', 'CONFIRMED'].includes(finalStatus) && (
                <motion.div 
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.5 }}
                    className="w-full"
                >
                    {!isOwner && finalStatus === 'DELIVERED' && (
                        <div className="bg-blue-50 border border-blue-100 p-8 rounded-[2rem] text-center space-y-4 mb-8 max-w-2xl mx-auto">
                            <div className="size-16 bg-blue-500 text-white rounded-full flex items-center justify-center mx-auto shadow-lg shadow-blue-500/20">
                                <Package size={32} />
                            </div>
                            <h3 className="text-xl font-black text-slate-900">Confirm Your Delivery</h3>
                            <p className="text-slate-600 font-medium tracking-tight px-4">
                                Once you have received and inspected your order, please confirm delivery. This will release payment to the seller.
                            </p>
                            <button 
                                onClick={handleConfirmDelivery}
                                disabled={isConfirming}
                                className="mt-4 px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold uppercase tracking-wider text-sm transition-all active:scale-95 shadow-lg shadow-blue-600/30 disabled:opacity-50 flex items-center justify-center gap-2 mx-auto"
                            >
                                {isConfirming ? (
                                    <>
                                        <div className="size-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                        Confirming...
                                    </>
                                ) : (
                                    <>
                                        <CheckSquare size={18} />
                                        Confirm Delivery Received
                                    </>
                                )}
                            </button>
                        </div>
                    )}

                    {/* Both feedback cards side by side in the same row */}
                    <div className={`grid gap-6 ${!isOwner && order?.delivery?.transporter ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-2xl mx-auto'}`}>
                        {/* Rate Product & Farmer card */}
                        <div>
                            {order?.is_reviewed ? (
                                <div className="bg-emerald-50 border border-emerald-100 p-8 rounded-[2rem] text-center space-y-4 h-full flex flex-col items-center justify-center">
                                    <div className="size-16 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                                        <CheckCircle2 size={32} />
                                    </div>
                                    <h3 className="text-xl font-black text-slate-900">Feedback Submitted</h3>
                                    <p className="text-slate-600 font-medium tracking-tight">Your rating is helping build a stronger community.</p>
                                </div>
                            ) : (
                                <ReviewForm 
                                    orderId={order.id} 
                                    onReviewSubmitted={onRefresh} 
                                    title={isOwner ? "Rate Your Buyer" : "Rate Product & Farmer"}
                                    description={isOwner 
                                        ? `How was your experience selling to ${buyer_name}?`
                                        : "How was the produce quality and farmer's service?"
                                    }
                                    theme={theme}
                                />
                            )}
                        </div>

                        {/* Rate Transporter card (Only for Buyer when transporter exists) */}
                        {!isOwner && order?.delivery?.transporter && (
                            <div>
                                {order?.is_transporter_reviewed ? (
                                    <div className="bg-blue-50 border border-blue-100 p-8 rounded-[2rem] text-center space-y-4 h-full flex flex-col items-center justify-center">
                                        <div className="size-16 bg-blue-500 text-white rounded-full flex items-center justify-center mx-auto shadow-lg shadow-blue-500/20">
                                            <Truck size={32} />
                                        </div>
                                        <h3 className="text-xl font-black text-slate-900">Logistics Feedback Received</h3>
                                        <p className="text-slate-600 font-medium tracking-tight">Thanks for rating your transporter.</p>
                                    </div>
                                ) : (
                                    <ReviewForm 
                                        orderId={order.id} 
                                        transporterId={order.delivery.transporter.id}
                                        onReviewSubmitted={onRefresh} 
                                        title={`Rate ${order.delivery.transporter.business_name || 'Transporter'}`}
                                        description={`How was the delivery experience with ${order.delivery.transporter.vehicle_number}?`}
                                        theme={theme}
                                    />
                                )}
                            </div>
                        )}
                    </div>
                </motion.div>
            )}

            {/* Live Tracking Modal */}
            {showLiveTracking && order?.delivery?.id && (
                <div className="fixed inset-0 z-[100] bg-white flex flex-col">
                    <div className="h-20 px-8 bg-white border-b border-slate-100 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-3">
                            <div className="p-2 bg-emerald-500 text-white rounded-xl">
                                <NavIcon size={20} />
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Active Delivery Radar</h3>
                                <p className="text-[10px] font-bold text-slate-400 uppercase">Order #{(order?.id || "0000").toString().slice(0, 8)}</p>
                            </div>
                        </div>
                        <button 
                            onClick={() => setShowLiveTracking(false)}
                            className="size-12 bg-slate-50 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-2xl transition-all flex items-center justify-center shadow-sm"
                        >
                            <X size={24} />
                        </button>
                    </div>
                    <div className="flex-1 relative overflow-hidden">
                        <TrackingExperience deliveryId={order.delivery.id} />
                    </div>
                </div>
            )}

            {/* Dispute Modal */}
            {showDisputeModal && (
                <RaiseDisputeModal 
                    order={order}
                    listing={listing}
                    onClose={() => setShowDisputeModal(false)}
                    onSuccess={(dispute) => {
                        setShowDisputeModal(false);
                        alert("Your dispute case has been logged successfully. The Vaman Admin team will review the issue.");
                        if (onRefresh) onRefresh();
                    }}
                />
            )}
        </div>
    );
};

export default OrderTracking;

