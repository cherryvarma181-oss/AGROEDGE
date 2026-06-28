import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Navigation, MapPin, Truck, PhoneCall, CheckCircle2, AlertTriangle, Package, ShieldCheck, Clock, User as UserIcon } from 'lucide-react';
import { logisticsService } from '../../services/logistics';
import { useNavigate } from 'react-router-dom';

const TransporterDetailsModal = ({ isOpen, onClose, deliveryId }) => {
    const navigate = useNavigate();
    const [trackingData, setTrackingData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!isOpen || !deliveryId) return;
        
        let mounted = true;
        const fetchTracking = async () => {
            setLoading(true);
            setError(null);
            try {
                const res = await logisticsService.getDeliveryTracking(deliveryId);
                if (mounted) {
                    setTrackingData(res);
                }
            } catch (err) {
                console.error("Error fetching tracking:", err);
                if (mounted) {
                    setError("Could not load transporter details.");
                }
            } finally {
                if (mounted) setLoading(false);
            }
        };

        fetchTracking();

        return () => { mounted = false; };
    }, [isOpen, deliveryId]);

    const getStatusDetails = (status) => {
        const config = {
            'PENDING': { color: 'bg-slate-100 text-slate-700', icon: Package, label: 'Awaiting Pickup' },
            'TRANSPORTER_ASSIGNED': { color: 'bg-blue-100 text-blue-700', icon: Truck, label: 'Vehicle Assigned' },
            'GOING_TO_PICKUP': { color: 'bg-indigo-100 text-indigo-700', icon: Navigation, label: 'En Route to Pickup' },
            'ARRIVED_AT_PICKUP': { color: 'bg-violet-100 text-violet-700', icon: MapPin, label: 'At Pickup Location' },
            'PICKUP_COMPLETED': { color: 'bg-amber-100 text-amber-700', icon: Package, label: 'Goods Loaded' },
            'IN_TRANSIT': { color: 'bg-orange-100 text-orange-700', icon: Truck, label: 'In Transit' },
            'DELIVERED': { color: 'bg-emerald-100 text-emerald-700', icon: CheckCircle2, label: 'Delivered' },
            'CANCELLED': { color: 'bg-red-100 text-red-700', icon: AlertTriangle, label: 'Cancelled' }
        };
        return config[status] || config['PENDING'];
    };

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-slate-900/60 backdrop-blur-sm"
                onClick={onClose}
            >
                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full max-w-md bg-white rounded-[2rem] shadow-2xl overflow-hidden flex flex-col"
                >
                    <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                        <h2 className="text-xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                            <Truck className="text-blue-500" /> Logistics Info
                        </h2>
                        <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-200 rounded-xl transition-colors">
                            <X size={20} />
                        </button>
                    </div>

                    <div className="p-6 flex-1 overflow-y-auto">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-12 gap-4">
                                <div className="size-10 border-4 border-blue-100 border-t-blue-500 rounded-full animate-spin" />
                                <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Locating Transporter...</p>
                            </div>
                        ) : error ? (
                            <div className="text-center py-8">
                                <AlertTriangle className="size-12 text-red-400 mx-auto mb-4" />
                                <p className="text-red-500 font-bold mb-2">Tracking Unavailable</p>
                                <p className="text-slate-500 text-sm">{error}</p>
                            </div>
                        ) : trackingData?.id ? (
                            <div className="space-y-6">
                                {/* Status Header */}
                                <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm">
                                    <div className="flex justify-between items-center mb-2">
                                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">Current Status</p>
                                        <span className="text-[10px] font-bold text-slate-400 uppercase">
                                            #{trackingData.id?.toString().split('-')[0]}
                                        </span>
                                    </div>
                                    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-widest ${getStatusDetails(trackingData.status).color}`}>
                                        {React.createElement(getStatusDetails(trackingData.status).icon, { size: 14 })}
                                        {getStatusDetails(trackingData.status).label}
                                    </div>
                                </div>

                                {/* Transporter Info */}
                                {trackingData.transporter ? (
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-4">
                                            <div className="size-16 rounded-2xl bg-slate-100 flex items-center justify-center overflow-hidden border border-slate-200 shadow-sm">
                                                {trackingData.transporter.photo_url ? (
                                                    <img src={trackingData.transporter.photo_url} alt="Driver" className="w-full h-full object-cover" />
                                                ) : (
                                                    <UserIcon className="size-8 text-slate-300" />
                                                )}
                                            </div>
                                            <div className="flex-1">
                                                <h3 className="text-lg font-black text-slate-900 tracking-tight flex items-center gap-1.5">
                                                    {trackingData.transporter.business_name || trackingData.transporter.name || 'Driver Assigned'}
                                                    {trackingData.transporter.kyc_verified && <ShieldCheck size={16} className="text-emerald-500" />}
                                                </h3>
                                                <div className="flex items-center gap-3 mt-1">
                                                    {trackingData.transporter.mobile && (
                                                        <a href={`tel:${trackingData.transporter.mobile}`} className="flex items-center gap-1 text-sm font-bold text-blue-600 hover:text-blue-700">
                                                            <PhoneCall size={14} /> Call Driver
                                                        </a>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-3">
                                            <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Vehicle Type</p>
                                                <p className="text-sm font-bold text-slate-900">{trackingData.transporter.vehicle_type || 'Truck'}</p>
                                            </div>
                                            <div className="bg-slate-50 border border-slate-100 p-3 rounded-2xl">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Vehicle No.</p>
                                                <p className="text-sm font-bold text-slate-900">{trackingData.transporter.vehicle_number || 'N/A'}</p>
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="text-center py-6 bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
                                        <Clock className="size-10 text-slate-300 mx-auto mb-2" />
                                        <p className="text-sm font-bold text-slate-600">Assigning Transporter</p>
                                        <p className="text-xs text-slate-400 mt-1">A logistics partner will be assigned shortly.</p>
                                    </div>
                                )}
                            </div>

                        ) : null}
                    </div>

                    <div className="p-6 border-t border-slate-100 bg-white">
                        <button
                            onClick={() => {
                                onClose();
                                navigate(`/tracking/${deliveryId}`);
                            }}
                            className="w-full py-4 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-widest hover:bg-slate-800 transition-all shadow-xl shadow-slate-900/10 flex items-center justify-center gap-2 group"
                        >
                            <Navigation size={18} className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" /> 
                            Open Live Map Tracking
                        </button>
                    </div>
                </motion.div>
            </motion.div>
        </AnimatePresence>
    );
};

export default TransporterDetailsModal;
