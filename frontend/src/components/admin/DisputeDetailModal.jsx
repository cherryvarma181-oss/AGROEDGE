import React, { useState, useEffect, useRef } from 'react';
import { 
    X, AlertTriangle, Clock, CheckCircle2, XCircle, 
    MessageSquare, Send, FileText, Image as ImageIcon, 
    Video, Download, User, Shield, ChevronRight, AlertCircle, RefreshCw
} from 'lucide-react';
import disputeService from '../../services/dispute';
import { useAuth } from '../../context/AuthContext';

const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    // Format the URL since media files are served from the backend root
    const baseUrl = (import.meta.env.VITE_API_URL || '').replace('/api/v1', '');
    return `${baseUrl}${url}`;
};

const DisputeDetailModal = ({ disputeId, onClose, onResolve }) => {
    const { user } = useAuth();
    const [dispute, setDispute] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    
    // Action Panel State
    const [isResolving, setIsResolving] = useState(false);
    const [resolutionAction, setResolutionAction] = useState(null); // 'FULL_REFUND', 'PARTIAL_REFUND', 'REJECTED', 'ESCALATE'
    const [adminNotes, setAdminNotes] = useState('');
    const [partialAmount, setPartialAmount] = useState('');
    const [penaltyAmount, setPenaltyAmount] = useState('');
    
    // Chat State
    const [newMessage, setNewMessage] = useState('');
    const [isSendingMessage, setIsSendingMessage] = useState(false);
    const messagesEndRef = useRef(null);

    const fetchDispute = async () => {
        try {
            setIsLoading(true);
            const data = await disputeService.adminGetDispute(disputeId);
            setDispute(data);
        } catch (err) {
            setError(err.response?.data?.detail || 'Failed to load dispute details');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDispute();
    }, [disputeId]);

    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
        }
    }, [dispute?.messages]);

    const handleSendMessage = async (e) => {
        e.preventDefault();
        if (!newMessage.trim()) return;
        
        try {
            setIsSendingMessage(true);
            await disputeService.adminSendMessage(disputeId, newMessage.trim());
            setNewMessage('');
            await fetchDispute(); // Refresh to get new messages
        } catch (err) {
            console.error("Failed to send message", err);
            alert("Failed to send message. Please try again.");
        } finally {
            setIsSendingMessage(false);
        }
    };

    const handleExecuteJudgment = async () => {
        if (!adminNotes.trim()) {
            alert("Admin reasoning (notes) is mandatory before executing a judgment.");
            return;
        }

        try {
            setIsResolving(true);
            if (resolutionAction === 'ESCALATE') {
                await disputeService.adminEscalate(disputeId, adminNotes);
            } else {
                await disputeService.adminResolve(disputeId, {
                    resolution: resolutionAction,
                    admin_notes: adminNotes,
                    refund_amount: resolutionAction === 'PARTIAL_REFUND' ? parseFloat(partialAmount) : null,
                    penalty_amount: resolutionAction === 'FULL_REFUND' && penaltyAmount ? parseFloat(penaltyAmount) : 0
                });
            }
            onResolve(); // Callback to parent to refresh list and close
        } catch (err) {
            alert(err.response?.data?.detail || "Failed to execute judgment");
        } finally {
            setIsResolving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center">
                <div className="bg-white rounded-2xl p-8 flex flex-col items-center">
                    <div className="w-10 h-10 border-4 border-slate-200 border-t-black rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-600 font-medium">Loading Case Dossier...</p>
                </div>
            </div>
        );
    }

    if (error || !dispute) {
        return (
            <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center">
                <div className="bg-white rounded-2xl p-8 max-w-md w-full">
                    <div className="flex items-center gap-3 text-red-600 mb-4">
                        <AlertCircle size={24} />
                        <h3 className="text-lg font-semibold">Error Loading Case</h3>
                    </div>
                    <p className="text-slate-600 mb-6">{error}</p>
                    <button onClick={onClose} className="w-full py-2 bg-slate-900 text-white rounded-lg font-medium">
                        Close
                    </button>
                </div>
            </div>
        );
    }

    const claimantEvidence = dispute.evidence?.filter(e => e.role === 'CLAIMANT') || [];
    const targetEvidence = dispute.evidence?.filter(e => e.role === 'TARGET') || [];
    
    const statusColors = {
        OPEN: 'bg-blue-100 text-blue-700 border-blue-200',
        COUNTER_EVIDENCE_PENDING: 'bg-amber-100 text-amber-700 border-amber-200',
        UNDER_REVIEW: 'bg-purple-100 text-purple-700 border-purple-200',
        APPEAL: 'bg-orange-100 text-orange-700 border-orange-200',
        RESOLVED_REFUNDED: 'bg-emerald-100 text-emerald-700 border-emerald-200',
        RESOLVED_REJECTED: 'bg-slate-100 text-slate-700 border-slate-200',
        RESOLVED_PARTIAL: 'bg-teal-100 text-teal-700 border-teal-200',
        ESCALATED: 'bg-rose-100 text-rose-700 border-rose-200',
    };

    const isResolved = dispute.status.startsWith('RESOLVED');

    return (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-slate-50 w-full max-w-6xl h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                
                {/* Header */}
                <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between shrink-0">
                    <div className="flex items-center gap-4">
                        <div>
                            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <Shield className="text-indigo-600" size={24} />
                                Case #{dispute.id.substring(0, 8).toUpperCase()}
                            </h2>
                            <p className="text-sm text-slate-500 font-medium">Order: {dispute.order_id}</p>
                        </div>
                        <div className="h-8 w-px bg-slate-200 mx-2"></div>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wider ${
                            dispute.severity === 'HIGH' ? 'bg-red-100 text-red-700 border-red-200' : 
                            dispute.severity === 'MEDIUM' ? 'bg-orange-100 text-orange-700 border-orange-200' : 
                            'bg-green-100 text-green-700 border-green-200'
                        }`}>
                            {dispute.severity} SEVERITY
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wider ${statusColors[dispute.status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                            {dispute.status.replace(/_/g, ' ')}
                        </span>
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-800 text-white uppercase tracking-wider">
                            TIER {dispute.tier}
                        </span>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-500">
                        <X size={24} />
                    </button>
                </div>

                {/* Main Content Grid */}
                <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                    
                    {/* Left Column: Details & Evidence (Scrollable) */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                        
                        {/* Case Summary Card */}
                        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                                <FileText size={16} className="text-slate-500" /> Case Overview
                            </h3>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <p className="text-xs text-slate-500 font-medium mb-1">Issue Type</p>
                                    <p className="text-sm font-semibold text-slate-900">{dispute.issue_type.replace(/_/g, ' ')}</p>
                                </div>
                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <p className="text-xs text-slate-500 font-medium mb-1">Disputed Amount</p>
                                    <p className="text-sm font-semibold text-rose-600">₹{dispute.locked_amount?.toLocaleString() || '0'}</p>
                                </div>
                                {isResolved && dispute.refund_amount !== null && (
                                    <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-100">
                                        <p className="text-xs text-emerald-700 font-bold mb-1 uppercase tracking-wider">Refunded Amount</p>
                                        <p className="text-sm font-black text-emerald-700">₹{parseFloat(dispute.refund_amount).toLocaleString()}</p>
                                    </div>
                                )}
                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <p className="text-xs text-slate-500 font-medium mb-1">Claimant (Raised By)</p>
                                    <div className="flex flex-col">
                                        <p className="text-sm font-semibold text-indigo-600 flex items-center gap-1">
                                            <User size={14} /> {dispute.raised_by?.full_name || dispute.raised_by?.username || 'Unknown'}
                                        </p>
                                        {dispute.raised_by?.roles && dispute.raised_by.roles.length > 0 && (
                                            <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wide mt-0.5 ml-5">
                                                {dispute.raised_by.roles[0]}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <p className="text-xs text-slate-500 font-medium mb-1">Target (Against)</p>
                                    <div className="flex flex-col">
                                        <p className="text-sm font-semibold text-orange-600 flex items-center gap-1">
                                            <User size={14} /> {dispute.against_user?.full_name || dispute.against_user?.username || 'Unknown'}
                                        </p>
                                        {dispute.against_user?.roles && dispute.against_user.roles.length > 0 && (
                                            <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wide mt-0.5 ml-5">
                                                {dispute.against_user.roles[0]}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                            
                            {dispute.claimant_summary && (
                                <div className="p-4 bg-indigo-50/50 rounded-lg border border-indigo-100">
                                    <p className="text-xs font-bold text-indigo-900 mb-2 uppercase tracking-wider">Claimant's Statement:</p>
                                    <p className="text-sm text-slate-700">"{dispute.claimant_summary}"</p>
                                </div>
                            )}

                            {dispute.admin_notes && isResolved && (
                                <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-100 mt-4">
                                    <p className="text-xs font-bold text-emerald-900 mb-2 uppercase tracking-wider">Admin Final Judgment Reason:</p>
                                    <p className="text-sm text-slate-800">{dispute.admin_notes}</p>
                                </div>
                            )}
                        </div>

                        {/* Evidence Gallery: Side by Side */}
                        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                                <ImageIcon size={16} className="text-slate-500" /> Evidence Gallery
                            </h3>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                {/* Claimant Evidence */}
                                <div className="space-y-3">
                                    <h4 className="text-xs font-bold text-indigo-700 uppercase tracking-wider bg-indigo-50 px-3 py-2 rounded-md border border-indigo-100">Claimant Evidence</h4>
                                    {claimantEvidence.length === 0 ? (
                                        <div className="text-center p-6 bg-slate-50 border border-slate-200 border-dashed rounded-lg">
                                            <p className="text-sm text-slate-500">No evidence provided.</p>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-3">
                                            {claimantEvidence.map(ev => (
                                                <a key={ev.id} href={getMediaUrl(ev.file_url)} target="_blank" rel="noopener noreferrer" 
                                                   className="block group relative aspect-square bg-slate-100 rounded-lg overflow-hidden border border-slate-200 hover:border-indigo-400 transition-colors">
                                                    {ev.file_type === 'IMAGE' ? (
                                                        <img src={getMediaUrl(ev.file_url)} alt="Evidence" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                                    ) : (
                                                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 group-hover:text-indigo-500 transition-colors">
                                                            {ev.file_type === 'VIDEO' ? <Video size={32} /> : <FileText size={32} />}
                                                            <span className="text-xs mt-2 font-medium">{ev.file_type}</span>
                                                        </div>
                                                    )}
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                        <Download className="text-white" size={24} />
                                                    </div>
                                                </a>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                {/* Target Evidence */}
                                <div className="space-y-3">
                                    <h4 className="text-xs font-bold text-orange-700 uppercase tracking-wider bg-orange-50 px-3 py-2 rounded-md border border-orange-100">Target Evidence</h4>
                                    {targetEvidence.length === 0 ? (
                                        <div className="text-center p-6 bg-slate-50 border border-slate-200 border-dashed rounded-lg">
                                            {dispute.status === 'COUNTER_EVIDENCE_PENDING' || dispute.status === 'OPEN' ? (
                                                <div className="flex flex-col items-center gap-2">
                                                    <Clock size={20} className="text-orange-500" />
                                                    <p className="text-sm text-orange-700 font-medium">Awaiting response from target.</p>
                                                </div>
                                            ) : (
                                                <p className="text-sm text-slate-500">No counter-evidence provided.</p>
                                            )}
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-2 gap-3">
                                            {targetEvidence.map(ev => (
                                                <a key={ev.id} href={getMediaUrl(ev.file_url)} target="_blank" rel="noopener noreferrer" 
                                                   className="block group relative aspect-square bg-slate-100 rounded-lg overflow-hidden border border-slate-200 hover:border-orange-400 transition-colors">
                                                    {ev.file_type === 'IMAGE' ? (
                                                        <img src={getMediaUrl(ev.file_url)} alt="Evidence" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                                    ) : (
                                                        <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 group-hover:text-orange-500 transition-colors">
                                                            {ev.file_type === 'VIDEO' ? <Video size={32} /> : <FileText size={32} />}
                                                            <span className="text-xs mt-2 font-medium">{ev.file_type}</span>
                                                        </div>
                                                    )}
                                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                        <Download className="text-white" size={24} />
                                                    </div>
                                                </a>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Audit Log (Timeline) */}
                        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                                <Clock size={16} className="text-slate-500" /> Immutable Audit Log
                            </h3>
                            <div className="space-y-4 pl-2">
                                {dispute.audit_logs?.map((log, idx) => (
                                    <div key={log.id} className="relative pl-6 border-l-2 border-slate-200 pb-2 last:border-0 last:pb-0">
                                        <div className="absolute -left-[5px] top-1 w-2 h-2 rounded-full bg-slate-400"></div>
                                        <p className="text-xs text-slate-500 mb-1">{new Date(log.created_at).toLocaleString()}</p>
                                        <p className="text-sm font-medium text-slate-900">{log.action.replace(/_/g, ' ')}</p>
                                        {log.performed_by && (
                                            <p className="text-xs text-slate-500">By User ID: {log.performed_by}</p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>

                    </div>

                    {/* Right Column: Chat & Actions */}
                    <div className="w-full lg:w-96 bg-white border-l border-slate-200 flex flex-col shrink-0">
                        
                        {/* Admin Action Panel (Only if NOT resolved) */}
                        {!isResolved && (
                            <div className="p-5 border-b border-slate-200 bg-slate-50/50">
                                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                                    <AlertTriangle size={16} className="text-red-500" /> Execute Judgment
                                </h3>
                                
                                {!resolutionAction ? (
                                    <div className="space-y-2">
                                        <button onClick={() => setResolutionAction('FULL_REFUND')} className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-bold shadow-sm transition-colors flex items-center justify-between group">
                                            Approve Full Refund
                                            <ChevronRight size={16} className="opacity-50 group-hover:opacity-100 transition-opacity" />
                                        </button>
                                        <button onClick={() => setResolutionAction('PARTIAL_REFUND')} className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-bold shadow-sm transition-colors flex items-center justify-between group">
                                            Approve Partial Refund
                                            <ChevronRight size={16} className="opacity-50 group-hover:opacity-100 transition-opacity" />
                                        </button>
                                        <button onClick={() => setResolutionAction('REJECTED')} className="w-full py-2.5 px-4 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-bold shadow-sm transition-colors flex items-center justify-between group">
                                            Reject Claim (Release Funds)
                                            <ChevronRight size={16} className="opacity-50 group-hover:opacity-100 transition-opacity" />
                                        </button>
                                        <div className="h-px w-full bg-slate-200 my-2"></div>
                                        <button onClick={() => setResolutionAction('ESCALATE')} className="w-full py-2.5 px-4 bg-rose-100 hover:bg-rose-200 text-rose-800 rounded-lg text-sm font-bold border border-rose-200 transition-colors flex items-center justify-between group">
                                            Escalate to Senior Admin
                                            <AlertCircle size={16} className="opacity-50 group-hover:opacity-100 transition-opacity" />
                                        </button>
                                    </div>
                                ) : (
                                    <div className="space-y-4 animate-in slide-in-from-right-4 duration-200">
                                        <div className="flex items-center justify-between">
                                            <h4 className="text-sm font-bold text-slate-900">
                                                {resolutionAction.replace(/_/g, ' ')}
                                            </h4>
                                            <button onClick={() => setResolutionAction(null)} className="text-xs text-slate-500 hover:text-slate-700 font-medium underline">Back</button>
                                        </div>

                                        {resolutionAction === 'PARTIAL_REFUND' && (
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 mb-1">Partial Refund Amount (₹)</label>
                                                <input 
                                                    type="number" 
                                                    value={partialAmount}
                                                    onChange={e => setPartialAmount(e.target.value)}
                                                    max={dispute.locked_amount}
                                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-black focus:border-black outline-none"
                                                    placeholder={`Max: ₹${dispute.locked_amount}`}
                                                />
                                            </div>
                                        )}

                                        {resolutionAction === 'FULL_REFUND' && (
                                            <div className="bg-amber-50 p-3 rounded-lg border border-amber-200">
                                                <label className="block text-xs font-semibold text-amber-900 mb-1">Penalty Amount for At-Fault User (Optional)</label>
                                                <p className="text-[10px] text-amber-700 mb-2 leading-tight">If 0, the Platform Wallet pays the entire deficit. The penalty is deducted from the at-fault user's available balance.</p>
                                                <input 
                                                    type="number" 
                                                    value={penaltyAmount}
                                                    onChange={e => setPenaltyAmount(e.target.value)}
                                                    className="w-full px-3 py-2 border border-amber-300 rounded-lg text-sm focus:ring-2 focus:ring-amber-500 focus:border-amber-500 outline-none"
                                                    placeholder="Enter penalty amount (₹)"
                                                />
                                            </div>
                                        )}

                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 mb-1">Mandatory Reasoning (Shown to Users)</label>
                                            <textarea 
                                                value={adminNotes}
                                                onChange={e => setAdminNotes(e.target.value)}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-black focus:border-black outline-none resize-none h-24"
                                                placeholder="Explain the logic behind this decision based on the evidence..."
                                            ></textarea>
                                        </div>

                                        <button 
                                            onClick={handleExecuteJudgment}
                                            disabled={isResolving}
                                            className={`w-full py-2.5 rounded-lg text-sm font-bold text-white transition-colors flex items-center justify-center gap-2 ${
                                                resolutionAction === 'REJECTED' ? 'bg-slate-900 hover:bg-black' :
                                                resolutionAction === 'ESCALATE' ? 'bg-rose-600 hover:bg-rose-700' :
                                                'bg-emerald-600 hover:bg-emerald-700'
                                            } ${isResolving ? 'opacity-70 cursor-not-allowed' : ''}`}
                                        >
                                            {isResolving ? <RefreshCw size={16} className="animate-spin" /> : <Shield size={16} />}
                                            CONFIRM & EXECUTE
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Case Chat Thread */}
                        <div className="flex-1 flex flex-col bg-slate-50 overflow-hidden">
                            <div className="px-5 py-3 border-b border-slate-200 bg-white shadow-sm z-10">
                                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                    <MessageSquare size={16} className="text-slate-500" /> Case Communication
                                </h3>
                            </div>
                            
                            <div className="flex-1 p-4 overflow-y-auto space-y-4">
                                {dispute.messages?.map(msg => {
                                    const isMe = msg.sender_id === user?.id;
                                    const isAdmin = msg.is_admin;
                                    const isSystem = msg.is_system;

                                    if (isSystem) {
                                        return (
                                            <div key={msg.id} className="flex justify-center my-2">
                                                <div className="bg-slate-200/50 text-slate-600 text-[11px] font-medium px-3 py-1 rounded-full uppercase tracking-wider border border-slate-200">
                                                    {msg.message}
                                                </div>
                                            </div>
                                        );
                                    }

                                    return (
                                        <div key={msg.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                                            <span className="text-[10px] font-bold text-slate-400 mb-1 uppercase tracking-wider px-1">
                                                {isAdmin ? '🛡️ Admin' : msg.sender_id === dispute.raised_by_id ? 'Claimant' : 'Target'}
                                                {' • '}{new Date(msg.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                            </span>
                                            <div className={`px-4 py-2.5 rounded-2xl max-w-[85%] text-sm ${
                                                isAdmin ? 'bg-slate-800 text-white rounded-tl-sm' :
                                                isMe ? 'bg-indigo-600 text-white rounded-tr-sm' : 
                                                'bg-white text-slate-800 border border-slate-200 rounded-tl-sm'
                                            }`}>
                                                {msg.message}
                                            </div>
                                        </div>
                                    );
                                })}
                                <div ref={messagesEndRef} />
                            </div>

                            <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex gap-2">
                                <input 
                                    type="text" 
                                    value={newMessage}
                                    onChange={e => setNewMessage(e.target.value)}
                                    placeholder="Message both parties..."
                                    className="flex-1 px-4 py-2 bg-slate-100 border-transparent rounded-full text-sm focus:bg-white focus:border-slate-300 focus:ring-0 outline-none transition-all"
                                />
                                <button 
                                    type="submit"
                                    disabled={!newMessage.trim() || isSendingMessage}
                                    className="p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                                >
                                    <Send size={18} className="ml-0.5" />
                                </button>
                            </form>
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default DisputeDetailModal;
