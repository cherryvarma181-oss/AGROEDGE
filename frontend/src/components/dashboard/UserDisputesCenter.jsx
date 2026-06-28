import React, { useState, useEffect, useMemo } from 'react';
import {
    Scale, RefreshCw, FileText, Search,
    ChevronRight
} from 'lucide-react';
import disputeService from '../../services/dispute';
import UserDisputeDetailModal from './UserDisputeDetailModal';
import { useAuth } from '../../context/AuthContext';

/* ─── Status config ──────────────────────────────────────────────── */
const STATUS_CFG = {
    OPEN:                      { dot: 'bg-orange-400', label: 'OPEN',                     text: 'text-orange-600' },
    COUNTER_EVIDENCE_PENDING:  { dot: 'bg-amber-400',  label: 'EVIDENCE PENDING',          text: 'text-amber-600'  },
    UNDER_REVIEW:              { dot: 'bg-purple-400',  label: 'UNDER REVIEW',             text: 'text-purple-600' },
    APPEAL:                    { dot: 'bg-orange-500',  label: 'APPEAL',                   text: 'text-orange-700' },
    RESOLVED_REFUNDED:         { dot: 'bg-green-500',   label: 'RESOLVED REFUNDED',        text: 'text-green-700'  },
    RESOLVED_REJECTED:         { dot: 'bg-slate-400',   label: 'RESOLVED REJECTED',        text: 'text-slate-600'  },
    RESOLVED_PARTIAL:          { dot: 'bg-green-500',   label: 'RESOLVED PARTIAL',         text: 'text-green-700'  },
    ESCALATED:                 { dot: 'bg-red-500',     label: 'ESCALATED',                text: 'text-red-600'    },
};

/* ─── Severity config ────────────────────────────────────────────── */
const SEV_CFG = {
    HIGH:   'text-red-600',
    MEDIUM: 'text-purple-600',
    LOW:    'text-slate-500',
};

/* ─── Role colour helper ─────────────────────────────────────────── */
const getRoleColor = (role) => {
    if (role === 'buyer')       return { primary: '#0369A1', bg: '#e0f2fe', border: '#bae6fd', ringClass: 'focus:ring-[#0369A1]/30 focus:border-[#0369A1]/50', tabBar: 'bg-[#0369A1]', iconBg: 'bg-[#0369A1]/10 text-[#0369A1]', spinnerBorder: 'border-t-[#0369A1]', hoverText: 'hover:text-[#0369A1] group-hover:text-[#0369A1]' };
    if (role === 'seller')      return { primary: '#153F86', bg: '#eef3fc', border: '#b3c8ee', ringClass: 'focus:ring-[#153F86]/30 focus:border-[#153F86]/50', tabBar: 'bg-[#153F86]', iconBg: 'bg-[#153F86]/10 text-[#153F86]', spinnerBorder: 'border-t-[#153F86]', hoverText: 'hover:text-[#153F86] group-hover:text-[#153F86]' };
    if (role === 'transporter') return { primary: '#E05C1A', bg: '#FFF1EE', border: '#F5C6B0', ringClass: 'focus:ring-[#E05C1A]/30 focus:border-[#E05C1A]/50', tabBar: 'bg-[#E05C1A]', iconBg: 'bg-[#E05C1A]/10 text-[#E05C1A]', spinnerBorder: 'border-t-[#E05C1A]', hoverText: 'hover:text-[#E05C1A] group-hover:text-[#E05C1A]' };
    /* farmer */
    return { primary: '#2E760D', bg: '#EFF8E0', border: '#D9E8B8', ringClass: 'focus:ring-[#2E760D]/30 focus:border-[#2E760D]/50', tabBar: 'bg-[#2E760D]', iconBg: 'bg-[#2E760D]/10 text-[#2E760D]', spinnerBorder: 'border-t-[#2E760D]', hoverText: 'hover:text-[#2E760D] group-hover:text-[#2E760D]' };
};

