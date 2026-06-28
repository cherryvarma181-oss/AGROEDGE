import React, { useState, useEffect } from 'react';
import { Cloud, Droplets, Wind, ThermometerSun, Sun, Moon, CloudRain, ShieldAlert, Sprout, MapPin, AlertTriangle, Edit2, Search, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const WeatherIntelligenceWidget = ({ role = 'farmer' }) => {
    const [weatherData, setWeatherData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [locationName, setLocationName] = useState("Detecting location...");
    const [coords, setCoords] = useState(null);
    const [isEditingLocation, setIsEditingLocation] = useState(false);
    const [searchQuery, setSearchQuery] = useState("");
    const [suggestions, setSuggestions] = useState([]);
    const { user } = useAuth();

    useEffect(() => {
        if (!coords) {
            const fallbackCoords = { lat: 18.1167, lon: 83.4167 }; // Default fallback
            
            const attemptGeocodeProfileLocation = async () => {
                const profileLocation = user?.village || user?.district || user?.city || user?.address;
                if (profileLocation) {
                    try {
                        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(profileLocation)}`);
                        const data = await res.json();
                        if (data && data.length > 0) {
                            setCoords({ lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) });
                            return true;
                        }
                    } catch (e) {
                        console.warn("Failed to geocode profile location", e);
                    }
                }
                return false;
            };

            const initLocation = async () => {
                const success = await attemptGeocodeProfileLocation();
                if (success) return;

                if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(
                        (position) => {
                            setCoords({ lat: position.coords.latitude, lon: position.coords.longitude });
                        },
                        (err) => {
                            console.warn("Geolocation denied or failed. Using fallback.");
                            setCoords(fallbackCoords);
                        },
                        { timeout: 5000 }
                    );
                } else {
                    setCoords(fallbackCoords);
                }
            };
            initLocation();
        }
    }, [coords, user]);

    useEffect(() => {
        if (!coords) return;
        let isMounted = true;
        setLoading(true);

        const fetchLocationName = async (lat, lon) => {
            try {
                const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10`);
                if (!res.ok) return;
                const data = await res.json();
                if (data && data.address && isMounted) {
                    const place = data.address.state_district || data.address.city || data.address.county || data.address.town || data.address.village || "Local Zone";
                    setLocationName(place.replace(' District', '').replace(' City', ''));
                }
            } catch (err) {
                console.warn("Reverse geocoding failed", err);
            }
        };

        const fetchWeather = async (lat, lon) => {
            try {
                const res = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,rain,wind_speed_10m,soil_temperature_0cm,soil_moisture_0_to_1cm&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,uv_index_max,sunrise,sunset&timezone=auto`);
                
                if (!res.ok) throw new Error("Weather API failed");
                const data = await res.json();
                
                if (isMounted) {
                    setWeatherData(data);
                    setLoading(false);
                }
            } catch (err) {
                console.error(err);
                if (isMounted) {
                    setError("Failed to load meteorological data");
                    setLoading(false);
                }
            }
        };

        fetchLocationName(coords.lat, coords.lon);
        fetchWeather(coords.lat, coords.lon);

        return () => { isMounted = false; };
    }, [coords]);

    useEffect(() => {
        if (!isEditingLocation || searchQuery.trim().length < 3) {
            setSuggestions([]);
            return;
        }
        
        const fetchSuggestions = async () => {
            try {
                const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=5`);
                const data = await res.json();
                setSuggestions(data || []);
            } catch (err) {
                console.warn("Suggestions fetch failed", err);
            }
        };

        const debounce = setTimeout(fetchSuggestions, 300);
        return () => clearTimeout(debounce);
    }, [searchQuery, isEditingLocation]);

    const handleSelectSuggestion = (suggestion) => {
        setCoords({ lat: parseFloat(suggestion.lat), lon: parseFloat(suggestion.lon) });
        const displayName = suggestion.display_name.split(',')[0];
        setLocationName(displayName.replace(' District', '').replace(' City', ''));
        setIsEditingLocation(false);
        setSearchQuery("");
        setSuggestions([]);
    };

    const handleSearch = async (e) => {
        e.preventDefault();
        if (!searchQuery.trim()) {
            setIsEditingLocation(false);
            return;
        }
        setLoading(true);
        try {
            const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}`);
            const data = await res.json();
            if (data && data.length > 0) {
                setCoords({ lat: parseFloat(data[0].lat), lon: parseFloat(data[0].lon) });
                const displayName = data[0].display_name.split(',')[0];
                setLocationName(displayName.replace(' District', '').replace(' City', ''));
                setIsEditingLocation(false);
            } else {
                alert("Location not found. Please try a different city name.");
                setLoading(false);
            }
        } catch (err) {
            console.error("Geocoding failed", err);
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="w-full bg-white rounded-2xl border border-slate-200 p-6 flex flex-col items-center justify-center gap-3 shadow-sm h-48">
                <div className="size-8 border-4 border-emerald-600/20 border-t-emerald-600 rounded-full animate-spin" />
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest animate-pulse">Initializing Intelligence...</p>
            </div>
        );
    }

    if (error || !weatherData || !weatherData.current || !weatherData.daily) {
        return (
            <div className="w-full bg-rose-50 rounded-2xl border border-rose-100 p-6 flex items-center gap-4 shadow-sm text-rose-700">
                <ShieldAlert size={24} />
                <p className="text-sm font-bold">{error || "Data unavailable"}</p>
            </div>
        );
    }

    const current = weatherData.current;
    const daily = weatherData.daily;

    const formatDay = (dateStr) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { weekday: 'short' });
    };

    const configs = {
        farmer: {
            title: "Agronomic Intelligence",
            color: "text-emerald-700",
            bg: "bg-gradient-to-r from-emerald-50 to-white",
            border: "border-emerald-100",
            metrics: [
                { label: "Soil Moisture", value: `${current.soil_moisture_0_to_1cm} m³/m³`, icon: Droplets, urgent: current.soil_moisture_0_to_1cm < 0.2 },
                { label: "Soil Temp", value: `${current.soil_temperature_0cm}°C`, icon: ThermometerSun },
                { label: "Surface Temp", value: `${current.temperature_2m}°C`, icon: Sun },
                { label: "Precipitation", value: `${current.rain} mm`, icon: CloudRain },
                { label: "UV Index (Max)", value: daily.uv_index_max?.[0] || 'N/A', icon: Sun, urgent: daily.uv_index_max?.[0] > 8 }
            ]
        },
        seller: {
            title: "Storage & Spoilage Monitor",
            color: "text-indigo-700",
            bg: "bg-gradient-to-r from-indigo-50 to-white",
            border: "border-indigo-100",
            metrics: [
                { label: "Ambient Temp", value: `${current.temperature_2m}°C`, icon: ThermometerSun, urgent: current.temperature_2m > 35 },
                { label: "Humidity", value: `${current.relative_humidity_2m}%`, icon: Droplets, urgent: current.relative_humidity_2m > 80 },
                { label: "Rain Risk", value: `${daily.precipitation_probability_max?.[0] || 0}%`, icon: CloudRain }
            ]
        },
        buyer: {
            title: "Procurement Outlook",
            color: "text-blue-700",
            bg: "bg-gradient-to-r from-blue-50 to-white",
            border: "border-blue-100",
            metrics: [
                { label: "Market Temp", value: `${current.temperature_2m}°C`, icon: ThermometerSun },
                { label: "Supply Rain Risk", value: `${daily.precipitation_probability_max?.[0] || 0}%`, icon: CloudRain, urgent: daily.precipitation_probability_max?.[0] > 60 }
            ]
        },
        transporter: {
            title: "Logistics Routing Conditions",
            color: "text-orange-700",
            bg: "bg-gradient-to-r from-orange-50 to-white",
            border: "border-orange-100",
            metrics: [
                { label: "Wind Speed", value: `${current.wind_speed_10m} km/h`, icon: Wind, urgent: current.wind_speed_10m > 40 },
                { label: "Route Rain Prob", value: `${daily.precipitation_probability_max?.[0] || 0}%`, icon: CloudRain, urgent: daily.precipitation_probability_max?.[0] > 70 },
                { label: "Sunset", value: daily.sunset?.[0] ? new Date(daily.sunset[0]).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'N/A', icon: Moon }
            ]
        }
    };

    const activeConfig = configs[role] || configs.farmer;

    return (
        <div className={`w-full rounded-[2rem] border ${activeConfig.border} bg-white overflow-hidden shadow-xl shadow-slate-200/40 hover:shadow-2xl transition-all duration-300 group/widget`}>
            {/* Header */}
            <div className={`px-6 py-5 ${activeConfig.bg} border-b ${activeConfig.border} flex items-center justify-between`}>
                <div className="flex items-center gap-4">
                    <div className={`size-12 rounded-[1rem] shadow-sm border ${activeConfig.border} bg-white flex items-center justify-center ${activeConfig.color}`}>
                        <Cloud size={24} />
                    </div>
                    <div>
                        <h3 className={`text-xs font-black uppercase tracking-[0.25em] ${activeConfig.color}`}>{activeConfig.title}</h3>
                        {isEditingLocation ? (
                            <form onSubmit={handleSearch} className="flex items-center gap-2 mt-1">
                                <div className="relative flex flex-col">
                                    <div className="relative flex items-center">
                                        <MapPin size={10} className="absolute left-2 text-slate-400" />
                                        <input 
                                            type="text" 
                                            autoFocus
                                            placeholder="Search city..." 
                                            className="pl-6 pr-2 py-0.5 text-[10px] font-bold text-slate-700 bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-500 w-40 shadow-inner"
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                        />
                                    </div>
                                    {suggestions.length > 0 && (
                                        <div className="absolute top-full left-0 mt-1 w-[250px] bg-white border border-slate-200 rounded-lg shadow-xl z-50 overflow-hidden">
                                            {suggestions.map((s, i) => (
                                                <div 
                                                    key={i} 
                                                    className="px-3 py-2 hover:bg-slate-50 cursor-pointer text-[10px] font-bold text-slate-600 border-b last:border-b-0 border-slate-100 truncate"
                                                    onClick={() => handleSelectSuggestion(s)}
                                                    title={s.display_name}
                                                >
                                                    {s.display_name}
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>
                                <button type="submit" className="p-1 bg-emerald-50 text-emerald-600 rounded-md hover:bg-emerald-100 transition-colors">
                                    <Search size={10} />
                                </button>
                                <button type="button" onClick={() => setIsEditingLocation(false)} className="p-1 bg-slate-50 text-slate-500 rounded-md hover:bg-slate-100 transition-colors">
                                    <X size={10} />
                                </button>
                            </form>
                        ) : (
                            <div className="flex items-center gap-1.5 mt-1 group cursor-pointer" onClick={() => { setIsEditingLocation(true); setSearchQuery(locationName); }}>
                                <MapPin size={10} className="text-slate-400" /> 
                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest group-hover:text-slate-600 transition-colors border-b border-dashed border-slate-300 group-hover:border-slate-500 pb-0.5">
                                    {locationName}
                                </span>
                                <Edit2 size={8} className="text-slate-300 group-hover:text-slate-500" />
                            </div>
                        )}
                    </div>
                </div>
                <div className="flex items-center gap-2 px-4 py-2 bg-white rounded-full shadow-sm text-[10px] border border-slate-100 font-black text-slate-800 uppercase tracking-widest">
                    <span className="size-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]" /> LIVE
                </div>
            </div>

            {/* Current Metrics Grid */}
            <div className="p-6 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                {activeConfig.metrics.map((metric, idx) => (
                    <div key={idx} className={`p-5 rounded-3xl border ${metric.urgent ? 'border-rose-200 bg-rose-50/50 shadow-inner' : 'border-slate-100 bg-white shadow-sm hover:shadow-md hover:border-slate-200 hover:-translate-y-0.5'} flex flex-col justify-between group transition-all duration-300 relative overflow-hidden`}>
                        {metric.urgent && <div className="absolute top-0 right-0 w-16 h-16 bg-rose-500/5 rounded-bl-[4rem]" />}
                        <div className="flex items-center justify-between mb-4">
                            <div className={`size-10 rounded-2xl flex items-center justify-center ${metric.urgent ? 'bg-rose-100 text-rose-500' : 'bg-slate-50 text-slate-400 group-hover:bg-slate-100 group-hover:text-slate-700'} transition-colors`}>
                                <metric.icon size={20} strokeWidth={2.5} />
                            </div>
                            {metric.urgent && <AlertTriangle size={16} className="text-rose-500 animate-pulse" />}
                        </div>
                        <div className="relative z-10">
                            <p className="text-[9px] font-black uppercase tracking-[0.2em] text-slate-400 mb-1">{metric.label}</p>
                            <p className={`text-2xl font-black tracking-tight ${metric.urgent ? 'text-rose-700' : 'text-slate-900'}`}>{metric.value}</p>
                        </div>
                    </div>
                ))}
            </div>

            {/* 7-Day Trend Scrollable Row */}
            <div className="px-6 pb-6 pt-2">
                <div className="flex items-center justify-between mb-4 px-1">
                    <h4 className="text-[10px] font-black uppercase tracking-[0.25em] text-slate-400">7-Day Operations Forecast</h4>
                    <span className="text-[9px] font-bold text-slate-300 uppercase tracking-widest">High / Low °C</span>
                </div>
                
                <div className="flex gap-3 overflow-x-auto pb-4 pt-1 w-full justify-between scrollbar-hide">
                    {daily.time?.map((dateStr, idx) => {
                        const maxTemp = daily.temperature_2m_max[idx];
                        const minTemp = daily.temperature_2m_min[idx];
                        const pop = daily.precipitation_probability_max[idx] || 0;
                        const isHighRain = pop > 60;
                        const isMediumRain = pop > 20 && !isHighRain;
                        
                        return (
                            <div key={dateStr} className={`flex-1 min-w-[90px] p-4 rounded-[2rem] border ${isHighRain ? 'border-blue-100 bg-blue-50/30' : 'border-slate-100 bg-slate-50/50'} flex flex-col items-center justify-center gap-3 shrink-0 shadow-sm hover:border-[#0369A1]/30 hover:bg-white hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group cursor-default`}>
                                <p className={`text-[10px] font-black uppercase tracking-widest ${isHighRain ? 'text-blue-500' : 'text-slate-500'} group-hover:text-[#0369A1] transition-colors`}>
                                    {idx === 0 ? 'Today' : formatDay(dateStr)}
                                </p>
                                
                                <div className={`size-12 rounded-[1.25rem] flex items-center justify-center shadow-inner ${isHighRain ? 'bg-blue-50 border border-blue-100' : isMediumRain ? 'bg-slate-100 border border-slate-200' : 'bg-amber-50 border border-amber-100'}`}>
                                    {isHighRain ? <CloudRain size={20} className="text-blue-500" strokeWidth={2.5} /> : isMediumRain ? <Cloud size={20} className="text-slate-400" strokeWidth={2.5} /> : <Sun size={20} className="text-amber-500" strokeWidth={2.5} />}
                                </div>

                                <div className="text-center mt-1">
                                    <p className={`text-lg font-black ${isHighRain ? 'text-blue-900' : 'text-slate-800'} leading-none mb-1`}>{Math.round(maxTemp)}°</p>
                                    <p className={`text-[10px] font-extrabold ${isHighRain ? 'text-blue-400' : 'text-slate-400'} leading-none`}>{Math.round(minTemp)}°</p>
                                </div>
                                
                                <div className="w-full mt-2 flex flex-col items-center gap-1.5" title={`${pop}% Rain Risk`}>
                                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden relative shadow-inner">
                                        <div className={`absolute top-0 bottom-0 left-0 ${isHighRain ? 'bg-blue-500' : isMediumRain ? 'bg-blue-300' : 'bg-transparent'} rounded-full transition-all`} style={{ width: `${pop}%` }} />
                                    </div>
                                    <span className={`text-[8px] font-black tracking-widest ${isHighRain ? 'text-blue-500' : 'text-slate-400'}`}>{pop}%</span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default WeatherIntelligenceWidget;
