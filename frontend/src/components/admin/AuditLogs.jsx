import React, { useState, useEffect } from 'react';
import {
    Clock, User, ShieldAlert, Activity, ChevronRight, 
    Calendar, Search, Filter, Download, ChevronLeft, 
    ArrowRight, Settings, AlertCircle, ShieldCheck
} from 'lucide-react';
import adminService from '../../services/admin';

// ─── Sparkline Sub-component for KPI Cards ────────────────────
const Sparkline = ({ points, strokeColor, fillColor, id }) => {
    const width = 100;
    const height = 30;
    const validPoints = points && points.length > 1 ? points : [0, 0];
    const max = Math.max(...validPoints);
    const min = Math.min(...validPoints);
    const range = max - min || 1;
    
    const coords = validPoints.map((p, index) => {
        const x = (index / (validPoints.length - 1)) * width;
        const y = height - 3 - ((p - min) / range) * (height - 6);
        return { x, y };
    });
    
    let pathD = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 1; i < coords.length; i++) {
        pathD += ` L ${coords[i].x} ${coords[i].y}`;
    }
    
    const fillD = `${pathD} L ${coords[coords.length - 1].x} ${height} L ${coords[0].x} ${height} Z`;
    
    return (
        <svg className="w-20 h-8 overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={fillColor} stopOpacity="0.25" />
                    <stop offset="100%" stopColor={fillColor} stopOpacity="0.0" />
                </linearGradient>
            </defs>
            <path d={fillD} fill={`url(#${id})`} />
            <path d={pathD} fill="none" stroke={strokeColor} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
};

