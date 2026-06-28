import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
    Navigation2, CheckCircle2, Phone, AlertCircle, ChevronUp, ChevronDown,
    MapPin, Truck, Package, ArrowRight, Loader2, MessageSquare, Copy, Info,
    Smartphone, Camera, ExternalLink, Zap, ShieldCheck, Clock, User as UserIcon,
    ArrowLeft, Search
} from 'lucide-react';
import { logisticsService } from '../../services/logistics';
import LiveTrackingMap from './LiveTrackingMap';
import toast from 'react-hot-toast';

/* ── Haversine distance (meters) ── */
const haversineMeters = (lat1, lon1, lat2, lon2) => {
    const R = 6371000;
    const toRad = d => d * Math.PI / 180;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon/2)**2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/* ── Stage config ── */
const STAGES = [
    { key: 'HEADING_TO_PICKUP', statuses: ['TRANSPORTER_ASSIGNED','GOING_TO_PICKUP'], label: 'Heading to Pickup', icon: Navigation2, color: '#f59e0b' },
    { key: 'AT_PICKUP', statuses: ['ARRIVED_AT_PICKUP'], label: 'At Pickup Point', icon: Package, color: '#f97316' },
    { key: 'HEADING_TO_BUYER', statuses: ['PICKUP_COMPLETED','OUT_FOR_DELIVERY','IN_TRANSIT'], label: 'Heading to Buyer', icon: Truck, color: '#3b82f6' },
    { key: 'AT_DESTINATION', statuses: ['DELIVERED'], label: 'Delivered', icon: CheckCircle2, color: '#10b981' },
];

const getStageIndex = (status) => {
    const idx = STAGES.findIndex(s => s.statuses.includes(status));
    return idx >= 0 ? idx : 0;
};

import SlideToConfirm from './SlideToConfirm';

