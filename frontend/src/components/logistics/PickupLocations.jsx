import React from 'react';
import AddressManager from '../address/AddressManager';
import { MapPin, Info } from 'lucide-react';

const PickupLocations = () => {
    return (
        <div className="p-6 md:p-12 max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
                <div>
                    <h2 className="text-4xl font-black text-slate-900 tracking-tight uppercase">Pickup Center</h2>
                    <p className="text-slate-500 font-medium text-lg mt-2">Manage locations where transporters collect your harvest.</p>
                </div>
                <div className="hidden md:flex items-center gap-3 px-6 py-3 bg-slate-900 text-white rounded-2xl shadow-xl">
                    <MapPin className="text-emerald-400" size={20} />
                    <span className="text-[10px] font-black uppercase tracking-[0.2em]">Live Geolocation Active</span>
                </div>
            </div>
            
            <div className="bg-white rounded-[3rem] border-2 border-slate-100 shadow-2xl shadow-slate-200/50 overflow-hidden">
                <AddressManager role="seller" />
            </div>
            
            <div className="mt-12 bg-amber-50 border border-amber-100 p-8 rounded-3xl flex items-start gap-6">
                <div className="p-4 bg-amber-500 text-white rounded-2xl shadow-lg shadow-amber-200 shrink-0">
                    <Info size={24} />
                </div>
                <div>
                    <h3 className="text-lg font-black text-amber-900 uppercase tracking-tight mb-1">Logistics Optimization</h3>
                    <p className="text-amber-700/80 font-medium leading-relaxed">
                        Accurate pickup addresses reduce wait times and ensure transporters arrive at the correct gate. 
                        We recommend adding specific labels (e.g., "Main Warehouse", "North Farm Gate") for multiple sites.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default PickupLocations;
