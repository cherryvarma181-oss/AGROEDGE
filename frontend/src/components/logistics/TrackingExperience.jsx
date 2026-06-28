import React, { useState, useEffect } from 'react';
import { 
    Clock, 
    Truck, 
    CheckCircle2, 
    MapPin, 
    ChevronRight, 
    ShieldCheck,
    Navigation2,
    Loader2,
    Package,
    Phone
} from 'lucide-react';
import LiveTrackingMap from './LiveTrackingMap';
import { logisticsService } from '../../services/logistics';
import { motion, AnimatePresence } from 'framer-motion';

const TrackingExperience = ({ deliveryId }) => {
    const [delivery, setDelivery] = useState(null);
    const [loading, setLoading] = useState(true);
    const [socket, setSocket] = useState(null);

    const fetchTracking = async () => {
        try {
            const res = await logisticsService.getDeliveryTracking(deliveryId);
            setDelivery(res.data);
        } catch (e) {
            console.error("Tracking fetch failed", e);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!deliveryId) return;
        fetchTracking();
        
        // Connect WebSocket
        const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
        const wsUrl = baseUrl.replace('http', 'ws') + `/api/v1/logistics/ws/tracking/${deliveryId}`;
        const ws = new WebSocket(wsUrl);
        
        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === 'location_update') {
                    setDelivery(prev => ({
                        ...prev,
                        last_transporter_lat: data.lat,
                        last_transporter_lng: data.lng
                    }));
                } else if (data.type === 'status_update') {
                    setDelivery(prev => ({
                        ...prev,
                        status: data.status
                    }));
                }
            } catch (e) {
                console.error("WS parse error", e);
            }
        };

        setSocket(ws);
        return () => ws.close();
    }, [deliveryId]);

    if (loading) return <div className="p-20 flex justify-center"><Loader2 className="animate-spin text-emerald-500" size={40} /></div>;
    if (!delivery) return <div className="p-20 text-center">Tracking data unavailable</div>;

    const stages = [
        { id: 'PENDING', label: 'Order Placed', icon: Clock },
        { id: 'TRANSPORTER_ASSIGNED', label: 'Transporter Assigned', icon: Truck },
        { id: 'PICKUP_COMPLETED', label: 'Picked Up', icon: Package },
        { id: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', icon: Navigation2 },
        { id: 'DELIVERED', label: 'Delivered', icon: CheckCircle2 }
    ];

    const getStageIndex = (status) => {
        if (status === 'TRANSPORTER_ASSIGNED') return 1;
        if (status === 'GOING_TO_PICKUP' || status === 'ARRIVED_AT_PICKUP') return 1.5;
        if (status === 'PICKUP_COMPLETED') return 2;
        if (status === 'OUT_FOR_DELIVERY') return 3;
        if (status === 'DELIVERED') return 4;
        return 0;
    };

    const currentStageIdx = getStageIndex(delivery.status);

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 h-screen bg-slate-50 overflow-hidden">
            {/* Left: Map */}
            <div className="lg:col-span-2 relative h-[50vh] lg:h-full">
                <LiveTrackingMap deliveryData={delivery} />
                
                {/* Status Overlay for Mobile */}
                <div className="absolute bottom-6 inset-x-6 lg:hidden z-20">
                    <div className="bg-white p-6 rounded-[2rem] shadow-2xl flex items-center justify-between border border-black/5">
                        <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Live Status</p>
                            <h3 className="text-xl font-black text-slate-900">{delivery.status?.replace(/_/g, ' ')}</h3>
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ETA</p>
                            <p className="text-xl font-black text-emerald-500">{delivery.estimated_duration || '--'}</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right: Sidebar Information */}
            <div className="bg-white border-l border-slate-100 flex flex-col h-full z-10 shadow-2xl">
                <div className="p-10 border-b border-slate-50">
                    <div className="flex items-center gap-4 mb-8">
                        <div className="p-4 bg-emerald-500 text-white rounded-3xl shadow-xl shadow-emerald-100">
                            <ShieldCheck size={32} />
                        </div>
                        <div>
                            <h2 className="text-2xl font-black text-slate-900 tracking-tight uppercase leading-none">Live Radar</h2>
                            <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mt-2">Verified Transporter</p>
                        </div>
                    </div>

                    <div className="bg-slate-50 p-6 rounded-3xl border border-black/5">
                        <div className="flex items-center justify-between mb-3">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Courier Partner</span>
                            <span className="text-[9px] font-black text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-100 uppercase tracking-widest">On-Trip</span>
                        </div>
                        <div className="flex items-center gap-4">
                            <div className="size-12 bg-slate-900 rounded-2xl flex items-center justify-center text-white font-black text-lg shadow-lg">
                                {delivery.transporter?.name?.[0] || delivery.transporter_name?.[0] || 'T'}
                            </div>
                            <div>
                                <h4 className="font-black text-slate-900 text-sm">{delivery.transporter?.name || delivery.transporter_name || 'Assigned Transporter'}</h4>
                                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">{delivery.transporter?.vehicle_number || delivery.transporter_vehicle_number || 'Agri-Truck Assigned'}</p>
                            </div>
                            <a href={`tel:${delivery.transporter?.mobile || delivery.transporter_mobile}`} className="ml-auto size-12 bg-white rounded-2xl border border-slate-100 flex items-center justify-center text-slate-400 hover:text-emerald-500 hover:border-emerald-100 transition-all shadow-sm">
                                <Phone size={18} />
                            </a>
                        </div>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-10 space-y-12 no-scrollbar">
                    {/* Timeline */}
                    <div className="space-y-8">
                        <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Logistics Pipeline</h3>
                        <div className="relative">
                            {/* Vertical Line */}
                            <div className="absolute left-6 top-0 bottom-0 w-1 bg-slate-50 rounded-full" />
                            
                            <div className="space-y-10 relative">
                                {stages.map((stage, idx) => {
                                    const isDone = idx <= currentStageIdx;
                                    const isCurrent = Math.floor(currentStageIdx) === idx;
                                    return (
                                        <div key={stage.id} className="flex items-start gap-8 group">
                                            <div className={`relative z-10 size-12 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                                                isDone ? 'bg-emerald-500 text-white shadow-xl shadow-emerald-200' : 'bg-white text-slate-300 border-2 border-slate-100'
                                            }`}>
                                                <stage.icon size={18} />
                                                {isCurrent && (
                                                    <div className="absolute -inset-2 bg-emerald-500/20 rounded-3xl animate-pulse" />
                                                )}
                                            </div>
                                            <div className="pt-2">
                                                <h4 className={`font-black text-[11px] uppercase tracking-wider ${isDone ? 'text-slate-900' : 'text-slate-300'}`}>
                                                    {stage.label}
                                                </h4>
                                                {isCurrent && (
                                                    <p className="text-[10px] text-emerald-500 font-black uppercase tracking-widest mt-1">Live · {delivery.estimated_duration || 'Ongoing'}</p>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Locations */}
                    <div className="space-y-6 pt-10 border-t border-slate-50">
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-emerald-50 rounded-xl"><MapPin size={16} className="text-emerald-600" /></div>
                            <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Origin (Farmer)</p>
                                <p className="text-xs font-bold text-slate-800 leading-tight mt-1">
                                    {delivery.order_details?.pickup_address || delivery.pickup_name || 'Loading...'}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-start gap-4">
                            <div className="p-3 bg-blue-50 rounded-xl"><Navigation2 size={16} className="text-blue-600" /></div>
                            <div>
                                <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Destination (Buyer)</p>
                                <p className="text-xs font-bold text-slate-800 leading-tight mt-1">
                                    {delivery.order_details?.dropoff_address || delivery.dropoff_name || 'Loading...'}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TrackingExperience;

