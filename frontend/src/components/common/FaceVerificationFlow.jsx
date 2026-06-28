import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldCheck, UploadCloud, ChevronRight, Image as ImageIcon, Camera as CameraIcon, AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';
import CameraCapture from './CameraCapture';

const FaceVerificationFlow = ({ onVerify, onCancel, role = "User" }) => {
    const [step, setStep] = useState(1); // 1: Reference Photo, 2: Live Selfie, 3: Processing
    const [referencePhoto, setReferencePhoto] = useState(null);
    const [selfiePhoto, setSelfiePhoto] = useState(null);
    const [error, setError] = useState(null);
    const [isVerifying, setIsVerifying] = useState(false);
    const [verificationStatus, setVerificationStatus] = useState(null); // 'success' or 'failure'
    const fileInputRef = useRef(null);

    const handleReferenceUpload = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (event) => {
                setReferencePhoto(event.target.result);
                setError(null);
            };
            reader.readAsDataURL(file);
        }
    };

    const handleSelfieCapture = (dataUrl) => {
        setSelfiePhoto(dataUrl);
        setError(null);
    };

    const handleVerify = async () => {
        if (!referencePhoto || !selfiePhoto) return;
        
        setStep(3);
        setIsVerifying(true);
        setError(null);
        setVerificationStatus(null);
        
        try {
            await onVerify(referencePhoto, selfiePhoto);
            setVerificationStatus('success');
        } catch (err) {
            setError(err.response?.data?.detail || "Face verification failed. Please try again.");
            setVerificationStatus('failure');
            setStep(2); // Go back to selfie step on failure
        } finally {
            setIsVerifying(false);
        }
    };

    return (
        <div className="w-full max-w-2xl mx-auto rounded-[2rem] border border-[#E5E8E0] bg-[#F6F7F4] p-4 md:p-8 shadow-[0_20px_45px_rgba(22,37,15,0.06)] relative overflow-hidden">
            
            {/* Background decorations */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-[#D8F1B9]/20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 pointer-events-none" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#385B28]/5 rounded-full blur-3xl translate-y-1/3 -translate-x-1/3 pointer-events-none" />

            <div className="relative z-10 bg-white rounded-[1.5rem] border border-[#E8EDE1] p-6 md:p-10 shadow-sm">
                
                {onCancel && (
                    <button 
                        onClick={onCancel}
                        className="absolute top-6 right-6 p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors"
                    >
                        <X size={20} />
                    </button>
                )}

                <div className="text-center mb-8">
                    <div className="mx-auto w-16 h-16 bg-[#F0F5EB] border-2 border-[#D8F1B9] rounded-2xl flex items-center justify-center mb-4 shadow-inner">
                        <ShieldCheck size={32} className="text-[#385B28]" />
                    </div>
                    <h2 className="text-2xl font-black text-[#172216] tracking-tight">Identity Verification Required</h2>
                    <p className="mt-2 text-sm text-[#5E6856] font-medium max-w-md mx-auto">
                        To maintain a trusted marketplace, {role}s must complete a quick biometric check before editing profile details.
                    </p>
                </div>

                {/* Progress Indicator */}
                <div className="flex items-center justify-center mb-10">
                    <div className="flex items-center w-full max-w-sm">
                        <div className={`flex flex-col items-center flex-1`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-colors duration-300 ${step >= 1 ? 'bg-[#385B28] text-white' : 'bg-slate-100 text-slate-400'}`}>1</div>
                            <span className={`text-[10px] uppercase font-black tracking-widest mt-2 ${step >= 1 ? 'text-[#385B28]' : 'text-slate-400'}`}>Reference</span>
                        </div>
                        <div className={`h-[2px] flex-[1.5] mx-2 rounded-full transition-colors duration-300 ${step >= 2 ? 'bg-[#385B28]' : 'bg-slate-100'}`} />
                        <div className={`flex flex-col items-center flex-1`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-colors duration-300 ${step >= 2 ? 'bg-[#385B28] text-white' : 'bg-slate-100 text-slate-400'}`}>2</div>
                            <span className={`text-[10px] uppercase font-black tracking-widest mt-2 ${step >= 2 ? 'text-[#385B28]' : 'text-slate-400'}`}>Live Selfie</span>
                        </div>
                    </div>
                </div>

                <AnimatePresence mode="wait">
                    {step === 1 && (
                        <motion.div
                            key="step1"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            className="space-y-6"
                        >
                            <div className="bg-[#FAFAFA] border-2 border-dashed border-[#E2E6DF] rounded-2xl p-8 text-center relative hover:bg-[#F4F6EF] transition-colors group">
                                <input 
                                    type="file" 
                                    accept="image/*" 
                                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                                    onChange={handleReferenceUpload}
                                    ref={fileInputRef}
                                />
                                
                                {referencePhoto ? (
                                    <div className="relative w-32 h-32 mx-auto rounded-xl overflow-hidden border border-slate-200 shadow-md">
                                        <img src={referencePhoto} alt="Reference" className="w-full h-full object-cover" />
                                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                            <span className="text-white text-xs font-bold">Change Photo</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="flex flex-col items-center">
                                        <div className="w-16 h-16 bg-white shadow-sm border border-slate-100 rounded-full flex items-center justify-center mb-4 group-hover:scale-105 transition-transform duration-300">
                                            <UploadCloud size={28} className="text-[#385B28]" />
                                        </div>
                                        <h3 className="font-bold text-slate-800 text-sm mb-1">Upload a Clear Photo</h3>
                                        <p className="text-xs text-slate-500 max-w-[250px] mx-auto">
                                            Upload your ID photo or a clear passport-size photo to serve as the reference.
                                        </p>
                                    </div>
                                )}
                            </div>

                            <button 
                                onClick={() => setStep(2)}
                                disabled={!referencePhoto}
                                className={`w-full py-4 rounded-2xl font-black text-[13px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all duration-300 ${
                                    referencePhoto 
                                    ? 'bg-[#1E6B17] text-white shadow-[0_10px_20px_rgba(31,125,19,0.25)] hover:bg-[#16550F] hover:scale-[1.02]' 
                                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                }`}
                            >
                                Continue to Live Camera <ChevronRight size={16} />
                            </button>
                        </motion.div>
                    )}

                    {step === 2 && (
                        <motion.div
                            key="step2"
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: 20 }}
                            className="space-y-6"
                        >
                            <div className="bg-[#FAFAFA] border border-[#E2E6DF] rounded-2xl p-6">
                                <div className="flex items-center gap-3 mb-6">
                                    <div className="w-10 h-10 bg-[#E8F0E4] rounded-xl flex items-center justify-center text-[#385B28]">
                                        <CameraIcon size={20} />
                                    </div>
                                    <div>
                                        <h3 className="font-bold text-slate-800 text-sm">Capture Live Selfie</h3>
                                        <p className="text-xs text-slate-500">Look directly into the camera</p>
                                    </div>
                                </div>
                                
                                <CameraCapture 
                                    onCapture={handleSelfieCapture} 
                                    capturedUrl={selfiePhoto} 
                                    buttonText="Start Camera"
                                />
                            </div>

                            {/* Status Section */}
                            <div className="bg-gradient-to-r from-[#F0F5EB] to-[#FAFAFA] border border-[#E2E6DF] rounded-xl p-4">
                                <p className="text-xs font-black uppercase tracking-widest text-[#5E6856] mb-3">Verification Status</p>
                                <div className="space-y-2">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${referencePhoto ? 'bg-[#385B28] text-white' : 'bg-slate-200 text-slate-400'}`}>
                                            {referencePhoto ? '✓' : '○'}
                                        </div>
                                        <span className={`text-sm font-medium ${referencePhoto ? 'text-[#385B28]' : 'text-slate-500'}`}>
                                            Reference Photo - {referencePhoto ? 'Captured' : 'Pending'}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${selfiePhoto ? 'bg-[#385B28] text-white' : 'bg-slate-200 text-slate-400'}`}>
                                            {selfiePhoto ? '✓' : '○'}
                                        </div>
                                        <span className={`text-sm font-medium ${selfiePhoto ? 'text-[#385B28]' : 'text-slate-500'}`}>
                                            Live Selfie - {selfiePhoto ? 'Captured' : 'Pending'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {error && (
                                <div className="p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3">
                                    <AlertCircle size={18} className="text-red-500 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-bold text-red-800">Verification Failed</p>
                                        <p className="text-xs text-red-600 mt-0.5">{error}</p>
                                    </div>
                                </div>
                            )}

                            <div className="flex gap-4">
                                <button 
                                    onClick={() => setStep(1)}
                                    className="px-6 py-4 rounded-2xl font-black text-[13px] uppercase tracking-widest bg-white border-2 border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors"
                                >
                                    Back
                                </button>
                                <button 
                                    onClick={handleVerify}
                                    disabled={!selfiePhoto}
                                    className={`flex-1 py-4 rounded-2xl font-black text-[13px] uppercase tracking-widest flex items-center justify-center gap-2 transition-all duration-300 ${
                                        selfiePhoto 
                                        ? 'bg-[#1E6B17] text-white shadow-[0_10px_20px_rgba(31,125,19,0.25)] hover:bg-[#16550F] hover:scale-[1.02]' 
                                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                    }`}
                                >
                                    Verify Identity <ShieldCheck size={16} />
                                </button>
                            </div>
                        </motion.div>
                    )}

                    {step === 3 && (
                        <motion.div
                            key="step3"
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="flex flex-col items-center justify-center py-12 space-y-6"
                        >
                            {isVerifying && !verificationStatus && (
                                <>
                                    <div className="w-24 h-24 relative">
                                        <div className="absolute inset-0 border-4 border-slate-100 rounded-full" />
                                        <div className="absolute inset-0 border-4 border-[#385B28] rounded-full border-t-transparent animate-spin" />
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <ShieldCheck size={32} className="text-[#385B28]" />
                                        </div>
                                    </div>
                                    
                                    <div className="text-center">
                                        <h3 className="text-lg font-black text-slate-800 tracking-tight">Processing AI Verification</h3>
                                        <p className="text-sm text-slate-500 font-medium mt-2">Matching your live selfie against the reference photo...</p>
                                    </div>
                                    
                                    <div className="flex gap-2">
                                        <div className="w-2 h-2 rounded-full bg-[#385B28] animate-bounce" style={{ animationDelay: '0ms' }} />
                                        <div className="w-2 h-2 rounded-full bg-[#385B28] animate-bounce" style={{ animationDelay: '150ms' }} />
                                        <div className="w-2 h-2 rounded-full bg-[#385B28] animate-bounce" style={{ animationDelay: '300ms' }} />
                                    </div>
                                </>
                            )}

                            {verificationStatus === 'success' && (
                                <>
                                    <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center">
                                        <CheckCircle2 size={48} className="text-green-600" />
                                    </div>
                                    
                                    <div className="text-center">
                                        <h3 className="text-lg font-black text-green-700 tracking-tight">✓ Verification Successful</h3>
                                        <p className="text-sm text-green-600 font-medium mt-2">Your identity has been verified successfully!</p>
                                    </div>

                                    <div className="w-full bg-green-50 border border-green-200 rounded-xl p-4 mt-4">
                                        <p className="text-sm text-green-700 font-medium text-center">Face Match: VERIFIED</p>
                                    </div>
                                </>
                            )}

                            {verificationStatus === 'failure' && (
                                <>
                                    <div className="w-24 h-24 bg-red-100 rounded-full flex items-center justify-center">
                                        <AlertCircle size={48} className="text-red-600" />
                                    </div>
                                    
                                    <div className="text-center">
                                        <h3 className="text-lg font-black text-red-700 tracking-tight">✗ Verification Failed</h3>
                                        <p className="text-sm text-red-600 font-medium mt-2">Face mismatch detected. Please try again.</p>
                                    </div>

                                    <div className="w-full bg-red-50 border border-red-200 rounded-xl p-4 mt-4">
                                        <p className="text-sm text-red-700 font-medium text-center">Face Match: MISMATCH DETECTED</p>
                                    </div>
                                </>
                            )}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default FaceVerificationFlow;
