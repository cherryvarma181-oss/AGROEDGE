import React from 'react';
import { motion } from 'framer-motion';
import { 
    Truck, MapPin, Navigation, Clock, ShieldCheck, 
    ChevronRight, Phone, Package, Star, TrendingUp, AlertCircle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const LogisticsShipmentCard = ({ delivery, role = 'buyer' }) => {
    const navigate = useNavigate();
    
    if (!delivery) return null;

    const statusColors = {
        'PENDING': 'bg-slate-100 text-slate-600',
        'TRANSPORTER_ASSIGNED': 'bg-blue-100 text-blue-600 border-blue-200',
        'GOING_TO_PICKUP': 'bg-amber-100 text-amber-600 border-amber-200',
        'ARRIVED_AT_PICKUP': 'bg-orange-100 text-orange-600 border-orange-200',
        'PICKUP_COMPLETED': 'bg-indigo-100 text-indigo-600 border-indigo-200',
        'OUT_FOR_DELIVERY': 'bg-emerald-100 text-emerald-600 border-emerald-200',
        'IN_TRANSIT': 'bg-emerald-100 text-emerald-600 border-emerald-200',
        'DELIVERED': 'bg-emerald-500 text-white',
        'CANCELLED': 'bg-rose-100 text-rose-600'
    };

    const statusLabels = {
        'TRANSPORTER_ASSIGNED': 'Driver Assigned',
        'GOING_TO_PICKUP': 'On way to Pickup',
        'ARRIVED_AT_PICKUP': 'At Pickup Zone',
        'PICKUP_COMPLETED': 'Cargo Loaded',
        'OUT_FOR_DELIVERY': 'Out for Delivery',
        'IN_TRANSIT': 'In Transit',
        'DELIVERED': 'Mission Accomplished'
    };

    const progressPercent = {
        'PENDING': 0,
        'TRANSPORTER_ASSIGNED': 15,
        'GOING_TO_PICKUP': 30,
        'ARRIVED_AT_PICKUP': 45,
        'PICKUP_COMPLETED': 60,
        'OUT_FOR_DELIVERY': 80,
        'IN_TRANSIT': 85,
        'DELIVERED': 100
    }[delivery.status] || 0;

    const transporter = delivery.transporter_details || {};
    const vehicle = transporter.vehicle_details || {};

    return (
        <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="group relative bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-900/5 overflow-hidden hover:shadow-2xl hover:border-slate-200 transition-all duration-500"
        >
            {/* Premium Header Gradient */}
            <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-blue-500 via-emerald-500 to-indigo-500 opacity-20 group-hover:opacity-100 transition-opacity" />

            <div className="p-8">
                {/* Top Row: Mission Status & ETA */}
                <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                    <div className="flex items-center gap-3">
                        <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border shadow-sm ${statusColors[delivery.status]}`}>
                            {statusLabels[delivery.status] || delivery.status}
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">#{delivery.id.substring(0, 8)}</span>
                    </div>
                    
                    {delivery.status !== 'DELIVERED' && (
                        <div className="flex items-center gap-2 bg-blue-50 px-4 py-1.5 rounded-full border border-blue-100 shadow-sm">
                            <Clock size={12} className="text-blue-500 animate-pulse" />
                            <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest">
                                ETA: {delivery.eta || 'Calculating...'}
                            </span>
                        </div>
                    )}
                </div>

                {/* Progress Bar (Swiggy Style) */}
                <div className="relative h-2 bg-slate-100 rounded-full mb-10 overflow-hidden">
                    <motion.div 
                        initial={{ width: 0 }}
                        animate={{ width: `${progressPercent}%` }}
                        transition={{ duration: 1, ease: 'easeOut' }}
                        className="absolute inset-y-0 left-0 bg-gradient-to-r from-blue-500 to-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                    />
                    <div className="absolute inset-0 flex justify-between px-1">
                        {[20, 40, 60, 80].map(p => (
                            <div key={p} className={`size-1 mt-0.5 rounded-full ${progressPercent >= p ? 'bg-white/40' : 'bg-slate-300'}`} />
                        ))}
                    </div>
                </div>

                {/* Main Content: Driver & Vehicle */}
                <div className="flex flex-col lg:flex-row gap-8 items-start lg:items-center justify-between">
                    <div className="flex items-center gap-6">
                        {/* Driver Profile */}
                        <div className="relative shrink-0">
                            <div className="size-20 rounded-[2rem] bg-slate-100 border-4 border-white shadow-xl overflow-hidden ring-1 ring-slate-100">
                                {transporter.photo_url ? (
                                    <img src={transporter.photo_url} alt={transporter.name} className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-slate-300">
                                        <Truck size={32} />
                                    </div>
                                )}
                            </div>
                            <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full p-1 border-2 border-white shadow-lg">
                                <ShieldCheck size={12} />
                            </div>
                        </div>

                        <div>
                            <div className="flex items-center gap-3 mb-1">
                                <h4 className="text-xl font-black text-slate-900 tracking-tight uppercase leading-none">{transporter.name || 'Captain Assigned'}</h4>
                                {transporter.rating && (
                                    <div className="flex items-center gap-1 px-2 py-0.5 bg-amber-50 text-amber-600 rounded-lg border border-amber-100 shadow-sm">
                                        <Star size={10} fill="currentColor" />
                                        <span className="text-[10px] font-black">{transporter.rating}</span>
                                    </div>
                                )}
                            </div>
                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3">{transporter.total_deliveries || 0}+ Successful Missions</p>
                            
                            {/* Vehicle Badge */}
                            <div className="inline-flex items-center gap-3 bg-slate-900 text-white px-4 py-1.5 rounded-xl shadow-lg border border-white/10 group-hover:scale-105 transition-transform">
                                <Truck size={14} className="text-emerald-400" />
                                <span className="text-[10px] font-black tracking-[0.2em]">{vehicle.vehicle_number || 'VEHICLE-ID'}</span>
                                <div className="w-px h-3 bg-white/20" />
                                <span className="text-[10px] font-black tracking-widest opacity-60">{vehicle.vehicle_type || 'Cargo Fleet'}</span>
                            </div>
                        </div>
                    </div>

                    {/* Capacity HUD (Farmer Mode Only) */}
                    {role === 'farmer' && (
                        <div className="bg-slate-50 p-5 rounded-[2rem] border border-slate-100 flex gap-8 items-center shrink-0">
                            <div className="text-center">
                                <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Cargo Load</p>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-xl font-black text-slate-900">{delivery.weight || 0}</span>
                                    <span className="text-[9px] font-black text-slate-400">KG</span>
                                </div>
                            </div>
                            <div className="w-px h-8 bg-slate-200" />
                            <div className="text-center">
                                <p className="text-[8px] font-black text-blue-500 uppercase tracking-widest mb-1">Utilization</p>
                                <div className="flex items-baseline gap-1">
                                    <span className="text-xl font-black text-blue-600">{Math.round((delivery.weight / (vehicle.capacity || 1000)) * 100) || 0}</span>
                                    <span className="text-[9px] font-black text-blue-400">%</span>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Action Area */}
                    <div className="flex items-center gap-4 shrink-0">
                        {transporter.phone && (
                            <a 
                                href={`tel:${transporter.phone}`}
                                className="size-16 bg-slate-100 text-slate-900 rounded-[1.8rem] flex items-center justify-center shadow-sm hover:bg-slate-200 active:scale-90 transition-all border border-slate-200/50"
                            >
                                <Phone size={24} fill="currentColor" />
                            </a>
                        )}
                        <button 
                            onClick={() => navigate(`/tracking/${delivery.id}`)}
                            className="h-16 px-8 bg-blue-600 text-white rounded-[1.8rem] flex items-center justify-center gap-3 shadow-xl shadow-blue-500/20 hover:bg-blue-700 active:scale-95 transition-all group/btn"
                        >
                            <span className="text-[10px] font-black uppercase tracking-widest">Live Mission Grid</span>
                            <Navigation size={18} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                        </button>
                    </div>
                </div>

                {/* Footer: Live Telemetry Sparkline Placeholder */}
                {delivery.status !== 'DELIVERED' && (
                    <div className="mt-8 pt-6 border-t border-slate-50 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="size-2 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                            <span className="text-[9px] font-black text-emerald-600 uppercase tracking-[0.3em]">Telemetry Streaming Active</span>
                        </div>
                        <div className="flex items-center gap-4 text-[9px] font-black text-slate-400 uppercase tracking-widest">
                            <span className="flex items-center gap-1"><MapPin size={10} className="text-blue-500" /> {delivery.current_location_name || 'In Transit'}</span>
                            <span className="w-px h-3 bg-slate-200" />
                            <span className="flex items-center gap-1"><TrendingUp size={10} className="text-blue-500" /> {delivery.speed || 0} km/h</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Subtle Animated Scanner Layer */}
            {delivery.status !== 'DELIVERED' && (
                <motion.div 
                    animate={{ x: ['-100%', '200%'] }}
                    transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-y-0 w-32 bg-gradient-to-r from-transparent via-blue-500/5 to-transparent skew-x-12 pointer-events-none"
                />
            )}
        </motion.div>
    );
};

export default LogisticsShipmentCard;
