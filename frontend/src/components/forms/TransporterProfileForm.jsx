import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Truck, User, Shield, Navigation,
    Camera, Upload, ChevronRight, ChevronLeft,
    Check, Info, X, FileText,
    AlertCircle, ShieldCheck, Loader2, ScanFace,
    LocateFixed, Package, Briefcase, MapPin, ChevronDown, Landmark,
    ToggleLeft, ToggleRight
} from 'lucide-react';
import { logisticsService } from '../../services/logistics';
import { locationData } from '../../services/locationData';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/auth';
import BankKycVerifier from './BankKycVerifier';
import CameraCapture from '../common/CameraCapture';
import { useOptions } from '../../hooks/useOptions';


// Face Verification is ALWAYS section 1 for new/unverified transporters.
// If already verified, face section is hidden and all others shift by 1.
const buildTransporterSections = (isAlreadyVerified) => [
    ...(!isAlreadyVerified ? [{ id: 1, title: 'Face Check', icon: ScanFace }] : []),
    { id: !isAlreadyVerified ? 2 : 1, title: 'Identity', icon: Briefcase },
    { id: !isAlreadyVerified ? 3 : 2, title: 'Fleet Specs', icon: Truck },
    { id: !isAlreadyVerified ? 4 : 3, title: 'KYC & ID', icon: Shield },
    { id: !isAlreadyVerified ? 5 : 4, title: 'Payout & Bank', icon: Landmark },
    { id: !isAlreadyVerified ? 6 : 5, title: 'Terms', icon: ShieldCheck },
];

const BUSINESS_TYPES = [
    { value: 'OWNER', label: 'Individual Owner' },
    { value: 'AGENT', label: 'Logistics Agent' },
    { value: 'RENTAL', label: 'Rental Service' },
    { value: 'COMPANY', label: 'Registered Company' }
];

const VEHICLE_TYPES = [
    { value: 'OPEN', label: 'Open Bed Truck' },
    { value: 'CLOSED', label: 'Closed Container' },
    { value: 'REFRIGERATED', label: 'Refrigerated Unit' },
    { value: 'COLD_CHAIN', label: 'Advanced Cold Chain' }
];