const TransporterDeliveryFlow = ({ deliveryId, onComplete }) => {
    const [delivery, setDelivery] = useState(null);
    const [loading, setLoading] = useState(true);
    const [statusUpdating, setStatusUpdating] = useState(false);
    const [sheetLevel, setSheetLevel] = useState(1); 
    const [arrivalPulse, setArrivalPulse] = useState(false);
    const [isNavMode, setIsNavMode] = useState(false);
    const [isWithinGeofence, setIsWithinGeofence] = useState(false);
    const [distanceToTarget, setDistanceToTarget] = useState(null);
    const [proofUrl, setProofUrl] = useState('');
    const [cargoChecked, setCargoChecked] = useState(false);
    const watchIdRef = useRef(null);
    const arrivalTriggered = useRef(false);

    const fetchTrackingData = useCallback(async () => {
        try {
            const res = await logisticsService.getDeliveryTracking(deliveryId);
            setDelivery(res.data);
        } catch (err) { /* silent */ }
        finally { setLoading(false); }
    }, [deliveryId]);

    useEffect(() => {
        if (!deliveryId) return;
        fetchTrackingData();
        const interval = setInterval(() => {
            if (!document.hidden) fetchTrackingData();
        }, 15000);
        return () => clearInterval(interval);
    }, [deliveryId, fetchTrackingData]);

    useEffect(() => {
        if (!deliveryId) return;
        if (!("geolocation" in navigator)) return;

        watchIdRef.current = navigator.geolocation.watchPosition(
            async (pos) => {
                const { latitude, longitude } = pos.coords;
                try { await logisticsService.updateDeliveryLocation(deliveryId, latitude, longitude); } catch(e) {}

                if (!delivery || arrivalTriggered.current) return;
                const isToPickup = ['TRANSPORTER_ASSIGNED','GOING_TO_PICKUP'].includes(delivery.status);
                const isToDropoff = ['PICKUP_COMPLETED','OUT_FOR_DELIVERY','IN_TRANSIT'].includes(delivery.status);
                
                let targetLat, targetLng, nextStatus;
                if (isToPickup && delivery.pickup_lat) {
                    targetLat = delivery.pickup_lat; targetLng = delivery.pickup_lng;
                    nextStatus = 'ARRIVED_AT_PICKUP';
                } else if (isToDropoff && delivery.dropoff_lat) {
                    targetLat = delivery.dropoff_lat; targetLng = delivery.dropoff_lng;
                    nextStatus = 'DELIVERED';
                }

                if (targetLat && targetLng) {
                    const dist = haversineMeters(latitude, longitude, targetLat, targetLng);
                    setDistanceToTarget(dist);
                    const within = dist < 100;
                    setIsWithinGeofence(within);

                    if (within && !arrivalTriggered.current) {
                        arrivalTriggered.current = true;
                        setArrivalPulse(true);
                        if (navigator.vibrate) navigator.vibrate([100, 50, 100]);
                        toast.success(`📍 Arrival confirmed!`, { 
                            icon: '🚚',
                            style: { background: '#000', color: '#fff', borderRadius: '1rem', fontWeight: 'bold' } 
                        });
                        setTimeout(() => setArrivalPulse(false), 4000);
                    }
                }
            },
            (err) => console.error("GPS error", err),
            { enableHighAccuracy: true, maximumAge: 1000, timeout: 10000 }
        );
        return () => { if (watchIdRef.current) navigator.geolocation.clearWatch(watchIdRef.current); };
    }, [deliveryId, delivery]);

    useEffect(() => { arrivalTriggered.current = false; }, [delivery?.status]);

    const handleUpdateStatus = async (nextStatus) => {
        setStatusUpdating(true);
        try {
            const payload = { status: nextStatus };
            if (nextStatus === 'DELIVERED' && proofUrl) payload.delivery_proof_url = proofUrl;
            await logisticsService.updateDeliveryStatus(deliveryId, payload);
            fetchTrackingData();
            if (nextStatus === 'DELIVERED' && onComplete) onComplete();
        } catch (err) { toast.error("Update failed"); }
        finally { setStatusUpdating(false); }
    };

    const toggleNavMode = () => {
        setIsNavMode(!isNavMode);
        if (!isNavMode) {
            toast('Navigation Mode Active', { icon: '🧭' });
            if (navigator.vibrate) navigator.vibrate(30);
        }
    };

    if (loading) return <div className="h-screen bg-slate-950 flex items-center justify-center"><Loader2 className="animate-spin text-[#fc8019]" size={48} /></div>;
    if (!delivery) return <div className="h-screen bg-slate-950 flex items-center justify-center text-white font-black">Mission Fault</div>;

    const status = delivery.status;
    const stageIdx = getStageIndex(status);
    const isToPickup = ['PENDING','PACKED','TRANSPORTER_ASSIGNED','GOING_TO_PICKUP','ARRIVED_AT_PICKUP'].includes(status);
    const contactName = isToPickup ? (delivery.pickup_name || delivery.seller_name || 'Seller') : (delivery.dropoff_name || delivery.buyer_name || 'Buyer');
    const contactPhone = isToPickup ? delivery.seller_mobile : delivery.buyer_mobile;

    const sheetHeights = ['h-[160px]', 'h-[360px]', 'h-[85vh]'];
    const sheetClass = sheetHeights[sheetLevel] || sheetHeights[1];

    return (
        <div className="relative h-screen w-full bg-slate-950 overflow-hidden font-sans selection:bg-[#fc8019]/30">
            {/* ── PREMIUM SWIGGY SIGNAL BAR ── */}
            {!isNavMode && (
                <div className="absolute top-4 inset-x-4 z-40 flex items-center justify-between pointer-events-none">
                    <button onClick={() => onComplete && onComplete()} className="pointer-events-auto size-12 bg-black text-white rounded-2xl flex items-center justify-center shadow-2xl border border-white/10 active:scale-90 transition-transform">
                        <ArrowLeft size={20} />
                    </button>
                    
                    <div className="bg-black/80 backdrop-blur-xl px-5 py-2.5 rounded-full border border-white/10 flex items-center gap-4 shadow-2xl">
                        <div className="flex items-center gap-2">
                            <div className="size-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                            <span className="text-[10px] font-black text-white uppercase tracking-widest">Live Signal</span>
                        </div>
                        <div className="w-[1px] h-3 bg-white/10" />
                        <span className="text-[10px] font-black text-white/60 uppercase tracking-widest">ID: #{String(delivery.id).substring(0, 6)}</span>
                    </div>

                    <div className="size-12 bg-black/80 backdrop-blur-xl text-white rounded-2xl flex items-center justify-center border border-white/10 shadow-2xl">
                        <Info size={18} className="text-white/40" />
                    </div>
                </div>
            )}

            {/* ── IMMERSIVE MAP ── */}
            <div className="absolute inset-0 z-0">
                <LiveTrackingMap 
                    deliveryData={delivery} 
                    isTransporter={true} 
                    externalNavMode={isNavMode}
                    onNavModeChange={setIsNavMode}
                />
            </div>

            {/* ── FLOATING BUTTONS ── */}
            <div className="absolute right-4 z-10 flex flex-col gap-3" style={{ bottom: sheetLevel === 2 ? '88vh' : sheetLevel === 1 ? '380px' : '180px', transition: 'bottom 0.4s cubic-bezier(0.4, 0, 0.2, 1)' }}>
                <button onClick={toggleNavMode} className={`size-14 rounded-2xl shadow-2xl flex flex-col items-center justify-center gap-0.5 border border-slate-100 active:scale-90 transition-all ${isNavMode ? 'bg-black text-white' : 'bg-white'}`}>
                    <Navigation2 size={22} className={isNavMode ? 'text-[#fc8019]' : 'text-slate-900'} fill="currentColor" />
                    <span className={`text-[7px] font-black uppercase ${isNavMode ? 'text-white' : 'text-slate-400'}`}>{isNavMode ? 'EXIT' : 'NAV'}</span>
                </button>
            </div>

            {/* ── SWIGGY MISSION SHEET ── */}
            <div className={`absolute bottom-0 inset-x-0 z-20 bg-white shadow-[0_-30px_80px_rgba(0,0,0,0.3)] transition-all duration-500 cubic-bezier(0.4, 0, 0.2, 1) flex flex-col rounded-t-[3rem] ${isNavMode ? 'h-0 opacity-0 pointer-events-none' : sheetClass}`}>
                {/* Drag Handle */}
                <div onClick={() => setSheetLevel(prev => (prev + 1) % 3)} className="h-10 flex items-center justify-center cursor-pointer flex-shrink-0">
                    <div className="w-12 h-1.5 bg-slate-100 rounded-full" />
                </div>

                <div className="flex-1 overflow-y-auto px-8 pb-32 scrollbar-hide">
                    {/* Header Info */}
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h2 className="text-2xl font-black text-slate-950 tracking-tighter leading-none mb-1">
                                {status === 'GOING_TO_PICKUP' ? 'Drive to Seller' : 
                                 status === 'ARRIVED_AT_PICKUP' ? 'Arrive & Check' :
                                 status === 'OUT_FOR_DELIVERY' ? 'On the Way' : 'Trip Log'}
                            </h2>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{contactName} · {delivery.pickup_district || 'Regional'}</p>
                        </div>
                        <div className="flex gap-2">
                            <button className="size-11 bg-slate-50 text-slate-900 rounded-2xl flex items-center justify-center border border-slate-100 active:scale-90 transition-all">
                                <MessageSquare size={18} fill="currentColor" />
                            </button>
                            {contactPhone && (
                                <a href={`tel:${contactPhone}`} className="size-11 bg-[#fc8019] text-white rounded-2xl flex items-center justify-center shadow-lg shadow-[#fc8019]/20 active:scale-90 transition-all">
                                    <Phone size={18} fill="currentColor" />
                                </a>
                            )}
                        </div>
                    </div>

                    {/* Horizontal Progress Bar */}
                    <div className="mb-10 px-2">
                        <div className="relative h-1 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                                className="absolute left-0 top-0 bottom-0 bg-[#fc8019] rounded-full transition-all duration-1000"
                                style={{ width: `${((stageIdx + 1) / STAGES.length) * 100}%` }}
                            />
                        </div>
                        <div className="flex justify-between mt-4">
                            {STAGES.map((s, i) => (
                                <div key={s.key} className="flex flex-col items-center">
                                    <div className={`size-2.5 rounded-full border-2 mb-2 transition-all ${i <= stageIdx ? 'bg-[#fc8019] border-[#fc8019]' : 'bg-white border-slate-200'}`} />
                                    <span className={`text-[8px] font-black uppercase tracking-widest ${i === stageIdx ? 'text-[#fc8019]' : 'text-slate-300'}`}>
                                        {s.key.split('_')[0]}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Info Grid */}
                    <div className="grid grid-cols-2 gap-4 mb-8">
                        <div className="bg-slate-50 p-5 rounded-3xl border border-slate-100 group active:scale-95 transition-transform">
                            <div className="flex items-center gap-2 mb-2">
                                <Package size={14} className="text-slate-400" />
                                <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Order Cargo</span>
                            </div>
                            <p className="text-sm font-black text-slate-900 leading-tight">{delivery.product_name || 'Agri Cargo'}</p>
                            <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{delivery.quantity || '0'} KG · Packed</p>
                        </div>
                        <div className="bg-emerald-50 p-5 rounded-3xl border border-emerald-100 active:scale-95 transition-transform">
                            <div className="flex items-center gap-2 mb-2">
                                <Zap size={14} className="text-emerald-500" />
                                <span className="text-[9px] font-black text-emerald-600 uppercase tracking-widest">Payout</span>
                            </div>
                            <p className="text-sm font-black text-emerald-700 leading-tight">₹{delivery.estimated_price || '0'}</p>
                            <p className="text-[10px] font-bold text-emerald-400 mt-1 uppercase">Direct Bank</p>
                        </div>
                    </div>

                    {/* Address Card */}
                    <div className="bg-slate-950 p-6 rounded-[2rem] text-white shadow-2xl mb-8">
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <MapPin size={16} className="text-[#fc8019]" />
                                <span className="text-[10px] font-black uppercase tracking-widest text-white/50">Destination</span>
                            </div>
                            <button onClick={() => copyText(isToPickup ? (delivery.pickup_address||'') : (delivery.dropoff_address||''), 'Address')} className="text-[9px] font-black text-[#fc8019] uppercase tracking-widest">COPY</button>
                        </div>
                        <p className="text-sm font-bold leading-relaxed">{isToPickup ? delivery.pickup_address : delivery.dropoff_address}</p>
                    </div>

                    {/* Expanded details */}
                    {sheetLevel >= 1 && (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                             {status === 'ARRIVED_AT_PICKUP' && (
                                <div className="bg-amber-50 p-6 rounded-[2rem] border border-amber-100">
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="size-10 bg-amber-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-amber-200">
                                            <ShieldCheck size={20} />
                                        </div>
                                        <h4 className="text-[11px] font-black uppercase tracking-widest text-amber-900">Safety Check</h4>
                                    </div>
                                    <label className="flex items-center gap-4 cursor-pointer">
                                        <input type="checkbox" checked={cargoChecked} onChange={e => setCargoChecked(e.target.checked)}
                                            className="size-6 rounded-xl border-2 border-amber-300 text-amber-600 focus:ring-amber-500 accent-amber-600" />
                                        <span className="text-xs font-bold text-amber-900 leading-tight">I have inspected the cargo condition and verified weight.</span>
                                    </label>
                                </div>
                            )}

                            {status === 'OUT_FOR_DELIVERY' && (
                                <div className="bg-blue-50 p-6 rounded-[2rem] border border-blue-100">
                                    <div className="flex items-center gap-3 mb-4">
                                        <div className="size-10 bg-blue-500 text-white rounded-xl flex items-center justify-center shadow-lg shadow-blue-200">
                                            <Camera size={20} />
                                        </div>
                                        <h4 className="text-[11px] font-black uppercase tracking-widest text-blue-900">Proof of Delivery</h4>
                                    </div>
                                    <div className="relative">
                                        <input type="text" value={proofUrl} onChange={e => setProofUrl(e.target.value)}
                                            placeholder="Upload Photo or enter URL"
                                            className="w-full px-5 py-4 bg-white border border-blue-200 rounded-2xl text-xs font-bold text-slate-700 focus:outline-none focus:border-blue-400 transition-colors" />
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                {/* ── PREMIUM SLIDE-TO-ACTION BAR ── */}
                <div className="absolute bottom-0 inset-x-0 p-6 bg-white border-t border-slate-50 z-30 shadow-[0_-20px_40px_rgba(0,0,0,0.05)]">
                    <div className="max-w-xl mx-auto">
                        {status === 'TRANSPORTER_ASSIGNED' && (
                            <SlideToConfirm label="SLIDE TO START TRIP" onConfirm={() => handleUpdateStatus('GOING_TO_PICKUP')} loading={statusUpdating} />
                        )}
                        {status === 'GOING_TO_PICKUP' && (
                            <div className="space-y-4">
                                {!isWithinGeofence && distanceToTarget > 100 && (
                                    <div className="flex items-center justify-center gap-2 bg-amber-50 py-2 rounded-full border border-amber-100">
                                        <Clock size={12} className="text-amber-600" />
                                        <span className="text-[9px] font-black text-amber-800 uppercase tracking-widest">Arrive after {Math.round(distanceToTarget - 100)}m</span>
                                    </div>
                                )}
                                <SlideToConfirm 
                                    label="SLIDE TO ARRIVE" 
                                    color="#10b981"
                                    onConfirm={() => handleUpdateStatus('ARRIVED_AT_PICKUP')} 
                                    disabled={!isWithinGeofence && distanceToTarget > 100}
                                    loading={statusUpdating} 
                                />
                            </div>
                        )}
                        {status === 'ARRIVED_AT_PICKUP' && (
                            <SlideToConfirm 
                                label="SLIDE TO CONFIRM PICKUP" 
                                color="#fc8019"
                                onConfirm={() => cargoChecked ? handleUpdateStatus('PICKUP_COMPLETED') : toast.error('Check cargo first')} 
                                disabled={!cargoChecked}
                                loading={statusUpdating} 
                            />
                        )}
                        {status === 'PICKUP_COMPLETED' && (
                            <SlideToConfirm label="SLIDE TO START DELIVERY" onConfirm={() => handleUpdateStatus('OUT_FOR_DELIVERY')} loading={statusUpdating} />
                        )}
                        {status === 'OUT_FOR_DELIVERY' && (
                            <div className="space-y-4">
                                {!isWithinGeofence && distanceToTarget > 100 && (
                                    <div className="flex items-center justify-center gap-2 bg-blue-50 py-2 rounded-full border border-blue-100">
                                        <Clock size={12} className="text-blue-600" />
                                        <span className="text-[9px] font-black text-blue-800 uppercase tracking-widest">Complete in {Math.round(distanceToTarget - 100)}m</span>
                                    </div>
                                )}
                                <SlideToConfirm 
                                    label="SLIDE TO COMPLETE DELIVERY" 
                                    color="#10b981"
                                    onConfirm={() => handleUpdateStatus('DELIVERED')} 
                                    disabled={!isWithinGeofence && distanceToTarget > 100}
                                    loading={statusUpdating} 
                                />
                            </div>
                        )}
                        {status === 'DELIVERED' && (
                            <div className="w-full py-5 bg-emerald-500 text-white rounded-2xl font-black uppercase tracking-widest text-center shadow-xl shadow-emerald-200">
                                TRIP COMPLETED
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <style>{`
                .scrollbar-hide::-webkit-scrollbar { display: none; }
                .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
            `}</style>
        </div>
    );
};

export default TransporterDeliveryFlow;
