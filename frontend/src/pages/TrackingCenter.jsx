import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Phone, MessageSquare, Maximize2, Minimize2, ArrowLeft, 
    Truck, Package, Clock, Navigation, AlertCircle, Share2,
    CheckCircle2, Circle, ChevronUp, ChevronDown
} from 'lucide-react';
import { logisticsService } from '../services/logistics';
import BuyerTrackingMap from '../components/logistics/BuyerTrackingMap';
import SEO from '../components/common/SEO';

/* ═══════════════════════════════════════════════════════════════
   STATUS TIMELINE
   ═══════════════════════════════════════════════════════════════ */
const STATUS_STEPS = [
  { key: 'PENDING', label: 'Order Confirmed', icon: '📝' },
  { key: 'TRANSPORTER_ASSIGNED', label: 'Transporter Assigned', icon: '🔗' },
  { key: 'GOING_TO_PICKUP', label: 'Going to Pickup', icon: '🚛' },
  { key: 'ARRIVED_AT_PICKUP', label: 'Reached Farmer', icon: '📍' },
  { key: 'PICKUP_COMPLETED', label: 'Goods Loaded', icon: '📦' },
  { key: 'OUT_FOR_DELIVERY', label: 'Shipment Started', icon: '🛣️' },
  { key: 'NEAR_BUYER', label: 'Near Delivery Location', icon: '⏳' },
  { key: 'DELIVERED', label: 'Delivered Successfully', icon: '✅' },
];

