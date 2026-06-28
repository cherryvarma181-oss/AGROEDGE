import React, { useState } from 'react';
import { 
    X, AlertTriangle, Upload, 
    FileText, Image as ImageIcon, Video, RefreshCw, AlertCircle, ShieldAlert
} from 'lucide-react';
import disputeService from '../../services/dispute';

const RaiseDisputeModal = ({ order, listing, onClose, onSuccess }) => {
    const [issueType, setIssueType] = useState('');
    const [againstUserId, setAgainstUserId] = useState('');
    const [claimantSummary, setClaimantSummary] = useState('');
    const [evidenceFiles, setEvidenceFiles] = useState([]);
    
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');

    const issueTypes = [
        { id: 'QUALITY_DEFECT', label: 'Quality Defect (Damaged/Spoiled)', against: 'SELLER' },
        { id: 'QUANTITY_MISMATCH', label: 'Quantity Mismatch', against: 'SELLER' },
        { id: 'ITEM_NOT_AS_DESCRIBED', label: 'Not As Described', against: 'SELLER' },
        { id: 'NON_DELIVERY', label: 'Item Never Arrived', against: 'SELLER' },
        { id: 'TRANSIT_DAMAGE', label: 'Damaged in Transit', against: 'TRANSPORTER' },
        { id: 'PAYMENT_DISPUTE', label: 'Payment Error', against: 'SELLER' }
    ];

    const getTargetOptions = () => {
        const options = [];
        // Fallback to order.listing if listing prop isn't passed (for backward compatibility)
        const sellerId = listing?.seller_user_id || order?.listing?.seller_user_id;
        if (sellerId) {
            options.push({ id: sellerId, label: 'Seller (Farmer)' });
        }
        if (order?.delivery?.transporter?.user_id) {
            options.push({ id: order.delivery.transporter.user_id, label: 'Transporter (Logistics)' });
        }
        return options;
    };

    const targetOptions = getTargetOptions();

    const handleFileChange = (e) => {
        const files = Array.from(e.target.files);
        if (evidenceFiles.length + files.length > 5) {
            alert('Maximum 5 files allowed.');
            return;
        }
        for (const file of files) {
            const isImage = file.type.startsWith('image/');
            const isVideo = file.type.startsWith('video/');
            const limit = isImage ? 2 * 1024 * 1024 : (isVideo ? 15 * 1024 * 1024 : 5 * 1024 * 1024);
            if (file.size > limit) {
                const limitText = isImage ? '2MB' : (isVideo ? '15MB' : '5MB');
                setError(`File "${file.name}" exceeds the ${limitText} limit.`);
                alert(`File "${file.name}" exceeds the ${limitText} limit.`);
                return;
            }
        }
        setEvidenceFiles([...evidenceFiles, ...files]);
    };

    const removeFile = (index) => {
        setEvidenceFiles(evidenceFiles.filter((_, i) => i !== index));
    };

    const determineFileType = (file) => {
        if (file.type.startsWith('image/')) return 'IMAGE';
        if (file.type.startsWith('video/')) return 'VIDEO';
        if (file.type.startsWith('audio/')) return 'AUDIO';
        return 'DOCUMENT';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!issueType) {
            setError('Please select an issue type.');
            return;
        }
        if (!againstUserId) {
            setError('Please select who this dispute is against.');
            return;
        }

        try {
            setIsSubmitting(true);
            
            // 1. Create the dispute
            const { dispute } = await disputeService.raiseDispute({
                order_id: order.id,
                against_user_id: parseInt(againstUserId),
                issue_type: issueType,
                claimant_summary: claimantSummary
            });

            // 2. Upload evidence files in parallel
            if (evidenceFiles.length > 0) {
                await Promise.all(
                    evidenceFiles.map(file => 
                        disputeService.uploadEvidence(
                            dispute.id,
                            file,
                            'CLAIMANT',
                            determineFileType(file)
                        )
                    )
                );
            }

            onSuccess(dispute);
        } catch (err) {
            console.error(err);
            setError(err.response?.data?.detail || 'Failed to raise dispute. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[60] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                
                <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0 bg-slate-50">
                    <div>
                        <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                            <AlertTriangle className="text-orange-500" size={24} />
                            Raise a Dispute
                        </h2>
                        <p className="text-sm text-slate-500 mt-0.5">Order #{order.id.substring(0, 8).toUpperCase()}</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-500">
                        <X size={24} />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto p-6">
                    {error && (
                        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
                            <AlertCircle className="text-red-600 shrink-0 mt-0.5" size={18} />
                            <p className="text-sm font-medium text-red-900">{error}</p>
                        </div>
                    )}

                    <div className="mb-6 p-4 bg-orange-50/80 border border-orange-200 rounded-lg text-sm text-orange-800">
                        <p className="font-bold mb-1">Important:</p>
                        <ul className="list-disc pl-5 space-y-1">
                            <li>Your funds will be protected in escrow while the dispute is active.</li>
                            <li>False claims will result in a penalty to your trust score.</li>
                            <li>A Mediation Admin will review all evidence and make the final judgment.</li>
                        </ul>
                    </div>

                    <form id="dispute-form" onSubmit={handleSubmit} className="space-y-6">
                        
                        {/* Target Selection */}
                        <div>
                            <label className="block text-sm font-bold text-slate-900 mb-2">Who is this dispute against?</label>
                            <div className="grid grid-cols-2 gap-3">
                                {targetOptions.map(target => (
                                    <label key={target.id} className={`
                                        flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all
                                        ${againstUserId === target.id.toString() ? 'border-indigo-600 bg-indigo-50 text-indigo-900' : 'border-slate-200 bg-white hover:border-slate-300 text-slate-700'}
                                    `}>
                                        <input 
                                            type="radio" 
                                            name="target" 
                                            value={target.id}
                                            checked={againstUserId === target.id.toString()}
                                            onChange={(e) => setAgainstUserId(e.target.value)}
                                            className="sr-only"
                                        />
                                        <span className="font-semibold text-sm">{target.label}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {/* Issue Type Selection */}
                        <div>
                            <label className="block text-sm font-bold text-slate-900 mb-2">What is the issue?</label>
                            <select 
                                value={issueType}
                                onChange={(e) => setIssueType(e.target.value)}
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm font-medium focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none transition-all"
                            >
                                <option value="" disabled>Select an issue category...</option>
                                {issueTypes.map(type => (
                                    <option key={type.id} value={type.id}>{type.label}</option>
                                ))}
                            </select>
                        </div>

                        {/* Summary */}
                        <div>
                            <label className="block text-sm font-bold text-slate-900 mb-2">Describe the problem</label>
                            <textarea 
                                value={claimantSummary}
                                onChange={(e) => setClaimantSummary(e.target.value)}
                                placeholder="Please provide specific details about what went wrong..."
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:ring-2 focus:ring-indigo-600 focus:bg-white outline-none transition-all resize-none h-32"
                                required
                            />
                        </div>

                        {/* Evidence Upload */}
                        <div>
                            <label className="block text-sm font-bold text-slate-900 mb-2">Upload Evidence (Photos/Videos)</label>
                            
                            <label className="flex flex-col items-center justify-center w-full h-32 px-4 py-6 bg-slate-50 border-2 border-slate-300 border-dashed rounded-xl cursor-pointer hover:bg-slate-100 hover:border-indigo-400 transition-all">
                                <Upload size={24} className="text-slate-400 mb-2" />
                                <p className="text-sm font-medium text-slate-600">Click to upload files</p>
                                <p className="text-xs text-slate-400 mt-1">PNG, JPG, MP4 (Max 5 files)</p>
                                <input 
                                    type="file" 
                                    multiple 
                                    accept="image/*,video/*" 
                                    onChange={handleFileChange} 
                                    className="hidden" 
                                />
                            </label>

                            {/* Preview Grid */}
                            {evidenceFiles.length > 0 && (
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
                                    {evidenceFiles.map((file, idx) => (
                                        <div key={idx} className="relative aspect-square bg-slate-100 rounded-lg border border-slate-200 overflow-hidden group">
                                            {file.type.startsWith('image/') ? (
                                                <img src={URL.createObjectURL(file)} alt="preview" className="w-full h-full object-cover" />
                                            ) : (
                                                <div className="w-full h-full flex flex-col items-center justify-center text-slate-500">
                                                    <Video size={24} />
                                                    <span className="text-[10px] mt-1 font-medium truncate w-full px-2 text-center">{file.name}</span>
                                                </div>
                                            )}
                                            <button 
                                                type="button"
                                                onClick={() => removeFile(idx)}
                                                className="absolute top-1 right-1 p-1 bg-black/60 text-white rounded-full hover:bg-red-600 transition-colors opacity-0 group-hover:opacity-100"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                    </form>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0 flex items-center justify-end gap-3">
                    <button 
                        type="button" 
                        onClick={onClose}
                        disabled={isSubmitting}
                        className="px-5 py-2.5 rounded-xl font-bold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button 
                        form="dispute-form"
                        type="submit" 
                        disabled={isSubmitting || !issueType || !againstUserId}
                        className="px-6 py-2.5 rounded-xl font-bold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2 shadow-sm"
                    >
                        {isSubmitting ? (
                            <><RefreshCw size={18} className="animate-spin" /> Processing...</>
                        ) : (
                            <><ShieldAlert size={18} /> Submit Case</>
                        )}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default RaiseDisputeModal;
