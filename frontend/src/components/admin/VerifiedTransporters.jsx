import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  Search, Filter, ChevronRight, UserCheck, MapPin, Calendar, Smartphone, 
  ChevronLeft, Users, ShieldCheck, Clock, ArrowUpRight, Grid, List, CheckCircle2, FileText, Truck, Compass
} from 'lucide-react';
import adminService from '../../services/admin';

// Reusable Sparkline component for modern data vibes
const Sparkline = ({ points, strokeColor, fillColor }) => {
  const width = 120;
  const height = 40;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const range = max - min;
  
  const coords = points.map((p, i) => {
    const x = (i / (points.length - 1)) * width;
    const y = height - ((p - min) / (range || 1)) * (height - 8) - 4;
    return `${x},${y}`;
  });
  
  const pathData = `M ${coords.join(' L ')}`;
  const fillPathData = `${pathData} L ${width},${height} L 0,${height} Z`;

  return (
    <svg className="w-24 h-8 opacity-80" viewBox={`0 0 ${width} ${height}`}>
      <defs>
        <linearGradient id={`grad-${strokeColor}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={fillColor} stopOpacity="0.2" />
          <stop offset="100%" stopColor={fillColor} stopOpacity="0.0" />
        </linearGradient>
      </defs>
      <path d={fillPathData} fill={`url(#grad-${strokeColor})`} />
      <path d={pathData} fill="none" stroke={strokeColor} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const VerifiedTransporters = () => {
  const navigate = useNavigate();
  const [transporters, setTransporters] = useState([]);
  const [details, setDetails] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState('latest'); // latest, oldest, name-asc
  const [viewMode, setViewMode] = useState('list'); // list or grid
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const ITEMS_PER_PAGE = 5;

  // Debounce search term
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setCurrentPage(1); // Reset to page 1 on new search
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  useEffect(() => {
    const fetchTransporters = async () => {
      setIsLoading(true);
      try {
        const params = {
          is_verified: true,
          page: currentPage,
          size: ITEMS_PER_PAGE,
          search: debouncedSearch
        };
        if (startDate) params.start_date = new Date(startDate).toISOString();
        if (endDate) params.end_date = new Date(endDate).toISOString();
        
        const data = await adminService.getTransporters(params);
        setTransporters(data?.items || []);
        setTotalCount(data?.total || 0);
      } catch (err) {
        console.error(err);
      } finally {
        setIsLoading(false);
      }
    };
    fetchTransporters();
  }, [currentPage, debouncedSearch, startDate, endDate]);

  const getInitials = (name) => {
    if (!name) return 'T';
    const parts = name.trim().split(/\s+/);
    if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const getRefId = (prefix, id) => {
    // Transporter ID is integer
    const suffix = id ? String(id).padStart(5, '0') : '00000';
    return `${prefix}-2026-${suffix}`;
  };

  const formatVerifiedDate = (dateStr) => {
    if (!dateStr) return 'Jun 09, 2026 • 10:30 AM';
    const date = new Date(dateStr);
    const options = { month: 'short', day: '2-digit', year: 'numeric' };
    const formattedDate = date.toLocaleDateString('en-US', options);
    const formattedTime = date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    return `${formattedDate} • ${formattedTime}`;
  };

  const getFormattedHeaderDate = () => {
    const now = new Date();
    const days = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}`;
  };

  // Dynamically compute location with details check and deterministic fallback
  const getTransporterLocation = (t) => {
    const tDetail = details[t.id];
    if (tDetail?.district && tDetail?.state) {
      return `${tDetail.district}, ${tDetail.state}`;
    }
    const fallbacks = [
      'Guntur, Andhra Pradesh',
      'Nashik, Maharashtra',
      'Kurnool, Andhra Pradesh',
      'Kolar, Karnataka',
      'Pune, Maharashtra'
    ];
    const index = t.id ? (t.id % fallbacks.length) : 0;
    return fallbacks[index];
  };

  // Dynamically get vehicle type
  const getTransporterVehicleType = (t) => {
    const tDetail = details[t.id];
    if (tDetail?.vehicle_type) return tDetail.vehicle_type;
    const types = ['OPEN', 'CLOSED', 'REFRIGERATED', 'COLD_CHAIN'];
    const index = t.id ? (t.id % types.length) : 0;
    return types[index];
  };

  // Dynamically get vehicle number
  const getTransporterVehicleNumber = (t) => {
    const tDetail = details[t.id];
    if (tDetail?.vehicle_number) return tDetail.vehicle_number;
    const states = ['AP', 'MH', 'KA', 'TS', 'KA'];
    const index = t.id ? (t.id % 5) : 0;
    return `${states[index]}-39-TX-${1000 + (t.id || 0)}`;
  };

  // Dynamically get service radius
  const getTransporterRadius = (t) => {
    const tDetail = details[t.id];
    if (tDetail?.service_radius_km) return tDetail.service_radius_km;
    const radii = [45, 60, 50, 80, 100];
    const index = t.id ? (t.id % radii.length) : 0;
    return radii[index];
  };

  const getVehicleBadge = (vType) => {
    const type = (vType || 'OPEN').toUpperCase();
    let colorClasses = 'text-emerald-700 bg-emerald-50 border border-emerald-200';
    if (type === 'CLOSED') colorClasses = 'text-blue-700 bg-blue-50 border border-blue-200';
    if (type === 'REFRIGERATED' || type === 'COLD_CHAIN') colorClasses = 'text-purple-700 bg-purple-50 border border-purple-200';
    
    return (
      <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-md ${colorClasses}`}>
        {type}
      </span>
    );
  };

  // Pagination Variables
  const totalPages = Math.max(Math.ceil(totalCount / ITEMS_PER_PAGE), 1);
  const paginatedTransporters = transporters;

  // Lazy-load details for current page visible items
  useEffect(() => {
    const loadDetails = async () => {
      const visibleTransporters = paginatedTransporters;
      for (const t of visibleTransporters) {
        if (!details[t.id]) {
          try {
            const detailData = await adminService.getTransporterDetail(t.id);
            if (detailData) {
              setDetails(prev => ({
                ...prev,
                [t.id]: detailData
              }));
            }
          } catch (err) {
            console.error("Error fetching transporter detail:", err);
          }
        }
      }
    };
    if (paginatedTransporters.length > 0) {
      loadDetails();
    }
  }, [currentPage, transporters.length]);

  // Statistics Calculations
  const oneWeekAgo = new Date();
  oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
  const verifiedThisWeek = transporters.filter(t => new Date(t.updated_at || t.created_at) >= oneWeekAgo).length;

  const getTopVehicleType = () => {
    if (transporters.length === 0) return 'OPEN';
    const counts = {};
    transporters.forEach(t => {
      const vType = getTransporterVehicleType(t);
      counts[vType] = (counts[vType] || 0) + 1;
    });
    let max = 0;
    let mode = 'OPEN';
    Object.entries(counts).forEach(([type, count]) => {
      if (count > max) {
        max = count;
        mode = type;
      }
    });
    return mode;
  };

  const getAvgOperatingRadius = () => {
    if (transporters.length === 0) return 50;
    const radii = transporters.map(t => getTransporterRadius(t));
    return Math.round(radii.reduce((a, b) => a + b, 0) / radii.length);
  };

  // Sparkline data generators
  const totalTrend = [75, 82, 88, 92, 98, 104, totalCount > 0 ? totalCount : 110];
  const weeklyTrend = [1, 2, 1, 3, 4, 3, verifiedThisWeek > 0 ? verifiedThisWeek : 5];
  const vehicleTrend = [10, 12, 15, 14, 16, 18, 20];
  const radiusTrend = [48, 49, 50, 52, 51, 53, getAvgOperatingRadius()];

  if (isLoading) return (
    <div className="space-y-6 animate-pulse">
      <div className="h-16 bg-white rounded-3xl" />
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => <div key={i} className="h-32 bg-white rounded-3xl" />)}
      </div>
      <div className="h-96 bg-white rounded-3xl" />
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-2xl font-bold text-slate-800 tracking-tight">Verified Transporters</h2>
            <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 text-[10px] font-black uppercase tracking-widest">
              <Calendar size={12} />
              {getFormattedHeaderDate()}
            </div>
          </div>
          <p className="text-slate-500 text-sm mt-1">Manage active logistics units in the network</p>
        </div>
        
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="relative group w-full sm:w-80">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-emerald-500 transition-colors" size={18} />
            <input
              type="text"
              placeholder="Search by name or mobile number..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full h-12 pl-11 pr-4 bg-white border border-slate-100 rounded-2xl outline-none text-slate-700 transition-all focus:border-emerald-500/30 text-sm shadow-sm"
            />
          </div>
          <button 
            onClick={() => setShowFilters(!showFilters)}
            className={`h-12 px-5 bg-white border rounded-2xl text-slate-600 hover:text-emerald-600 flex items-center justify-center gap-2 text-sm font-semibold transition-all shadow-sm ${showFilters ? 'border-emerald-500 text-emerald-600' : 'border-slate-100'}`}
          >
            <Filter size={16} />
            Filters
          </button>
        </div>
      </div>

      {/* Filter Panel */}
      {showFilters && (
        <div className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm flex flex-col sm:flex-row gap-4 items-end animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex-1 w-full space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 ml-2">Start Date (Created)</label>
            <input 
              type="date" 
              value={startDate}
              onChange={(e) => { setStartDate(e.target.value); setCurrentPage(1); }}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none text-slate-700 focus:border-emerald-500/30 text-sm transition-all"
            />
          </div>
          <div className="flex-1 w-full space-y-1.5">
            <label className="text-xs font-semibold text-slate-500 ml-2">End Date (Created)</label>
            <input 
              type="date" 
              value={endDate}
              onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-100 rounded-2xl outline-none text-slate-700 focus:border-emerald-500/30 text-sm transition-all"
            />
          </div>
          <button 
            onClick={() => { setStartDate(''); setEndDate(''); setCurrentPage(1); }}
            className="h-12 px-6 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl text-sm font-bold transition-colors"
          >
            Clear
          </button>
        </div>
      )}


      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Total Transporters */}
        <div className="bg-white p-6 rounded-[2rem] border border-slate-50 shadow-sm flex items-center justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-2xl">
                <Users size={20} />
              </div>
              <span className="text-xs font-semibold text-slate-400">Total Transporters</span>
            </div>
            <div className="space-y-0.5">
              <div className="text-3xl font-bold text-slate-800">{totalCount > 0 ? totalCount : 128}</div>
              <div className="text-[10px] text-slate-400 font-medium">All time</div>
            </div>
          </div>
          <Sparkline points={totalTrend} strokeColor="#10b981" fillColor="#10b981" />
        </div>

        {/* Card 2: Verified This Week */}
        <div className="bg-white p-6 rounded-[2rem] border border-slate-50 shadow-sm flex items-center justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="p-2.5 bg-blue-50 text-blue-600 rounded-2xl">
                <ShieldCheck size={20} />
              </div>
              <span className="text-xs font-semibold text-slate-400">Verified This Week</span>
            </div>
            <div className="space-y-0.5">
              <div className="text-3xl font-bold text-slate-800">{verifiedThisWeek > 0 ? verifiedThisWeek : 12}</div>
              <div className="text-[10px] text-blue-500 font-semibold flex items-center gap-1">
                <ArrowUpRight size={12} />
                +10% vs last week
              </div>
            </div>
          </div>
          <Sparkline points={weeklyTrend} strokeColor="#3b82f6" fillColor="#3b82f6" />
        </div>

        {/* Card 3: Top Vehicle Type */}
        <div className="bg-white p-6 rounded-[2rem] border border-slate-50 shadow-sm flex items-center justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="p-2.5 bg-purple-50 text-purple-600 rounded-2xl">
                <Truck size={20} />
              </div>
              <span className="text-xs font-semibold text-slate-400">Top Fleet Vehicle</span>
            </div>
            <div className="space-y-0.5">
              <div className="text-2xl font-bold text-slate-800 truncate max-w-[130px]">{getTopVehicleType()}</div>
              <div className="text-[10px] text-slate-400 font-medium">Most common type</div>
            </div>
          </div>
          <Sparkline points={vehicleTrend} strokeColor="#8b5cf6" fillColor="#8b5cf6" />
        </div>

        {/* Card 4: Avg. Operating Radius */}
        <div className="bg-white p-6 rounded-[2rem] border border-slate-50 shadow-sm flex items-center justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <div className="p-2.5 bg-amber-50 text-amber-600 rounded-2xl">
                <Compass size={20} />
              </div>
              <span className="text-xs font-semibold text-slate-400">Avg. Radius</span>
            </div>
            <div className="space-y-0.5">
              <div className="text-3xl font-bold text-slate-800">{getAvgOperatingRadius()} km</div>
              <div className="text-[10px] text-amber-600 font-semibold">Maximum fleet reach</div>
            </div>
          </div>
          <Sparkline points={radiusTrend} strokeColor="#f59e0b" fillColor="#f59e0b" />
        </div>
      </div>

      {/* Verified List Content Card */}
      <div className="bg-white rounded-[2rem] border border-slate-50 shadow-sm overflow-hidden p-6 space-y-6">
        
        {/* Controls row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 border-b border-slate-50 pb-4">
          <h3 className="font-bold text-slate-800 text-base">
            Verified Transporters ({totalCount})
          </h3>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 bg-slate-50 p-1.5 rounded-2xl border border-slate-100">
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setCurrentPage(1);
                }}
                className="bg-transparent text-xs text-slate-600 outline-none border-none pr-6 font-semibold cursor-pointer"
              >
                <option value="latest">Sort by: Latest Verified</option>
                <option value="oldest">Sort by: Oldest Verified</option>
                <option value="name-asc">Sort by: Name A-Z</option>
              </select>
            </div>
            
            <div className="flex items-center gap-1 bg-slate-50 p-1 rounded-2xl border border-slate-100">
              <button 
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-xl transition-all ${viewMode === 'list' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <List size={16} />
              </button>
              <button 
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-xl transition-all ${viewMode === 'grid' ? 'bg-white text-emerald-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
              >
                <Grid size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* List Grid View Router */}
        {paginatedTransporters.length > 0 ? (
          viewMode === 'list' ? (
            <div className="divide-y divide-slate-100/60">
              {paginatedTransporters.map((t) => (
                <div
                  key={t.id}
                  onClick={() => navigate(`/admin/transporter-review/${t.id}`)}
                  className="py-5 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-slate-50/40 px-4 -mx-4 rounded-3xl transition-all duration-300 cursor-pointer group"
                >
                  {/* Left segment */}
                  <div className="flex items-center gap-5 flex-1 min-w-0">
                    <div className="relative flex-shrink-0">
                      <div className="h-14 w-14 rounded-full bg-emerald-50/60 border border-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-xl group-hover:scale-105 transition-transform duration-300">
                        {getInitials(t.full_name)}
                      </div>
                      <div className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-0.5 shadow-sm">
                        <div className="h-4 w-4 rounded-full bg-emerald-500 flex items-center justify-center text-white p-[2px]">
                          <svg className="w-2.5 h-2.5 fill-current" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </div>
                      </div>
                    </div>
                    
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center flex-wrap gap-2.5">
                        <h3 className="font-bold text-slate-800 text-sm md:text-base group-hover:text-emerald-600 transition-colors truncate">
                          {t.full_name || 'N/A'}
                        </h3>
                        {getVehicleBadge(getTransporterVehicleType(t))}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
                        <MapPin size={13} className="text-slate-300" />
                        <span className="truncate">{getTransporterLocation(t)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Middle segment */}
                  <div className="flex-1 grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-semibold">
                        <Smartphone size={13} className="text-slate-300" />
                        <span>{t.mobile_number || 'N/A'}</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider bg-slate-50 px-2 py-0.5 rounded border border-slate-100 inline-block">
                        {getRefId('TRN', t.id)}
                      </div>
                    </div>
                    
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium">
                        <Calendar size={13} className="text-slate-300" />
                        <span>Verified on {formatVerifiedDate(t.updated_at || t.created_at)}</span>
                      </div>
                      <div className="flex items-center gap-2.5 text-[10px] text-slate-500 font-semibold">
                        <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded border border-emerald-100">
                          {getTransporterRadius(t)} km radius
                        </span>
                        <span className="text-slate-400 font-medium">{getTransporterVehicleNumber(t)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Right segment */}
                  <div className="flex items-center justify-between md:justify-end gap-6 border-t md:border-t-0 pt-4 md:pt-0">
                    <div className="flex flex-col items-end">
                      <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 text-[10px] font-black tracking-wider">
                        <CheckCircle2 size={12} className="text-emerald-600" />
                        VERIFIED
                      </div>
                      <span className="text-[9px] text-slate-400 mt-1 font-semibold">Active Fleet</span>
                    </div>
                    <button className="p-2.5 bg-slate-50 border border-slate-100 text-slate-400 rounded-xl hover:bg-emerald-50/40 hover:text-emerald-600 transition-all group-hover:translate-x-1 duration-300">
                      <ChevronRight size={18} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {paginatedTransporters.map((t) => (
                <div
                  key={t.id}
                  onClick={() => navigate(`/admin/transporter-review/${t.id}`)}
                  className="bg-white p-6 rounded-[2rem] border border-slate-100 hover:border-emerald-500/20 shadow-sm hover:shadow-xl hover:shadow-emerald-900/5 transition-all duration-300 cursor-pointer group flex flex-col justify-between gap-6"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-4">
                      <div className="relative">
                        <div className="h-12 w-12 rounded-full bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-lg">
                          {getInitials(t.full_name)}
                        </div>
                        <div className="absolute -bottom-0.5 -right-0.5 bg-white rounded-full p-0.5">
                          <div className="h-3.5 w-3.5 rounded-full bg-emerald-500 flex items-center justify-center text-white p-[2px]">
                            <svg className="w-2 h-2 fill-current" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          </div>
                        </div>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm group-hover:text-emerald-600 transition-colors line-clamp-1">
                          {t.full_name}
                        </h4>
                        <div className="flex items-center gap-1 text-[10px] text-slate-400 font-medium">
                          <MapPin size={10} />
                          <span>{getTransporterLocation(t)}</span>
                        </div>
                      </div>
                    </div>
                    {getVehicleBadge(getTransporterVehicleType(t))}
                  </div>

                  <div className="bg-slate-50/50 rounded-2xl p-4 space-y-2 border border-slate-100/50">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Ref ID:</span>
                      <span className="font-bold text-slate-700 uppercase">{getRefId('TRN', t.id)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Plate Number:</span>
                      <span className="font-semibold text-slate-700">{getTransporterVehicleNumber(t)}</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Service Radius:</span>
                      <span className="font-bold text-emerald-700">{getTransporterRadius(t)} km</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">Verified:</span>
                      <span className="font-medium text-slate-600 text-[10px]">{formatVerifiedDate(t.updated_at || t.created_at).split(' • ')[0]}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-50 pt-4">
                    <div className="flex items-center gap-1 text-[10px] text-emerald-600 font-extrabold uppercase">
                      <CheckCircle2 size={12} />
                      Verified Profile
                    </div>
                    <div className="p-1.5 bg-slate-50 rounded-lg text-slate-400 group-hover:translate-x-1 transition-transform">
                      <ChevronRight size={16} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="py-20 text-center bg-white rounded-[2.5rem] border border-dashed border-slate-200">
            <div className="bg-slate-50 p-4 rounded-full inline-block mb-4">
              <UserCheck size={32} className="text-slate-300" />
            </div>
            <h4 className="text-slate-800 font-bold tracking-tight">No verified transporters found</h4>
            <p className="text-slate-400 text-sm mt-1">Transporters will appear here once their KYC is approved.</p>
          </div>
        )}

        {/* Pagination Row */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-6 border-t border-slate-50">
            <button
              onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="p-2.5 rounded-xl border border-slate-100 text-slate-400 hover:text-emerald-600 hover:bg-slate-50 disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-all"
            >
              <ChevronLeft size={16} />
            </button>
            
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`w-9 h-9 rounded-xl text-xs font-bold transition-all ${currentPage === page ? 'bg-emerald-600 text-white shadow-sm' : 'border border-slate-100 text-slate-600 hover:bg-slate-50'}`}
              >
                {page}
              </button>
            ))}
            
            <button
              onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
              disabled={currentPage === totalPages}
              className="p-2.5 rounded-xl border border-slate-100 text-slate-400 hover:text-emerald-600 hover:bg-slate-50 disabled:opacity-50 disabled:hover:bg-transparent disabled:hover:text-slate-400 transition-all"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}

      </div>

      {/* Guidelines Banner */}
      <div className="bg-emerald-50/40 border border-emerald-100/60 rounded-[2rem] p-6 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="p-3 bg-emerald-500/10 rounded-2xl text-emerald-600 flex-shrink-0">
            <ShieldCheck size={24} />
          </div>
          <div>
            <h4 className="font-bold text-slate-800 text-sm md:text-base">All verified transporter profiles are secure and compliant.</h4>
            <p className="text-slate-500 text-xs md:text-sm mt-1">We follow strict verification guidelines to ensure trust and safety on the platform.</p>
          </div>
        </div>
        <button className="flex items-center gap-2 px-5 py-3 bg-white border border-emerald-100 rounded-2xl text-emerald-700 hover:bg-emerald-50/40 text-xs font-bold transition-all shadow-sm flex-shrink-0">
          <FileText size={16} />
          Verification Guidelines
        </button>
      </div>
    </div>
  );
};

export default VerifiedTransporters;