const UserDisputesCenter = ({ role }) => {
    const { user } = useAuth();
    const [disputes, setDisputes]               = useState([]);
    const [isLoading, setIsLoading]             = useState(true);
    const [selectedDisputeId, setSelectedDisputeId] = useState(null);
    const [activeTab, setActiveTab]             = useState('all');
    const [search, setSearch]                   = useState('');

    const clr = getRoleColor(role);

    /* ── data fetch (unchanged) ── */
    const fetchData = async () => {
        try {
            setIsLoading(true);
            const data = await disputeService.getMyDisputes();
            setDisputes(data.disputes || []);
        } catch (err) {
            console.error('Failed to fetch disputes:', err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => { fetchData(); }, []);

    /* ── derived counts ── */
    const activeCount   = useMemo(() => disputes.filter(d => d.status === 'OPEN' || d.status === 'COUNTER_EVIDENCE_PENDING' || d.status === 'UNDER_REVIEW' || d.status === 'APPEAL' || d.status === 'ESCALATED').length, [disputes]);
    const resolvedCount = useMemo(() => disputes.filter(d => d.status?.startsWith('RESOLVED')).length, [disputes]);

    /* ── filtered list ── */
    const visible = useMemo(() => {
        let list = disputes;
        if (activeTab === 'active')   list = list.filter(d => !d.status?.startsWith('RESOLVED'));
        if (activeTab === 'resolved') list = list.filter(d =>  d.status?.startsWith('RESOLVED'));
        if (search.trim()) {
            const q = search.toLowerCase();
            list = list.filter(d =>
                d.id?.toLowerCase().includes(q) ||
                d.order_id?.toLowerCase().includes(q) ||
                d.issue_type?.toLowerCase().includes(q)
            );
        }
        return list;
    }, [disputes, activeTab, search]);

    const tabs = [
        { id: 'all',      label: 'All Disputes',  count: disputes.length },
        { id: 'active',   label: 'Active',         count: activeCount     },
        { id: 'resolved', label: 'Resolved',       count: resolvedCount   },
    ];

    return (
        <div className="space-y-4">
            {/* ── Page Header ───────────────────────────────────────── */}
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-1">
                <div className="flex items-start gap-3">
                    {/* Scales icon badge */}
                    <div className={`mt-1 p-2 rounded-lg ${clr.iconBg}`}>
                        <Scale size={22} />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black text-slate-900 leading-tight">Disputes &amp; Claims</h1>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">
                            Manage disputes raised by or against your account across the marketplace.
                        </p>
                    </div>
                </div>
            </div>

            {/* ── Main Card ─────────────────────────────────────────── */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">

                {/* Controls row */}
                <div className="px-5 pt-5 pb-0 flex flex-col sm:flex-row sm:items-center gap-3">
                    {/* Search */}
                    <div className="relative flex-1 max-w-xs">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            placeholder="Search Case ID or Role..."
                            className={`w-full pl-8 pr-4 py-2 text-xs font-medium bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 ${clr.ringClass} transition-all`}
                        />
                    </div>

                    {/* Refresh */}
                    <button
                        onClick={fetchData}
                        className="ml-auto p-2 border border-slate-200 rounded-lg hover:bg-slate-50 text-slate-500 transition-colors"
                        title="Refresh"
                    >
                        <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
                    </button>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-0 px-5 mt-4 border-b border-slate-200">
                    {tabs.map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`relative pb-3 mr-6 text-xs font-bold transition-colors whitespace-nowrap ${
                                activeTab === tab.id
                                    ? 'text-slate-900'
                                    : 'text-slate-500 hover:text-slate-700'
                            }`}
                        >
                            {tab.label}
                            {tab.count > 0 && (
                                <span className={`ml-1.5 text-[10px] font-black ${activeTab === tab.id ? 'text-slate-700' : 'text-slate-400'}`}>
                                    ({tab.count})
                                </span>
                            )}
                            {activeTab === tab.id && (
                                <span className={`absolute bottom-0 left-0 right-0 h-0.5 rounded-full ${clr.tabBar}`} />
                            )}
                        </button>
                    ))}
                </div>

                {/* Content Area */}
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-slate-100 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                <th className="px-5 py-3">Case ID</th>
                                <th className="px-5 py-3">Role</th>
                                <th className="px-5 py-3">Issue Type</th>
                                <th className="px-5 py-3">Status</th>
                                <th className="px-5 py-3 text-right">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr>
                                    <td colSpan="5" className="py-16 text-center text-slate-400">
                                        <div className="flex flex-col items-center gap-3">
                                            <div className={`w-7 h-7 border-4 border-slate-200 rounded-full animate-spin ${clr.spinnerBorder}`} />
                                            <span className="text-xs font-medium">Loading disputes…</span>
                                        </div>
                                    </td>
                                </tr>
                            ) : visible.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="py-16 text-center text-slate-400">
                                        <FileText size={30} className="mx-auto mb-3 opacity-20" />
                                        <p className="text-xs font-semibold">No disputes found.</p>
                                    </td>
                                </tr>
                            ) : (
                                visible.map((dispute, idx) => {
                                    const isClaimant = dispute.raised_by_id === user?.id;
                                    const status = STATUS_CFG[dispute.status] || { dot: 'bg-slate-300', label: dispute.status?.replace(/_/g,' ') || '—', text: 'text-slate-600' };
                                    const sevColor = SEV_CFG[dispute.severity] || 'text-slate-500';

                                    return (
                                        <tr
                                            key={dispute.id}
                                            className={`border-b border-slate-100 hover:bg-slate-50/70 transition-colors group ${idx % 2 === 0 ? '' : ''}`}
                                        >
                                            {/* Case ID */}
                                            <td className="px-5 py-4">
                                                <p className="font-mono text-[13px] font-black text-slate-900 leading-tight">
                                                    #{dispute.id.substring(0, 8).toUpperCase()}
                                                </p>
                                                <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-widest mt-0.5">
                                                    Order: {dispute.order_id?.substring(0, 8) || 'N/A'}
                                                </p>
                                            </td>

                                            {/* Role badge */}
                                            <td className="px-5 py-4">
                                                {isClaimant ? (
                                                    <span className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-slate-800 text-white">
                                                        Complainant
                                                    </span>
                                                ) : (
                                                    <span
                                                        className="inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border"
                                                        style={{ backgroundColor: clr.bg, color: clr.primary, borderColor: clr.border }}
                                                    >
                                                        Target (Against You)
                                                    </span>
                                                )}
                                            </td>

                                            {/* Issue Type + Severity */}
                                            <td className="px-5 py-4">
                                                <p className="text-[13px] font-black text-slate-900 leading-tight">
                                                    {dispute.issue_type?.replace(/_/g, ' ')}
                                                </p>
                                                <p className={`text-[10px] font-bold uppercase tracking-wider mt-0.5 ${sevColor}`}>
                                                    {dispute.severity} SEVERITY
                                                </p>
                                            </td>

                                            {/* Status with dot */}
                                            <td className="px-5 py-4">
                                                <div className="flex items-center gap-2">
                                                    <span className={`inline-block w-2 h-2 rounded-full shrink-0 ${status.dot}`} />
                                                    <span className={`text-[11px] font-black uppercase tracking-wide ${status.text}`}>
                                                        {status.label}
                                                    </span>
                                                </div>
                                            </td>

                                            {/* View Details */}
                                            <td className="px-5 py-4 text-right">
                                                <button
                                                    onClick={() => setSelectedDisputeId(dispute.id)}
                                                    className={`inline-flex items-center gap-1 text-[11px] font-black text-slate-500 transition-colors ${clr.hoverText}`}
                                                >
                                                    View Details
                                                    <ChevronRight size={13} />
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* ── Detail Modal (logic unchanged) ─────────────────────── */}
            {selectedDisputeId && (
                <UserDisputeDetailModal
                    disputeId={selectedDisputeId}
                    onClose={() => {
                        setSelectedDisputeId(null);
                        fetchData();
                    }}
                />
            )}
        </div>
    );
};

export default UserDisputesCenter;
