import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Camera, X, ScanFace, ChevronRight, Check } from 'lucide-react';

const CameraCapture = ({ onCapture, isVerified, capturedUrl, buttonText = "Open Live Camera" }) => {
    const [stream, setStream] = useState(null);
    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    const startCamera = async () => {
        try {
            const s = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
            });
            setStream(s);
            setTimeout(() => {
                if (videoRef.current) videoRef.current.srcObject = s;
            }, 50);
        } catch (err) {
            alert("Camera access denied or not available");
        }
    };

    const capture = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            canvas.getContext('2d').drawImage(video, 0, 0);
            onCapture(canvas.toDataURL('image/jpeg', 0.95));
            stopCamera();
        }
    };

    const stopCamera = () => {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
            setStream(null);
        }
    };

    return (
        <div className="w-full">
            <div className="w-full h-44 rounded-2xl bg-slate-50 border-2 border-slate-100 relative overflow-hidden group">
                {capturedUrl ? (
                    <div className="w-full h-full bg-cover bg-center" style={{ backgroundImage: `url(${capturedUrl})` }}>
                        <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                            <button type="button" onClick={startCamera} className="bg-white text-slate-900 px-5 py-2 rounded-xl font-bold text-xs shadow-xl hover:scale-105 transition-transform">Retake Photo</button>
                        </div>
                        <div className="absolute bottom-3 right-3 bg-primary text-white px-3 py-1 rounded-full text-[10px] font-bold flex items-center gap-1 shadow-lg shadow-primary/20">
                            <Check size={12} strokeWidth={4} /> Captured
                        </div>
                    </div>
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-4">
                        <div className="bg-white p-3 rounded-2xl shadow-sm">
                            <Camera size={24} className="text-primary" />
                        </div>
                        <button
                            type="button" onClick={startCamera}
                            className="text-primary font-bold text-xs hover:scale-105 transition-transform flex items-center gap-2"
                        >
                            {buttonText} <ChevronRight size={14} />
                        </button>
                    </div>
                )}
                <canvas ref={canvasRef} className="hidden" />
            </div>

            {/* Full-screen camera modal */}
            <AnimatePresence>
                {stream && (
                    <motion.div
                        key="camera-modal"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.92, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.92, opacity: 0 }}
                            className="bg-slate-900 rounded-3xl overflow-hidden shadow-2xl w-full max-w-lg flex flex-col"
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
                                <div className="flex items-center gap-3">
                                    <div className="size-8 rounded-xl bg-primary/20 flex items-center justify-center">
                                        <ScanFace size={16} className="text-primary" />
                                    </div>
                                    <div>
                                        <p className="text-white text-sm font-medium">Live Face Capture</p>
                                        <p className="text-slate-400 text-[10px] mt-0.5">Position your face inside the oval guide</p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={stopCamera}
                                    className="size-8 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                                >
                                    <X size={16} className="text-white" />
                                </button>
                            </div>

                            {/* Camera feed with oval guide */}
                            <div className="relative bg-black" style={{ aspectRatio: '4/3' }}>
                                <video
                                    ref={videoRef}
                                    autoPlay
                                    playsInline
                                    muted
                                    className="w-full h-full object-cover"
                                    style={{ transform: 'scaleX(-1)' }}  /* mirror so it feels natural */
                                />

                                {/* Semi-transparent overlay with oval cutout via SVG */}
                                <div className="absolute inset-0 pointer-events-none">
                                    <svg className="w-full h-full" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet">
                                        <defs>
                                            <mask id="ovalMask">
                                                <rect width="400" height="300" fill="white" />
                                                <ellipse cx="200" cy="145" rx="110" ry="138" fill="black" />
                                            </mask>
                                        </defs>
                                        {/* Dark overlay everywhere except oval */}
                                        <rect width="400" height="300" fill="rgba(0,0,0,0.55)" mask="url(#ovalMask)" />
                                        {/* Oval border */}
                                        <ellipse cx="200" cy="145" rx="110" ry="138" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="2" strokeDasharray="8 4" />
                                    </svg>
                                </div>

                                {/* Corner dots for visual flair */}
                                <div className="absolute top-4 left-4 w-5 h-5 border-t-2 border-l-2 border-primary rounded-tl-md" />
                                <div className="absolute top-4 right-4 w-5 h-5 border-t-2 border-r-2 border-primary rounded-tr-md" />
                                <div className="absolute bottom-4 left-4 w-5 h-5 border-b-2 border-l-2 border-primary rounded-bl-md" />
                                <div className="absolute bottom-4 right-4 w-5 h-5 border-b-2 border-r-2 border-primary rounded-br-md" />

                                {/* Live indicator */}
                                <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/50 backdrop-blur-sm px-3 py-1.5 rounded-full">
                                    <span className="size-2 rounded-full bg-red-500 animate-pulse" />
                                    <span className="text-white text-[10px] tracking-widest">LIVE</span>
                                </div>
                            </div>

                            {/* Capture button */}
                            <div className="px-5 py-5 flex flex-col items-center gap-3">
                                <button
                                    type="button"
                                    onClick={capture}
                                    className="w-full h-13 py-3.5 rounded-2xl bg-primary text-white font-medium tracking-wide flex items-center justify-center gap-2 shadow-xl shadow-primary/30 hover:scale-[1.02] active:scale-95 transition-transform text-sm"
                                >
                                    <Camera size={18} /> Capture Photo
                                </button>
                                <button
                                    type="button"
                                    onClick={stopCamera}
                                    className="text-slate-400 text-xs hover:text-white transition-colors"
                                >
                                    Cancel
                                </button>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default CameraCapture;