export default function TrackingCenter() {
    const { deliveryId } = useParams();
    const navigate = useNavigate();
    const [delivery, setDelivery] = useState(null);
    const [loading, setLoading] = useState(true);
    const [googleMapsKey, setGoogleMapsKey] = useState(null);
    const [routeInfo, setRouteInfo] = useState({ 
        distance: '--', duration: '--', progress: 0, speed: 0 
    });
    const wsRef = useRef(null);
    const [connectionStatus, setConnectionStatus] = useState('connecting');
    const [isFullScreenNav, setIsFullScreenNav] = useState(false);
    const [showTimeline, setShowTimeline] = useState(false);

    // Fetch Google Maps API Key
    const fetchConfig = async () => {
        try {
            const res = await logisticsService.getMapsConfig();
            setGoogleMapsKey(res.data.key);
        } catch (err) {
            console.error('Failed to fetch maps config');
        }
    };

    // Fetch Delivery Data
    const fetchData = useCallback(async () => {
        try {
            const res = await logisticsService.getDeliveryTracking(deliveryId);
            setDelivery(res.data);
        } catch (err) {
            console.error('Fetch failed');
        } finally {
            setLoading(false);
        }
    }, [deliveryId]);

    // WebSocket & Polling setup
    useEffect(() => {
        fetchConfig();
        fetchData();
        // Fallback polling: only if WebSocket is not open and tab is active
        const dataInterval = setInterval(() => {
            if (!document.hidden && (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN)) {
                fetchData();
            }
        }, 15000);
        try {
            const wsUrl = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/api/v1/logistics/ws/tracking/${deliveryId}`;
            const ws = new WebSocket(wsUrl);
            wsRef.current = ws;

            ws.onopen = () => setConnectionStatus('connected');
            ws.onclose = () => setConnectionStatus('disconnected');
            ws.onerror = () => setConnectionStatus('disconnected');

            ws.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    if (data.type === 'location_update') {
                        setDelivery(prev => prev ? ({
                            ...prev,
                            last_transporter_lat: data.lat,
                            last_transporter_lng: data.lng,
                            heading: data.heading || prev.heading,
                            speed: data.speed || prev.speed
                        }) : prev);
                    } else if (
                        data.type === 'status_update' || 
                        data.type === 'shipment_started' || 
                        data.type === 'reached_pickup' || 
                        data.type === 'cargo_loaded' || 
                        data.type === 'in_transit' || 
                        data.type === 'delivered'
                    ) {
                        fetchData();
                    }
                } catch(e) { }
            };
        } catch(e) {
            setConnectionStatus('disconnected');
        }

        return () => {
            clearInterval(dataInterval);
            if (wsRef.current) wsRef.current.close();
        };
    }, [deliveryId, fetchData]);

    /* ═══════════════════════════════════════════════════════════
       LOADING & ERROR STATES
       ═══════════════════════════════════════════════════════════ */
    if (loading || !googleMapsKey) {
        return (
            <div className="h-screen w-full bg-slate-50 flex flex-col items-center justify-center">
                <div className="relative mb-8">
                    <div className="size-20 border-4 border-cyan-500/10 border-t-cyan-500 rounded-full animate-spin" />
                    <div className="absolute inset-0 flex items-center justify-center">
                        <Truck size={24} className="text-cyan-500" />
                    </div>
                </div>
                <h2 className="text-lg font-black uppercase tracking-[0.3em] text-cyan-500 mb-2">Locating Shipment</h2>
            </div>
        );
    }

    if (!delivery) {
        return (
            <div className="h-screen w-full bg-slate-50 flex flex-col items-center justify-center text-slate-900">
                <AlertCircle size={48} className="text-red-500 mb-4" />
                <h2 className="text-lg font-black text-slate-500">Shipment not found</h2>
                <button onClick={() => navigate(-1)} className="mt-6 px-6 py-3 bg-slate-200 hover:bg-slate-300 rounded-2xl text-sm font-bold transition-colors">Go Back</button>
            </div>
        );
    }

    const currentStepIdx = STATUS_STEPS.findIndex(s => s.key === delivery.status);
    const currentStep = STATUS_STEPS[currentStepIdx] || STATUS_STEPS[0];
    const timelineProgress = ((currentStepIdx + 1) / STATUS_STEPS.length) * 100;
    const isCompleted = delivery.status === 'DELIVERED';

    /* ═══════════════════════════════════════════════════════════
       RENDER UI
       ═══════════════════════════════════════════════════════════ */
    return (
        <div className="relative h-screen w-full bg-slate-50 overflow-hidden font-sans select-none">
            <SEO title="Live Tracking | Vaman Logistics" />

            {/* ── 1. MAP BACKGROUND ── */}
            <div className="absolute inset-0 z-0">
                <BuyerTrackingMap 
                    apiKey={googleMapsKey}
                    pickup={{ 
                        lat: delivery.pickup_lat, 
                        lng: delivery.pickup_lng, 
                        label: delivery.seller_name || 'Farmer', 
                        contact: delivery.seller_mobile 
                    }}
                    dropoff={{ 
                        lat: delivery.dropoff_lat, 
                        lng: delivery.dropoff_lng, 
                        label: delivery.buyer_name || 'Buyer', 
                        contact: delivery.buyer_mobile 
                    }}
                    transporter={{ 
                        lat: delivery.last_transporter_lat || delivery.transporter_lat || delivery.pickup_lat, 
                        lng: delivery.last_transporter_lng || delivery.transporter_lng || delivery.pickup_lng,
                        heading: delivery.heading || 0,
                        speed: delivery.speed || 0
                    }}
                    onRouteUpdate={(info) => { if (info) setRouteInfo(info); }}
                    navigationMode={isFullScreenNav}
                />
            </div>

            {/* ── 2. TOP FLOATING OVERLAYS ── */}
            <div className="absolute top-0 inset-x-0 z-20 p-4 md:p-6 pointer-events-none">
                <div className="max-w-7xl mx-auto flex flex-col gap-4">
                    
                    {/* Top Row: Back Button + Live Badges */}
                    <div className="flex items-start justify-between gap-4">
                        <motion.button 
                            whileTap={{ scale: 0.9 }}
                            onClick={() => navigate(-1)}
                            className="pointer-events-auto size-12 bg-white/90 backdrop-blur-xl border border-slate-200 rounded-2xl flex items-center justify-center text-slate-800 shadow-lg hover:bg-slate-50 transition-colors"
                        >
                            <ArrowLeft size={20} />
                        </motion.button>

                        <div className="flex flex-col items-end gap-3">
                            {/* Live Tracking Indicator */}
                            <div className="pointer-events-auto flex items-center gap-2 bg-white/90 backdrop-blur-xl border border-slate-200 px-4 py-2 rounded-full shadow-lg">
                                <div className={`size-2 rounded-full ${connectionStatus === 'connected' ? 'bg-emerald-500 animate-pulse' : 'bg-red-500'}`} />
                                <span className="text-[10px] font-black text-slate-800 uppercase tracking-[0.2em]">
                                    {connectionStatus === 'connected' ? 'LIVE TRACKING' : 'OFFLINE'}
                                </span>
                            </div>

                            {/* Main Telemetry Badge */}
                            {!isCompleted && (
                                <div className="pointer-events-auto bg-white/90 backdrop-blur-xl border border-slate-200 rounded-[24px] p-4 flex gap-6 shadow-xl">
                                    <div className="text-right">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">ETA</p>
                                        <p className="text-xl font-black text-slate-900 leading-none tracking-tight">{routeInfo.duration}</p>
                                    </div>
                                    <div className="w-px bg-slate-200" />
                                    <div className="text-left">
                                        <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">Distance</p>
                                        <p className="text-xl font-black text-blue-600 leading-none tracking-tight">{routeInfo.distance}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Visual Shipment Flow (Hidden if timeline is open) */}
                    <AnimatePresence>
                        {!showTimeline && (
                            <motion.div 
                                initial={{ opacity: 0, y: -20 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -20 }}
                                className="pointer-events-auto self-center mt-2 bg-white/90 backdrop-blur-xl border border-slate-200 rounded-full px-6 py-3 flex items-center gap-4 shadow-xl cursor-pointer"
                                onClick={() => setShowTimeline(true)}
                            >
                                <div className={`flex flex-col items-center ${currentStepIdx >= 3 ? 'text-emerald-600' : 'text-slate-400'}`}>
                                    <span className="text-lg">🌾</span>
                                    <span className="text-[8px] font-black uppercase tracking-widest mt-1">Farm</span>
                                </div>
                                <div className="w-8 h-0.5 bg-gradient-to-r from-emerald-500/50 to-amber-500/50" />
                                <div className={`flex flex-col items-center ${currentStepIdx >= 5 ? 'text-amber-600' : 'text-slate-400'}`}>
                                    <span className="text-lg">🚛</span>
                                    <span className="text-[8px] font-black uppercase tracking-widest mt-1">Transit</span>
                                </div>
                                <div className="w-8 h-0.5 bg-gradient-to-r from-amber-500/50 to-red-500/50" />
                                <div className={`flex flex-col items-center ${isCompleted ? 'text-red-600' : 'text-slate-400'}`}>
                                    <span className="text-lg">📦</span>
                                    <span className="text-[8px] font-black uppercase tracking-widest mt-1">Buyer</span>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </div>

            {/* ── 2B. FULL SCREEN NAVIGATION OVERLAY ── */}
            <AnimatePresence>
                {isFullScreenNav && routeInfo.instruction && (
                    <motion.div 
                        initial={{ opacity: 0, y: -50 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -50 }}
                        className="absolute top-28 inset-x-0 z-30 p-4 md:p-6 pointer-events-none flex justify-center"
                    >
                        <div className="pointer-events-auto bg-white/95 backdrop-blur-2xl border border-slate-200 rounded-[24px] p-5 shadow-[0_20px_60px_rgba(0,0,0,0.1)] max-w-lg w-full flex items-center gap-5">
                            <div className="size-14 bg-blue-500/10 rounded-2xl border border-blue-500/20 flex items-center justify-center text-blue-600">
                                <Navigation size={28} className="transform -rotate-45" />
                            </div>
                            <div className="flex-1">
                                <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1">Navigation Instruction</p>
                                <h3 className="text-lg font-bold text-slate-900 leading-tight" dangerouslySetInnerHTML={{ __html: routeInfo.instruction }} />
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── 3. BOTTOM INFO CARD (Hides in Full Screen Nav Mode) ── */}
            <AnimatePresence>
                {!isFullScreenNav && (
                    <motion.div 
                        initial={{ y: 300, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={{ y: 300, opacity: 0 }}
                        transition={{ type: "spring", stiffness: 200, damping: 25 }}
                        className="absolute bottom-0 inset-x-0 z-30 p-4 md:p-6 pb-8 md:pb-6 pointer-events-none"
                    >
                        <div className="max-w-3xl mx-auto pointer-events-auto bg-white/95 backdrop-blur-2xl border border-slate-200 rounded-[32px] shadow-[0_-20px_80px_rgba(0,0,0,0.1)] overflow-hidden">
                            
                            {/* Header / Status Tracker */}
                            <div className="p-6 border-b border-slate-100">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                                        {currentStep.icon} <span className="bg-gradient-to-r from-blue-600 to-emerald-500 bg-clip-text text-transparent">{currentStep.label}</span>
                                    </h3>
                                    <button 
                                        onClick={() => {
                                            if (navigator.share) {
                                                navigator.share({ title: 'Live Tracking', url: window.location.href }).catch(()=>{});
                                            }
                                        }}
                                        className="text-slate-400 hover:text-slate-600 transition-colors p-2 bg-slate-100 rounded-full"
                                    >
                                        <Share2 size={16} />
                                    </button>
                                </div>

                                {/* Progress Bar */}
                                <div className="relative h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                    <motion.div 
                                        initial={{ width: 0 }}
                                        animate={{ width: `${timelineProgress}%` }}
                                        transition={{ duration: 1 }}
                                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-emerald-500 rounded-full"
                                    />
                                </div>
                            </div>

                            {/* Transporter & Cargo Info Grid */}
                            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
                                
                                {/* Transporter Details */}
                                <div className="flex items-center gap-4">
                                    <div className="size-16 rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 border border-slate-300 flex items-center justify-center text-2xl font-black text-slate-600 shadow-sm shrink-0 overflow-hidden">
                                        {delivery.transporter_photo_url ? (
                                            <img src={delivery.transporter_photo_url} alt="Driver" className="w-full h-full object-cover" />
                                        ) : (
                                            (delivery.transporter_name || 'T')[0]
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Transporter</p>
                                        <h4 className="text-base font-black text-slate-900 uppercase tracking-tight truncate">
                                            {delivery.transporter_name || 'Agri Captain'}
                                        </h4>
                                        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                                            <span className="text-[9px] font-black text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md uppercase tracking-wider">
                                                {delivery.transporter_vehicle_number || 'VEHICLE'}
                                            </span>
                                            <span className="text-[9px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md uppercase tracking-wider border border-blue-100">
                                                {delivery.transporter_vehicle_type || 'TRUCK'}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Cargo Details */}
                                <div className="flex flex-col justify-center gap-3 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-6">
                                    <div className="flex items-center gap-3">
                                        <div className="size-8 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                                            <Package size={16} />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Cargo</p>
                                            <p className="text-sm font-bold text-slate-900 leading-none">{delivery.product_name || 'Agri Goods'}</p>
                                        </div>
                                        <div className="text-right">
                                            <span className="text-[10px] font-bold bg-slate-100 px-2 py-1 rounded text-slate-600">
                                                {delivery.capacity || '1000 KG'} Max Load
                                            </span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="size-8 rounded-lg bg-amber-100 flex items-center justify-center text-amber-600 shrink-0">
                                            <Clock size={16} />
                                        </div>
                                        <div>
                                            <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none mb-1">Current Speed</p>
                                            <p className="text-sm font-bold text-slate-900 leading-none">{delivery.speed || 0} km/h</p>
                                        </div>
                                    </div>
                                </div>

                            </div>

                            {/* Live Timeline Tracker */}
                            <AnimatePresence>
                                {showTimeline && (
                                    <motion.div 
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: 'auto', opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="border-t border-slate-100 bg-slate-50 overflow-hidden"
                                    >
                                        <div className="p-6">
                                            <div className="flex items-center justify-between mb-6">
                                                <h4 className="text-xs font-black text-slate-500 uppercase tracking-widest">Delivery Timeline</h4>
                                                <button onClick={() => setShowTimeline(false)} className="text-slate-400 hover:text-slate-600">
                                                    <ChevronDown size={16} />
                                                </button>
                                            </div>
                                            <div className="relative pl-3 space-y-6">
                                                <div className="absolute left-[15px] top-2 bottom-2 w-0.5 bg-slate-200" />
                                                {STATUS_STEPS.map((step, idx) => {
                                                    const isPast = idx < currentStepIdx;
                                                    const isCurrent = idx === currentStepIdx;
                                                    return (
                                                        <div key={step.key} className={`relative flex items-center gap-4 ${isPast ? 'opacity-60' : ''}`}>
                                                            <div className={`relative z-10 size-6 rounded-full flex items-center justify-center ${isPast || isCurrent ? 'bg-blue-500' : 'bg-slate-200'}`}>
                                                                {isPast ? <CheckCircle2 size={14} className="text-white" /> : (isCurrent ? <Circle size={10} className="text-white fill-white animate-pulse" /> : <div className="size-1.5 bg-slate-400 rounded-full" />)}
                                                            </div>
                                                            <div className="flex-1">
                                                                <p className={`text-sm font-bold ${isCurrent ? 'text-blue-600' : 'text-slate-500'}`}>{step.label}</p>
                                                            </div>
                                                            <div className="text-xl opacity-80">{step.icon}</div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            {!showTimeline && (
                                <button onClick={() => setShowTimeline(true)} className="w-full py-2 bg-slate-50 hover:bg-slate-100 text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center justify-center gap-2 transition-colors">
                                    View Full Timeline <ChevronUp size={14} />
                                </button>
                            )}

                            {/* Action Buttons */}
                            <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
                                {delivery.transporter_mobile && (
                                    <a 
                                        href={`tel:${delivery.transporter_mobile}`}
                                        className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest shadow-md transition-all active:scale-[0.98]"
                                    >
                                        <Phone size={16} fill="currentColor" /> Call
                                    </a>
                                )}
                                
                                <button 
                                    onClick={() => alert("Live Chat will be available in the next update!")}
                                    className="flex-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 py-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest transition-all active:scale-[0.98]"
                                >
                                    <MessageSquare size={16} /> Chat
                                </button>

                                <button 
                                    onClick={() => setIsFullScreenNav(true)}
                                    className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3.5 rounded-2xl flex items-center justify-center gap-2 text-xs font-black uppercase tracking-widest shadow-md transition-all active:scale-[0.98]"
                                >
                                    <Navigation size={16} fill="currentColor" /> Live Nav
                                </button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* ── 4. FULL SCREEN NAV TOGGLE (Appears when in Nav Mode) ── */}
            <AnimatePresence>
                {isFullScreenNav && (
                    <motion.button
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        onClick={() => setIsFullScreenNav(false)}
                        className="absolute bottom-8 right-8 z-40 size-14 bg-white text-slate-900 rounded-full flex items-center justify-center shadow-[0_10px_40px_rgba(0,0,0,0.4)] hover:bg-slate-100 active:scale-95 transition-all"
                    >
                        <Minimize2 size={24} />
                    </motion.button>
                )}
            </AnimatePresence>

        </div>
    );
}
