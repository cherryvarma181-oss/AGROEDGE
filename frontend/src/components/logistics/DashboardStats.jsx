import React, { useState, useEffect } from 'react';
import { Navigation2, Star, ArrowUpRight, MapPin, CheckCircle2, Clock, Edit2, Check, X, Loader2, LocateFixed, Target, ClipboardList, Truck, Wallet } from 'lucide-react';
import { logisticsService } from '../../services/logistics';
import { toast } from 'react-hot-toast';

const DashboardStats = ({ profile, jobs, onUpdate, renderOnly }) => {
    const [isAvailable, setIsAvailable] = useState(profile.is_available);
    const [serviceArea, setServiceArea] = useState(profile.service_area || '');
    const [isEditingArea, setIsEditingArea] = useState(false);
    const [tempArea, setTempArea] = useState(profile.service_area || '');
    const [tempLocation, setTempLocation] = useState({ lat: profile.current_location_lat, lon: profile.current_location_lng });
    const [radius, setRadius] = useState(profile.service_radius_km || 50);
    const [suggestedArea, setSuggestedArea] = useState(null);
    const [suggestions, setSuggestions] = useState([]);
    const [isSearching, setIsSearching] = useState(false);
    const [loading, setLoading] = useState({ available: false, area: false, location: false, radius: false });

    // Sync state with profile prop
    useEffect(() => {
        setIsAvailable(profile.is_available);
        setServiceArea(profile.service_area || '');
        setTempArea(profile.service_area || '');
        setTempLocation({ lat: profile.current_location_lat, lon: profile.current_location_lng });
        setRadius(profile.service_radius_km || 50);
    }, [profile]);

    // Smart Hub Autocomplete Effect
    useEffect(() => {
        if (!isEditingArea || tempArea.length < 2) {
            setSuggestions([]);
            return;
        }

        const timer = setTimeout(async () => {
            setIsSearching(true);
            try {
                const lat = profile.current_location_lat;
                const lon = profile.current_location_lng;
                
                // Added User-Agent (Required by Nominatim Policy)
                const res = await fetch(
                    `https://nominatim.openstreetmap.org/search?q=${tempArea}&format=json&addressdetails=1&limit=5${lat ? `&lat=${lat}&lon=${lon}` : ''}`,
                    { headers: { 'User-Agent': 'Vaman-Logistics-Platform' } }
                );
                
                if (!res.ok) throw new Error("Search failed");
                const data = await res.json();
                
                const placeNames = data.map(place => ({
                    display_name: place.display_name,
                    short_name: place.address.city || place.address.town || place.address.village || place.display_name.split(',')[0],
                    lat: place.lat,
                    lon: place.lon
                }));
                setSuggestions(placeNames);
            } catch (err) {
                console.error("Autocomplete failed:", err);
                setSuggestions([]);
            } finally {
                setIsSearching(false);
            }
        }, 300); // Faster debounce: 300ms

        return () => clearTimeout(timer);
    }, [tempArea, isEditingArea, profile.current_location_lat, profile.current_location_lng]);

    const handleToggleAvailability = async () => {
        setLoading(prev => ({ ...prev, available: true }));
        try {
            const updatedProfile = { ...profile, is_available: !isAvailable };
            await logisticsService.updateProfile(updatedProfile);
            setIsAvailable(!isAvailable);
            toast.success(`Status: ${!isAvailable ? 'Online' : 'Offline'}`);
            if (onUpdate) onUpdate();
        } catch (err) {
            toast.error("Failed to update status");
        } finally {
            setLoading(prev => ({ ...prev, available: false }));
        }
    };

    const handleUpdateLocation = async () => {
        if (!("geolocation" in navigator)) {
            toast.error("Geolocation not supported");
            return;
        }

        setLoading(prev => ({ ...prev, location: true }));
        navigator.geolocation.getCurrentPosition(async (pos) => {
            const { latitude, longitude } = pos.coords;
            try {
                // Update Coordinates
                await logisticsService.updateProfile({
                    ...profile,
                    current_location_lat: latitude,
                    current_location_lng: longitude
                });
                toast.success("GPS Base Updated");
                
                // Fetch Location Name (Reverse Geocode) with User-Agent
                try {
                    const response = await fetch(
                        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
                        { headers: { 'User-Agent': 'Vaman-Logistics-Platform' } }
                    );
                    const data = await response.json();
                    if (data.address) {
                        const city = data.address.city || data.address.town || data.address.village || data.address.suburb || data.address.state_district;
                        if (city) setSuggestedArea(city);
                    }
                } catch (geoErr) {
                    console.error("Reverse geocode failed:", geoErr);
                }

                if (onUpdate) onUpdate();
            } catch (err) {
                toast.error("Failed to save location");
            } finally {
                setLoading(prev => ({ ...prev, location: false }));
            }
        }, (err) => {
            toast.error("Permission denied or GPS error");
            setLoading(prev => ({ ...prev, location: false }));
        });
    };

    const handleRadiusChange = (newRadius) => setRadius(newRadius);

    const handleSaveRadius = async () => {
        setLoading(prev => ({ ...prev, radius: true }));
        try {
            await logisticsService.updateProfile({ ...profile, service_radius_km: radius });
            toast.success(`Radius set to ${radius}KM`);
            if (onUpdate) onUpdate();
        } catch (err) {
            toast.error("Failed to update radius");
        } finally {
            setLoading(prev => ({ ...prev, radius: false }));
        }
    };

    const handleUpdateArea = async () => {
        setLoading(prev => ({ ...prev, area: true }));
        try {
            await logisticsService.updateProfile({ 
                ...profile, 
                service_area: tempArea,
                current_location_lat: tempLocation.lat,
                current_location_lng: tempLocation.lon
            });
            setServiceArea(tempArea);
            setIsEditingArea(false);
            setSuggestions([]);
            toast.success("Primary Hub and GPS updated");
            if (onUpdate) onUpdate();
        } catch (err) {
            toast.error("Failed to update area");
        } finally {
            setLoading(prev => ({ ...prev, area: false }));
        }
    };

    // Render 3 Quick Stats Cards only
    if (renderOnly === 'stats') {
        return (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                {/* Total Deliveries Card */}
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:border-[#E05C1A]/40 hover:shadow-md transition-all duration-300 relative group cursor-pointer">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EE] text-[#E05C1A] border border-[#F5C6B0]">
                        <ClipboardList size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Total Deliveries</p>
                        <div className="flex items-baseline justify-between">
                            <p className="text-xl font-black text-slate-900">{jobs.length}</p>
                            <span className="flex items-center gap-1 text-[#E05C1A] font-black text-[9px] uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity duration-300 ml-2">
                                View Ledger <ArrowUpRight size={12} />
                            </span>
                        </div>
                    </div>
                </div>
                
                {/* In Transit Card */}
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:border-[#E05C1A]/40 hover:shadow-md transition-all duration-300 relative group">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EE] text-[#E05C1A] border border-[#F5C6B0]">
                        <Truck size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">In Transit</p>
                        <div className="flex items-baseline justify-between">
                            <p className="text-xl font-black text-slate-900">
                                {jobs.filter(j => j.status !== 'DELIVERED').length}
                            </p>
                            <span className="text-slate-405 text-[8px] font-black uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity duration-300 ml-2">
                                Active Now
                            </span>
                        </div>
                    </div>
                </div>

                {/* Earnings Forecast Card */}
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:border-[#E05C1A]/40 hover:shadow-md transition-all duration-300 relative group overflow-hidden">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EE] text-[#E05C1A] border border-[#F5C6B0]">
                        <Wallet size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between mb-0.5">
                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Earnings Forecast</p>
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest px-1.5 py-0.5 bg-slate-100 rounded-full">INR</span>
                        </div>
                        <p className="text-xl font-black text-slate-900 truncate">
                            ₹{jobs.reduce((total, job) => {
                                if (job.status === 'CANCELLED' || job.dispatch_stage === 'CANCELLED') return total;
                                const fee = job.order_details?.price || job.price || job.order_details?.total_price || job.estimated_price || 0;
                                return total + (parseFloat(fee) || 0);
                            }, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#E05C1A]/10 overflow-hidden rounded-b-2xl">
                        <div className="h-full bg-[#E05C1A]" style={{ width: jobs.length > 0 ? '100%' : '0%' }} />
                    </div>
                </div>
            </div>
        );
    }

    // Render Command Center only
    if (renderOnly === 'command_center') {
        return (
            <div className="relative bg-white border-2 border-slate-200 rounded-[12px] p-8 text-black hover:border-[#E05C1A] transition-all duration-300 group z-30 shadow-sm hover:shadow-md h-full flex flex-col justify-between">
                {/* Background Decor - Wrapped in local overflow hidden to allow dropdown to bleed outside main card */}
                <div className="absolute inset-0 rounded-[12px] overflow-hidden pointer-events-none">
                    <div className="absolute top-0 right-0 p-16 text-[#E05C1A]/5 -rotate-12 group-hover:scale-110 transition-transform duration-700">
                        <Navigation2 size={240} />
                    </div>
                </div>

                <div className="relative z-10 flex flex-col xl:flex-row items-center justify-between gap-12">
                    <div className="text-center xl:text-left">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Operator Console</p>
                        <h4 className="text-lg font-black text-slate-900 uppercase tracking-tighter leading-none mb-3">Command Center</h4>
                        <div className="flex flex-wrap items-center justify-center xl:justify-start gap-4">
                            <span className="text-slate-400 font-black tracking-[0.2em] text-[10px] uppercase">
                                {profile.business_name}
                            </span>
                            <div className="size-1 rounded-full bg-slate-200" />
                            <div className="flex items-center gap-2 px-3 py-1 bg-[#FFF1EE] text-[#E05C1A] rounded-full text-[10px] font-black uppercase tracking-widest border border-[#F5C6B0]">
                                <div className={`size-1.5 rounded-full ${isAvailable ? 'bg-[#E05C1A] animate-pulse' : 'bg-slate-300'}`} />
                                {isAvailable ? 'Live' : 'Standby'}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center xl:justify-end gap-5">
                        {/* Live Location Widget */}
                        <div className="flex items-center gap-5 bg-slate-50 p-4 rounded-[12px] border border-slate-200 group/loc shadow-sm hover:border-[#E05C1A]/40 hover:bg-white transition-all duration-300">
                            <div className="text-left">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Base GPS</p>
                                <p className="text-xs font-bold text-black uppercase tracking-tight">
                                    {profile.current_location_lat ? `${profile.current_location_lat.toFixed(4)}, ${profile.current_location_lng.toFixed(4)}` : 'No GPS Set'}
                                </p>
                            </div>
                            <button 
                                onClick={handleUpdateLocation}
                                disabled={loading.location}
                                className={`size-12 rounded-[12px] flex items-center justify-center transition-all shadow-sm ${
                                    profile.current_location_lat ? 'bg-slate-800 text-white hover:bg-[#E05C1A]' : 'bg-[#E05C1A] text-white animate-bounce'
                                }`}
                            >
                                {loading.location ? <Loader2 size={20} className="animate-spin" /> : <LocateFixed size={20} />}
                            </button>
                        </div>

                        {/* Status Toggle */}
                        <button 
                            onClick={handleToggleAvailability}
                            disabled={loading.available}
                            className={`flex items-center gap-5 p-4 rounded-[12px] border transition-all shadow-sm ${
                                isAvailable 
                                ? 'bg-[#E05C1A] border-[#E05C1A] text-white hover:bg-[#C94D12]' 
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-[#E05C1A]'
                            }`}
                        >
                            <div className={`size-6 flex items-center justify-center text-white transition-all`}>
                                {loading.available ? <Loader2 size={20} className="animate-spin" /> : (isAvailable ? <CheckCircle2 size={18} /> : <Clock size={18} />)}
                            </div>
                            <div className="text-left pr-4">
                                <p className={`text-[10px] font-black uppercase tracking-widest leading-none mb-1 ${isAvailable ? 'text-[#FFF1EE]' : 'text-slate-400'}`}>Status</p>
                                <p className="text-sm font-black uppercase tracking-tight">
                                    {isAvailable ? 'Ready' : 'Shift Off'}
                                </p>
                            </div>
                        </button>
                    </div>
                </div>

                {/* Radius & Area Controls Row */}
                <div className="relative z-10 grid grid-cols-1 gap-10 mt-12 pt-12 border-t border-slate-150">
                    {/* Radius Slider */}
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center border border-slate-200">
                                    <Target size={16} />
                                </div>
                                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Serving Radius</h4>
                            </div>
                            <div className="flex items-center gap-4">
                                <span className="text-2xl font-black text-black tracking-tight">{radius} <span className="text-xs text-slate-300 font-black">KM</span></span>
                                {radius !== profile.service_radius_km && (
                                    <button 
                                        onClick={handleSaveRadius}
                                        disabled={loading.radius}
                                        className="size-9 rounded-[12px] bg-[#E05C1A] text-white flex items-center justify-center hover:bg-[#C94D12] transition-all shadow-sm active:scale-90"
                                    >
                                        {loading.radius ? <Loader2 size={16} className="animate-spin" /> : <Check size={18} />}
                                    </button>
                                )}
                            </div>
                        </div>
                        <div className="relative pt-2">
                            <input 
                                type="range"
                                min="1"
                                max="500"
                                value={radius}
                                onChange={(e) => handleRadiusChange(parseInt(e.target.value))}
                                className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-[#E05C1A] border border-slate-50"
                            />
                            <div className="flex justify-between mt-3 text-[8px] font-black text-slate-300 uppercase tracking-widest px-1">
                                <span>1 KM</span>
                                <span>{radius} KM</span>
                                <span>500 KM</span>
                            </div>
                        </div>
                    </div>

                    {/* Area Name Control with Autocomplete */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3 mb-2">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center">
                                    <MapPin size={16} />
                                </div>
                                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Primary Hub Name</h4>
                            </div>
                            
                            {/* Reverse Geocode Suggested Badge */}
                            {isEditingArea && suggestedArea && suggestedArea !== tempArea && (
                                <button 
                                    onClick={() => {
                                        setTempArea(suggestedArea);
                                        setTempLocation({ lat: profile.current_location_lat, lon: profile.current_location_lng });
                                    }}
                                    className="animate-in slide-in-from-right-4 duration-500 flex items-center gap-2 px-4 py-1.5 bg-[#FFF1EE] text-[#E05C1A] border border-orange-100 rounded-full hover:bg-[#FFE4E0] transition-all shadow-sm"
                                >
                                    <LocateFixed size={12} />
                                    <span className="text-[10px] font-black uppercase tracking-widest leading-none">Use {suggestedArea}</span>
                                </button>
                            )}
                        </div>

                        {isEditingArea ? (
                            <div className="relative group/input">
                                <div className="flex items-center gap-3 animate-in fade-in zoom-in-95 duration-300 relative z-20">
                                    <div className="relative flex-1">
                                        <input 
                                            type="text"
                                            value={tempArea}
                                            onChange={(e) => setTempArea(e.target.value)}
                                            placeholder="Type city name..."
                                            className="w-full px-6 py-4 bg-white border border-slate-200 rounded-[12px] text-xs font-bold text-black focus:outline-none focus:border-[#E05C1A] focus:ring-1 focus:ring-[#E05C1A] uppercase"
                                            autoFocus
                                        />
                                        {isSearching && (
                                            <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                                <Loader2 size={16} className="animate-spin text-[#E05C1A]" />
                                            </div>
                                        )}
                                        
                                        {/* Autocomplete Dropdown - Nested here for width alignment & z-index safety */}
                                        {suggestions.length > 0 && (
                                            <div className="absolute top-[calc(100%+8px)] left-0 w-full bg-white border border-slate-200 rounded-[12px] shadow-lg overflow-hidden z-[100] animate-in slide-in-from-top-2 duration-300">
                                                <div className="px-6 py-3 bg-slate-50/50 border-b border-slate-100">
                                                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Suggested Places</p>
                                                </div>
                                                {suggestions.map((s, idx) => (
                                                    <button
                                                        key={idx}
                                                        onClick={() => {
                                                            setTempArea(s.short_name);
                                                            setTempLocation({ lat: parseFloat(s.lat), lon: parseFloat(s.lon) });
                                                            setSuggestions([]);
                                                        }}
                                                        className="w-full px-6 py-4 flex items-center gap-4 hover:bg-[#FFF1EE] transition-all border-b border-slate-50 last:border-0 text-left group/item"
                                                    >
                                                        <div className="size-9 rounded-xl bg-slate-50 flex items-center justify-center text-slate-300 group-hover/item:bg-[#E05C1A] group-hover/item:text-white transition-all">
                                                            <MapPin size={14} />
                                                        </div>
                                                        <div className="flex-1 overflow-hidden">
                                                            <p className="text-sm font-black text-black uppercase truncate">{s.short_name}</p>
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase truncate leading-none mt-1 group-hover/item:text-[#E05C1A]/60 transition-colors">{s.display_name}</p>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <button onClick={handleUpdateArea} className="size-14 bg-[#E05C1A] text-white rounded-[12px] flex items-center justify-center hover:bg-[#C94D12] transition-all shadow-sm active:scale-95"><Check size={24} /></button>
                                    <button onClick={() => { setIsEditingArea(false); setSuggestions([]); }} className="size-14 bg-slate-50 border border-slate-200 text-slate-500 rounded-[12px] flex items-center justify-center hover:bg-slate-100 transition-all active:scale-95"><X size={24} /></button>
                                </div>
                            </div>
                        ) : (
                            <div 
                                onClick={() => setIsEditingArea(true)}
                                className="group/edit px-8 py-5 bg-slate-50 border border-slate-200 rounded-[12px] flex items-center justify-between cursor-pointer hover:border-[#E05C1A]/40 hover:bg-white transition-all duration-300 shadow-sm hover:shadow-md"
                            >
                                <div className="space-y-0.5">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.25em] group-hover:text-[#E05C1A] transition-colors">Operational Area</p>
                                    <span className="text-sm font-black text-black uppercase tracking-tight">{serviceArea || 'Set Local Hub'}</span>
                                </div>
                                <div className="flex items-center gap-4 relative">
                                    <div className="absolute right-12 px-3 py-1.5 bg-white border border-slate-200 rounded-full text-[10px] font-black text-[#E05C1A] uppercase tracking-widest opacity-0 group-hover/edit:opacity-100 transition-all duration-300 pointer-events-none whitespace-nowrap shadow-sm">
                                        Search Nearby
                                    </div>
                                    <div className="size-10 rounded-[12px] bg-white border border-slate-200 flex items-center justify-center group-hover/edit:border-[#E05C1A]/40 transition-all">
                                        <Edit2 size={14} className="text-slate-400 group-hover/edit:text-black" />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    // Default configuration (render both)
    return (
        <div className="space-y-10">
            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
                {/* Total Deliveries Card */}
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:border-[#E05C1A]/40 hover:shadow-md transition-all duration-300 relative group cursor-pointer">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EE] text-[#E05C1A] border border-[#F5C6B0]">
                        <ClipboardList size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">Total Deliveries</p>
                        <div className="flex items-baseline justify-between">
                            <p className="text-xl font-black text-slate-900">{jobs.length}</p>
                            <span className="flex items-center gap-1 text-[#E05C1A] font-black text-[9px] uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity duration-300 ml-2">
                                View Ledger <ArrowUpRight size={12} />
                            </span>
                        </div>
                    </div>
                </div>
                
                {/* In Transit Card */}
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:border-[#E05C1A]/40 hover:shadow-md transition-all duration-300 relative group">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EE] text-[#E05C1A] border border-[#F5C6B0]">
                        <Truck size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <p className="text-[9px] font-black uppercase tracking-widest text-slate-400 mb-0.5">In Transit</p>
                        <div className="flex items-baseline justify-between">
                            <p className="text-xl font-black text-slate-900">
                                {jobs.filter(j => j.status !== 'DELIVERED').length}
                            </p>
                            <span className="text-slate-405 text-[8px] font-black uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-opacity duration-300 ml-2">
                                Active Now
                            </span>
                        </div>
                    </div>
                </div>

                {/* Earnings Forecast Card */}
                <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm hover:border-[#E05C1A]/40 hover:shadow-md transition-all duration-300 relative group overflow-hidden">
                    <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF1EE] text-[#E05C1A] border border-[#F5C6B0]">
                        <Wallet size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between mb-0.5">
                            <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Earnings Forecast</p>
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest px-1.5 py-0.5 bg-slate-100 rounded-full">INR</span>
                        </div>
                        <p className="text-xl font-black text-slate-900 truncate">
                            ₹{jobs.reduce((total, job) => {
                                if (job.status === 'CANCELLED' || job.dispatch_stage === 'CANCELLED') return total;
                                const fee = job.order_details?.price || job.price || job.order_details?.total_price || job.estimated_price || 0;
                                return total + (parseFloat(fee) || 0);
                            }, 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </p>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 h-1 bg-[#E05C1A]/10 overflow-hidden rounded-b-2xl">
                        <div className="h-full bg-[#E05C1A]" style={{ width: jobs.length > 0 ? '100%' : '0%' }} />
                    </div>
                </div>
            </div>

            {/* Main Welcome Card */}
            <div className="relative bg-white border border-slate-200 rounded-[12px] p-8 text-black hover:border-[#E05C1A]/40 transition-all duration-300 group z-30 shadow-sm hover:shadow-md">
                {/* Background Decor - Wrapped in local overflow hidden to allow dropdown to bleed outside main card */}
                <div className="absolute inset-0 rounded-[12px] overflow-hidden pointer-events-none">
                    <div className="absolute top-0 right-0 p-16 text-[#E05C1A]/5 -rotate-12 group-hover:scale-110 transition-transform duration-700">
                        <Navigation2 size={240} />
                    </div>
                </div>

                <div className="relative z-10 flex flex-col xl:flex-row items-center justify-between gap-12">
                    <div className="text-center xl:text-left">
                        <h2 className="text-4xl font-black tracking-tight mb-3 uppercase leading-none">Command Center</h2>
                        <div className="flex flex-wrap items-center justify-center xl:justify-start gap-4">
                            <span className="text-slate-400 font-black tracking-[0.2em] text-[10px] uppercase">
                                {profile.business_name}
                            </span>
                            <div className="size-1 rounded-full bg-slate-200" />
                            <div className="flex items-center gap-2 px-3 py-1 bg-[#FFF1EE] text-[#E05C1A] rounded-full text-[10px] font-black uppercase tracking-widest border border-[#F5C6B0]">
                                <div className={`size-1.5 rounded-full ${isAvailable ? 'bg-[#E05C1A] animate-pulse' : 'bg-slate-300'}`} />
                                {isAvailable ? 'Live' : 'Standby'}
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-center xl:justify-end gap-5">
                        {/* Live Location Widget */}
                        <div className="flex items-center gap-5 bg-slate-50 p-4 rounded-[12px] border border-slate-200 group/loc shadow-sm hover:border-[#E05C1A]/40 hover:bg-white transition-all duration-300">
                            <div className="text-left">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] mb-1">Base GPS</p>
                                <p className="text-xs font-bold text-black uppercase tracking-tight">
                                    {profile.current_location_lat ? `${profile.current_location_lat.toFixed(4)}, ${profile.current_location_lng.toFixed(4)}` : 'No GPS Set'}
                                </p>
                            </div>
                            <button 
                                onClick={handleUpdateLocation}
                                disabled={loading.location}
                                className={`size-12 rounded-[12px] flex items-center justify-center transition-all shadow-sm ${
                                    profile.current_location_lat ? 'bg-slate-800 text-white hover:bg-[#E05C1A]' : 'bg-[#E05C1A] text-white animate-bounce'
                                }`}
                            >
                                {loading.location ? <Loader2 size={20} className="animate-spin" /> : <LocateFixed size={20} />}
                            </button>
                        </div>

                        {/* Status Toggle */}
                        <button 
                            onClick={handleToggleAvailability}
                            disabled={loading.available}
                            className={`flex items-center gap-5 p-4 rounded-[12px] border transition-all shadow-sm ${
                                isAvailable 
                                ? 'bg-[#E05C1A] border-[#E05C1A] text-white hover:bg-[#C94D12]' 
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-[#E05C1A]'
                            }`}
                        >
                            <div className={`size-6 flex items-center justify-center text-white transition-all`}>
                                {loading.available ? <Loader2 size={20} className="animate-spin" /> : (isAvailable ? <CheckCircle2 size={18} /> : <Clock size={18} />)}
                            </div>
                            <div className="text-left pr-4">
                                <p className={`text-[10px] font-black uppercase tracking-widest leading-none mb-1 ${isAvailable ? 'text-[#FFF1EE]' : 'text-slate-400'}`}>Status</p>
                                <p className="text-sm font-black uppercase tracking-tight">
                                    {isAvailable ? 'Ready' : 'Shift Off'}
                                </p>
                            </div>
                        </button>
                    </div>
                </div>

                {/* Radius & Area Controls Row */}
                <div className="relative z-10 grid grid-cols-1 lg:grid-cols-2 gap-10 mt-12 pt-12 border-t border-slate-150">
                    {/* Radius Slider */}
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center border border-slate-200">
                                    <Target size={16} />
                                </div>
                                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Serving Radius</h4>
                            </div>
                            <div className="flex items-center gap-4">
                                <span className="text-2xl font-black text-black tracking-tight">{radius} <span className="text-xs text-slate-300 font-black">KM</span></span>
                                {radius !== profile.service_radius_km && (
                                    <button 
                                        onClick={handleSaveRadius}
                                        disabled={loading.radius}
                                        className="size-9 rounded-[12px] bg-[#E05C1A] text-white flex items-center justify-center hover:bg-[#C94D12] transition-all shadow-sm active:scale-90"
                                    >
                                        {loading.radius ? <Loader2 size={16} className="animate-spin" /> : <Check size={18} />}
                                    </button>
                                )}
                            </div>
                        </div>
                        <div className="relative pt-2">
                            <input 
                                type="range"
                                min="1"
                                max="500"
                                value={radius}
                                onChange={(e) => handleRadiusChange(parseInt(e.target.value))}
                                className="w-full h-2 bg-slate-100 rounded-full appearance-none cursor-pointer accent-[#E05C1A] border border-slate-50"
                            />
                            <div className="flex justify-between mt-3 text-[8px] font-black text-slate-300 uppercase tracking-widest px-1">
                                <span>1 KM</span>
                                <span>{radius} KM</span>
                                <span>500 KM</span>
                            </div>
                        </div>
                    </div>

                    {/* Area Name Control with Autocomplete */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between gap-3 mb-2">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-xl bg-slate-100 text-slate-450 flex items-center justify-center">
                                    <MapPin size={16} />
                                </div>
                                <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-400">Primary Hub Name</h4>
                            </div>
                            
                            {/* Reverse Geocode Suggested Badge */}
                            {isEditingArea && suggestedArea && suggestedArea !== tempArea && (
                                <button 
                                    onClick={() => {
                                        setTempArea(suggestedArea);
                                        setTempLocation({ lat: profile.current_location_lat, lon: profile.current_location_lng });
                                    }}
                                    className="animate-in slide-in-from-right-4 duration-500 flex items-center gap-2 px-4 py-1.5 bg-[#FFF1EE] text-[#E05C1A] border border-orange-100 rounded-full hover:bg-[#FFE4E0] transition-all shadow-sm"
                                >
                                    <LocateFixed size={12} />
                                    <span className="text-[10px] font-black uppercase tracking-widest leading-none">Use {suggestedArea}</span>
                                </button>
                            )}
                        </div>

                        {isEditingArea ? (
                            <div className="relative group/input">
                                <div className="flex items-center gap-3 animate-in fade-in zoom-in-95 duration-300 relative z-20">
                                    <div className="relative flex-1">
                                        <input 
                                            type="text"
                                            value={tempArea}
                                            onChange={(e) => setTempArea(e.target.value)}
                                            placeholder="Type city name..."
                                            className="w-full px-6 py-4 bg-white border border-slate-200 rounded-[12px] text-xs font-bold text-black focus:outline-none focus:border-[#E05C1A] focus:ring-1 focus:ring-[#E05C1A] uppercase"
                                            autoFocus
                                        />
                                        {isSearching && (
                                            <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                                <Loader2 size={16} className="animate-spin text-[#E05C1A]" />
                                            </div>
                                        )}
                                        
                                        {/* Autocomplete Dropdown - Nested here for width alignment & z-index safety */}
                                        {suggestions.length > 0 && (
                                            <div className="absolute top-[calc(100%+8px)] left-0 w-full bg-white border border-slate-200 rounded-[12px] shadow-lg overflow-hidden z-[100] animate-in slide-in-from-top-2 duration-300">
                                                <div className="px-6 py-3 bg-slate-50/50 border-b border-slate-100">
                                                    <p className="text-[10px] font-black text-slate-300 uppercase tracking-widest">Suggested Places</p>
                                                </div>
                                                {suggestions.map((s, idx) => (
                                                    <button
                                                        key={idx}
                                                        onClick={() => {
                                                            setTempArea(s.short_name);
                                                            setTempLocation({ lat: parseFloat(s.lat), lon: parseFloat(s.lon) });
                                                            setSuggestions([]);
                                                        }}
                                                        className="w-full px-6 py-4 flex items-center gap-4 hover:bg-[#FFF1EE] transition-all border-b border-slate-50 last:border-0 text-left group/item"
                                                    >
                                                        <div className="size-9 rounded-xl bg-slate-50 flex items-center justify-center text-slate-300 group-hover/item:bg-[#E05C1A] group-hover/item:text-white transition-all">
                                                            <MapPin size={14} />
                                                        </div>
                                                        <div className="flex-1 overflow-hidden">
                                                            <p className="text-sm font-black text-black uppercase truncate">{s.short_name}</p>
                                                            <p className="text-[10px] font-bold text-slate-400 uppercase truncate leading-none mt-1 group-hover/item:text-[#E05C1A]/60 transition-colors">{s.display_name}</p>
                                                        </div>
                                                    </button>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                    <button onClick={handleUpdateArea} className="size-14 bg-[#E05C1A] text-white rounded-[12px] flex items-center justify-center hover:bg-[#C94D12] transition-all shadow-sm active:scale-95"><Check size={24} /></button>
                                    <button onClick={() => { setIsEditingArea(false); setSuggestions([]); }} className="size-14 bg-slate-50 border border-slate-200 text-slate-500 rounded-[12px] flex items-center justify-center hover:bg-slate-100 transition-all active:scale-95"><X size={24} /></button>
                                </div>
                            </div>
                        ) : (
                            <div 
                                onClick={() => setIsEditingArea(true)}
                                className="group/edit px-8 py-5 bg-slate-50 border border-slate-200 rounded-[12px] flex items-center justify-between cursor-pointer hover:border-[#E05C1A]/40 hover:bg-white transition-all duration-300 shadow-sm hover:shadow-md"
                            >
                                <div className="space-y-0.5">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.25em] group-hover:text-[#E05C1A] transition-colors">Operational Area</p>
                                    <span className="text-sm font-black text-black uppercase tracking-tight">{serviceArea || 'Set Local Hub'}</span>
                                </div>
                                <div className="flex items-center gap-4 relative">
                                    <div className="absolute right-12 px-3 py-1.5 bg-white border border-slate-200 rounded-full text-[10px] font-black text-[#E05C1A] uppercase tracking-widest opacity-0 group-hover/edit:opacity-100 transition-all duration-300 pointer-events-none whitespace-nowrap shadow-sm">
                                        Search Nearby
                                    </div>
                                    <div className="size-10 rounded-[12px] bg-white border border-slate-200 flex items-center justify-center group-hover/edit:border-[#E05C1A]/40 transition-all">
                                        <Edit2 size={14} className="text-slate-400 group-hover/edit:text-black" />
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DashboardStats;
