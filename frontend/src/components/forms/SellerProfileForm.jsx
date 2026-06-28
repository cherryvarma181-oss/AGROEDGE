import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    User, MapPin, Shield,
    Camera, Upload, ChevronRight, ChevronLeft,
    Check, X, ShieldX, FileCheck, ScanFace,
    Loader2, LocateFixed, Navigation, Wallet, Landmark, Info, Search, ShieldCheck, FileText, AlertCircle
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { sellerService } from '../../services/seller';
import { locationData } from '../../services/locationData';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/auth';
import BankKycVerifier from './BankKycVerifier';
import CameraCapture from '../common/CameraCapture';
import { useOptions } from '../../hooks/useOptions';


// Face Verification is ALWAYS section 1 for new/unverified sellers.
// If already verified, the face section is hidden and all subsequent IDs shift by 1.
const buildSellerSections = (isAlreadyVerified) => [
    ...(!isAlreadyVerified ? [{ id: 1, title: 'Face Check', icon: ScanFace }] : []),
    { id: !isAlreadyVerified ? 2 : 1, title: 'Personal Info', icon: User },
    { id: !isAlreadyVerified ? 3 : 2, title: 'Business Location', icon: MapPin },
    { id: !isAlreadyVerified ? 4 : 3, title: 'Professional Profile', icon: Shield },
    { id: !isAlreadyVerified ? 5 : 4, title: 'KYC & ID', icon: FileCheck },
    { id: !isAlreadyVerified ? 6 : 5, title: 'Payout & Bank', icon: Wallet },
    { id: !isAlreadyVerified ? 7 : 6, title: 'Terms', icon: ShieldCheck },
];

