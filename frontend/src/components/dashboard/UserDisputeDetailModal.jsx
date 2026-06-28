import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
    X, AlertTriangle, Clock, 
    MessageSquare, Send, FileText, Image as ImageIcon, 
    Video, Download, User, Shield, AlertCircle, Upload
} from 'lucide-react';
import disputeService from '../../services/dispute';
import { useAuth } from '../../context/AuthContext';

const getMediaUrl = (url) => {
    // Format the URL since media files are served from the backend root
    const baseUrl = (import.meta.env.VITE_API_URL || '').replace('/api/v1', '');
    return `${baseUrl}${url}`;
};

const UserDisputeDetailModal = ({ disputeId, onClose }) => {
    const { user } = useAuth();
    const [dispute, setDispute] = useState(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [activeModalTab, setActiveModalTab] = useState('details'); // 'details' or 'chat'
    
    // Chat State
    const [newMessage, setNewMessage] = useState('');
    const [isSendingMessage, setIsSendingMessage] = useState(false);
    const messagesEndRef = useRef(null);
    
    // Evidence Upload State
    const [uploadFile, setUploadFile] = useState(null);
    const [isUploading, setIsUploading] = useState(false);
    const fileInputRef = useRef(null);

    const fetchDispute = async () => {
        try {
            setIsLoading(true);
            const data = await disputeService.getDispute(disputeId);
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
            await disputeService.sendMessage(disputeId, newMessage.trim());
            setNewMessage('');
            await fetchDispute(); // Refresh to get new messages
        } catch (err) {
            console.error("Failed to send message", err);
            alert("Failed to send message. Please try again.");
        } finally {
            setIsSendingMessage(false);
        }
    };

    const handleEvidenceUpload = async (e) => {
        e.preventDefault();
        if (!uploadFile) return;
        
        const isImage = uploadFile.type.startsWith('image/');
        const isVideo = uploadFile.type.startsWith('video/');
        const limit = isImage ? 2 * 1024 * 1024 : (isVideo ? 15 * 1024 * 1024 : 5 * 1024 * 1024);
        if (uploadFile.size > limit) {
            alert(`File size must be under ${isImage ? '2MB' : (isVideo ? '15MB' : '5MB')}`);
            return;
        }

        const myRole = user?.id === dispute?.raised_by_id ? 'CLAIMANT' : 'TARGET';
        
        // Determine file type
        let fileType = 'DOCUMENT';
        if (uploadFile.type.startsWith('image/')) fileType = 'IMAGE';
        else if (uploadFile.type.startsWith('video/')) fileType = 'VIDEO';
        
        try {
            setIsUploading(true);
            await disputeService.uploadEvidence(disputeId, uploadFile, myRole, fileType);
            setUploadFile(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
            alert("Evidence uploaded successfully!");
            await fetchDispute();
        } catch (err) {
            console.error("Failed to upload evidence", err);
            alert(err.response?.data?.detail || "Failed to upload evidence");
        } finally {
            setIsUploading(false);
        }
    };

    if (isLoading) {
        const loadingContent = (
            <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center">
                <div className="bg-white rounded-2xl p-8 flex flex-col items-center">
                    <div className="w-10 h-10 border-4 border-slate-200 border-t-black rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-600 font-medium">Loading Case Details...</p>
                </div>
            </div>
        );
        return typeof document !== 'undefined' ? createPortal(loadingContent, document.body) : loadingContent;
    }

    if (error || !dispute) {
        const errorContent = (
            <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center">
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
        return typeof document !== 'undefined' ? createPortal(errorContent, document.body) : errorContent;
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
    const isMyDispute = user?.id === dispute.raised_by_id;
    const isTransporter = user?.role === 'transporter';

    const modalContent = (
        <div className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-0 md:p-4">
            <div className="bg-slate-50 w-full max-w-6xl h-[100dvh] md:h-[90vh] rounded-none md:rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                
                {/* Header */}
                <div className="bg-white border-b border-slate-200 px-5 py-4 flex justify-between items-center shrink-0">
                    <div className="flex flex-wrap items-center gap-2 md:gap-4 min-w-0 flex-1 mr-2">
                        <div className="min-w-0">
                            <h2 className="text-base md:text-xl font-bold text-slate-900 flex items-center gap-2 truncate">
                                <Shield className="text-indigo-600 shrink-0" size={20} />
                                <span className="truncate">Case #{dispute.id.substring(0, 8).toUpperCase()}</span>
                            </h2>
                            <p className="text-[10px] md:text-sm text-slate-500 font-medium truncate">Order: #{dispute.order_id?.substring(0, 8).toUpperCase() || 'N/A'}</p>
                        </div>
                        <div className="hidden md:block h-8 w-px bg-slate-200 mx-1"></div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-bold border uppercase tracking-wider ${
                                dispute.severity === 'HIGH' ? 'bg-red-100 text-red-700 border-red-200' : 
                                dispute.severity === 'MEDIUM' ? 'bg-orange-100 text-orange-700 border-orange-200' : 
                                'bg-green-100 text-green-700 border-green-200'
                            }`}>
                                {dispute.severity}
                            </span>
                            <span className={`px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-bold border uppercase tracking-wider ${statusColors[dispute.status] || 'bg-slate-100 text-slate-700 border-slate-200'}`}>
                                {dispute.status.replace(/_/g, ' ')}
                            </span>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-full transition-colors text-slate-500 shrink-0">
                        <X size={20} />
                    </button>
                </div>

                {/* Mobile Tab Switcher */}
                <div className="flex border-b border-slate-200 bg-white lg:hidden shrink-0">
                    <button
                        onClick={() => setActiveModalTab('details')}
                        className={`flex-1 py-3 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${activeModalTab === 'details' ? 'border-indigo-600 text-[#153F86] bg-slate-50/50 font-black' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        Details &amp; Evidence
                    </button>
                    <button
                        onClick={() => setActiveModalTab('chat')}
                        className={`flex-1 py-3 text-xs font-black uppercase tracking-widest border-b-2 transition-colors ${activeModalTab === 'chat' ? 'border-indigo-600 text-[#153F86] bg-slate-50/50 font-black' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                    >
                        Chat &amp; Actions
                    </button>
                </div>

                {/* Main Content Grid */}
                <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
                    
                    {/* Left Column: Details & Evidence (Scrollable) */}
                    <div className={`flex-1 min-h-0 overflow-y-auto p-6 space-y-6 ${activeModalTab === 'details' ? 'block' : 'hidden lg:block'}`}>
                        
                        {/* Case Summary Card */}
                        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                                <FileText size={16} className="text-slate-500" /> Case Overview
                            </h3>
                            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <p className="text-xs text-slate-500 font-medium mb-1">Issue Type</p>
                                    <p className="text-sm font-semibold text-slate-900">{dispute.issue_type.replace(/_/g, ' ')}</p>
                                </div>
                                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                                    <p className="text-xs text-slate-500 font-medium mb-1">Disputed Amount</p>
                                    <p className="text-sm font-semibold text-rose-600">₹{dispute.locked_amount?.toLocaleString() || '0'}</p>
                                </div>
                                {isResolved && dispute.refund_amount !== null && (
                                    <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-100 col-span-2 md:col-span-1">
                                        <p className="text-xs text-emerald-700 font-bold mb-1 uppercase tracking-wider">Refunded Amount</p>
                                        <p className="text-sm font-black text-emerald-700">₹{parseFloat(dispute.refund_amount).toLocaleString()}</p>
                                    </div>
                                )}
                            </div>
                            
                            {dispute.claimant_summary && (
                                <div className="p-4 bg-indigo-50/50 rounded-lg border border-indigo-100">
                                    <p className="text-xs font-bold text-indigo-900 mb-2 uppercase tracking-wider">Claimant's Statement:</p>
                                    <p className="text-sm text-slate-700 break-words">"{dispute.claimant_summary}"</p>
                                </div>
                            )}

                            {dispute.admin_notes && isResolved && (
                                <div className="p-4 bg-emerald-50 rounded-lg border border-emerald-100 mt-4">
                                    <p className="text-xs font-bold text-emerald-900 mb-2 uppercase tracking-wider">Admin Final Judgment:</p>
                                    <p className="text-sm text-slate-800 break-words">{dispute.admin_notes}</p>
                                    <p className="text-xs font-bold text-emerald-700 mt-2">
                                        Resolution: {dispute.resolution.replace(/_/g, ' ')}
                                        {dispute.refund_amount ? ` (₹${dispute.refund_amount})` : ''}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Evidence Gallery: Side by Side */}
                        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                                    <ImageIcon size={16} className="text-slate-500" /> Evidence Gallery
                                </h3>
                            </div>
                            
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
                                            <p className="text-sm text-slate-500">No evidence provided.</p>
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
                                                </a>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                    </div>

                    {/* Right Column: Chat & Evidence Upload */}
                    <div className={`w-full lg:w-96 bg-white border-t lg:border-t-0 lg:border-l border-slate-200 flex flex-col shrink-0 ${activeModalTab === 'chat' ? 'flex-1 min-h-0 flex lg:flex-none lg:h-full lg:min-h-0' : 'hidden lg:flex'}`}>

                        {/* Evidence Upload Panel (Only if NOT resolved) */}
                        {!isResolved && (
                            <div className="p-5 border-b border-slate-200 bg-slate-50/50">
                                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                                    <Upload size={16} className="text-indigo-500" /> Upload Evidence
                                </h3>
                                
                                <form onSubmit={handleEvidenceUpload} className="space-y-3">
                                    <input 
                                        type="file"
                                        ref={fileInputRef}
                                        onChange={e => setUploadFile(e.target.files[0])}
                                        className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                                        accept="image/*,video/*,application/pdf"
                                    />
                                    <button 
                                        type="submit"
                                        disabled={!uploadFile || isUploading}
                                        className="w-full py-2 bg-slate-900 text-white rounded-lg text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                                    >
                                        {isUploading ? 'Uploading...' : 'Submit Evidence'}
                                    </button>
                                </form>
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
                                            <div key={msg.id} className="flex justify-center my-2 max-w-full">
                                                <div className="bg-slate-200/50 text-slate-600 text-[11px] font-medium px-3 py-1 rounded-full uppercase tracking-wider border border-slate-200 break-words text-center max-w-[90%]">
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
                                            <div className={`px-4 py-2.5 rounded-2xl max-w-[85%] text-sm break-words ${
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

                            {!isResolved && (
                                <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex gap-2">
                                    <input 
                                        type="text" 
                                        value={newMessage}
                                        onChange={e => setNewMessage(e.target.value)}
                                        placeholder="Send a message..."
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
                            )}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default UserDisputeDetailModal;