const TransporterProfileForm = ({ onComplete, initialData }) => {
    const { user: authUser } = useAuth();
    const { options } = useOptions();

    const isAlreadyVerified = !!(initialData?.is_verified || initialData?.kyc_status === 'APPROVED' || authUser?.id_verified);
    const SECTIONS = buildTransporterSections(isAlreadyVerified);

    const [currentStep, setCurrentStep] = useState(1);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Form data state
    const [formData, setFormData] = useState({
        first_name: initialData?.first_name || authUser?.first_name || '',
        middle_name: initialData?.middle_name || authUser?.middle_name || '',
        last_name: initialData?.last_name || authUser?.last_name || '',
        date_of_birth: initialData?.date_of_birth ? initialData.date_of_birth.split('T')[0] : (authUser?.date_of_birth ? authUser.date_of_birth.split('T')[0] : ''),
        gender: initialData?.gender || authUser?.gender || '',
        business_name: initialData?.business_name || '',
        business_type: initialData?.business_type || 'OWNER',
        vehicle_type: initialData?.vehicle_type || 'OPEN',
        vehicle_number: initialData?.vehicle_number || '',
        capacity_kg: initialData?.capacity_kg || '',
        service_radius_km: initialData?.service_radius_km || 50,
        current_location_lat: initialData?.current_location_lat || null,
        current_location_lng: initialData?.current_location_lng || null,
        face_photo_url: initialData?.face_photo_url || authUser?.photo_url || null,
        license_front_url: initialData?.license_front_url || null,
        license_back_url: initialData?.license_back_url || null,
        rc_book_url: initialData?.rc_book_url || null,
        vehicle_insurance_url: initialData?.vehicle_insurance_url || null,
        pollution_cert_url: initialData?.pollution_cert_url || null,
        permit_url: initialData?.permit_url || null,
        bank_name: initialData?.bank_name || authUser?.bank_name || '',
        ifsc_code: initialData?.ifsc_code || authUser?.ifsc_code || '',
        bank_account_number: initialData?.bank_account_number || authUser?.bank_account_number || '',
        blank_check_url: initialData?.blank_check_url || authUser?.blank_check_url || null,
        payout_enabled: initialData?.payout_enabled || true,
    });

    // Sub-states for UI
    const [uploadedPhoto, setUploadedPhoto] = useState(initialData?.face_photo_url || null);
    const [cameraPhoto, setCameraPhoto] = useState(null);
    const [faceChecking, setFaceChecking] = useState(false);
    const [faceMatch, setFaceMatch] = useState(null);
    const [faceVerified, setFaceVerified] = useState(
        !!(initialData?.is_verified || authUser?.id_verified || (initialData?.face_photo_url && (initialData.face_photo_url.startsWith('http') || initialData.face_photo_url.startsWith('/uploads'))))
    );
    const [bankKycVerified, setBankKycVerified] = useState(!!(initialData?.bank_verified || authUser?.bank_verified));
    const [uploadingFiles, setUploadingFiles] = useState({});

    useEffect(() => {
        if (!initialData) return;

        setFormData({
            first_name: initialData.first_name || authUser?.first_name || '',
            middle_name: initialData.middle_name || authUser?.middle_name || '',
            last_name: initialData.last_name || authUser?.last_name || '',
            date_of_birth: initialData.date_of_birth
                ? initialData.date_of_birth.split('T')[0]
                : (authUser?.date_of_birth ? authUser.date_of_birth.split('T')[0] : ''),
            gender: initialData.gender || authUser?.gender || '',
            business_name: initialData.business_name || '',
            business_type: initialData.business_type || 'OWNER',
            vehicle_type: initialData.vehicle_type || 'OPEN',
            vehicle_number: initialData.vehicle_number || '',
            capacity_kg: initialData.capacity_kg || '',
            service_radius_km: initialData.service_radius_km || 50,
            current_location_lat: initialData.current_location_lat || null,
            current_location_lng: initialData.current_location_lng || null,
            face_photo_url: initialData.face_photo_url || authUser?.photo_url || null,
            license_front_url: initialData.license_front_url || null,
            license_back_url: initialData.license_back_url || null,
            rc_book_url: initialData.rc_book_url || null,
            vehicle_insurance_url: initialData.vehicle_insurance_url || null,
            pollution_cert_url: initialData.pollution_cert_url || null,
            permit_url: initialData.permit_url || null,
            bank_name: initialData.bank_name || authUser?.bank_name || '',
            ifsc_code: initialData.ifsc_code || authUser?.ifsc_code || '',
            bank_account_number: initialData.bank_account_number || authUser?.bank_account_number || '',
            blank_check_url: initialData.blank_check_url || authUser?.blank_check_url || null,
            payout_enabled: initialData.payout_enabled ?? true,
        });

        setUploadedPhoto(initialData.face_photo_url || authUser?.photo_url || null);
        setFaceVerified(!!(initialData.is_verified || initialData.kyc_status === 'APPROVED' || authUser?.id_verified));
        setBankKycVerified(!!(initialData.bank_verified || authUser?.bank_verified));
    }, [initialData, authUser]);

    const [termsAccepted, setTermsAccepted] = useState(false);
    const [termsText, setTermsText] = useState('');

    useEffect(() => {
        const fetchTerms = async () => {
            try {
                const res = await authService.getTerms('transporter');
                if (res?.data?.terms_text) {
                    setTermsText(res.data.terms_text);
                }
            } catch (err) {
                console.error("Failed to fetch T&C:", err);
            }
        };
        fetchTerms();
    }, []);

    // ── Cross-Role Verification Lock ──
    const isVerified = initialData?.is_verified === true || authUser?.id_verified === true;
    const isLocked = (fieldName) => {
        if (fieldName === 'mobile_number') return true;
        const IDENTITY_FIELDS = ['first_name', 'middle_name', 'last_name', 'date_of_birth', 'gender', 'face_photo_url'];
        const BANK_FIELDS = ['bank_account_number', 'ifsc_code', 'bank_name'];

        // Lock fields if they are already populated from authUser (collected during another role's onboarding)
        if (IDENTITY_FIELDS.includes(fieldName) && !!authUser?.[fieldName]) return true;
        if (BANK_FIELDS.includes(fieldName) && !!authUser?.[fieldName]) return true;

        // Lock if verified from current profile OR from any other role AND the field has data
        if ((isVerified || authUser?.id_verified) && IDENTITY_FIELDS.includes(fieldName) && !!formData[fieldName]) return true;
        if ((initialData?.bank_verified || authUser?.bank_verified) && BANK_FIELDS.includes(fieldName) && !!formData[fieldName]) return true;
        return false;
    };


    const handleResetFaceVerification = () => {
        setFaceVerified(false);
        setFaceMatch(null);
        setCameraPhoto(null);
        setUploadedPhoto(null);
        setFormData(prev => ({ ...prev, face_photo_url: null }));
    };

    // Auto-clear error
    useEffect(() => {
        if (error) {
            const timer = setTimeout(() => setError(''), 5000);
            return () => clearTimeout(timer);
        }
    }, [error]);

    // Face verification trigger
    useEffect(() => {
        if (!uploadedPhoto || !cameraPhoto || (typeof uploadedPhoto === 'string' && uploadedPhoto.startsWith('http'))) return;

        const checkFaces = async () => {
            setFaceChecking(true);
            try {
                const res = await logisticsService.verifyFace(uploadedPhoto, cameraPhoto);
                setFaceMatch(res.data);
                if (res.data.matched) {
                    setFaceVerified(true);
                    setFormData(prev => ({ ...prev, face_photo_url: uploadedPhoto }));
                }
            } catch (err) {
                console.error("Face verify error:", err);
                const errorMsg = err.response?.data?.detail || "Verification failed. Please try again.";
                if (typeof errorMsg === 'string' && errorMsg.includes("already completed and verified")) {
                    setFaceVerified(true);
                    setFaceMatch(null);
                } else {
                    setFaceMatch({ matched: false, errorMsg });
                }
            } finally {
                setFaceChecking(false);
            }
        };
        checkFaces();
    }, [uploadedPhoto, cameraPhoto]);



    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleFileUpload = async (field, e) => {
        const file = e.target.files[0];
        if (!file) return;

        const isImage = file.type.startsWith('image/');
        const isVideo = file.type.startsWith('video/');
        const limit = isImage ? 2 * 1024 * 1024 : (isVideo ? 15 * 1024 * 1024 : 5 * 1024 * 1024);
        if (file.size > limit) {
            setError(`File size must be under ${isImage ? '2MB' : (isVideo ? '15MB' : '5MB')}`);
            return;
        }

        const reader = new FileReader();
        reader.onload = async (ev) => {
            const base64 = ev.target.result;
            setFormData(prev => ({ ...prev, [field]: base64 }));
            if (field === 'face_photo_url') {
                setUploadedPhoto(base64);
                setFaceMatch(null);
            }

            // Cloud upload integration
            setUploadingFiles(prev => ({ ...prev, [field]: true }));
            try {
                const res = await authService.uploadFile(file);
                setFormData(prev => ({ ...prev, [field]: res.data.url }));
                if (field === 'face_photo_url') {
                    setUploadedPhoto(res.data.url);
                }
            } catch (err) {
                setError(`Failed to upload ${field.replace('_url', '').replace('_', ' ')}. Please try again.`);
                setFormData(prev => ({ ...prev, [field]: null }));
                if (field === 'face_photo_url') {
                    setUploadedPhoto(null);
                }
            } finally {
                setUploadingFiles(prev => ({ ...prev, [field]: false }));
            }
        };
        reader.readAsDataURL(file);
    };

    const handleSubmit = async () => {
        const err = validateStep();
        if (err) {
            setError(err);
            return;
        }
        setLoading(true);
        try {
            if (initialData?.id) {
                await logisticsService.updateProfile(formData);
            } else {
                await logisticsService.register(formData);
            }
            if (onComplete) onComplete();
        } catch (err) {
            const detail = err.response?.data?.detail;
            setError(Array.isArray(detail) ? detail.map(e => e.msg).join(', ') : (detail || "Failed to save profile."));
        } finally {
            setLoading(false);
        }
    };

    const isFaceCheckStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Face Check';
    const isIdentityStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Identity';
    const isFleetStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Fleet Specs';
    const isKycStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'KYC & ID';
    const isPayoutStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Payout & Bank';
    const isTermsStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Terms';

    const validateStep = () => {
        if (isFaceCheckStep(currentStep)) {
            if (!faceVerified) return "Face verification is required";
        }
        if (isIdentityStep(currentStep)) {
            if (!formData.first_name?.trim()) return "First name is required";
            if (!formData.last_name?.trim()) return "Last name is required";
            if (!formData.date_of_birth) return "Date of birth is required";
            
            const dob = new Date(formData.date_of_birth);
            const today = new Date();
            let age = today.getFullYear() - dob.getFullYear();
            const m = today.getMonth() - dob.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
                age--;
            }
            if (age < 18) {
                return "Transporters must be at least 18 years old.";
            }

            if (!formData.business_name?.trim()) return "Business name is required";
            if (!formData.business_type) return "Business structure is required";
        }
        if (isFleetStep(currentStep)) {
            if (!formData.vehicle_type) return "Vehicle type is required";
            if (!formData.vehicle_number?.trim()) return "Vehicle number is required";
            if (!formData.capacity_kg) return "Capacity is required";
        }
        if (isKycStep(currentStep)) {
            // KYC docs required if not already verified
            const kycFields = ["license_front_url", "rc_book_url", "vehicle_insurance_url"];
            for (const field of kycFields) {
                if (!formData[field] && !isVerified) return `${field.replace(/_/g, ' ')} is required`;
            }
        }
        if (isPayoutStep(currentStep)) {
            if (!formData.blank_check_url && !(initialData?.bank_verified || authUser?.bank_verified)) return "Blank check is required";
            if (!bankKycVerified && !(initialData?.bank_verified || authUser?.bank_verified)) return "Bank account verification is required";
        }
        if (isTermsStep(currentStep)) {
            if (!termsAccepted) return "You must accept the Terms & Conditions to continue";
        }
        return null;
    };

    const nextStep = () => {
        const err = validateStep();
        if (err) {
            setError(err);
            return;
        }
        if (currentStep < SECTIONS.length) setCurrentStep(currentStep + 1);
    };

    const prevStep = () => {
        setError(null);
        setCurrentStep(prev => Math.max(prev - 1, 1));
    };


    // Internal components for clean code


    return (
        <div className="max-w-4xl mx-auto">
            {/* Progress Stepper */}
            <div className="flex items-center justify-between mb-8 px-4 relative">
                <div className="absolute top-1/2 left-0 w-full h-0.5 bg-slate-100 -translate-y-1/2" />
                <div className="absolute top-1/2 left-0 h-0.5 bg-[#E05C1A] transition-all duration-700 -translate-y-1/2" style={{ width: `${((currentStep - 1) / (SECTIONS.length - 1)) * 100}%` }} />

                {SECTIONS.map((section) => (
                    <div key={section.id} className="relative z-10 flex flex-col items-center gap-4">
                        <div
                            className={`size-14 rounded-[12px] flex items-center justify-center transition-all duration-500 border-2 ${currentStep >= section.id ? 'bg-[#E05C1A] text-white border-[#E05C1A]' : 'bg-white text-slate-300 border-slate-200'
                                }`}
                        >
                            <section.icon size={20} />
                        </div>
                        <span className={`text-[10px] font-black uppercase tracking-[0.2em] ${currentStep >= section.id ? 'text-slate-900' : 'text-slate-400'}`}>
                            {section.title}
                        </span>
                    </div>
                ))}
            </div>

            <div className="bg-white rounded-[12px] shadow-sm border border-slate-200 overflow-hidden">
                <div className="p-8">
                    <AnimatePresence mode="wait">
                        <motion.div
                            key={currentStep}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            className="min-h-0"
                        >
                            {/* Face Verification - Step 1 for new users */}
                            {isFaceCheckStep(currentStep) && (
                                <div className="space-y-6">
                                    <div className="flex items-center gap-6 mb-6">
                                        <div className="size-14 rounded-3xl bg-orange-50 flex items-center justify-center text-[#E05C1A] border border-orange-200">
                                            <ScanFace size={24} />
                                        </div>
                                        <div className="flex-1 text-left">
                                            <h2 className="text-2xl font-black text-black tracking-tight uppercase leading-none mb-1">Face Verification</h2>
                                            <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">Complete biometric verification before proceeding</p>
                                        </div>
                                    </div>

                                    {faceVerified ? (
                                        <div className="flex items-center justify-between bg-orange-50 border border-orange-200 rounded-[12px] p-6">
                                            <div className="flex items-center gap-5">
                                                <div className="size-14 rounded-[12px] bg-[#E05C1A] flex items-center justify-center text-white shadow-sm">
                                                    <ShieldCheck size={28} />
                                                </div>
                                                <div className="text-left">
                                                    <p className="text-slate-900 font-black text-lg leading-none uppercase tracking-tight">Face Verified</p>
                                                    <p className="text-[#E05C1A] text-xs font-bold uppercase tracking-widest mt-2">Biometric verification is complete.</p>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-12 text-left">
                                                <div className="space-y-4">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Photo Identification</label>
                                                    <div 
                                                        onClick={() => document.getElementById('transporter-face-photo').click()}
                                                        className={`aspect-video rounded-[12px] border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all relative overflow-hidden ${
                                                            uploadedPhoto ? 'border-[#E05C1A]' : 'border-slate-200 hover:border-[#E05C1A]/30'
                                                        }`}
                                                    >
                                                        {uploadedPhoto && !uploadingFiles['face_photo_url'] ? (
                                                            <img src={uploadedPhoto} className="w-full h-full object-cover" alt="Face" />
                                                        ) : uploadingFiles['face_photo_url'] ? (
                                                            <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                                                                <Loader2 className="animate-spin text-[#E05C1A]" size={32} />
                                                                <p className="text-[10px] font-black uppercase tracking-widest text-[#E05C1A]">Uploading photo...</p>
                                                            </div>
                                                        ) : (
                                                            <>
                                                                <Upload size={24} className="text-slate-350 mb-2" />
                                                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Upload Photo ID</span>
                                                            </>
                                                        )}
                                                        <input id="transporter-face-photo" type="file" hidden accept="image/*" onChange={(e) => handleFileUpload('face_photo_url', e)} />
                                                    </div>
                                                </div>
                                                <div className="space-y-4">
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Face Verification</label>
                                                    <CameraCapture 
                                                        onCapture={(url) => setCameraPhoto(url)} 
                                                        capturedUrl={cameraPhoto} 
                                                        buttonText="Launch Optical Scanner"
                                                    />
                                                </div>
                                            </div>

                                            {/* Status Feedback */}
                                            <div className="min-h-[40px]">
                                                <AnimatePresence mode="wait">
                                                    {faceChecking && (
                                                        <motion.div
                                                            key="checking" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }}
                                                            className="flex items-center gap-4 bg-slate-50 p-6 rounded-[12px] border border-black/5"
                                                        >
                                                            <div className="size-10 rounded-xl bg-[#E05C1A] flex items-center justify-center text-white shadow-sm shrink-0">
                                                                <Loader2 size={20} className="animate-spin" />
                                                            </div>
                                                            <div>
                                                                <p className="text-slate-900 font-black text-sm uppercase tracking-tight">Validating Authenticity</p>
                                                                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-widest">Cross-referencing biometric data...</p>
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                    {!faceChecking && faceMatch && (
                                                        <motion.div
                                                            key="result" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                                                            className={`p-6 rounded-[12px] border flex items-center gap-6 ${faceMatch.matched ? 'bg-[#FFF3EC] border-[#E05C1A]/20 text-black' : 'bg-rose-50 border-rose-200 text-black'
                                                                }`}
                                                        >
                                                            <div className={`size-12 rounded-[12px] flex items-center justify-center text-white shadow-sm shrink-0 ${faceMatch.matched ? 'bg-[#E05C1A]' : 'bg-rose-600 shadow-red-200'
                                                                }`}>
                                                                {faceMatch.matched ? <Check size={28} /> : <ScanFace size={24} />}
                                                            </div>
                                                            <div className="flex-1">
                                                                <p className={`text-sm font-black uppercase tracking-tight leading-none mb-1 ${faceMatch.matched ? 'text-[#E05C1A]' : 'text-red-900'}`}>
                                                                    {faceMatch.matched ? 'Match Confirmed' : 'Verification Mismatch'}
                                                                </p>
                                                                <p className={`text-[10px] font-bold uppercase tracking-widest mt-0.5 ${faceMatch.matched ? 'text-[#E05C1A]/80' : 'text-red-600'}`}>
                                                                    {faceMatch.matched
                                                                        ? 'Identity successfully validated.'
                                                                        : faceMatch.noFace ? 'No face detected. Please retake.' : (faceMatch.errorMsg || 'Photos do not match. Please try again.')}
                                                                </p>
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}

                            {/* Step 2: Identity / Business Details */}
                            {isIdentityStep(currentStep) && (
                                <div className="space-y-6">
                                    <div className="flex items-center gap-6 mb-6">
                                        <div className="size-14 rounded-3xl bg-slate-50 flex items-center justify-center text-black border border-black/5">
                                            <Briefcase size={24} />
                                        </div>
                                        <div className="flex-1">
                                            <h2 className="text-2xl font-black text-black tracking-tight uppercase leading-none mb-1">Business Details</h2>
                                            <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">Enter your business information</p>
                                        </div>
                                        {initialData && (
                                            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl">
                                                <Shield size={13} className="text-amber-600 shrink-0" />
                                                <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider">Identity Locked</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block text-left">First Name</label>
                                            <input type="text" name="first_name" value={formData.first_name} onChange={handleInputChange}
                                                disabled={isLocked('first_name') || !!initialData} placeholder="e.g. Rahul"
                                                className={`w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all placeholder:text-slate-300 ${(isLocked('first_name') || !!initialData) ? 'opacity-70 cursor-not-allowed' : ''}`}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block text-left">Middle Name</label>
                                            <input type="text" name="middle_name" value={formData.middle_name} onChange={handleInputChange}
                                                disabled={isLocked('middle_name') || !!initialData} placeholder="Optional"
                                                className={`w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all placeholder:text-slate-300 ${(isLocked('middle_name') || !!initialData) ? 'opacity-70 cursor-not-allowed' : ''}`}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block text-left">Last Name</label>
                                            <input type="text" name="last_name" value={formData.last_name} onChange={handleInputChange}
                                                disabled={isLocked('last_name') || !!initialData} placeholder="e.g. Kumar"
                                                className={`w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all placeholder:text-slate-300 ${(isLocked('last_name') || !!initialData) ? 'opacity-70 cursor-not-allowed' : ''}`}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block text-left">Date of Birth</label>
                                            <input type="date" name="date_of_birth" value={formData.date_of_birth} onChange={handleInputChange}
                                                disabled={isLocked('date_of_birth') || !!initialData}
                                                max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]}
                                                className={`w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all ${(isLocked('date_of_birth') || !!initialData) ? 'opacity-70 cursor-not-allowed' : ''}`}
                                            />
                                        </div>
                                        <div>
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block text-left">Gender</label>
                                            <div className="relative">
                                                <select name="gender" value={formData.gender} onChange={handleInputChange}
                                                    disabled={isLocked('gender') || !!initialData}
                                                    className={`w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all appearance-none cursor-pointer ${(isLocked('gender') || !!initialData) ? 'opacity-70 cursor-not-allowed' : ''}`}
                                                >
                                                    <option value="">Select Gender</option>
                                                    {options?.genders?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                                </select>
                                                <ChevronDown size={18} className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-300 pointer-events-none" />
                                            </div>
                                        </div>
                                        <div className="md:col-span-1 text-left">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Service Radius (KM)</label>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    name="service_radius_km"
                                                    value={formData.service_radius_km}
                                                    onChange={handleInputChange}
                                                    className="w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all"
                                                />
                                                <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-350">KM</span>
                                            </div>
                                        </div>
                                        <div className="md:col-span-2 text-left">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Corporate Name / Entity Title</label>
                                            <input
                                                type="text"
                                                name="business_name"
                                                value={formData.business_name}
                                                onChange={handleInputChange}
                                                placeholder="e.g. TITAN LOGISTICS GROUP"
                                                className="w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all placeholder:text-slate-300"
                                            />
                                        </div>
                                        <div className="md:col-span-1 text-left">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1.5 block">Business Structure</label>
                                            <div className="relative">
                                                <select
                                                    name="business_type"
                                                    value={formData.business_type}
                                                    onChange={handleInputChange}
                                                    className="w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all appearance-none cursor-pointer"
                                                >
                                                    <option value="">Select Structure</option>
                                                    {options?.business_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                                </select>
                                                <ChevronDown size={18} className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-350 pointer-events-none" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Step 2: Fleet / Vehicle Details */}
                            {isFleetStep(currentStep) && (
                                <div className="space-y-6">
                                    <div className="flex items-center gap-6 mb-6">
                                        <div className="size-14 rounded-[12px] bg-slate-50 flex items-center justify-center text-slate-800 border border-slate-200 shadow-sm">
                                            <Truck size={24} />
                                        </div>
                                        <div className="text-left">
                                            <h2 className="text-2xl font-serif font-black text-slate-900 tracking-tight uppercase leading-none mb-1">Vehicle Details</h2>
                                            <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">Enter vehicle specifications</p>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="text-left">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Chassis Architecture</label>
                                            <div className="relative">
                                                <select
                                                    name="vehicle_type"
                                                    value={formData.vehicle_type}
                                                    onChange={handleInputChange}
                                                    className="w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all appearance-none cursor-pointer"
                                                >
                                                    <option value="">Select Architecture</option>
                                                    {options?.vehicle_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                                </select>
                                                <ChevronDown size={18} className="absolute right-6 top-1/2 -translate-y-1/2 text-slate-350 pointer-events-none" />
                                            </div>
                                        </div>
                                        <div className="text-left">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Registration Number</label>
                                            <input
                                                type="text"
                                                name="vehicle_number"
                                                value={formData.vehicle_number}
                                                onChange={handleInputChange}
                                                placeholder="e.g. TN-01-AB-1234"
                                                className="w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all uppercase placeholder:text-slate-350"
                                            />
                                        </div>
                                        <div className="text-left">
                                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-1 block">Payload Capacity (KG)</label>
                                            <div className="relative">
                                                <input
                                                    type="number"
                                                    name="capacity_kg"
                                                    value={formData.capacity_kg}
                                                    onChange={handleInputChange}
                                                    placeholder="5000"
                                                    className="w-full px-6 py-3 bg-slate-50 border border-slate-200 rounded-[12px] focus:ring-4 focus:ring-orange-500/10 focus:border-[#E05C1A] outline-none font-bold text-slate-900 transition-all"
                                                />
                                                <span className="absolute right-6 top-1/2 -translate-y-1/2 text-[10px] font-black text-slate-300">KG</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {isKycStep(currentStep) && (
                                <div className="space-y-6">
                                    <div className="flex items-center gap-6 mb-6">
                                        <div className="size-14 rounded-[12px] bg-slate-50 flex items-center justify-center text-slate-800 border border-slate-200 shadow-sm">
                                            <Shield size={24} />
                                        </div>
                                        <div className="text-left">
                                            <h2 className="text-2xl font-serif font-black text-slate-900 tracking-tight uppercase leading-none mb-1">KYC Cryptography</h2>
                                            <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">Verify and authenticate unit documentation</p>
                                        </div>
                                    </div>

                                    <div className="space-y-12">
                                        {/* Document Uplinks */}

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            {[
                                                { label: 'License (Front)', id: 'license_front_url', icon: FileText },
                                                { label: 'License (Back)', id: 'license_back_url', icon: FileText },
                                                { label: 'RC Book Book', id: 'rc_book_url', icon: Truck },
                                                { label: 'Insurance Policy', id: 'vehicle_insurance_url', icon: ShieldCheck },
                                            ].map((doc) => (
                                                <div key={doc.id}>
                                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 mb-3 block">{doc.label}</label>
                                                    <div className={`flex items-center justify-between p-5 bg-white border rounded-[12px] transition-all group relative overflow-hidden ${initialData ? 'border-slate-200 cursor-not-allowed opacity-70' : formData[doc.id] ? 'border-[#E05C1A] cursor-pointer' : 'border-slate-200 hover:border-[#E05C1A] cursor-pointer'}`}>
                                                        {uploadingFiles[doc.id] ? (
                                                            <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex items-center justify-center gap-2">
                                                                <Loader2 size={16} className="animate-spin text-[#E05C1A]" />
                                                                <span className="text-[10px] font-black uppercase tracking-widest text-[#E05C1A]">Uploading...</span>
                                                            </div>
                                                        ) : null}
                                                        <div className="flex items-center gap-4">
                                                            <div className={`size-10 rounded-[8px] flex items-center justify-center ${formData[doc.id] ? 'bg-[#E05C1A] text-white' : 'bg-white text-slate-350 border border-slate-200'}`}>
                                                                {formData[doc.id] ? <Check size={18} /> : <doc.icon size={18} />}
                                                            </div>
                                                            <span className={`text-[10px] font-black uppercase tracking-widest ${formData[doc.id] ? 'text-slate-800' : 'text-slate-400 group-hover:text-[#E05C1A]'}`}>
                                                                {formData[doc.id] ? 'Uploaded' : 'Missing'}
                                                            </span>
                                                        </div>
                                                        {!initialData && (
                                                            <button
                                                                onClick={(e) => { e.stopPropagation(); document.getElementById(doc.id).click(); }}
                                                                className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-[#E05C1A]"
                                                                disabled={uploadingFiles[doc.id]}
                                                            >
                                                                {formData[doc.id] ? 'Re-Upload' : 'Upload'}
                                                            </button>
                                                        )}
                                                        {initialData && (
                                                            <span className="text-[10px] font-black text-amber-600 uppercase tracking-widest">Locked</span>
                                                        )}
                                                        <input id={doc.id} type="file" hidden disabled={!!initialData} accept="image/*,application/pdf" onChange={(e) => handleFileUpload(doc.id, e)} />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            )}

                            {isPayoutStep(currentStep) && (
                                <div className="space-y-10">

                                    <div className="flex items-center gap-6 mb-6">
                                        <div className="size-14 rounded-[12px] bg-slate-50 flex items-center justify-center text-slate-800 border border-slate-200 shadow-sm">
                                            <Landmark size={24} />
                                        </div>
                                        <div className="text-left">
                                            <h2 className="text-2xl font-serif font-black text-slate-900 tracking-tight uppercase leading-none mb-1">Payout & Bank Details</h2>
                                            <p className="text-slate-400 font-bold text-[10px] uppercase tracking-widest">Verify your bank account for automated delivery payouts</p>
                                        </div>
                                    </div>

                                    {/* Live Bank KYC Verifier */}
                                    <BankKycVerifier
                                        formData={formData}
                                        readOnly={isLocked('bank_account_number')}
                                        onChange={(updates) => {
                                            setFormData(prev => ({ ...prev, ...updates }));
                                            if (updates.blank_check_url) setError('');
                                        }}
                                        onVerified={(verified) => {
                                            setBankKycVerified(verified);
                                            setFormData(prev => ({ ...prev, bank_verified: verified }));
                                        }}
                                        showUploadWarning={error && error.toLowerCase().includes('blank check')}
                                    />

                                    {/* Payout Policy */}
                                    <div className="bg-[#FFF1EE] border border-orange-100 rounded-[12px] p-8 space-y-4">
                                        <div className="flex items-center gap-3">
                                            <div className="size-10 rounded-xl bg-[#E05C1A] flex items-center justify-center text-white shadow-sm">
                                                <Info size={20} />
                                            </div>
                                            <h4 className="text-slate-900 font-bold uppercase tracking-tight">Automated Payout Policy</h4>
                                        </div>
                                        <ul className="space-y-3 text-xs text-slate-600 font-bold uppercase tracking-widest">
                                            <li className="flex items-start gap-3">
                                                <div className="size-1.5 rounded-full bg-[#E05C1A] mt-1.5 shrink-0" />
                                                <span>Earnings are automatically calculated based on completed delivery milestones.</span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <div className="size-1.5 rounded-full bg-[#E05C1A] mt-1.5 shrink-0" />
                                                <span>Once the buyer confirms receipt of the goods, the amount is transferred to this account.</span>
                                            </li>
                                            <li className="flex items-start gap-3">
                                                <div className="size-1.5 rounded-full bg-[#E05C1A] mt-1.5 shrink-0" />
                                                <span>Standard processing time is 48 business hours after delivery confirmation.</span>
                                            </li>
                                        </ul>
                                    </div>

                                    {/* Payout Toggle */}
                                    <label className="flex items-center gap-4 cursor-pointer group bg-orange-50 border border-orange-200 rounded-[12px] p-6 transition-all hover:bg-orange-100/30">
                                        <div className={`size-7 rounded-xl border-2 flex items-center justify-center transition-all ${formData.payout_enabled ? 'bg-[#E05C1A] border-[#E05C1A] text-white shadow-sm' : 'bg-white border-slate-200 group-hover:border-[#E05C1A]'}`}>
                                            {formData.payout_enabled && <Check size={16} strokeWidth={4} />}
                                        </div>
                                        <input type="checkbox" name="payout_enabled" checked={formData.payout_enabled} onChange={(e) => setFormData(prev => ({ ...prev, payout_enabled: e.target.checked }))} className="hidden" />
                                        <div className="flex-1 text-left">
                                            <span className="text-slate-900 font-black text-sm uppercase tracking-tight block">Enable Automated Payouts</span>
                                            <span className="text-[#E05C1A] text-[10px] font-black uppercase tracking-[0.2em] mt-0.5">Highly recommended for faster settlement</span>
                                        </div>
                                    </label>
                                </div>
                            )}

                            {isTermsStep(currentStep) && (
                                <div className="space-y-10">

                                    {/* Terms and Conditions Section */}
                                    <div>
                                        <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide mb-3 flex items-center gap-2">
                                            <FileText size={16} className="text-[#E05C1A]" />
                                            Legal & Compliance
                                        </h3>
                                        
                                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 max-h-64 overflow-y-auto mb-4 custom-scrollbar">
                                            <p className="text-xs text-slate-600 font-medium whitespace-pre-wrap leading-relaxed">
                                                {termsText || "Loading terms and conditions..."}
                                            </p>
                                        </div>

                                        <label className="flex items-start gap-3 cursor-pointer group">
                                            <div className="relative flex items-center justify-center mt-0.5">
                                                <input
                                                    type="checkbox"
                                                    className="peer sr-only"
                                                    checked={termsAccepted}
                                                    required
                                                    onChange={(e) => {
                                                        setTermsAccepted(e.target.checked);
                                                        if (e.target.checked) setError('');
                                                    }}
                                                />
                                                <div className="w-5 h-5 rounded border-2 border-slate-300 peer-checked:bg-[#E05C1A] peer-checked:border-[#E05C1A] flex items-center justify-center transition-colors group-hover:border-[#E05C1A]">
                                                    <Check size={14} className="text-white opacity-0 peer-checked:opacity-100 transition-opacity" />
                                                </div>
                                            </div>
                                            <div>
                                                <span className="text-sm font-bold text-slate-800 select-none">
                                                    I have read and agree to the Terms & Conditions
                                                </span>
                                                <p className="text-[10px] text-slate-500 font-medium select-none mt-0.5">
                                                    By checking this box, you confirm that you legally bind yourself to the agreements above.
                                                </p>
                                            </div>
                                        </label>
                                    </div>
                                </div>
                            )}

                        </motion.div>
                    </AnimatePresence>

                    {/* Navigation Actions */}
                    <div className="mt-6 pt-6 border-t border-slate-200 flex items-center justify-between">
                        <button
                            onClick={prevStep}
                            disabled={currentStep === 1 || loading}
                            className={`flex items-center gap-4 px-8 py-4 rounded-[12px] text-[10px] font-black uppercase tracking-widest transition-all ${currentStep === 1 ? 'text-slate-200 cursor-not-allowed' : 'text-slate-700 hover:text-[#E05C1A]'
                                }`}
                        >
                            <ChevronLeft size={18} /> Back
                        </button>

                        <div className="flex gap-4">
                            {error && (
                                <div className="flex items-center gap-3 bg-rose-50 px-6 rounded-[12px] border border-rose-100 text-rose-600 text-[10px] font-black uppercase tracking-widest animate-in fade-in slide-in-from-right-4">
                                    <AlertCircle size={14} /> {error}
                                </div>
                            )}

                            {currentStep < SECTIONS.length ? (
                                <button
                                    onClick={nextStep}
                                    disabled={Object.values(uploadingFiles).some(Boolean)}
                                    className="flex items-center gap-4 px-10 py-4 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-[12px] font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 group disabled:bg-slate-300"
                                >
                                    Next <ChevronRight size={18} className="group-hover:translate-x-1 transition-transform" />
                                </button>
                            ) : (
                                <button
                                    onClick={handleSubmit}
                                    disabled={loading || Object.values(uploadingFiles).some(Boolean)}
                                    className={`flex items-center gap-4 px-10 py-4 rounded-[12px] text-white font-black text-[10px] uppercase tracking-widest transition-all active:scale-95 ${loading || Object.values(uploadingFiles).some(Boolean) ? 'bg-slate-300 cursor-not-allowed' : 'bg-[#E05C1A] hover:bg-[#C94D12]'
                                        }`}
                                >
                                    {loading ? 'SAVING...' : (
                                        <>Save Profile <ShieldCheck size={18} /></>
                                    )}
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TransporterProfileForm;
