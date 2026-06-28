import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { 
    X, 
    Truck, 
    MapPin, 
    Check, 
    AlertCircle, 
    Camera, 
    MessageSquare, 
    Navigation2,
    Phone,
    Package
} from 'lucide-react';
import { logisticsService } from '../../services/logistics';
import toast from 'react-hot-toast';

const JobActionModal = ({ isOpen, onClose, job, onUpdate }) => {
    const [loading, setLoading] = useState(false);
    const [remarks, setRemarks] = useState('');
    const [proofUrl, setProofUrl] = useState('');
    const [uploading, setUploading] = useState(false);

    if (!isOpen || !job) return null;

    const currentStatus = job.status;
    
    // Status transition flow logic
    const getNextStatus = () => {
        if (currentStatus === 'PENDING' || currentStatus === 'PACKED') return 'TRANSPORTER_ASSIGNED';
        if (currentStatus === 'TRANSPORTER_ASSIGNED') return 'GOING_TO_PICKUP';
        if (currentStatus === 'GOING_TO_PICKUP') return 'ARRIVED_AT_PICKUP';
        if (currentStatus === 'ARRIVED_AT_PICKUP') return 'PICKUP_COMPLETED';
        if (currentStatus === 'PICKUP_COMPLETED') return 'OUT_FOR_DELIVERY';
        if (currentStatus === 'OUT_FOR_DELIVERY') return 'DELIVERED';
        return null; // Already delivered or confirmed
    };

    const nextStatus = getNextStatus();

    const handleUpdateStatus = async () => {
        if (!nextStatus) return;

        // Validation for mandatory proof on DELIVERED
        if (nextStatus === 'DELIVERED' && !proofUrl) {
            toast.error("Delivery proof is mandatory for completion!");
            return;
        }

        setLoading(true);
        try {
            await logisticsService.updateDeliveryStatus(job.id, {
                status: nextStatus,
                remarks: remarks,
                delivery_proof_url: proofUrl
            });
            toast.success(`Status updated to ${nextStatus.replace('_', ' ')}`);
            onUpdate();
            onClose();
            // Reset local state
            setRemarks('');
            setProofUrl('');
        } catch (err) {
            toast.error(err.response?.data?.detail || "Status update failed");
        } finally {
            setLoading(false);
        }
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const isImage = file.type.startsWith('image/');
        const isVideo = file.type.startsWith('video/');
        const limit = isImage ? 2 * 1024 * 1024 : (isVideo ? 15 * 1024 * 1024 : 5 * 1024 * 1024);
        if (file.size > limit) {
            toast.error(`File size must be under ${isImage ? '2MB' : (isVideo ? '15MB' : '5MB')}`);
            return;
        }

        setUploading(true);
        try {
            const res = await logisticsService.uploadDocument(file);
            setProofUrl(res.data.url);
            toast.success("Delivery proof uploaded successfully");
        } catch (err) {
            toast.error("Upload failed. Please try again.");
        } finally {
            setUploading(false);
        }
    };

    const modalContent = (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-2 sm:p-4">
            <div className="bg-white w-full max-w-2xl rounded-[12px] border border-slate-200 shadow-2xl overflow-y-auto max-h-[95vh] animate-in zoom-in-95 duration-300">
                <div className="relative p-4 sm:p-8">
                    <button 
                        onClick={onClose}
                        className="absolute top-6 right-6 p-2.5 hover:bg-slate-100 rounded-[12px] transition-all active:scale-90 text-slate-400"
                    >
                        <X size={20} />
                    </button>

                    <div className="flex items-center gap-4 mb-8 text-left">
                        <div className="p-3 bg-[#FFF1EE] text-[#E05C1A] rounded-[12px] border border-orange-100 shadow-sm">
                            <Navigation2 size={24} className="rotate-45" />
                        </div>
                        <div>
                            <h2 className="text-2xl font-serif font-black uppercase tracking-tight text-slate-900">Job Center</h2>
                            <p className="text-slate-400 text-[10px] font-black uppercase tracking-[0.2em] mt-1">Delivery Management & Tracking</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 mb-4 sm:mb-6">
                        {/* Order Details Column */}
                        <div className="space-y-6">
                            <div className="bg-slate-50 p-4 sm:p-6 rounded-[12px] border border-slate-200 h-full text-left">
                                <div className="flex gap-4 mb-6">
                                    <div className="size-12 bg-white rounded-[12px] border border-slate-200 flex items-center justify-center text-[#E05C1A] shrink-0 shadow-sm">
                                        <Package size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-black text-slate-900 uppercase tracking-tight text-sm">{job.order_details?.product_name || 'Agri Cargo'}</h3>
                                        <div className="flex items-center gap-2 mt-1">
                                            <p className="text-[10px] font-black text-[#E05C1A] uppercase tracking-widest">ID: #{String(job.id).substring(0, 8)}</p>
                                            <span className="size-1 bg-slate-200 rounded-full" />
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{job.order_details?.quantity || '0'} KG</p>
                                        </div>
                                    </div>
                                </div>

                                <div className="p-5 bg-[#E05C1A] text-white rounded-[12px] mb-6 shadow-sm">
                                    <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80 mb-1">Estimated Earning</p>
                                    <div className="flex items-end gap-2">
                                        <span className="text-3xl font-black">₹{job.estimated_price || '---'}</span>
                                        <span className="text-[10px] font-bold uppercase mb-1 opacity-85">Net Payout</span>
                                    </div>
                                </div>

                                <div className="space-y-6">
                                    <div className="flex gap-4">
                                        <div className="size-10 bg-rose-50 text-rose-600 rounded-[12px] border border-rose-100 flex items-center justify-center shrink-0">
                                            <MapPin size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Pickup From</p>
                                            <p className="text-sm font-bold text-slate-800 leading-tight">{job.order_details?.seller_name || 'Farmer'}</p>
                                            <p className="text-[10px] font-bold text-slate-500 mt-1">{job.order_details?.pickup_address || 'VZM Region'}</p>
                                            <div className="flex items-center gap-2 mt-2">
                                                <Phone size={12} className="text-slate-450" />
                                                <span className="text-[10px] font-bold text-slate-500">{job.order_details?.seller_mobile || '---'}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="flex gap-4">
                                        <div className="size-10 bg-emerald-50 text-emerald-600 rounded-[12px] border border-emerald-100 flex items-center justify-center shrink-0">
                                            <MapPin size={18} />
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-black uppercase text-slate-400 tracking-widest mb-1">Deliver To</p>
                                            <p className="text-sm font-bold text-slate-800 leading-tight">{job.order_details?.buyer_name || 'Buyer'}</p>
                                            <p className="text-[10px] font-bold text-slate-500 mt-1">{job.order_details?.dropoff_address || 'Vizag Region'}</p>
                                            <div className="flex items-center gap-2 mt-2">
                                                <Phone size={12} className="text-slate-455" />
                                                <span className="text-[10px] font-bold text-slate-500">{job.order_details?.buyer_mobile || '---'}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Action Column */}
                        <div className="space-y-6">
                            <div className="bg-slate-50 p-4 sm:p-6 rounded-[12px] border border-slate-200 h-full flex flex-col text-left">
                                <div className="mb-auto">
                                    <div className="flex items-center justify-between mb-2">
                                        <h4 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Current Status</h4>
                                        <span className="px-3 py-1 bg-white text-[#E05C1A] text-[10px] font-black uppercase tracking-widest rounded-full border border-orange-100">
                                            {currentStatus.replace('_', ' ')}
                                        </span>
                                    </div>

                                    <div className="mt-6">
                                        <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2">Add Remarks</label>
                                        <textarea 
                                            value={remarks}
                                            onChange={(e) => setRemarks(e.target.value)}
                                            placeholder="Add notes for farmer/buyer..."
                                            className="w-full h-24 bg-white border border-slate-200 rounded-[12px] p-4 text-xs font-bold focus:border-[#E05C1A] focus:ring-1 focus:ring-[#E05C1A] transition-all outline-none resize-none"
                                        />
                                    </div>

                                    {nextStatus === 'DELIVERED' && (
                                        <div className="mt-6 uppercase">
                                            <label className="block text-[10px] font-black tracking-widest text-slate-400 mb-2 flex items-center justify-between">
                                                Delivery Proof (Mandatory)
                                                {proofUrl && <Check size={14} className="text-emerald-500" />}
                                            </label>
                                            <div className="relative">
                                                <input 
                                                    type="file" 
                                                    onChange={handleFileUpload}
                                                    accept="image/*"
                                                    className="absolute inset-0 size-full opacity-0 cursor-pointer z-10"
                                                    disabled={uploading}
                                                />
                                                <div className={`w-full py-4 border-2 border-dashed ${proofUrl ? 'border-emerald-500 bg-emerald-50/30' : 'border-slate-200 bg-white'} rounded-[12px] flex flex-col items-center justify-center gap-2 transition-all`}>
                                                    {uploading ? (
                                                        <div className="size-4 border-2 border-slate-300 border-t-black rounded-full animate-spin" />
                                                    ) : proofUrl ? (
                                                        <Check className="text-emerald-500" size={20} />
                                                    ) : (
                                                        <Camera className="text-slate-400" size={20} />
                                                    )}
                                                    <span className="text-[8px] font-black uppercase tracking-widest text-slate-400">
                                                        {uploading ? 'Uploading...' : proofUrl ? 'Photo Uploaded' : 'Capture / Upload Photo'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="mt-8">
                                    {nextStatus ? (
                                        <button 
                                            onClick={handleUpdateStatus}
                                            disabled={loading}
                                            className="w-full py-4 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-[12px] font-black uppercase tracking-widest text-[10px] transition-all active:scale-95 disabled:bg-slate-200 flex items-center justify-center gap-3 shadow-sm"
                                        >
                                            {loading ? (
                                                <div className="size-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                                            ) : (
                                                <>
                                                    <Truck size={16} />
                                                    Mark as {nextStatus.replace('_', ' ')}
                                                </>
                                            )}
                                        </button>
                                    ) : (
                                        <div className="w-full py-4 bg-emerald-50 text-emerald-700 rounded-[12px] font-black uppercase tracking-widest text-[10px] flex items-center justify-center gap-2 border border-emerald-150">
                                            <Check size={16} />
                                            Order Completed
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4 p-4 bg-amber-50 rounded-[12px] border border-amber-100">
                        <AlertCircle size={20} className="text-amber-500 shrink-0" />
                        <p className="text-[9px] font-bold text-amber-800 uppercase tracking-tight leading-relaxed text-left">
                            <span className="font-black">Critical Note:</span> Changing status will immediately notify both the farmer and buyer. Please ensure you are physically at the location before updating coordinates.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );

    return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};

export default JobActionModal;
