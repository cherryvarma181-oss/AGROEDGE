import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
    Navigation as NavigationIcon, Navigation2, Phone, MessageSquare, MapPin, Truck, 
    Package, ArrowLeft, Loader2, Zap, ShieldCheck, 
    Clock, User as UserIcon, Signal, Wifi, Bell,
    X, Maximize2, Minimize2, ChevronUp, FileText,
    CornerUpLeft, CornerUpRight, MoveUp, RotateCcw, Share2, Compass as CompassIcon,
    Volume2, VolumeX
} from 'lucide-react';
import { logisticsService } from '../services/logistics';
import GoogleNavigationEngine from '../components/logistics/GoogleNavigationEngine';
import DraggableBottomSheet from '../components/logistics/DraggableBottomSheet';
import SlideToConfirm from '../components/logistics/SlideToConfirm';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import CapacityHUD from '../components/logistics/CapacityHUD';
import PoolingMatchCard from '../components/logistics/PoolingMatchCard';

const TransporterLiveCenter = ({ deliveryId: propDeliveryId, onBack: propOnBack, onUpdate }) => {
    const { deliveryId: paramDeliveryId } = useParams();
    const navigate = useNavigate();
    
    // Prioritize prop if provided (for backward compatibility), otherwise use URL param
    const deliveryId = propDeliveryId || paramDeliveryId;
    const onBack = propOnBack || (() => navigate('/transporter-dashboard'));
    const [delivery, setDelivery] = useState(null);
    const [allDeliveries, setAllDeliveries] = useState([]);
    const [stops, setStops] = useState([]);
    const [loading, setLoading] = useState(true);
    const [statusUpdating, setStatusUpdating] = useState(false);
    const [routeInfo, setRouteInfo] = useState({ distance: '--', duration: '--', instruction: 'Calculating...' });
    const [googleMapsKey, setGoogleMapsKey] = useState(null);
    const [gpsSignal, setGpsSignal] = useState('STRONG');
    const wsRef = useRef(null);

    const deliveryRef = useRef(delivery);
    const onBackRef = useRef(onBack);

    useEffect(() => {
        deliveryRef.current = delivery;
        onBackRef.current = onBack;
    }, [delivery, onBack]);

    const fetchConfig = async () => {
        try {
            const res = await logisticsService.getMapsConfig();
            setGoogleMapsKey(res.data.key);
        } catch (err) {
            console.error('Failed to fetch maps config');
        }
    };

    const fetchData = useCallback(async () => {
        try {
            // Fetch all active jobs to build the mission sequence
            const res = await logisticsService.getJobs();
            const activeJobs = res.data.filter(j => 
                ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKUP_COMPLETED', 'OUT_FOR_DELIVERY', 'PICKED_UP', 'IN_TRANSIT'].includes(j.status)
            );
            
            if (activeJobs.length === 0) {
                // If no active jobs, fetch the specific delivery if possible, or exit
                try {
                    const singleRes = await logisticsService.getDeliveryTracking(deliveryId);
                    setDelivery(singleRes.data);
                } catch {
                    if (onBackRef.current) onBackRef.current();
                }
                return;
            }

            // Set the primary delivery (the one we are focused on)
            const primary = activeJobs.find(j => j.id === deliveryId) || activeJobs[0];
            setDelivery(primary);
            setAllDeliveries(activeJobs);
            
            // Construct Intelligent Mission Sequence (Stops)
            // Rule: All active pickups first (to optimize load), then dropoffs.
            const pickups = activeJobs
                .filter(j => ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP'].includes(j.status))
                .map(j => ({ 
                    lat: j.pickup_lat, 
                    lng: j.pickup_lng, 
                    type: 'PICKUP', 
                    label: `Pickup: ${j.order_details?.product_name || 'Agri Cargo'}`, 
                    deliveryId: j.id,
                    status: j.status
                }));
            
            const dropoffs = activeJobs
                .filter(j => ['PICKUP_COMPLETED', 'OUT_FOR_DELIVERY', 'PICKED_UP', 'IN_TRANSIT'].includes(j.status))
                .map(j => ({ 
                    lat: j.dropoff_lat, 
                    lng: j.dropoff_lng, 
                    type: 'DROPOFF', 
                    label: `Deliver to: ${j.order_details?.buyer_name || 'Buyer'}`, 
                    deliveryId: j.id,
                    status: j.status
                }));
            
            setStops([...pickups, ...dropoffs]);
            
        } catch (err) {
            console.error('Mission data fetch failed');
        } finally {
            setLoading(false);
        }
    }, [deliveryId]);

    // Push live location
    const pushLocation = useCallback(async () => {
        const currentDelivery = deliveryRef.current;
        if (!navigator.geolocation || !currentDelivery) return;
        
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const { latitude, longitude, heading } = pos.coords;
            try {
                await logisticsService.updateDeliveryLocation(currentDelivery.id, latitude, longitude, heading);
            } catch (err) {
                setGpsSignal('WEAK');
            }
        }, () => setGpsSignal('OFF'), { enableHighAccuracy: true });
    }, []);

    useEffect(() => {
        fetchConfig();
        fetchData();
        
        const dataInterval = setInterval(() => {
            if (!document.hidden) fetchData();
        }, 15000); // 15 seconds
        
        const locInterval = setInterval(pushLocation, 10000); // 10 seconds

        return () => {
            clearInterval(dataInterval);
            clearInterval(locInterval);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [deliveryId]);

    const isToPickup = ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP'].includes(delivery?.status);
    const contactName = isToPickup ? (delivery?.order_details?.farmer_name || 'Farmer') : (delivery?.order_details?.buyer_name || 'Buyer');
    const contactPhone = isToPickup ? (delivery?.order_details?.farmer_phone) : (delivery?.order_details?.buyer_phone);

    const handleUpdateStatus = async (newStatus) => {
        const targetId = stops[0]?.deliveryId || deliveryId;
        try {
            setStatusUpdating(true);
            await logisticsService.updateDeliveryStatus(targetId, { status: newStatus });
            toast.success(`Mission Sequence Updated`, {
                icon: '🛰️',
                style: { borderRadius: '20px', background: '#0f172a', color: '#fff', fontWeight: '900' }
            });
            fetchData();
            if (onUpdate) onUpdate();
        } catch (err) {
            toast.error('Telemetry Sync Failed');
        } finally {
            setStatusUpdating(false);
        }
    };

    const handleArrival = (type, stop) => {
        toast.success(`Arrived at ${type === 'PICKUP' ? 'Pickup' : 'Dropoff'} Zone`, {
            icon: '📍',
            duration: 5000,
            style: { borderRadius: '20px', background: '#0f172a', color: '#fff', fontWeight: '900', border: '1px solid #10b981' }
        });
    };

    const handleOpenExternalMaps = () => {
        if (!delivery) return;
        const targetLat = isToPickup ? delivery.pickup_lat : delivery.dropoff_lat;
        const targetLng = isToPickup ? delivery.pickup_lng : delivery.dropoff_lng;
        if (!targetLat || !targetLng) return;
        const url = `https://www.google.com/maps/dir/?api=1&destination=${targetLat},${targetLng}&travelmode=driving`;
        window.open(url, '_blank');
    };

    const getManeuverIcon = (maneuver) => {
        if (!maneuver) return <NavigationIcon size={40} fill="currentColor" />;
        const m = maneuver.toLowerCase();
        if (m.includes('left')) return <CornerUpLeft size={48} strokeWidth={3} />;
        if (m.includes('right')) return <CornerUpRight size={48} strokeWidth={3} />;
        if (m.includes('uturn')) return <RotateCcw size={48} strokeWidth={3} />;
        return <MoveUp size={48} strokeWidth={3} />;
    };

    if (loading || !googleMapsKey || !delivery) {
        return (
            <div className="h-screen w-full bg-slate-50 flex flex-col items-center justify-center text-slate-900">
                <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} className="size-16 border-4 border-blue-500/20 border-t-blue-600 rounded-full mb-6" />
                <h2 className="text-xl font-black uppercase tracking-widest text-blue-600">Initializing Mission Grid</h2>
            </div>
        );
    }

    return (
        <div className="relative h-screen w-full bg-slate-50 overflow-hidden font-sans select-none">
            <div className="absolute inset-0 z-0">
                <GoogleNavigationEngine 
                    apiKey={googleMapsKey}
                    stops={stops}
                    transporter={{ 
                        lat: delivery.last_transporter_lat || delivery.pickup_lat, 
                        lng: delivery.last_transporter_lng || delivery.pickup_lng,
                        heading: delivery.heading || 0
                    }}
                    status={delivery.status}
                    onRouteUpdate={setRouteInfo}
                    onArrival={handleArrival}
                />
            </div>

            {/* ── TOP INTERFACE (Daylight Mode) ── */}
            <div className="absolute top-0 inset-x-0 z-20 p-4 pt-12 md:pt-4 pointer-events-none">
                <div className="max-w-4xl mx-auto flex flex-col gap-4">
                    <div className="flex items-start justify-between">
                        {/* Top Left: Back */}
                        <motion.button 
                            whileTap={{ scale: 0.9 }}
                            onClick={onBack}
                            className="size-12 bg-white/90 backdrop-blur-md rounded-full flex items-center justify-center text-slate-800 shadow-[0_10px_30px_rgba(0,0,0,0.1)] pointer-events-auto border border-slate-200"
                        >
                            <ArrowLeft size={20} strokeWidth={2.5} />
                        </motion.button>

                        {/* Top Right: Status HUD */}
                        <div className="flex flex-col gap-3 items-end pointer-events-auto">
                            <div className="bg-emerald-50 text-emerald-700 px-5 py-2.5 rounded-full flex items-center gap-3 shadow-md border border-emerald-200">
                                <div className="size-2.5 bg-emerald-500 rounded-full animate-pulse" />
                                <span className="text-[10px] font-black uppercase tracking-widest">CONNECTIVITY ACTIVE</span>
                            </div>
                            <div className="bg-white/90 backdrop-blur-2xl border border-slate-200 p-3 rounded-[1.8rem] flex flex-col gap-3 text-slate-500 shadow-md">
                                <div className="flex items-center gap-2">
                                    <Signal size={16} className={gpsSignal === 'STRONG' ? 'text-emerald-500' : 'text-rose-500'} />
                                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">GPS</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Wifi size={16} className="text-emerald-500" />
                                    <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">NET</span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* ── DRAGGABLE MISSION CONTROL ── */}
            <DraggableBottomSheet>
                <div className="px-6 py-4">
                    {/* Standard Tracking Mode View (Premium Marketplace Style - Daylight) */}
                    <div className="pb-10">
                        {/* Action Buttons */}
                        <div className="flex items-center justify-between mb-8">
                            <div>
                                <div className="flex items-center gap-2 mb-1">
                                    <div className="px-2 py-0.5 bg-blue-100 text-blue-700 rounded text-[8px] font-black uppercase tracking-widest">
                                        {delivery.status.replace(/_/g, ' ')}
                                    </div>
                                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">#{String(deliveryId).substring(0, 8)}</span>
                                </div>
                                <h2 className="text-3xl font-black text-slate-900 tracking-tighter leading-none uppercase">
                                    {isToPickup ? 'COLLECT CARGO' : 'DELIVER CARGO'}
                                </h2>
                            </div>
                            <div className="flex gap-3">
                                {contactPhone && (
                                    <a href={`tel:${contactPhone}`} className="size-14 bg-white text-slate-800 border border-slate-200 rounded-2xl flex items-center justify-center shadow-sm active:scale-90 transition-all">
                                        <Phone size={24} fill="currentColor" />
                                    </a>
                                )}
                                <button className="size-14 bg-emerald-50 text-emerald-600 border border-emerald-200 rounded-2xl flex items-center justify-center shadow-sm active:scale-90 transition-all">
                                    <MessageSquare size={24} fill="currentColor" />
                                </button>
                            </div>
                        </div>

                        {/* Huge Navigate Button */}
                        <button 
                            onClick={handleOpenExternalMaps}
                            className="w-full mb-8 py-4 bg-blue-600 text-white rounded-[1.5rem] flex items-center justify-center gap-3 shadow-xl shadow-blue-600/30 active:scale-95 transition-all border border-blue-500"
                        >
                            <Navigation2 size={20} className="rotate-45" />
                            <span className="text-[12px] font-black uppercase tracking-widest">Navigate via Google Maps</span>
                        </button>

                        {/* MISSION SEQUENCE TIMELINE */}
                        <div className="mb-12">
                            <div className="flex items-center gap-3 mb-6 px-2">
                                <div className="size-8 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
                                    <Zap size={16} fill="currentColor" />
                                </div>
                                <h3 className="text-xl font-black text-slate-900 uppercase">Mission Sequence</h3>
                            </div>
                            <div className="bg-white p-8 rounded-[3rem] border border-slate-200 shadow-xl shadow-slate-200/50 relative overflow-hidden">
                                <div className="absolute top-0 right-0 p-8 opacity-[0.03]">
                                    <Navigation2 size={120} />
                                </div>
                                <div className="space-y-10 relative">
                                    <div className="absolute left-6 top-8 bottom-8 w-0.5 border-l-2 border-dashed border-slate-200" />
                                    {stops.map((stop, idx) => (
                                        <div key={idx} className={`flex gap-6 relative z-10 transition-opacity ${idx > 0 ? 'opacity-60' : 'opacity-100'}`}>
                                            <div className={`size-12 rounded-2xl border-4 border-white flex items-center justify-center shadow-sm ${stop.type === 'PICKUP' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                                                {stop.type === 'PICKUP' ? <div className="size-3 bg-emerald-600 rounded-full" /> : <MapPin size={20} />}
                                            </div>
                                            <div>
                                                <p className={`text-[10px] font-black uppercase tracking-widest mb-1 ${stop.type === 'PICKUP' ? 'text-emerald-600' : 'text-rose-500'}`}>{stop.type} {idx + 1}</p>
                                                <p className="text-sm font-black text-slate-900 uppercase leading-none truncate max-w-[200px]">{stop.label}</p>
                                                <div className="flex items-center gap-2 mt-1">
                                                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest px-2 py-0.5 bg-slate-100 rounded-full">{stop.status.replace(/_/g, ' ')}</span>
                                                </div>
                                            </div>
                                            {idx === 0 && (
                                                <div className="ml-auto flex items-center">
                                                    <div className="px-3 py-1 bg-blue-100 text-blue-700 text-[8px] font-black uppercase tracking-widest rounded-full border border-blue-200">Next Stop</div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Mission Cargo Summary */}
                        <div className="bg-slate-50 p-8 rounded-[3rem] border border-slate-200">
                            <div className="flex items-center gap-4 mb-6">
                                <div className="size-12 bg-emerald-100 rounded-2xl flex items-center justify-center text-emerald-600 border border-emerald-200">
                                    <Package size={24} />
                                </div>
                                <div>
                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Active Manifest</p>
                                    <h4 className="text-xl font-black text-slate-900 uppercase">{allDeliveries.length} Deliveries Pooled</h4>
                                </div>
                            </div>
                            <div className="space-y-4">
                                {allDeliveries.map(d => (
                                    <div key={d.id} className="flex justify-between items-center py-3 border-b border-slate-200 last:border-0">
                                        <span className="text-[10px] font-black text-slate-500 uppercase">{d.order_details?.product_name}</span>
                                        <span className="text-xs font-black text-slate-900 uppercase">₹{d.estimated_price}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </DraggableBottomSheet>

                {/* ── FIXED STATUS CONFIRMATION BAR ── */}
                <div className="fixed bottom-0 inset-x-0 z-[100] p-4 bg-gradient-to-t from-white/90 via-white/80 to-transparent pb-6 backdrop-blur-sm pointer-events-none">
                    <div className="max-w-xl mx-auto pointer-events-auto bg-white rounded-full shadow-[0_10px_40px_rgba(0,0,0,0.1)] border border-slate-100 p-2">
                        {delivery.status === 'TRANSPORTER_ASSIGNED' && (
                            <SlideToConfirm label="SLIDE TO START MISSION" onConfirm={() => handleUpdateStatus('GOING_TO_PICKUP')} loading={statusUpdating} />
                        )}
                        {delivery.status === 'GOING_TO_PICKUP' && (
                            <SlideToConfirm label="SLIDE TO ARRIVE AT PICKUP" color="#f97316" onConfirm={() => handleUpdateStatus('ARRIVED_AT_PICKUP')} loading={statusUpdating} />
                        )}
                        {delivery.status === 'ARRIVED_AT_PICKUP' && (
                            <SlideToConfirm label="SLIDE TO CONFIRM LOADING" color="#f59e0b" onConfirm={() => handleUpdateStatus('PICKUP_COMPLETED')} loading={statusUpdating} />
                        )}
                        {delivery.status === 'PICKUP_COMPLETED' && (
                            <SlideToConfirm label="SLIDE TO START DELIVERY" onConfirm={() => handleUpdateStatus('OUT_FOR_DELIVERY')} loading={statusUpdating} />
                        )}
                        {delivery.status === 'OUT_FOR_DELIVERY' && (
                            <SlideToConfirm label="SLIDE TO COMPLETE MISSION" color="#10b981" onConfirm={() => handleUpdateStatus('DELIVERED')} loading={statusUpdating} />
                        )}
                        {delivery.status === 'DELIVERED' && (
                            <motion.div 
                                initial={{ scale: 0.9, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className="text-center p-2 bg-emerald-50 rounded-full border border-emerald-100 flex items-center justify-between px-6"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="size-10 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
                                        <ShieldCheck size={20} />
                                    </div>
                                    <div className="text-left">
                                        <h3 className="text-sm font-black text-emerald-900 uppercase">Mission Successful</h3>
                                        <p className="text-emerald-600 text-[9px] font-bold uppercase tracking-widest mt-0.5">Payment processing...</p>
                                    </div>
                                </div>
                                <button 
                                    onClick={onBack}
                                    className="px-6 py-3 bg-emerald-600 text-white rounded-full text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-600/30 active:scale-95 transition-all flex items-center gap-2"
                                >
                                    <ArrowLeft size={14} />
                                    Return
                                </button>
                            </motion.div>
                        )}
                    </div>
                </div>
            {/* Global Styles */}
            <style>{`
                .bg-dashed {
                    background-image: linear-gradient(to bottom, #e2e8f0 50%, rgba(255, 255, 255, 0) 0%);
                    background-position: left;
                    background-size: 2px 10px;
                    background-repeat: repeat-y;
                }
            `}</style>
        </div>
    );
};

export default TransporterLiveCenter;
