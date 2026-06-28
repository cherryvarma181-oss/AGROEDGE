import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    TrendingUp, TrendingDown, BarChart3, Activity, Search,
    RefreshCw, Sparkles, Globe, MapPin, DollarSign,
    Loader2, AlertTriangle, ArrowRight, ChevronDown
} from 'lucide-react';
import intelligenceService from '../../services/intelligence';
import { useAuth } from '../../context/AuthContext';

const MarketIntelligenceWidget = ({ theme = 'green', showTopCrops = true, showPrediction = true, topCropsOnly = false }) => {
    const [trends, setTrends] = useState([]);
    const [recentPrices, setRecentPrices] = useState([]);
    const [topCrops, setTopCrops] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    
    const { currentUser } = useAuth();
    const currentRole = currentUser?.role;

    // Prediction state
    const [searchQuery, setSearchQuery] = useState('');
    const [prediction, setPrediction] = useState(null);
    const [predicting, setPredicting] = useState(false);
    const [predictionError, setPredictionError] = useState(null);

    // Top crops loading & selection
    const [topCropsLoading, setTopCropsLoading] = useState(false);
    const [selectedCrop, setSelectedCrop] = useState(null);
    const [activePanel, setActivePanel] = useState('trends');
    
    // Snapshots filter
    const [cropSearch, setCropSearch] = useState('');
    const [locationSearch, setLocationSearch] = useState('');
    const [fetchingPrice, setFetchingPrice] = useState(false);

    const handleFetchSpecificPrice = async () => {
        if (!cropSearch.trim()) return;
        setFetchingPrice(true);
        try {
            const loc = locationSearch.trim();
            const res = await intelligenceService.predictFuture(cropSearch.trim(), loc);
            if (res && res.current_mandi_price_kg) {
                const newSnapshot = {
                    product_name: res.product_name || cropSearch,
                    district: loc || 'Global',
                    state: '',
                    modal_price: res.current_mandi_price_kg * 100 // Convert back to Quintal for UI
                };
                setRecentPrices(prev => {
                    const exists = prev.find(p => 
                        p.product_name?.toLowerCase() === newSnapshot.product_name.toLowerCase() && 
                        p.district?.toLowerCase() === newSnapshot.district.toLowerCase()
                    );
                    return exists ? prev : [newSnapshot, ...prev];
                });
            }
        } catch (err) {
            console.error("Failed to fetch specific price", err);
        } finally {
            setFetchingPrice(false);
        }
    };

    const isGreen = theme !== 'blue' && theme !== 'seller';
    const isBlue = theme === 'blue';
    const isSeller = theme === 'seller';

    const themeColors = theme === 'blue'
        ? { accent: '#0369A1', accentBg: '#E0F2FE', accentBorder: '#BAE6FD', gradient: 'from-[#0284C7] to-[#0369A1]' }
        : theme === 'seller'
            ? { accent: '#153f86', accentBg: '#dce6f7', accentBorder: '#b3c9ec', gradient: 'from-[#1E4E9E] to-[#153f86]' }
            : { accent: '#2E760D', accentBg: '#EFF8E0', accentBorder: '#D4EDAA', gradient: 'from-[#418B1C] to-[#2E760D]' };

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const promises = [
                intelligenceService.getGlobalTrends(),
                intelligenceService.getRecentPrices()
            ];
            if (showTopCrops) promises.push(intelligenceService.getTopCrops());
            
            const results = await Promise.allSettled(promises);
            if (results[0].status === 'fulfilled') setTrends(results[0].value || []);
            if (results[1].status === 'fulfilled') setRecentPrices(results[1].value || []);
            if (showTopCrops && results[2]?.status === 'fulfilled') setTopCrops(results[2].value);
        } catch {
            setError('Intelligence API is warming up...');
        } finally {
            setLoading(false);
        }
    }, [showTopCrops]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const handlePredictFuture = async () => {
        if (!searchQuery.trim()) return;
        setPredicting(true);
        setPredictionError(null);
        setPrediction(null);
        try {
            const res = await intelligenceService.predictFuture(searchQuery.trim());
            setPrediction(res);
        } catch (err) {
            setPredictionError(
                err.response?.status === 429
                    ? 'AI is busy. Try again in 60s.'
                    : 'Could not generate prediction.'
            );
        } finally {
            setPredicting(false);
        }
    };

    return (
        <div className="space-y-6">
            {/* Header */}
            {!topCropsOnly && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-3 mb-1">
                            <div className={`size-10 rounded-2xl bg-gradient-to-br ${themeColors.gradient} flex items-center justify-center shadow-lg`}>
                                <BarChart3 size={20} className="text-white" />
                            </div>
                            <div>
                                <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight leading-none">Market Intelligence</h2>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-1">AI-Powered Crop Price Analytics</p>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={fetchData}
                            className="flex items-center gap-2 px-4 py-2.5 bg-slate-50 border border-slate-100 rounded-xl text-[10px] font-black text-slate-500 uppercase tracking-widest hover:bg-slate-100 transition-all shadow-sm"
                        >
                            <RefreshCw size={12} /> Refresh
                        </button>
                    </div>
                </div>
            )}

            {/* AI Prediction Search */}
            {showPrediction && (
                <div className="bg-white rounded-[2rem] border border-slate-100 p-6 shadow-sm">
                    <div className="flex items-center gap-2 mb-4">
                        <Sparkles size={14} className={isGreen ? "text-[#2E760D]" : isBlue ? "text-[#0369A1]" : isSeller ? "text-[#153F86]" : "text-amber-500"} />
                        <span className={`text-[10px] font-black uppercase tracking-widest ${isGreen ? "text-[#2E760D]" : isBlue ? "text-[#0369A1]" : isSeller ? "text-[#153F86]" : "text-amber-600"}`}>Crop Market Search (Today & Forecast)</span>
                    </div>
                    <div className="flex gap-3 flex-wrap">
                        <div className="flex-1 min-w-[200px] relative">
                            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" />
                            <input
                                type="text"
                                placeholder="Search any crop (e.g. Tomato, Rice) for today's price & AI forecast..."
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                onKeyDown={e => e.key === 'Enter' && handlePredictFuture()}
                                className="w-full px-4 py-3.5 pl-10 bg-slate-50 border border-slate-100 rounded-2xl text-sm font-bold text-slate-900 focus:ring-2 focus:ring-offset-0 outline-none transition-all"
                                style={{ 
                                    '--tw-ring-color': themeColors.accent + '30',
                                    borderColor: searchQuery.trim() ? (isGreen ? '#2E760D' : isBlue ? '#0369A1' : isSeller ? '#153F86' : undefined) : undefined
                                }}
                            />
                        </div>
                        <button
                            onClick={handlePredictFuture}
                            disabled={predicting || !searchQuery.trim()}
                            className="px-6 py-3.5 rounded-2xl text-white text-[10px] font-black uppercase tracking-widest flex items-center gap-2 shadow-md transition-all disabled:opacity-50"
                            style={{ background: predicting ? '#64748b' : themeColors.accent }}
                        >
                            {predicting ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                            {predicting ? 'Searching...' : 'Search Crop'}
                        </button>
                    </div>

                    <AnimatePresence>
                        {predictionError && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                                className={`mt-4 p-4 border rounded-2xl flex items-center gap-3 ${
                                    isGreen 
                                    ? "bg-[#EFF8E0] border-[#D4EDAA] text-[#2E760D]" 
                                    : isBlue
                                    ? "bg-[#E0F2FE] border-[#BAE6FD] text-[#0369A1]"
                                    : isSeller
                                    ? "bg-[#EFF4FC] border-[#B3C9EC] text-[#153F86]"
                                    : "bg-amber-50 border-amber-100 text-amber-700"
                                }`}>
                                <AlertTriangle size={14} className={isGreen ? "text-[#2E760D] shrink-0" : isBlue ? "text-[#0369A1] shrink-0" : isSeller ? "text-[#153F86] shrink-0" : "text-amber-500 shrink-0"} />
                                <span className="text-xs font-bold">{predictionError}</span>
                            </motion.div>
                        )}
                        {prediction && (
                            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                                className="mt-4 p-5 rounded-2xl border flex flex-col gap-3"
                                style={{ background: themeColors.accentBg, borderColor: themeColors.accentBorder }}>
                                <div className="flex items-center gap-2">
                                    <Activity size={14} style={{ color: themeColors.accent }} />
                                    <span className="font-black text-sm" style={{ color: themeColors.accent }}>
                                        {prediction.product_name || searchQuery} — Market Intelligence {topCrops?.location ? `In ${topCrops.location}` : ''}
                                    </span>
                                </div>
                                <div className="flex gap-4 flex-wrap">
                                    {prediction.current_mandi_price_kg != null && (
                                        <div className="px-4 py-2.5 bg-white rounded-xl border border-slate-100 shadow-sm flex-1 min-w-[120px]">
                                            <div className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1 flex items-center justify-between">
                                                Today's Est Price
                                                {prediction.accuracy && <span className="text-[7px] text-slate-500 bg-slate-100 px-1 py-0.5 rounded">{prediction.accuracy}</span>}
                                            </div>
                                            <div className="text-sm font-black text-slate-900">₹{typeof prediction.current_mandi_price_kg === 'number' && prediction.current_mandi_price_kg > 100 ? (prediction.current_mandi_price_kg/100).toFixed(1) : prediction.current_mandi_price_kg}/kg</div>
                                        </div>
                                    )}
                                    {prediction.trend && (
                                        <div className="px-4 py-2.5 bg-white rounded-xl border border-slate-100 shadow-sm flex-1 min-w-[120px]">
                                            <div className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">Trend</div>
                                            <div className={`text-sm font-black ${
                                                prediction.trend === 'UP' 
                                                ? (isGreen ? 'text-[#2E760D]' : isBlue ? 'text-[#0369A1]' : isSeller ? 'text-[#153F86]' : 'text-emerald-600') 
                                                : prediction.trend === 'DOWN' 
                                                ? (isGreen ? 'text-[#83C55C]' : isBlue ? 'text-[#38BDF8]' : isSeller ? 'text-[#4E82E3]' : 'text-red-500') 
                                                : (isGreen ? 'text-[#5C8D40]' : isBlue ? 'text-[#0284C7]' : isSeller ? 'text-[#2A5BB1]' : 'text-amber-500')
                                            }`}>
                                                {prediction.trend === 'UP' ? '📈 Rising' : prediction.trend === 'DOWN' ? '📉 Falling' : '➡️ Stable'}
                                            </div>
                                        </div>
                                    )}
                                    {prediction.predicted_future_price_range_kg && (
                                        <div className="px-4 py-2.5 bg-white rounded-xl border border-slate-100 shadow-sm flex-1 min-w-[120px]">
                                            <div className="text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1">10-Day Est Range</div>
                                            <div className="text-sm font-black text-slate-900">₹{prediction.predicted_future_price_range_kg}/kg</div>
                                        </div>
                                    )}
                                </div>
                                {prediction.reasoning && (
                                    <p className="text-xs text-slate-500 font-medium leading-relaxed mt-1">{prediction.reasoning}</p>
                                )}
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            )}

            {/* Top Crops Result */}
            <AnimatePresence>
                {topCrops && (
                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                        className="bg-white rounded-[2rem] border border-slate-100 p-6 shadow-sm">
                        <div className="flex items-center gap-2 mb-4">
                            <Sparkles size={14} style={{ color: themeColors.accent }} />
                            <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: themeColors.accent }}>
                                Top Demand Crops In {topCrops.location || 'Your Region'}
                            </span>
                        </div>
                        {topCrops.top_products ? (
                            <div className="overflow-hidden pb-4 -mx-2 px-2 relative" style={{ maskImage: 'linear-gradient(to right, transparent, black 5%, black 95%, transparent)', WebkitMaskImage: 'linear-gradient(to right, transparent, black 5%, black 95%, transparent)' }}>
                                <motion.div 
                                    className="flex w-max"
                                    animate={{ x: ["0%", "-50%"] }}
                                    transition={{ ease: "linear", duration: Math.max(15, topCrops.top_products.length * 3), repeat: Infinity }}
                                >
                                    <div className="flex gap-4 pr-4">
                                        {topCrops.top_products.map((crop, i) => (
                                            <motion.div 
                                                key={`set1-${i}`} 
                                                whileHover={{ y: -4, scale: 1.02 }}
                                                onClick={() => setSelectedCrop(crop)}
                                                className="shrink-0 w-[240px] p-5 rounded-[1.5rem] flex flex-col justify-between cursor-pointer relative overflow-hidden group shadow-sm hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] transition-all border"
                                                style={{ background: `linear-gradient(135deg, ${themeColors.accentBg} 0%, white 100%)`, borderColor: themeColors.accentBorder }}
                                            >
                                                <div className="absolute -right-4 -bottom-4 opacity-[0.04] pointer-events-none transform group-hover:scale-110 transition-transform">
                                                    <Sparkles size={100} />
                                                </div>
                                                <div className="flex items-start justify-between mb-4 relative z-10">
                                                    <div className="size-8 bg-white/80 backdrop-blur rounded-xl flex items-center justify-center text-xs font-black shadow-sm" style={{ color: themeColors.accent }}>
                                                        #{i + 1}
                                                    </div>
                                                    <div className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider shadow-sm ${
                                                        crop.demand_level === 'Very High' || crop.demand_level === 'High' 
                                                        ? (isGreen ? 'bg-[#EFF8E0] text-[#2E760D]' : isBlue ? 'bg-[#E0F2FE] text-[#0369A1]' : isSeller ? 'bg-[#EFF4FC] text-[#153F86]' : 'bg-emerald-100 text-emerald-700') 
                                                        : crop.demand_level === 'Medium' 
                                                        ? (isGreen ? 'bg-[#EFF8E0] text-[#418B1C]' : isBlue ? 'bg-[#E0F2FE] text-[#0284C7]' : isSeller ? 'bg-[#EFF4FC] text-[#2A5BB1]' : 'bg-amber-100 text-amber-700') 
                                                        : (isGreen ? 'bg-[#F5F6F1] text-[#83C55C]' : isBlue ? 'bg-[#F0F9FF] text-[#38BDF8]' : isSeller ? 'bg-[#EFF4FC] text-[#4E82E3]' : 'bg-red-100 text-red-700')
                                                    }`}>
                                                        {crop.demand_level}
                                                    </div>
                                                </div>
                                                <div className="relative z-10">
                                                    <div className="text-lg font-black text-slate-800 leading-tight tracking-tight mb-1">{crop.product_name || crop.commodity || crop}</div>
                                                    {crop.future_price_range_kg ? (
                                                        <div className="flex flex-col gap-0.5">
                                                            <div className="text-[11px] font-bold text-slate-500 tracking-wide">Est. ₹{crop.future_price_range_kg}/kg</div>
                                                            {crop.accuracy && <div className="text-[8px] font-bold text-indigo-500">{crop.accuracy}</div>}
                                                        </div>
                                                    ) : (
                                                        <div className="text-[11px] font-bold text-slate-500 tracking-wide">Select for details</div>
                                                    )}
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                    <div className="flex gap-4 pr-4">
                                        {topCrops.top_products.map((crop, i) => (
                                            <motion.div 
                                                key={`set2-${i}`} 
                                                whileHover={{ y: -4, scale: 1.02 }}
                                                onClick={() => setSelectedCrop(crop)}
                                                className="shrink-0 w-[240px] p-5 rounded-[1.5rem] flex flex-col justify-between cursor-pointer relative overflow-hidden group shadow-sm hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] transition-all border"
                                                style={{ background: `linear-gradient(135deg, ${themeColors.accentBg} 0%, white 100%)`, borderColor: themeColors.accentBorder }}
                                            >
                                                <div className="absolute -right-4 -bottom-4 opacity-[0.04] pointer-events-none transform group-hover:scale-110 transition-transform">
                                                    <Sparkles size={100} />
                                                </div>
                                                <div className="flex items-start justify-between mb-4 relative z-10">
                                                    <div className="size-8 bg-white/80 backdrop-blur rounded-xl flex items-center justify-center text-xs font-black shadow-sm" style={{ color: themeColors.accent }}>
                                                        #{i + 1}
                                                    </div>
                                                    <div className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider shadow-sm ${
                                                        crop.demand_level === 'Very High' || crop.demand_level === 'High' 
                                                        ? (isGreen ? 'bg-[#EFF8E0] text-[#2E760D]' : isBlue ? 'bg-[#E0F2FE] text-[#0369A1]' : isSeller ? 'bg-[#EFF4FC] text-[#153F86]' : 'bg-emerald-100 text-emerald-700') 
                                                        : crop.demand_level === 'Medium' 
                                                        ? (isGreen ? 'bg-[#EFF8E0] text-[#418B1C]' : isBlue ? 'bg-[#E0F2FE] text-[#0284C7]' : isSeller ? 'bg-[#EFF4FC] text-[#2A5BB1]' : 'bg-amber-100 text-amber-700') 
                                                        : (isGreen ? 'bg-[#F5F6F1] text-[#83C55C]' : isBlue ? 'bg-[#F0F9FF] text-[#38BDF8]' : isSeller ? 'bg-[#EFF4FC] text-[#4E82E3]' : 'bg-red-100 text-red-700')
                                                    }`}>
                                                        {crop.demand_level}
                                                    </div>
                                                </div>
                                                <div className="relative z-10">
                                                    <div className="text-lg font-black text-slate-800 leading-tight tracking-tight mb-1">{crop.product_name || crop.commodity || crop}</div>
                                                    {crop.future_price_range_kg ? (
                                                        <div className="flex flex-col gap-0.5">
                                                            <div className="text-[11px] font-bold text-slate-500 tracking-wide">Est. ₹{crop.future_price_range_kg}/kg</div>
                                                            {crop.accuracy && <div className="text-[8px] font-bold text-indigo-500">{crop.accuracy}</div>}
                                                        </div>
                                                    ) : (
                                                        <div className="text-[11px] font-bold text-slate-500 tracking-wide">Select for details</div>
                                                    )}
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                </motion.div>
                            </div>
                        ) : (
                            <p className="text-xs text-slate-400 font-medium">{JSON.stringify(topCrops)}</p>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Data Panels */}
            {!topCropsOnly && (
                <>
                    {loading ? (
                <div className="flex flex-col items-center justify-center py-16 gap-4">
                    <div className="size-10 border-4 rounded-full animate-spin" style={{ borderColor: themeColors.accentBorder, borderTopColor: themeColors.accent }} />
                    <p className="text-xs font-black text-slate-400 uppercase tracking-widest">Loading market data...</p>
                </div>
            ) : error ? (
                <div className="bg-white rounded-[2rem] border border-slate-100 p-12 text-center shadow-sm">
                    <AlertTriangle size={32} className="text-amber-400 mx-auto mb-4" />
                    <p className="text-sm font-bold text-amber-600">{error}</p>
                    <p className="text-xs text-slate-400 mt-2">The API may need a moment to start. Try refreshing.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Demand Trends */}
                    <div className="bg-white rounded-[2rem] border border-slate-100 p-6 shadow-sm">
                        <div className="flex items-center gap-3 mb-5">
                            <div className="size-8 rounded-xl flex items-center justify-center" style={{ backgroundColor: themeColors.accent }}>
                                <Globe size={14} className="text-white" />
                            </div>
                            <div>
                                <h3 className="text-sm font-black text-slate-900">Demand Trends</h3>
                                <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Historical demand intelligence</p>
                            </div>
                        </div>
                        {trends.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-8">No trend data available yet</p>
                        ) : (
                            <div className="space-y-4 max-h-[320px] overflow-y-auto pr-2" style={{ scrollbarWidth: 'thin' }}>
                                {trends.slice(0, 8).map((t, i) => {
                                    const maxTrendPrice = Math.max(...trends.map(x => x.mandi_price_kg || 0), 1);
                                    const widthPercent = Math.max((t.mandi_price_kg / maxTrendPrice) * 100, 5);
                                    return (
                                        <div key={i} className="flex flex-col gap-1.5 group">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] font-black text-slate-800">{t.product_name || t.commodity || 'N/A'}</span>
                                                    {(t.state || t.district) && (
                                                        <span className="text-[9px] font-bold text-slate-400">
                                                            {[t.district, t.state].filter(Boolean).join(', ')}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="text-[10px] font-black text-slate-600 flex flex-col items-end">
                                                    <span>₹{t.mandi_price_kg || 0}/kg</span>
                                                    {t.accuracy && <span className="text-[7px] text-slate-400 font-bold">{t.accuracy}</span>}
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                                                    <motion.div 
                                                        initial={{ width: 0 }}
                                                        animate={{ width: `${widthPercent}%` }}
                                                        transition={{ duration: 1, delay: i * 0.05, ease: 'easeOut' }}
                                                        className={`h-full rounded-full ${
                                                            isGreen
                                                            ? (t.demand_level === 'Very High' || t.demand_level === 'High'
                                                              ? 'bg-gradient-to-r from-[#418B1C] to-[#2E760D]'
                                                              : t.demand_level === 'Medium'
                                                              ? 'bg-gradient-to-r from-[#83C55C] to-[#418B1C]'
                                                              : 'bg-gradient-to-r from-[#B1DE93] to-[#83C55C]')
                                                            : isBlue
                                                            ? (t.demand_level === 'Very High' || t.demand_level === 'High'
                                                              ? 'bg-gradient-to-r from-[#0284C7] to-[#0369A1]'
                                                              : t.demand_level === 'Medium'
                                                              ? 'bg-gradient-to-r from-[#38BDF8] to-[#0284C7]'
                                                              : 'bg-gradient-to-r from-[#7DD3FC] to-[#38BDF8]')
                                                            : isSeller
                                                            ? (t.demand_level === 'Very High' || t.demand_level === 'High'
                                                              ? 'bg-gradient-to-r from-[#1E4E9E] to-[#153F86]'
                                                              : t.demand_level === 'Medium'
                                                              ? 'bg-gradient-to-r from-[#4E82E3] to-[#1E4E9E]'
                                                              : 'bg-gradient-to-r from-[#A1C6FF] to-[#4E82E3]')
                                                            : (t.demand_level === 'Very High' || t.demand_level === 'High' 
                                                              ? 'bg-gradient-to-r from-emerald-400 to-emerald-500' 
                                                              : t.demand_level === 'Medium' 
                                                              ? 'bg-gradient-to-r from-amber-400 to-amber-500' 
                                                              : 'bg-gradient-to-r from-red-400 to-red-500')
                                                        }`}
                                                    />
                                                </div>
                                                {t.demand_level && (
                                                    <span className={`w-14 text-center text-[8px] px-1.5 py-0.5 rounded-md uppercase tracking-widest font-black ${
                                                        isGreen
                                                        ? (t.demand_level === 'Very High' || t.demand_level === 'High'
                                                          ? 'bg-[#EFF8E0] text-[#2E760D]'
                                                          : t.demand_level === 'Medium'
                                                          ? 'bg-[#EFF8E0] text-[#418B1C]'
                                                          : 'bg-[#F5F6F1] text-[#83C55C]'
                                                          )
                                                        : isBlue
                                                        ? (t.demand_level === 'Very High' || t.demand_level === 'High'
                                                          ? 'bg-[#E0F2FE] text-[#0369A1]'
                                                          : t.demand_level === 'Medium'
                                                          ? 'bg-[#E0F2FE] text-[#0284C7]'
                                                          : 'bg-[#F0F9FF] text-[#38BDF8]')
                                                        : isSeller
                                                        ? (t.demand_level === 'Very High' || t.demand_level === 'High'
                                                          ? 'bg-[#EFF4FC] text-[#153F86]'
                                                          : t.demand_level === 'Medium'
                                                          ? 'bg-[#EFF4FC] text-[#2A5BB1]'
                                                          : 'bg-[#EFF4FC] text-[#4E82E3]')
                                                        : (t.demand_level === 'Very High' || t.demand_level === 'High' 
                                                          ? 'bg-emerald-50 text-emerald-600' 
                                                          : t.demand_level === 'Medium' 
                                                          ? 'bg-amber-50 text-amber-600' 
                                                          : 'bg-red-50 text-red-500')
                                                    }`}>
                                                        {t.demand_level}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Recent Prices */}
                    <div className="bg-white rounded-[2rem] border border-slate-100 p-6 shadow-sm flex flex-col h-full">
                        <div className="flex items-center justify-between mb-5">
                            <div className="flex items-center gap-3">
                                <div className="size-8 rounded-xl flex items-center justify-center" style={{ backgroundColor: isGreen ? '#2E760D' : isBlue ? '#0369A1' : isSeller ? '#153F86' : '#F59E0B' }}>
                                    <DollarSign size={14} className="text-white" />
                                </div>
                                <div>
                                    <h3 className="text-sm font-black text-slate-900">Recent Price Snapshots</h3>
                                    <p className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Latest market checks</p>
                                </div>
                            </div>
                        </div>
                        
                        <div className="mb-4 flex gap-2">
                            <div className="relative flex-1">
                                <Search size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search by crop..."
                                    value={cropSearch}
                                    onChange={e => setCropSearch(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleFetchSpecificPrice()}
                                    className={`w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-8 pr-3 text-xs font-bold text-slate-700 outline-none focus:bg-white transition-all ${
                                        isGreen ? 'focus:border-[#2E760D]' : isBlue ? 'focus:border-[#0369A1]' : isSeller ? 'focus:border-[#153F86]' : 'focus:border-amber-400'
                                    }`}
                                />
                            </div>
                            <div className="relative flex-1">
                                <MapPin size={12} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Search by location..."
                                    value={locationSearch}
                                    onChange={e => setLocationSearch(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleFetchSpecificPrice()}
                                    className={`w-full bg-slate-50 border border-slate-200 rounded-xl py-2 pl-8 pr-3 text-xs font-bold text-slate-700 outline-none focus:bg-white transition-all ${
                                        isGreen ? 'focus:border-[#2E760D]' : isBlue ? 'focus:border-[#0369A1]' : isSeller ? 'focus:border-[#153F86]' : 'focus:border-amber-400'
                                    }`}
                                />
                            </div>
                            <button 
                                onClick={handleFetchSpecificPrice}
                                disabled={fetchingPrice || !cropSearch.trim()}
                                className={`px-3 text-white rounded-xl flex items-center justify-center transition-colors disabled:opacity-50 ${
                                    isGreen ? 'bg-[#2E760D] hover:bg-[#1A4507]' : isBlue ? 'bg-[#0369A1] hover:bg-[#075985]' : isSeller ? 'bg-[#153F86] hover:bg-[#1e4e9e]' : 'bg-amber-500 hover:bg-amber-600'
                                }`}
                                title="Fetch Live Price"
                            >
                                {fetchingPrice ? <Loader2 size={14} className="animate-spin" /> : <Activity size={14} />}
                            </button>
                        </div>

                        {recentPrices.length === 0 ? (
                            <p className="text-xs text-slate-400 text-center py-8">No price data available yet</p>
                        ) : (
                            <div className="space-y-4 max-h-[320px] overflow-y-auto pr-2" style={{ scrollbarWidth: 'thin' }}>
                                {recentPrices.filter(p => {
                                    const cropLower = cropSearch.toLowerCase().trim();
                                    let locLower = locationSearch.toLowerCase().trim();
                                    
                                    // Handle common location aliases
                                    locLower = locLower.replace('vizag', 'visakhapatnam')
                                                      .replace('bangalore', 'bengaluru')
                                                      .replace('bombay', 'mumbai')
                                                      .replace('madras', 'chennai')
                                                      .replace('calcutta', 'kolkata')
                                                      .replace('gurgaon', 'gurugram');

                                    const nameMatch = (p.product_name||p.commodity||'').toLowerCase().includes(cropLower);
                                    const locString = ([p.district, p.state].filter(Boolean).join(', ')).toLowerCase();
                                    const locMatch = locString.includes(locLower);
                                    
                                    return nameMatch && locMatch;
                                }).slice(0, 15).map((p, i) => {
                                    const maxSnapshotPrice = Math.max(...recentPrices.map(x => x.modal_price || 0), 1);
                                    const widthPercent = Math.max(((p.modal_price || 0) / maxSnapshotPrice) * 100, 5);
                                    return (
                                        <div key={i} className="flex flex-col gap-1.5 group">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[11px] font-black text-slate-800">{p.product_name || p.commodity || 'N/A'}</span>
                                                    {(p.state || p.district) && (
                                                        <span className="text-[9px] font-bold text-slate-400">
                                                            {[p.district, p.state].filter(Boolean).join(', ')}
                                                        </span>
                                                    )}
                                                </div>
                                                <span className={`text-[10px] font-black flex flex-col items-end ${isGreen ? 'text-[#2E760D]' : isBlue ? 'text-[#0369A1]' : isSeller ? 'text-[#153F86]' : 'text-amber-600'}`}>
                                                    <span>{p.modal_price != null ? `₹${(p.modal_price * 0.95 / 100).toFixed(1)} - ${(p.modal_price * 1.05 / 100).toFixed(1)}/kg` : ''}</span>
                                                    {p.accuracy && <span className="text-[7px] opacity-70 font-bold">{p.accuracy}</span>}
                                                </span>
                                            </div>
                                            <div className="flex-1 h-2.5 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                                                <motion.div 
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${widthPercent}%` }}
                                                    transition={{ duration: 1, delay: i * 0.05, ease: 'easeOut' }}
                                                    className={`h-full rounded-full ${
                                                        isGreen ? 'bg-gradient-to-r from-[#83C55C] to-[#2E760D]' : isBlue ? 'bg-gradient-to-r from-[#38BDF8] to-[#0369A1]' : isSeller ? 'bg-gradient-to-r from-[#4E82E3] to-[#153F86]' : 'bg-gradient-to-r from-amber-400 to-amber-500'
                                                    }`}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}
            </>
            )}

            {/* Selected Crop Modal */}
            <AnimatePresence>
                {selectedCrop && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
                            onClick={() => setSelectedCrop(null)}
                        />
                        <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }}
                            className="bg-white rounded-[2rem] p-8 max-w-md w-full relative z-10 shadow-2xl border border-slate-100 overflow-hidden"
                        >
                            <div className="absolute top-0 right-0 p-6">
                                <button onClick={() => setSelectedCrop(null)} className="p-2 bg-slate-50 hover:bg-slate-100 text-slate-400 hover:text-slate-600 rounded-full transition-colors">
                                    <ChevronDown size={20} />
                                </button>
                            </div>
                            
                            <div className="flex items-center gap-4 mb-6">
                                <div className="size-14 rounded-2xl flex items-center justify-center shadow-inner" style={{ background: themeColors.accentBg }}>
                                    <Sparkles size={24} style={{ color: themeColors.accent }} />
                                </div>
                                <div>
                                    <h3 className="text-2xl font-black text-slate-900 tracking-tight leading-none">{selectedCrop.product_name}</h3>
                                    <div className="flex items-center gap-2 mt-2">
                                        <span className={`text-[10px] font-black uppercase tracking-widest inline-block px-2 py-0.5 rounded-full ${
                                            selectedCrop.trade_trend === 'UP' 
                                            ? (isGreen ? 'bg-[#EFF8E0] text-[#2E760D]' : isBlue ? 'bg-[#E0F2FE] text-[#0369A1]' : isSeller ? 'bg-[#EFF4FC] text-[#153F86]' : 'bg-emerald-100 text-emerald-700') 
                                            : selectedCrop.trade_trend === 'DOWN' 
                                            ? (isGreen ? 'bg-[#F5F6F1] text-[#83C55C]' : isBlue ? 'bg-[#F0F9FF] text-[#38BDF8]' : isSeller ? 'bg-[#EFF4FC] text-[#4E82E3]' : 'bg-red-100 text-red-700') 
                                            : 'bg-slate-100 text-slate-700'
                                        }`}>
                                            {selectedCrop.trade_trend === 'UP' ? 'Bullish Trend' : selectedCrop.trade_trend === 'DOWN' ? 'Bearish Trend' : 'Stable Trend'}
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-500 flex items-center gap-1 uppercase tracking-widest">
                                            <MapPin size={12} /> {topCrops?.location || 'Your Region'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="space-y-3 mb-8">
                                <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex justify-between items-center">
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Demand Level</span>
                                    <span className="text-sm font-black text-slate-900">{selectedCrop.demand_level}</span>
                                </div>
                                <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex justify-between items-center">
                                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Est. Future Range</span>
                                    <span className="text-sm font-black text-slate-900">₹{selectedCrop.future_price_range_kg}/kg</span>
                                </div>
                                <div className="p-4 rounded-2xl flex flex-col gap-1 border" style={{ background: themeColors.accentBg, borderColor: themeColors.accentBorder }}>
                                    <span className="text-[10px] font-black uppercase tracking-widest" style={{ color: themeColors.accent }}>
                                        AI Action Plan
                                    </span>
                                    <span className="text-sm font-black text-slate-900">
                                        {(currentRole?.toLowerCase() === 'buyer' || theme === 'blue') 
                                            ? (selectedCrop.trade_trend === 'UP' ? "Procure immediately before prices rise further." : selectedCrop.trade_trend === 'DOWN' ? "Delay bulk purchases; wait for further price drops." : "Purchase as needed; market is currently stable.")
                                            : selectedCrop.sell_advice}
                                    </span>
                                </div>
                            </div>
                            
                            <button onClick={() => setSelectedCrop(null)} className="w-full py-4 rounded-xl text-white text-xs font-black uppercase tracking-widest shadow-md transition-transform hover:scale-[1.02]" style={{ background: themeColors.accent }}>
                                Close Intelligence
                            </button>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default MarketIntelligenceWidget;