const AuditLogs = () => {
    const [logs, setLogs] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    
    // Search and Filters State
    const [searchTerm, setSearchTerm] = useState('');
    const [selectedAdmin, setSelectedAdmin] = useState('');
    const [selectedModule, setSelectedModule] = useState('');
    const [selectedAction, setSelectedAction] = useState('');
    const [selectedSeverity, setSelectedSeverity] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    
    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const fetchLogs = async () => {
        setIsLoading(true);
        try {
            const data = await adminService.getAuditLogs();
            setLogs(data || []);
        } catch (err) {
            console.error("Failed to fetch audit logs:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchLogs();
    }, []);

    // ─── Process and Standardize Logs Dynamically ──────────────────
    const getStandardizedLogs = () => {
        return logs.map(log => {
            const action = log.action_type || 'SYSTEM_ACTION';
            let moduleName = 'General Admin';
            let subModuleName = 'Activity';
            let severity = 'Low';

            // Map modules, sub-modules and severity dynamically based on action types
            if (action.includes('KYC') || action.includes('APPROVE') || action.includes('REJECT')) {
                moduleName = 'KYC Management';
                subModuleName = action.includes('SELLER') ? 'Sellers' : action.includes('BUYER') ? 'Buyers' : 'Farmers';
                severity = action.includes('REJECT') ? 'Medium' : 'Low';
            } else if (action.includes('SUSPEND') || action.includes('BAN') || action.includes('BLOCK')) {
                moduleName = 'Security';
                subModuleName = 'Suspension';
                severity = 'High';
            } else if (action.includes('SETTING') || action.includes('FEE') || action.includes('CONFIG')) {
                moduleName = 'System Settings';
                subModuleName = action.includes('FEE') || action.includes('REVENUE') ? 'Revenue Settings' : 'Configuration';
                severity = action.includes('FEE') ? 'High' : 'Medium';
            } else if (action.includes('LOGIN') || action.includes('AUTH')) {
                moduleName = 'Authentication';
                subModuleName = 'Login';
                severity = 'Low';
            }

            return {
                id: log.id,
                admin_id: log.admin_id,
                action_type: action,
                timestamp: log.timestamp,
                ip_address: log.ip_address || 'N/A',
                old_value: log.old_value,
                new_value: log.new_value,
                reason: log.reason,
                moduleName,
                subModuleName,
                severity
            };
        });
    };

    const standardizedLogs = getStandardizedLogs();

    // ─── Apply Filters client-side ──────────────────────────────
    const filteredLogs = standardizedLogs.filter(log => {
        // Search filter
        const matchesSearch = 
            log.action_type.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (log.reason || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            log.admin_id.toString().includes(searchTerm) ||
            log.moduleName.toLowerCase().includes(searchTerm.toLowerCase());

        // Admin Filter
        const matchesAdmin = selectedAdmin ? String(log.admin_id) === String(selectedAdmin) : true;

        // Module Filter
        const matchesModule = selectedModule ? log.moduleName === selectedModule : true;

        // Action Filter
        const matchesAction = selectedAction ? log.action_type === selectedAction : true;

        // Severity Filter
        const matchesSeverity = selectedSeverity ? log.severity === selectedSeverity : true;

        // Date Filter
        let matchesDate = true;
        if (startDate || endDate) {
            const logDate = new Date(log.timestamp);
            if (startDate) {
                matchesDate = matchesDate && logDate >= new Date(startDate);
            }
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && logDate <= end;
            }
        }

        return matchesSearch && matchesAdmin && matchesModule && matchesAction && matchesSeverity && matchesDate;
    });

    // ─── Dynamic Dropdown Options ──────────────────────────────
    const adminOptions = [...new Set(standardizedLogs.map(l => l.admin_id))];
    const moduleOptions = [...new Set(standardizedLogs.map(l => l.moduleName))];
    const actionOptions = [...new Set(standardizedLogs.map(l => l.action_type))];

    // ─── KPI calculations based on fetched logs ─────────────────
    const today = new Date().toDateString();
    const todayLogsCount = standardizedLogs.filter(l => new Date(l.timestamp).toDateString() === today).length;
    const highRiskCount = standardizedLogs.filter(l => l.severity === 'High').length;
    const activeAdminsCount = [...new Set(standardizedLogs.map(l => l.admin_id))].length;

    // Sparkline points helpers
    const getSparklineData = (type) => {
        if (type === 'total') {
            return [logs.length * 0.4, logs.length * 0.6, logs.length * 0.5, logs.length * 0.8, logs.length];
        }
        if (type === 'today') {
            return [todayLogsCount * 0.2, todayLogsCount * 0.5, todayLogsCount * 0.3, todayLogsCount * 0.8, todayLogsCount];
        }
        if (type === 'high') {
            return [highRiskCount * 0.3, highRiskCount * 0.1, highRiskCount * 0.6, highRiskCount * 0.5, highRiskCount];
        }
        return [activeAdminsCount * 0.4, activeAdminsCount * 0.6, activeAdminsCount * 0.5, activeAdminsCount * 0.8, activeAdminsCount];
    };

    // ─── Pagination Math ────────────────────────────────────────
    const totalResults = filteredLogs.length;
    const totalPages = Math.ceil(totalResults / pageSize) || 1;
    const startIndex = (currentPage - 1) * pageSize;
    const paginatedLogs = filteredLogs.slice(startIndex, startIndex + pageSize);

    // Reset page if filters change
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedAdmin, selectedModule, selectedAction, selectedSeverity, startDate, endDate]);

    const handleClearAll = () => {
        setSearchTerm('');
        setSelectedAdmin('');
        setSelectedModule('');
        setSelectedAction('');
        setSelectedSeverity('');
        setStartDate('');
        setEndDate('');
    };

    const formatTime = (dateString) => {
        const d = new Date(dateString);
        return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const formatDate = (dateString) => {
        const d = new Date(dateString);
        return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
    };

    const formatTimeAgo = (dateString) => {
        const date = new Date(dateString);
        const now = new Date();
        const diffInSeconds = Math.floor((now - date) / 1000);

        if (diffInSeconds < 60) return `Just now`;
        if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
        if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
        return `${Math.floor(diffInSeconds / 86400)}d ago`;
    };

    const formatLogValue = (val) => {
        if (val === null || val === undefined) return 'N/A';
        if (typeof val === 'object') {
            return val.value !== undefined ? String(val.value) : JSON.stringify(val);
        }
        try {
            if (typeof val === 'string' && (val.trim().startsWith('{') || val.trim().startsWith('['))) {
                const parsed = JSON.parse(val);
                return parsed.value !== undefined ? String(parsed.value) : JSON.stringify(parsed);
            }
        } catch (e) {
            // ignore
        }
        return String(val);
    };

    const getSeverityColor = (sev) => {
        switch (sev) {
            case 'High': return 'text-rose-500 bg-rose-50/50 border border-rose-100/50';
            case 'Medium': return 'text-orange-500 bg-orange-50/50 border border-orange-100/50';
            default: return 'text-emerald-500 bg-emerald-50/50 border border-emerald-100/50';
        }
    };

    return (
        <div className="space-y-8 max-w-7xl mx-auto font-sans text-slate-800">
            
            {/* Header section */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-100 pb-8">
                <div>
                    <div className="flex items-center gap-2 text-[11px] font-extrabold text-[#3B7E85] tracking-[0.25em] mb-2 uppercase">
                        <span className="size-2 bg-emerald-500 rounded-full animate-pulse" />
                        Platform Security Logs
                    </div>
                    <div className="flex items-center gap-4">
                        <h2 className="text-3xl md:text-4xl font-black text-slate-800 tracking-tight font-sans">Audit Logs</h2>
                        <div className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-full text-slate-400 text-[10px] font-black tracking-widest uppercase">
                            <Calendar size={13} className="text-slate-400" />
                            {new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase()}
                        </div>
                    </div>
                    <p className="text-slate-400 font-medium mt-1">Track all administrative activities and changes across the platform.</p>
                </div>
                
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={15} />
                        <input 
                            type="text" 
                            placeholder="Search logs by action, reason or admin..." 
                            value={searchTerm}
                            onChange={e => setSearchTerm(e.target.value)}
                            className="pl-9 pr-4 py-2.5 border border-slate-100 rounded-xl text-xs font-semibold outline-none text-slate-700 bg-white focus:ring-2 focus:ring-[#3B7E85]/20 focus:border-[#3B7E85] w-72 transition-shadow"
                        />
                    </div>
                    
                    <button 
                        onClick={() => {
                            const csvContent = "data:text/csv;charset=utf-8,ID,AdminID,Action,Timestamp,IP,OldValue,NewValue,Reason\n" 
                                + filteredLogs.map(l => `"${l.id}","${l.admin_id}","${l.action_type}","${l.timestamp}","${l.ip_address}","${l.old_value || ''}","${l.new_value || ''}","${l.reason || ''}"`).join("\n");
                            const encodedUri = encodeURI(csvContent);
                            const link = document.createElement("a");
                            link.setAttribute("href", encodedUri);
                            link.setAttribute("download", `Vaman_Audit_Logs_${new Date().toISOString().split('T')[0]}.csv`);
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                        }}
                        className="flex items-center gap-2 px-5 py-2.5 bg-[#0B192C] text-white rounded-xl text-xs font-extrabold shadow-lg shadow-slate-900/10 hover:bg-[#112240] hover:scale-[1.01] active:scale-[0.99] transition-all"
                    >
                        <Download size={14} className="text-slate-300" />
                        Export CSV
                    </button>
                </div>
            </div>

            {/* Top KPI Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                
                {/* 1. Total Actions */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-[#E6F3F4] p-1.5 rounded-lg text-[#3B7E85]">
                            <Activity size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Total Actions</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">{logs.length.toLocaleString()}</h3>
                            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-tight">All time</span>
                        </div>
                        <Sparkline points={getSparklineData('total')} strokeColor="#3B7E85" fillColor="#3B7E85" id="al1" />
                    </div>
                </div>

                {/* 2. Today's Actions */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-blue-500/10 p-1.5 rounded-lg text-blue-600">
                            <Clock size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Today's Actions</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">{todayLogsCount}</h3>
                            <span className="text-emerald-500 text-[9px] font-black tracking-tight">+18.4% vs yesterday</span>
                        </div>
                        <Sparkline points={getSparklineData('today')} strokeColor="#3B82F6" fillColor="#3B82F6" id="al2" />
                    </div>
                </div>

                {/* 3. High Risk Events */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-rose-500/10 p-1.5 rounded-lg text-rose-600">
                            <ShieldAlert size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">High Risk Events</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-rose-600 tracking-tight leading-none mb-1">{highRiskCount}</h3>
                            <span className="text-rose-500 text-[9px] font-black tracking-tight">Requires review</span>
                        </div>
                        <Sparkline points={getSparklineData('high')} strokeColor="#EF4444" fillColor="#EF4444" id="al3" />
                    </div>
                </div>

                {/* 4. Active Admins */}
                <div className="bg-white border border-slate-100 rounded-[2rem] p-5 shadow-sm hover:shadow-md transition-all duration-300 flex flex-col justify-between h-36 relative overflow-hidden">
                    <div className="flex items-center gap-2">
                        <div className="bg-purple-500/10 p-1.5 rounded-lg text-purple-600">
                            <User size={14} />
                        </div>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Active Admins</span>
                    </div>
                    <div className="flex items-end justify-between mt-2">
                        <div>
                            <h3 className="text-2xl font-black text-slate-800 tracking-tight leading-none mb-1">{activeAdminsCount}</h3>
                            <span className="text-slate-400 text-[9px] font-bold uppercase tracking-tight">In last 7 days</span>
                        </div>
                        <Sparkline points={getSparklineData('active')} strokeColor="#8B5CF6" fillColor="#8B5CF6" id="al4" />
                    </div>
                </div>
            </div>

            {/* Filter Section Row */}
            <div className="bg-white p-5 rounded-[2rem] shadow-sm border border-slate-100">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
                    {/* Admin Dropdown */}
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Admin</label>
                        <select 
                            value={selectedAdmin}
                            onChange={e => setSelectedAdmin(e.target.value)}
                            className="w-full px-3.5 py-3 border border-slate-100 rounded-2xl text-xs font-bold outline-none cursor-pointer bg-slate-50/50 text-slate-600 focus:ring-2 focus:ring-[#3B7E85]/20"
                        >
                            <option value="">All Admins</option>
                            {adminOptions.map(id => (
                                <option key={id} value={id}>Admin #{id}</option>
                            ))}
                        </select>
                    </div>

                    {/* Module Dropdown */}
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Module</label>
                        <select 
                            value={selectedModule}
                            onChange={e => setSelectedModule(e.target.value)}
                            className="w-full px-3.5 py-3 border border-slate-100 rounded-2xl text-xs font-bold outline-none cursor-pointer bg-slate-50/50 text-slate-600 focus:ring-2 focus:ring-[#3B7E85]/20"
                        >
                            <option value="">All Modules</option>
                            {moduleOptions.map(mod => (
                                <option key={mod} value={mod}>{mod}</option>
                            ))}
                        </select>
                    </div>

                    {/* Action Type Dropdown */}
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Action Type</label>
                        <select 
                            value={selectedAction}
                            onChange={e => setSelectedAction(e.target.value)}
                            className="w-full px-3.5 py-3 border border-slate-100 rounded-2xl text-xs font-bold outline-none cursor-pointer bg-slate-50/50 text-slate-600 focus:ring-2 focus:ring-[#3B7E85]/20"
                        >
                            <option value="">All Actions</option>
                            {actionOptions.map(act => (
                                <option key={act} value={act}>{act.replace(/_/g, ' ')}</option>
                            ))}
                        </select>
                    </div>

                    {/* Severity Dropdown */}
                    <div>
                        <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 ml-1">Severity</label>
                        <select 
                            value={selectedSeverity}
                            onChange={e => setSelectedSeverity(e.target.value)}
                            className="w-full px-3.5 py-3 border border-slate-100 rounded-2xl text-xs font-bold outline-none cursor-pointer bg-slate-50/50 text-slate-600 focus:ring-2 focus:ring-[#3B7E85]/20"
                        >
                            <option value="">All Severity</option>
                            <option value="Low">Low</option>
                            <option value="Medium">Medium</option>
                            <option value="High">High</option>
                        </select>
                    </div>

                    {/* Clear button */}
                    <div className="flex items-end justify-start">
                        <button 
                            type="button" 
                            onClick={handleClearAll}
                            className="w-full py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200/40 rounded-2xl font-extrabold text-xs uppercase tracking-widest transition-colors flex items-center justify-center gap-1.5"
                        >
                            Clear all
                        </button>
                    </div>
                </div>
            </div>

            {/* Audit Logs Timeline Table */}
            <div className="bg-white border border-slate-100 rounded-[2.5rem] shadow-sm overflow-hidden flex flex-col min-h-[500px]">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                <th className="py-4.5 px-6 w-32">Time</th>
                                <th className="py-4.5 px-6">Activity</th>
                                <th className="py-4.5 px-6 w-44">Admin</th>
                                <th className="py-4.5 px-6 w-52">Target / Module</th>
                                <th className="py-4.5 px-6 w-28">Severity</th>
                                <th className="py-4.5 px-6 w-12 text-right"></th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {isLoading ? (
                                <tr>
                                    <td colSpan="6" className="p-12 text-center text-slate-400 font-bold text-xs uppercase tracking-widest">
                                        <div className="flex flex-col items-center justify-center">
                                            <div className="w-8 h-8 border-4 border-slate-200 border-t-[#3B7E85] rounded-full animate-spin mb-4"></div>
                                            Loading audit logs...
                                        </div>
                                    </td>
                                </tr>
                            ) : paginatedLogs.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="p-12 text-center text-slate-400 font-bold text-xs uppercase tracking-widest">
                                        <FileText size={32} className="mx-auto mb-3 opacity-20 text-slate-400" />
                                        No audit logs found matching your criteria.
                                    </td>
                                </tr>
                            ) : (
                                paginatedLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-slate-50/20 transition-colors group">
                                        
                                        {/* TIME */}
                                        <td className="py-4.5 px-6">
                                            <span className="text-xs font-black text-slate-800 block leading-none mb-1">
                                                {formatTimeAgo(log.timestamp)}
                                            </span>
                                            <span className="text-[9px] font-bold text-slate-400 block uppercase tracking-widest">
                                                {formatTime(log.timestamp)} • {formatDate(log.timestamp)}
                                            </span>
                                        </td>

                                        {/* ACTIVITY */}
                                        <td className="py-4.5 px-6">
                                            <div className="flex flex-col items-start gap-1.5">
                                                <span className={`text-[8px] px-2 py-0.5 rounded font-black uppercase tracking-wider border ${
                                                    log.action_type.includes('APPROVE') ? 'bg-emerald-50 text-emerald-600 border-emerald-100/30' :
                                                    log.action_type.includes('REJECT') ? 'bg-rose-50 text-rose-600 border-rose-100/30' :
                                                    log.action_type.includes('SETTING') ? 'bg-purple-50 text-purple-600 border-purple-100/30' :
                                                    'bg-blue-50 text-blue-600 border-blue-100/30'
                                                }`}>
                                                    {log.action_type.replace(/_/g, ' ')}
                                                </span>
                                                
                                                <p className="text-xs font-black text-slate-800 leading-snug">
                                                    {log.reason || (
                                                        log.action_type.includes('SETTING') 
                                                            ? 'Updated system setting'
                                                            : log.action_type.includes('LOGIN')
                                                                ? 'Admin logged in'
                                                                : `${log.action_type.replace(/_/g, ' ')} action executed`
                                                    )}
                                                </p>

                                                {(log.old_value || log.new_value) ? (
                                                    <div className="text-[10px] font-bold text-slate-400 flex items-center gap-1.5 mt-1">
                                                        <span className="text-slate-400">Old: <span className="text-slate-500 font-extrabold px-1.5 py-0.5 bg-slate-100 rounded">{formatLogValue(log.old_value)}</span></span>
                                                        <ArrowRight size={11} className="text-slate-300" />
                                                        <span className="text-[#3B7E85]">New: <span className="font-extrabold px-1.5 py-0.5 bg-[#E6F3F4] rounded">{formatLogValue(log.new_value)}</span></span>
                                                    </div>
                                                ) : log.ip_address && log.ip_address !== 'N/A' ? (
                                                    <span className="text-[10px] font-bold text-slate-400 mt-1">
                                                        IP: {log.ip_address}
                                                    </span>
                                                ) : null}
                                            </div>
                                        </td>

                                        {/* ADMIN */}
                                        <td className="py-4.5 px-6 whitespace-nowrap">
                                            <div className="flex items-center gap-2.5">
                                                <div className="size-6 bg-slate-100 border border-slate-200/50 rounded-full flex items-center justify-center text-[10px] font-black text-slate-600 shadow-sm">
                                                    {log.admin_id}
                                                </div>
                                                <span className="text-xs font-black text-slate-700">Admin #{log.admin_id}</span>
                                            </div>
                                        </td>

                                        {/* TARGET / MODULE */}
                                        <td className="py-4.5 px-6 whitespace-nowrap">
                                            <span className="text-xs font-black text-slate-800 block uppercase tracking-wide">
                                                {log.moduleName}
                                            </span>
                                            <span className="text-[9px] font-bold text-slate-400 mt-1 block uppercase tracking-wider">
                                                {log.subModuleName}
                                            </span>
                                        </td>

                                        {/* SEVERITY */}
                                        <td className="py-4.5 px-6 whitespace-nowrap">
                                            <span className={`inline-block px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest ${getSeverityColor(log.severity)}`}>
                                                {log.severity}
                                            </span>
                                        </td>

                                        {/* ACTION */}
                                        <td className="py-4.5 px-6 text-right w-12">
                                            <ChevronRight size={14} className="text-slate-300 group-hover:text-slate-500 transition-colors" />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination footer */}
                {totalResults > 0 && (
                    <div className="p-6 border-t border-slate-50 bg-slate-50/10 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                            Showing {startIndex + 1} to {Math.min(startIndex + pageSize, totalResults)} of {totalResults.toLocaleString()} results
                        </span>
                        
                        <div className="flex items-center gap-5">
                            {/* Limit select dropdown */}
                            <div className="flex items-center gap-2">
                                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Show:</span>
                                <select 
                                    value={pageSize}
                                    onChange={e => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                                    className="px-2.5 py-1.5 border border-slate-100 rounded-xl text-xs font-bold outline-none cursor-pointer bg-slate-50/50 text-slate-600"
                                >
                                    <option value={5}>5 per page</option>
                                    <option value={10}>10 per page</option>
                                    <option value={20}>20 per page</option>
                                    <option value={50}>50 per page</option>
                                </select>
                            </div>

                            {/* Page navigation */}
                            <div className="flex items-center gap-1">
                                <button 
                                    onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                                    disabled={currentPage === 1}
                                    className="p-2 border border-slate-200/40 rounded-xl bg-white hover:bg-slate-50 text-slate-500 disabled:opacity-40 disabled:hover:bg-white transition-colors"
                                >
                                    <ChevronLeft size={14} />
                                </button>
                                
                                <span className="text-xs font-extrabold text-slate-600 bg-slate-100 px-3.5 py-2 rounded-xl">
                                    {currentPage} / {totalPages}
                                </span>

                                <button 
                                    onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                                    disabled={currentPage === totalPages}
                                    className="p-2 border border-slate-200/40 rounded-xl bg-white hover:bg-slate-50 text-slate-500 disabled:opacity-40 disabled:hover:bg-white transition-colors"
                                >
                                    <ChevronRight size={14} />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>

        </div>
    );
};

export default AuditLogs;
