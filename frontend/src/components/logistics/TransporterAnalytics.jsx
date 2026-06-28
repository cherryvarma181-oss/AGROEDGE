import React from 'react';
import { motion } from 'framer-motion';
import { Leaf, Fuel, TrendingUp, BarChart3, Droplets, Wind, Zap } from 'lucide-react';

const calculateDistance = (lat1, lon1, lat2, lon2) => {
    if (!lat1 || !lon1 || !lat2 || !lon2) return 0;
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
};

const TransporterAnalytics = ({ stats, jobs = [] }) => {
    // Dynamically calculate from jobs!
    const activeJobsCount = jobs.length;
    const completedJobs = jobs.filter(j => j.status === 'DELIVERED' || j.status === 'CONFIRMED');
    
    // Total payout from all jobs
    const totalPayout = jobs.reduce((sum, j) => sum + (parseFloat(j.order_details?.price || j.price || j.order_details?.total_price || j.estimated_price) || 0), 0);
    
    // Calculate actual geographic distance covered
    const totalDistance = jobs.reduce((sum, j) => {
        let dist = parseFloat(j.order_details?.distance || j.distance || j.distance_km || 0);
        if (dist === 0 && j.pickup_lat && j.pickup_lng && j.dropoff_lat && j.dropoff_lng) {
            dist = calculateDistance(j.pickup_lat, j.pickup_lng, j.dropoff_lat, j.dropoff_lng);
        }
        // Fallback to 45km only if no coordinates exist
        return sum + (dist > 0 ? dist : 45);
    }, 0);
    
    const dynamicCo2 = totalDistance > 0 ? (totalDistance * 0.18).toFixed(1) : "0.0";
    const revPerKm = totalDistance > 0 ? (totalPayout / totalDistance).toFixed(1) : "0.0";
    
    // Fuel efficiency is based on distance: longer routes (highway) yield better economy (up to 14.5 km/l)
    // Short routes (city) start around 8.5 km/l
    const dynamicFuelEff = totalDistance > 0 ? Math.min(14.5, 8.5 + (totalDistance / 200)).toFixed(1) : "0.0";

    const data = stats || {
        co2_saved: activeJobsCount > 0 ? parseFloat(dynamicCo2) : 0,
        fuel_efficiency: activeJobsCount > 0 ? parseFloat(dynamicFuelEff) : 0,
        revenue_per_km: activeJobsCount > 0 ? parseFloat(revPerKm) : 0,
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-xl font-black text-slate-900 uppercase tracking-tight leading-none">Mission Analytics</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">Efficiency & Sustainability Telemetry</p>
                </div>
                <div className="px-4 py-2 bg-slate-50 border border-slate-200 text-slate-700 rounded-[12px] flex items-center gap-3 shadow-sm">
                    <div className="size-2 bg-[#E05C1A] rounded-full animate-pulse" />
                    <span className="text-[9px] font-black uppercase tracking-widest">Live Feed</span>
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* CO2 Savings Card */}
                <motion.div 
                    whileHover={{ y: -5 }}
                    className="bg-white border-2 border-slate-200 hover:border-[#E05C1A] text-slate-900 p-6 rounded-[12px] shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group"
                >
                    <div className="absolute top-0 right-0 p-8 text-[#E05C1A]/10 group-hover:rotate-12 transition-transform">
                        <Leaf size={80} />
                    </div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="size-10 bg-[#FFF1EE] text-[#E05C1A] rounded-[12px] flex items-center justify-center">
                            <Wind size={20} />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">CO2 Reduction</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-black tracking-tighter text-slate-900">{data.co2_saved}</span>
                        <span className="text-xs font-black text-slate-400 uppercase">KG Saved</span>
                    </div>
                    <p className="text-[9px] font-black uppercase tracking-widest mt-4 text-slate-400">Impact from pooling freight</p>
                </motion.div>

                {/* Fuel Efficiency Card */}
                <motion.div 
                    whileHover={{ y: -5 }}
                    className="bg-white border-2 border-slate-200 hover:border-[#E05C1A] text-slate-900 p-6 rounded-[12px] shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group"
                >
                    <div className="absolute top-0 right-0 p-8 text-[#E05C1A]/10 group-hover:rotate-12 transition-transform">
                        <Fuel size={80} />
                    </div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="size-10 bg-[#FFF1EE] text-[#E05C1A] rounded-[12px] flex items-center justify-center">
                            <Droplets size={20} />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Fuel Economy</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-black tracking-tighter text-slate-900">{data.fuel_efficiency}</span>
                        <span className="text-xs font-black text-slate-400 uppercase">KM / L</span>
                    </div>
                    <div className="mt-6 h-1 w-full bg-slate-100 rounded-full overflow-hidden">
                        <motion.div 
                            initial={{ width: 0 }}
                            animate={{ width: '75%' }}
                            className="h-full bg-[#E05C1A]"
                        />
                    </div>
                </motion.div>

                {/* Revenue Per KM Card */}
                <motion.div 
                    whileHover={{ y: -5 }}
                    className="bg-white border-2 border-slate-200 hover:border-[#E05C1A] text-slate-900 p-6 rounded-[12px] shadow-sm hover:shadow-md transition-all duration-300 relative overflow-hidden group"
                >
                    <div className="absolute top-0 right-0 p-8 text-[#E05C1A]/10 group-hover:rotate-12 transition-transform">
                        <TrendingUp size={80} />
                    </div>
                    <div className="flex items-center gap-3 mb-6">
                        <div className="size-10 bg-[#FFF1EE] text-[#E05C1A] rounded-[12px] flex items-center justify-center">
                            <BarChart3 size={20} />
                        </div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Yield / Distance</span>
                    </div>
                    <div className="flex items-baseline gap-2">
                        <span className="text-4xl font-black tracking-tighter text-slate-900">₹{data.revenue_per_km}</span>
                        <span className="text-xs font-black text-slate-400 uppercase">Per KM</span>
                    </div>
                    <div className="flex items-center gap-2 mt-4 text-[#E05C1A]">
                        <Zap size={12} fill="currentColor" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Top 5% in Region</span>
                    </div>
                </motion.div>
            </div>

        </div>
    );
};

export default TransporterAnalytics;