const SellerProfileForm = ({ onSuccess, initialData }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const { user: authUser } = useAuth();
    const { options } = useOptions();

    const isAlreadyVerified = !!(initialData?.photo_verified || initialData?.id_verified || initialData?.kyc_status === 'APPROVED');
    const SECTIONS = buildSellerSections(isAlreadyVerified);
    const maxSteps = SECTIONS.length;

    const isFaceCheckStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Face Check';
    const isTermsStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Terms';
    const isPersonalInfoStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Personal Info';
    const isLocationStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Business Location';
    const isProfStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Professional Profile';
    const isKycStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'KYC & ID';
    const isPayoutStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Payout & Bank';

    const currentStep = parseInt(searchParams.get('step')) || 1;
    const setCurrentStep = (step) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('step', step);
        setSearchParams(newParams);
    };

    useEffect(() => {
        if (!initialData && authUser && !searchParams.has('step')) {
            // Always start at step 1 (face verification for new sellers)
            // If already verified, face step is absent so step 1 = Personal Info
        }
    }, [initialData, authUser, searchParams, setCurrentStep]);

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
    const [isUploadingDoc, setIsUploadingDoc] = useState(false);
    const [uploadedPhoto, setUploadedPhoto] = useState(null);
    const [cameraPhoto, setCameraPhoto] = useState(null);
    const [faceMatch, setFaceMatch] = useState(null);
    const [faceChecking, setFaceChecking] = useState(false);
    const [pincodeLoading, setPincodeLoading] = useState(false);
    const [detectedVillages, setDetectedVillages] = useState([]);
    const [districtData, setDistrictData] = useState([]);
    const [showPincodeSuggestions, setShowPincodeSuggestions] = useState(false);
    const [bankKycVerified, setBankKycVerified] = useState(false);

    useEffect(() => {
        if (initialData?.photo_url) {
            setUploadedPhoto(initialData.photo_url);
        }
    }, [initialData]);

    // Face verification logic - triggers when both photos are available
    useEffect(() => {
        if (!uploadedPhoto || !cameraPhoto) return;
        
        const verifyFaceMatch = async () => {
            setFaceChecking(true);
            setFaceMatch(null);
            try {
                const res = await sellerService.verifyFace(uploadedPhoto, cameraPhoto);
                const data = res.data;
                
                if (data.status === 'Error') {
                    setFaceMatch({
                        matched: false,
                        confidence: '0%',
                        status: 'Error',
                        errorMsg: data.error_msg ?? 'Face verification failed. Please try again.'
                    });
                    return;
                }
                
                const matched = data.matched === true;
                setFaceMatch({
                    matched,
                    confidence: data.confidence ?? '0%',
                    status: data.status ?? (matched ? 'Match' : 'No Match')
                });
                
                if (matched) {
                    setFormData(prev => ({ ...prev, photo_verified: true }));
                }
            } catch (err) {
                console.error('Face verification error:', err);
                setFaceMatch({
                    matched: false,
                    confidence: '0%',
                    status: 'Error',
                    errorMsg: err.response?.data?.detail || 'Face verification service error. Please try again.'
                });
            } finally {
                setFaceChecking(false);
            }
        };
        
        verifyFaceMatch();
    }, [uploadedPhoto, cameraPhoto]);



    const [formData, setFormData] = useState(() => {
        if (initialData) {
            return {
                ...initialData,
                date_of_birth: initialData.date_of_birth ? new Date(initialData.date_of_birth).toISOString().split('T')[0] : '',
            };
        }
        
        // Base fallback hydrated from cross-role KYC via AuthContext
        const baseData = {
            first_name: authUser?.first_name || '', middle_name: authUser?.middle_name || '', last_name: authUser?.last_name || '', gender: authUser?.gender || 'Male',
            mobile_number: authUser?.mobile_number || '', education_level: authUser?.education_level || '',
            farming_experience_years: 0, preferred_language: authUser?.preferred_language || 'English',
            date_of_birth: authUser?.date_of_birth ? new Date(authUser.date_of_birth).toISOString().split('T')[0] : '',
            photo_url: authUser?.photo_url || null, camera_capture_url: null, photo_verified: false,
            country: authUser?.country || '', state: authUser?.state || '', district: authUser?.district || '',
            village: authUser?.village || '', pincode: authUser?.pincode || '',
            latitude: null, longitude: null, total_landholding: 0.1,
            soil_test_history: false, irrigation_type: 'Rainfed', crops_familiar_with: [],
            id_type: authUser?.id_type || 'Aadhaar', id_number: authUser?.id_number || '',
            id_document_url: authUser?.id_document_url || null,
            blank_check_url: authUser?.blank_check_url || null,
            bank_account_number: authUser?.bank_account_number || '', ifsc_code: authUser?.ifsc_code || '',
            bank_name: authUser?.bank_name || '', bank_verified: authUser?.bank_verified || false, payout_enabled: true
        };

        const draftKey = authUser?.user_id ? `seller_profile_draft_${authUser.user_id}` : 'seller_profile_draft';
        const savedDraft = localStorage.getItem(draftKey);
        if (savedDraft) {
            try {
                const draft = JSON.parse(savedDraft);
                // Merge draft with baseData, but force authUser's cross-role KYC fields to win if they exist
                return {
                    ...baseData,
                    ...draft,
                    first_name: authUser?.first_name || draft.first_name || '',
                    last_name: authUser?.last_name || draft.last_name || '',
                    date_of_birth: authUser?.date_of_birth ? new Date(authUser.date_of_birth).toISOString().split('T')[0] : draft.date_of_birth || '',
                    id_number: authUser?.id_number || draft.id_number || '',
                    bank_account_number: authUser?.bank_account_number || draft.bank_account_number || ''
                };
            } catch (e) {}
        }
        return baseData;
    });

    const [termsAccepted, setTermsAccepted] = useState(false);
    const [termsText, setTermsText] = useState('');

    useEffect(() => {
        const fetchTerms = async () => {
            try {
                const res = await authService.getTerms('seller');
                if (res?.data?.terms_text) {
                    setTermsText(res.data.terms_text);
                }
            } catch (err) {
                console.error("Failed to fetch T&C:", err);
            }
        };
        fetchTerms();
    }, []);

    useEffect(() => {
        if (!initialData && authUser?.user_id) {
            try {
                // Exclude large image data to prevent QuotaExceededError
                const { photo_url, id_document_url, camera_capture_url, ...draftData } = formData;
                localStorage.setItem(`seller_profile_draft_${authUser.user_id}`, JSON.stringify(draftData));
            } catch (err) {
                console.warn("Failed to save seller profile draft to localStorage:", err);
            }
        }
    }, [formData, initialData, authUser?.user_id]);

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
    };

    // ── Cross-Role Verification Lock ──
    const isVerified = initialData?.id_verified === true;
    const isLocked = (fieldName) => {
        if (fieldName === 'mobile_number') return true;
        const IDENTITY_FIELDS = ['first_name', 'middle_name', 'last_name', 'date_of_birth', 'gender', 'id_type', 'id_number', 'id_document_url', 'photo_url'];
        const BANK_FIELDS = ['bank_account_number', 'ifsc_code', 'bank_name'];

        // Lock fields if they are already populated from authUser (collected during another role's onboarding)
        if (IDENTITY_FIELDS.includes(fieldName) && !!authUser?.[fieldName]) return true;
        if (BANK_FIELDS.includes(fieldName) && !!authUser?.[fieldName]) return true;

        // Lock if verified from current profile OR from any other role AND the field has data
        if ((isVerified || authUser?.id_verified) && IDENTITY_FIELDS.includes(fieldName) && !!formData[fieldName]) return true;
        if ((initialData?.bank_verified || authUser?.bank_verified) && BANK_FIELDS.includes(fieldName) && !!formData[fieldName]) return true;
        return false;
    };

    const validateCurrentStep = () => {
        if (isFaceCheckStep(currentStep)) {
            const hasStoredBiometricVerification = formData.photo_verified || initialData?.photo_verified || initialData?.id_verified || authUser?.id_verified;
            if (!faceMatch?.matched && !hasStoredBiometricVerification) return "Face verification is required to proceed.";
        }
        if (isPersonalInfoStep(currentStep)) {
            if (!formData.first_name?.trim() || formData.first_name.trim().length < 2) return "First name is too short";
            if (!formData.last_name?.trim()) return "Last name is required";
            if (!formData.gender) return "Please select a gender";
            if (!formData.date_of_birth) return "Please select your Date of Birth";
            
            const dob = new Date(formData.date_of_birth);
            const today = new Date();
            let age = today.getFullYear() - dob.getFullYear();
            const m = today.getMonth() - dob.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
                age--;
            }
            if (age < 18) {
                return "Sellers must be at least 18 years old to register.";
            }

            if (!(initialData?.id_verified || authUser?.id_verified)) {
                if (!formData.id_type) return "Please select an ID type";
                if (!formData.id_number?.trim()) return "Please enter your ID number";
            }
        }
        if (isLocationStep(currentStep)) {
            if (!formData.country || !formData.state || !formData.district || !formData.pincode || !formData.village?.trim()) return "Please complete location details";
            if (!formData.latitude || !formData.longitude) return "Please detect GPS coordinates";
        }
        if (isProfStep(currentStep)) {
            if (!formData.education_level) return "Please select education level";
            if (!formData.preferred_language) return "Please select preferred language";
        }
        if (isKycStep(currentStep)) {
            if (!formData.id_document_url && !(initialData?.id_verified || authUser?.id_verified)) return "Please upload ID document";
        }
        if (isPayoutStep(currentStep)) {
            if (!formData.ifsc_code?.trim() || !formData.bank_name?.trim()) return "Please enter a valid IFSC code";
            if (!formData.bank_account_number?.trim()) return "Please enter your account number";
            if (!formData.blank_check_url && !(initialData?.bank_verified || authUser?.bank_verified)) return "Please upload your blank check";
            if (!bankKycVerified && !(initialData?.bank_verified || authUser?.bank_verified)) return "Please verify your bank details using a valid IFSC code";
        }
        if (isTermsStep(currentStep)) {
            if (!termsAccepted) return "You must accept the Terms & Conditions to continue";
        }
        return null;
    };

    const handleNext = () => {
        const error = validateCurrentStep();
        if (error) { setError(error); return; }
        if (currentStep < maxSteps) setCurrentStep(currentStep + 1);
    };

    const handleBack = () => {
        if (currentStep > 1) setCurrentStep(currentStep - 1);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const stepError = validateCurrentStep();
        if (stepError) {
            setError(stepError);
            return;
        }
        setLoading(true);
        setError('');
        try {
            const payload = {
                ...formData,
                farming_experience_years: 0,
                total_landholding: 0.1,
                latitude: formData.latitude ? parseFloat(formData.latitude) : null,
                longitude: formData.longitude ? parseFloat(formData.longitude) : null
            };
            await (initialData ? sellerService.updateProfile(payload) : sellerService.createProfile(payload));
            localStorage.removeItem(`seller_profile_draft_${authUser?.user_id}`);
            onSuccess && onSuccess();
        } catch (err) {
            const detail = err.response?.data?.detail;
            setError(Array.isArray(detail) ? detail.map(e => e.msg).join(', ') : (detail || "Failed to save profile."));
        } finally {
            setLoading(false);
        }
    };

    const renderStep = () => {
        // Step 1: Face Verification (only for new/unverified sellers)
        if (isFaceCheckStep(currentStep)) {
            return (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                    {formData.photo_verified ? (
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-blue-50/50 border border-blue-100 rounded-3xl p-10 text-center space-y-6">
                            <div className="size-24 bg-[#153f86] text-white rounded-full flex items-center justify-center mx-auto shadow-xl shadow-blue-500/20">
                                <ShieldCheck size={48} />
                            </div>
                            <div>
                                <h4 className="text-2xl font-black text-blue-900 mb-2">Biometrics Verified</h4>
                                <p className="text-blue-900/60 font-bold text-sm max-w-sm mx-auto">Your face verification is already completed and securely stored. You may proceed.</p>
                            </div>
                        </motion.div>
                    ) : (
                        <>
                            <div>
                                <h3 className="text-lg font-bold text-slate-900 mb-0.5 flex items-center gap-2">
                                    <ScanFace className="text-[#153f86]" size={20} /> Face Verification
                                </h3>
                                <p className="text-slate-500 text-xs">Upload a reference photo and take a live selfie to verify your identity.</p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-6 rounded-[2.5rem]">
                                <div className="space-y-4">
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Your Photo (Reference)</label>
                                    <div
                                        className={`aspect-square rounded-3xl border-2 border-dashed flex items-center justify-center cursor-pointer transition-all relative ${uploadedPhoto ? 'border-[#153f86] bg-white' : 'border-slate-200 bg-white hover:border-[#153f86]'}`}
                                        onClick={() => document.getElementById('seller-face-photo').click()}
                                        style={uploadedPhoto ? { backgroundImage: `url(${uploadedPhoto})`, backgroundSize: 'cover' } : {}}
                                    >
                                        {!uploadedPhoto && !isUploadingPhoto && <Upload className="text-slate-300" />}
                                        {isUploadingPhoto && (
                                            <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                                                <Loader2 className="animate-spin text-[#153f86]" size={32} />
                                                <p className="text-[10px] font-black uppercase tracking-widest text-[#153f86]">Uploading...</p>
                                            </div>
                                        )}
                                        <input type="file" id="seller-face-photo" hidden accept="image/*" onChange={async (e) => {
                                            const file = e.target.files[0];
                                            if (file) {
                                                if (file.size > 2 * 1024 * 1024) { setError('Photo must be under 2MB'); return; }
                                                const reader = new FileReader();
                                                reader.onload = async (ev) => {
                                                    setUploadedPhoto(ev.target.result);
                                                    setFaceMatch(null);
                                                    setIsUploadingPhoto(true);
                                                    try {
                                                        const res = await authService.uploadFile(file);
                                                        setFormData(p => ({ ...p, photo_url: res.data.url }));
                                                    } catch (err) {
                                                        setError('Failed to upload photo. Please try again.');
                                                        setUploadedPhoto(null);
                                                    } finally { setIsUploadingPhoto(false); }
                                                };
                                                reader.readAsDataURL(file);
                                            }
                                        }} />
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Live Selfie (Camera)</label>
                                    <CameraCapture
                                        onCapture={url => { setCameraPhoto(url); setFormData(p => ({ ...p, camera_capture_url: url })); setFaceMatch(null); }}
                                        capturedUrl={cameraPhoto}
                                    />
                                </div>
                            </div>
                            <AnimatePresence mode="wait">
                                {faceChecking && (
                                    <motion.div className="flex items-center gap-4 bg-blue-50 border border-blue-100 rounded-2xl p-4">
                                        <Loader2 className="animate-spin text-[#153f86]" />
                                        <p className="text-blue-900 font-bold text-sm">Matching Biometrics...</p>
                                    </motion.div>
                                )}
                                {faceMatch && (
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`flex items-center gap-4 border rounded-[2rem] p-5 ${faceMatch.matched ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
                                        <div className={`size-12 rounded-2xl flex items-center justify-center text-white flex-shrink-0 ${faceMatch.matched ? 'bg-emerald-600' : 'bg-red-600'}`}>
                                            {faceMatch.matched ? <Check size={24} /> : <AlertCircle size={24} />}
                                        </div>
                                        <div className="flex-1">
                                            <p className={`font-black text-sm uppercase tracking-widest ${faceMatch.matched ? 'text-emerald-900' : 'text-red-900'}`}>
                                                {faceMatch.matched ? '✓ Verification Successful' : '✗ Face Mismatch Detected'}
                                            </p>
                                            <p className={`text-xs font-medium mt-1 ${faceMatch.matched ? 'text-emerald-700' : 'text-red-700'}`}>
                                                {faceMatch.matched 
                                                    ? `Face Match: VERIFIED (Confidence: ${faceMatch.confidence || '0%'})` 
                                                    : `Face Match: MISMATCH - Please retake the selfie`}
                                            </p>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </>
                    )}
                </motion.div>
            );
        }

        if (isPersonalInfoStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div>
                            <h3 className="text-lg font-bold text-slate-900 mb-0.5 flex items-center gap-2">
                                <User className="text-[#153f86]" size={20} /> Personal Info
                            </h3>
                            <p className="text-slate-500 text-xs">Please provide your details as per your government ID documents.</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">First Name <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <input type="text" name="first_name" value={formData.first_name} onChange={handleInputChange} disabled={isLocked('first_name')} className={`input-field ${isLocked('first_name') ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="First Name" />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Middle Name</label>
                                <input type="text" name="middle_name" value={formData.middle_name} onChange={handleInputChange} disabled={isLocked('middle_name')} className={`input-field ${isLocked('middle_name') ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Optional" />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Last Name <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <input type="text" name="last_name" value={formData.last_name} onChange={handleInputChange} disabled={isLocked('last_name')} className={`input-field ${isLocked('last_name') ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Last Name" />
                            </div>
                            <div className="md:col-span-6 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">DOB <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <input 
                                    type="date" 
                                    name="date_of_birth" 
                                    value={formData.date_of_birth} 
                                    onChange={handleInputChange} 
                                    disabled={isLocked('date_of_birth')}
                                    className={`input-field ${isLocked('date_of_birth') ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} 
                                    max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]}
                                />
                            </div>
                            <div className="md:col-span-6 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Gender <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <select name="gender" value={formData.gender} onChange={handleInputChange} disabled={isLocked('gender')} className={`input-field ${isLocked('gender') ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`}>
                                    {options?.genders?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </div>
                            <div className="md:col-span-6 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">ID Type <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <select name="id_type" value={formData.id_type} onChange={handleInputChange} disabled={isLocked('id_type')} className={`input-field ${isLocked('id_type') ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`}>
                                    {options?.id_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </div>
                            <div className="md:col-span-6 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">ID Number <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <input type="text" name="id_number" value={formData.id_number} onChange={handleInputChange} disabled={isLocked('id_number')} className={`input-field ${isLocked('id_number') ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Enter ID Number" />
                            </div>
                        </div>
                    </motion.div>
                );
        }

        if (isLocationStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div>
                            <h3 className="text-lg font-bold text-slate-900 mb-0.5 flex items-center gap-2">
                                <MapPin className="text-[#153f86]" size={20} /> Business Location
                            </h3>
                            <p className="text-slate-500 text-xs">Define your primary business operations location.</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Country <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <select name="country" value={formData.country} onChange={(e) => setFormData({...formData, country: e.target.value, state:'', district:'', pincode:'', village:''})} className="input-field">
                                    <option value="">Select Country</option>
                                    {locationData.getAllCountries().map(c => <option key={c.isoCode} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">State <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <select name="state" value={formData.state} onChange={(e) => setFormData({...formData, state: e.target.value, district:'', pincode:'', village:''})} className="input-field">
                                    <option value="">Select State</option>
                                    {formData.country && locationData.getStatesByCountry(locationData.getAllCountries().find(c=>c.name===formData.country)?.isoCode).map(s => <option key={s.isoCode} value={s.name}>{s.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">District <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <select name="district" value={formData.district} onChange={(e) => setFormData({...formData, district: e.target.value, village:''})} className="input-field">
                                    <option value="">Select District</option>
                                    {formData.state && locationData.getDistrictsByState(locationData.getAllCountries().find(c=>c.name===formData.country)?.isoCode, locationData.getStatesByCountry(locationData.getAllCountries().find(c=>c.name===formData.country)?.isoCode).find(s=>s.name===formData.state)?.isoCode).map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Pincode <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <input type="text" value={formData.pincode} onChange={async (e) => {
                                    const val = e.target.value;
                                    setFormData(prev => ({...prev, pincode: val}));
                                    if(val.length >= 4) {
                                        setPincodeLoading(true);
                                        const res = await locationData.lookupPincode(formData.country, val);
                                        if(res?.places) { setDistrictData(res.places); setDetectedVillages(res.places.map(p=>p['place name'])); }
                                        setPincodeLoading(false);
                                    }
                                }} className="input-field" placeholder="Enter Pincode" />
                                {pincodeLoading && <Loader2 className="animate-spin absolute right-4 top-9 text-[#153f86]" size={16} />}
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Village / Area <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <select name="village" value={formData.village} onChange={handleInputChange} className="input-field">
                                    <option value="">Select Area</option>
                                    {detectedVillages.map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                        </div>
                        <div className="bg-slate-50 p-4 rounded-2xl flex items-center justify-between">
                            <div>
                                <p className="font-bold text-slate-950 text-xs">GPS Location</p>
                                <p className="text-[10px] text-slate-500">{formData.latitude ? `${formData.latitude}, ${formData.longitude}` : 'Not set'}</p>
                            </div>
                            <button type="button" onClick={() => navigator.geolocation.getCurrentPosition(pos => setFormData(prev=>({...prev, latitude: pos.coords.latitude, longitude: pos.coords.longitude})))} className="px-3 py-1.5 bg-white border rounded-xl text-[#153f86] font-bold text-xs flex items-center gap-1.5"><Navigation size={14}/> Auto-Detect</button>
                        </div>
                    </motion.div>
                );
        }

        if (isProfStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div>
                            <h3 className="text-lg font-bold text-slate-900 mb-0.5 flex items-center gap-2">
                                <Shield className="text-[#153f86]" size={20} /> Professional Profile
                            </h3>
                            <p className="text-slate-500 text-xs">Help us tailor insights to your professional background.</p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Education <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <select name="education_level" value={formData.education_level} onChange={handleInputChange} className="input-field">
                                    <option value="">Select Education</option>
                                    {options?.education_levels?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Language <span className="text-red-500 font-bold ml-0.5">*</span></label>
                                <select name="preferred_language" value={formData.preferred_language} onChange={handleInputChange} className="input-field">
                                    {options?.languages?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                            </div>
                        </div>
                    </motion.div>
                );
        }

        if (isKycStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div className="text-center">
                            <h3 className="text-lg font-bold text-slate-900 mb-0.5">Identity Documentation <span className="text-red-500 font-bold ml-0.5">*</span></h3>
                            <p className="text-slate-500 text-xs">Upload your government ID (Front View).</p>
                        </div>
                        <div
                            className={`w-full max-w-[400px] h-[260px] sm:h-[320px] mx-auto rounded-3xl border-2 border-dashed flex flex-col items-center justify-center ${!isLocked('id_document_url') ? 'cursor-pointer hover:bg-white hover:border-[#153f86]' : 'cursor-not-allowed opacity-90'} relative overflow-hidden transition-all ${formData.id_document_url ? 'border-[#153f86] bg-white shadow-md' : 'border-stone-200 bg-slate-50'}`}
                            onClick={() => !isLocked('id_document_url') && document.getElementById('id-doc-upload').click()}
                            style={formData.id_document_url ? { backgroundImage: `url(${formData.id_document_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
                        >
                            {!formData.id_document_url && !isUploadingDoc ? (
                                <div className="text-center">
                                    <Upload size={24} className="text-[#153f86] mx-auto mb-1" />
                                    <p className="font-bold text-stone-800 text-xs">Click to Upload ID</p>
                                </div>
                            ) : isUploadingDoc ? (
                                <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-1">
                                    <Loader2 className="animate-spin text-[#153f86]" size={24} />
                                    <p className="text-[9px] font-black uppercase tracking-widest text-[#153f86]">Uploading document...</p>
                                </div>
                            ) : (
                            <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            {!isLocked('id_document_url') && (
                                    <button
                                        type="button" onClick={(e) => { e.stopPropagation(); setFormData({ ...formData, id_document_url: null }); }}
                                        className="bg-white text-slate-900 px-4 py-2 rounded-lg font-bold text-xs shadow-md"
                                    >
                                        Replace Document
                                    </button>
                                )}
                            </div>
                            )}
                             <input id="id-doc-upload" type="file" hidden disabled={isLocked('id_document_url')} onChange={async (e) => {
                                const file = e.target.files[0];
                                if (file) {
                                    const isImage = file.type.startsWith('image/');
                                    const isVideo = file.type.startsWith('video/');
                                    const limit = isImage ? 2 * 1024 * 1024 : (isVideo ? 15 * 1024 * 1024 : 5 * 1024 * 1024);
                                    if (file.size > limit) {
                                        setError(`File size must be under ${isImage ? '2MB' : (isVideo ? '15MB' : '5MB')}`);
                                        return;
                                    }
                                    const reader = new FileReader();
                                    reader.onload = async (ev) => {
                                        setFormData(prev => ({ ...prev, id_document_url: ev.target.result }));
                                        setIsUploadingDoc(true);
                                        try {
                                            const res = await authService.uploadFile(file);
                                            setFormData(prev => ({ ...prev, id_document_url: res.data.url }));
                                        } catch (err) {
                                            setError("Failed to upload ID document. Please try again.");
                                            setFormData(prev => ({ ...prev, id_document_url: null }));
                                        } finally {
                                            setIsUploadingDoc(false);
                                        }
                                    };
                                    reader.readAsDataURL(file);
                                }
                            }} />
                        </div>
                    </motion.div>
                );
        }

        if (isPayoutStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        <div>
                            <h3 className="text-lg font-bold text-slate-900 mb-0.5 flex items-center gap-2">
                                <Landmark className="text-[#153f86]" size={20} /> Payout & Bank Details
                            </h3>
                            <p className="text-slate-500 text-xs">Verify your bank account to receive automated payouts securely.</p>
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
                            theme="blue"
                            showUploadWarning={error && error.toLowerCase().includes('blank check')}
                        />

                        {/* Payout Toggle */}
                        <label className="flex items-center gap-3 cursor-pointer bg-blue-50/50 border border-blue-100/50 rounded-2xl p-4">
                            <div className={`size-5 rounded border-2 flex items-center justify-center ${formData.payout_enabled ? 'bg-[#153f86] border-[#153f86] text-white' : 'bg-white'}`}>
                                {formData.payout_enabled && <Check size={12} strokeWidth={4} />}
                            </div>
                            <input type="checkbox" name="payout_enabled" checked={formData.payout_enabled} onChange={handleInputChange} className="hidden" />
                            <span className="font-bold text-slate-900 text-xs">Enable Automated Payouts</span>
                        </label>

                    </motion.div>
                );
        }

        if (isTermsStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} className="space-y-6">
                        {/* Terms and Conditions Section */}
                        <div>
                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide mb-3 flex items-center gap-2">
                                <FileText size={16} className="text-[#153f86]" />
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
                                    <div className="w-5 h-5 rounded border-2 border-slate-300 peer-checked:bg-[#153f86] peer-checked:border-[#153f86] flex items-center justify-center transition-colors group-hover:border-[#153f86]">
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
                    </motion.div>
                );
        }

        return null;
    };

    return (
        <div className="max-w-4xl mx-auto px-4 py-4 compact-form seller-profile-form">
            <div className="relative mb-8 px-2">
                <div className="absolute top-5 left-1/2 -translate-x-1/2 w-[calc(100%-80px)] h-0.5 bg-stone-100 hidden md:block">
                    <motion.div className="h-full bg-[#153f86]" initial={{ width: '0%' }} animate={{ width: `${((currentStep - 1) / (SECTIONS.length - 1)) * 100}%` }} />
                </div>
                <div className="flex justify-between items-start max-w-3xl mx-auto relative z-10">
                    {SECTIONS.map((s) => (
                        <div key={s.id} className="flex flex-col items-center">
                            <button onClick={() => currentStep > s.id && setCurrentStep(s.id)} className={`size-10 rounded-xl flex items-center justify-center transition-all ${currentStep >= s.id ? 'bg-[#153f86] text-white' : 'bg-white text-slate-400 border'}`}>
                                {currentStep > s.id ? <Check size={16} /> : <s.icon size={16} />}
                            </button>
                            <span className={`mt-2 text-[8px] sm:text-[9px] font-black uppercase tracking-widest text-slate-900 text-center max-w-[60px] sm:max-w-none leading-tight ${currentStep === s.id ? 'block' : 'hidden sm:block'}`}>{s.title}</span>
                        </div>
                    ))}
                </div>
            </div>

            <div className="glass-card rounded-[2.5rem] shadow-xl p-6 md:p-10 border-white min-h-0">
                {initialData?.profile_status === 'Rejected' && (
                    <div className="mb-10 bg-red-50 border-2 border-red-100 rounded-[2rem] p-8 flex items-start gap-6 relative overflow-hidden group">
                        <div className="absolute top-0 right-0 size-32 bg-red-100/30 rounded-full blur-3xl translate-x-1/2 -translate-y-1/2 group-hover:bg-red-200/40 transition-colors" />
                        <div className="bg-red-100 size-14 rounded-2xl flex items-center justify-center text-red-600 shrink-0 relative z-10">
                            <ShieldX size={32} />
                        </div>
                        <div className="relative z-10">
                            <h4 className="text-xl font-black text-red-900 mb-2">Correction Required</h4>
                            <p className="text-red-700 text-sm font-bold mb-3 uppercase tracking-widest">Reason for Rejection:</p>
                            <div className="bg-white/60 backdrop-blur-sm border border-red-200 rounded-2xl p-6 shadow-sm">
                                <p className="text-red-600 font-medium leading-relaxed">
                                    {initialData.rejection_reason || "Your profile needs updates to meet our verification standards. Please review all fields carefully."}
                                </p>
                            </div>
                            <p className="mt-4 text-xs text-red-500 font-bold uppercase tracking-tighter">* Update the incorrect information and submit the form again for review.</p>
                        </div>
                    </div>
                )}
                <form onSubmit={handleSubmit} className="space-y-6">
                    <AnimatePresence mode="wait">{renderStep()}</AnimatePresence>
                    <div className="flex flex-col md:flex-row items-center gap-4 pt-6 border-t border-slate-100">
                        {currentStep > 1 && <button type="button" onClick={handleBack} className="w-full md:w-auto px-6 py-3 rounded-xl border-2 text-slate-400 font-bold hover:bg-slate-50 transition-all flex items-center justify-center gap-2"><ChevronLeft size={20} /> Previous</button>}
                        <div className="flex-1 w-full">
                            {currentStep < maxSteps ? (
                                <button type="button" onClick={handleNext} disabled={isUploadingPhoto || isUploadingDoc} className="w-full py-3 rounded-xl bg-[#153f86] text-white font-bold shadow-xl transition-all flex items-center justify-center gap-2 disabled:bg-[#153f86]/50">Continue <ChevronRight size={20} /></button>
                            ) : (
                                <button type="submit" disabled={loading || isUploadingPhoto || isUploadingDoc} className="w-full py-3 rounded-xl bg-[#153f86] text-white font-bold shadow-xl flex items-center justify-center gap-2 disabled:bg-[#153f86]/50">{loading ? <Loader2 className="animate-spin" size={20} /> : 'Complete Enrollment'}</button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};



export default SellerProfileForm;
