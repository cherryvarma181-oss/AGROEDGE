import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    User, MapPin, Shield,
    Camera, Upload, ChevronRight, ChevronLeft,
    Check, Info, Search, X, FileText,
    AlertCircle, ShieldCheck, FileCheck, ShieldAlert, ShieldX,
    Loader2, ScanFace, LocateFixed, Navigation, Wallet, Landmark, CheckCircle2, Calendar
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import buyerService from '../../services/buyer';
import { locationData } from '../../services/locationData';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/auth';
import BankKycVerifier from './BankKycVerifier';
import CameraCapture from '../common/CameraCapture';
import FaceVerificationFlow from '../common/FaceVerificationFlow';
import { useOptions } from '../../hooks/useOptions';

const BuyerProfileForm = ({ onComplete, initialData }) => {
    const [searchParams, setSearchParams] = useSearchParams();
    const { user: authUser } = useAuth();
    const { options } = useOptions();

    // Face Verification is ALWAYS section 1 for new users.
    // If user is already verified, the face step is hidden and sections shift.
    const isAlreadyVerified = !!(initialData?.photo_verified || initialData?.id_verified || initialData?.kyc_status === 'APPROVED');

    const activeSections = [
        // Section 1: Face Verification — only shown for new/unverified users
        ...(!isAlreadyVerified ? [{ id: 1, title: 'Face Check', icon: ScanFace }] : []),
        { id: !isAlreadyVerified ? 2 : 1, title: 'Personal Info', icon: User },
        { id: !isAlreadyVerified ? 3 : 2, title: 'Location', icon: MapPin },
        { id: !isAlreadyVerified ? 4 : 3, title: 'KYC & ID', icon: Shield },
        { id: !isAlreadyVerified ? 5 : 4, title: 'Payout & Bank', icon: Landmark },
        { id: !isAlreadyVerified ? 6 : 5, title: 'Terms', icon: ShieldCheck },
    ];

    const maxSteps = activeSections.length;

    const isFaceCheckStep = (step) => activeSections.find(s => s.id === step)?.title === 'Face Check';
    const isTermsStep = (step) => activeSections.find(s => s.id === step)?.title === 'Terms';
    const isPersonalInfoStep = (step) => activeSections.find(s => s.id === step)?.title === 'Personal Info';
    const isLocationStep = (step) => activeSections.find(s => s.id === step)?.title === 'Location';
    const isKycStep = (step) => activeSections.find(s => s.id === step)?.title === 'KYC & ID';
    const isPayoutStep = (step) => activeSections.find(s => s.id === step)?.title === 'Payout & Bank';

    // Step persistence
    const currentStep = parseInt(searchParams.get('step')) || 1;
    const setCurrentStep = (step) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('step', step);
        setSearchParams(newParams);
    };

    useEffect(() => {
        if (!initialData && authUser && !searchParams.has('step')) {
            // Always start at step 1 (face verification for new users)
            // If already verified, face step is absent so step 1 = Personal Info
        }
    }, [initialData, authUser, searchParams, setCurrentStep]);

    const handleDiscard = () => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('mode', 'view');
        newParams.delete('step');
        setSearchParams(newParams);
    };

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
    const [isUploadingDoc, setIsUploadingDoc] = useState(false);

    const [formData, setFormData] = useState(() => {
        if (initialData) {
            return {
                ...initialData,
                date_of_birth: initialData.date_of_birth ? new Date(initialData.date_of_birth).toISOString().split('T')[0] : '',
            };
        }

        // Base fallback hydrated from cross-role KYC via AuthContext
        const baseData = {
            first_name: authUser?.first_name || '',
            middle_name: authUser?.middle_name || '',
            last_name: authUser?.last_name || '',
            gender: authUser?.gender || 'Male',
            mobile_number: authUser?.mobile_number || '',
            education_level: authUser?.education_level || '',
            preferred_language: authUser?.preferred_language || 'English',
            date_of_birth: authUser?.date_of_birth ? new Date(authUser.date_of_birth).toISOString().split('T')[0] : '',
            photo_url: authUser?.photo_url || '',
            camera_capture_url: '',
            photo_verified: false,
            country: authUser?.country || '',
            state: authUser?.state || '',
            district: authUser?.district || '',
            village: authUser?.village || '',
            pincode: authUser?.pincode || '',
            latitude: '',
            longitude: '',
            address: '',
            id_type: authUser?.id_type || 'National ID/Aadhar',
            id_number: authUser?.id_number || '',
            id_document_url: authUser?.id_document_url || '',
            blank_check_url: authUser?.blank_check_url || '',
            bank_name: authUser?.bank_name || '',
            ifsc_code: authUser?.ifsc_code || '',
            bank_account_number: authUser?.bank_account_number || '',
            payout_enabled: true,
            buyer_type: ''
        };

        const draftKey = authUser?.user_id ? `buyer_profile_draft_${authUser.user_id}` : 'buyer_profile_draft';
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
                    bank_account_number: authUser?.bank_account_number || draft.bank_account_number || '',
                    mobile_number: authUser?.mobile_number || draft.mobile_number || ''
                };
            } catch (e) {
                console.error("Failed to parse saved draft", e);
            }
        }

        return baseData;
    });

    const [termsAccepted, setTermsAccepted] = useState(false);
    const [termsText, setTermsText] = useState('');

    useEffect(() => {
        const fetchTerms = async () => {
            try {
                const res = await authService.getTerms('buyer');
                if (res?.data?.terms_text) {
                    setTermsText(res.data.terms_text);
                }
            } catch (err) {
                console.error("Failed to fetch T&C:", err);
            }
        };
        fetchTerms();
    }, []);

    // Face verification state
    const [uploadedPhoto, setUploadedPhoto] = useState(null);   // file input
    const [cameraPhoto, setCameraPhoto] = useState(null);       // live camera
    const [faceMatch, setFaceMatch] = useState(null);           // { matched, score } | null
    const [faceChecking, setFaceChecking] = useState(false);
    const [bankKycVerified, setBankKycVerified] = useState(initialData?.bank_verified || false);

    // Pincode detection state
    const [pincodeLoading, setPincodeLoading] = useState(false);
    const [detectedVillages, setDetectedVillages] = useState([]);
    const [districtData, setDistrictData] = useState([]);
    const [showPincodeSuggestions, setShowPincodeSuggestions] = useState(false);

    // Face verification logic
    useEffect(() => {
        if (!uploadedPhoto || !cameraPhoto) return;
        const checkFaces = async () => {
            setFaceChecking(true);
            setFaceMatch(null);
            try {
                const res = await buyerService.verifyFace(uploadedPhoto, cameraPhoto);
                const data = res; // services/buyer already returns response.data

                if (data.status === 'Error') {
                    setFaceMatch({
                        matched: false,
                        confidence: '0%',
                        status: 'Error',
                        noFace: data.no_face,
                        errorMsg: data.error_msg ?? 'Face check failed.',
                    });
                    return;
                }

                const matched = data.matched === true;
                const confidence = data.confidence ?? '0%';
                const status = data.status ?? (matched ? 'Match' : 'No Match');
                setFaceMatch({ matched, confidence, status, distance: data.distance });
                setFormData(prev => ({ ...prev, photo_verified: matched }));
            } catch (err) {
                setFaceMatch({ matched: false, confidence: '0%', status: 'Error', errorMsg: 'Face verification failed.' });
            } finally {
                setFaceChecking(false);
            }
        };
        checkFaces();
    }, [uploadedPhoto, cameraPhoto]);

    // Auto-clear error
    useEffect(() => {
        if (error) {
            const timer = setTimeout(() => setError(''), 5000);
            return () => clearTimeout(timer);
        }
    }, [error]);

    const hasInitialized = useRef(false);
    useEffect(() => {
        if (initialData && !hasInitialized.current) {
            let processedIDDoc = initialData.id_document_url;
            if (processedIDDoc && processedIDDoc.length > 500 && !processedIDDoc.startsWith('data:')) {
                processedIDDoc = `data:image/jpeg;base64,${processedIDDoc}`;
            }

            let processedPhoto = initialData.photo_url;
            if (processedPhoto && processedPhoto.length > 500 && !processedPhoto.startsWith('data:')) {
                processedPhoto = `data:image/jpeg;base64,${processedPhoto}`;
            }

            setFormData(prev => ({
                ...prev,
                ...initialData,
                photo_url: processedPhoto,
                id_document_url: processedIDDoc,
                date_of_birth: initialData.date_of_birth ? new Date(initialData.date_of_birth).toISOString().split('T')[0] : prev.date_of_birth,
            }));

            if (processedPhoto) setUploadedPhoto(processedPhoto);
            hasInitialized.current = true;
        }
    }, [initialData]);


    // Sync to localStorage
    useEffect(() => {
        if (!initialData && authUser?.user_id) {
            try {
                // Exclude large base64 strings to prevent QuotaExceededError
                const { photo_url, id_document_url, camera_capture_url, ...textData } = formData;
                localStorage.setItem(`buyer_profile_draft_${authUser.user_id}`, JSON.stringify(textData));
            } catch (e) {
                console.warn("Could not save profile draft (storage full):", e);
            }
        }
    }, [formData, initialData, authUser?.user_id]);

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const isVerified = initialData?.id_verified === true;
    const VERIFIED_LOCKED_FIELDS = [
        'first_name', 'middle_name', 'last_name',
        'date_of_birth', 'gender',
        'id_type', 'id_number', 'id_document_url',
        'photo_url'
    ];

    const isLocked = (fieldName) => {
        if (fieldName === 'mobile_number') return true;

        // IDENTITY fields are locked if verified (from this profile OR any other role)
        const IDENTITY_FIELDS = [
            'first_name', 'middle_name', 'last_name',
            'date_of_birth', 'gender',
            'id_type', 'id_number',
            'photo_url'
        ];
        const BANK_FIELDS = ['bank_account_number', 'ifsc_code', 'bank_name', 'blank_check_url'];

        // Lock fields if they are already populated from authUser (collected during another role's onboarding)
        if (IDENTITY_FIELDS.includes(fieldName) && !!authUser?.[fieldName]) return true;
        if (BANK_FIELDS.includes(fieldName) && !!authUser?.[fieldName]) return true;

        // Only lock if the user is verified AND the field actually has a value.
        // Otherwise, they are permanently locked out of filling required missing fields!
        if ((isVerified || authUser?.id_verified) && IDENTITY_FIELDS.includes(fieldName) && !!formData[fieldName]) return true;
        if ((initialData?.bank_verified || authUser?.bank_verified) && BANK_FIELDS.includes(fieldName) && !!formData[fieldName]) return true;
        return false;
    };

    const validateCurrentStep = () => {
        // Step 1 is always Face Verification for new users
        if (isFaceCheckStep(currentStep)) {
            const hasStoredBiometricVerification = formData.photo_verified || initialData?.photo_verified || initialData?.id_verified || authUser?.id_verified;
            if (!faceMatch?.matched && !hasStoredBiometricVerification) return "Face match verification is required to proceed.";
        }
        if (isPersonalInfoStep(currentStep)) {
            if (!formData.first_name?.trim() || formData.first_name.trim().length < 2)
                return "First name must be at least 2 characters";
            if (!formData.last_name?.trim() || formData.last_name.trim().length < 1)
                return "Last name is required";
            if (!formData.date_of_birth)
                return "Please select your Date of Birth";

            const dob = new Date(formData.date_of_birth);
            const today = new Date();
            let age = today.getFullYear() - dob.getFullYear();
            const m = today.getMonth() - dob.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
                age--;
            }
            if (age < 18) {
                return "Buyers must be at least 18 years old to register.";
            }

            if (!formData.education_level) return "Please select your education level";
            if (!formData.preferred_language) return "Please select your preferred language";
            if (!formData.buyer_type) return "Please select your Buyer Type";
        }
        if (isLocationStep(currentStep)) {
            if (!formData.country) return "Please select a country";
            if (!formData.state) return "Please select a state";
            if (!formData.district) return "Please select a district";
            if (!formData.pincode || formData.pincode.length < 4 || formData.pincode.length > 10)
                return "Please enter a valid pincode (4-10 characters)";
            if (!formData.village?.trim()) return "Please enter your village/area";
            if (!formData.address?.trim()) return "Please enter your full address";
        }
        if (isKycStep(currentStep)) {
            if (!(initialData?.id_verified || authUser?.id_verified)) {
                if (!formData.id_type) return "Please select an ID type";
                if (!formData.id_number?.trim()) return "Please enter your ID number";
                if (formData.id_type === 'Aadhaar' && !/^\d{12}$/.test(formData.id_number))
                    return "Aadhaar must be exactly 12 numeric digits";
            }
            if (!formData.id_document_url && !(initialData?.id_verified || authUser?.id_verified)) return "Please upload your ID document image";
        }
        if (isPayoutStep(currentStep)) {
            if (!formData.ifsc_code?.trim() || !formData.bank_name?.trim()) return "Please enter a valid IFSC code";
            if (!formData.bank_account_number?.trim()) return "Please enter your bank account number";
            if (!formData.blank_check_url && !(initialData?.bank_verified || authUser?.bank_verified)) return "Please upload your blank check";
            if (!bankKycVerified && !(initialData?.bank_verified || authUser?.bank_verified)) return "Please verify your bank details — enter a valid IFSC code first";
        }
        if (isTermsStep(currentStep)) {
            if (!termsAccepted) return "You must accept the Terms & Conditions to continue";
        }
        return null;
    };

    const handleNext = () => {
        const stepError = validateCurrentStep();
        if (stepError) {
            setError(stepError);
            return;
        }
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
            if (!formData.id_document_url && !(initialData?.id_verified || authUser?.id_verified)) {
                setError('Please upload your ID document for verification');
                setLoading(false);
                return;
            }

            if (!formData.blank_check_url && !(initialData?.bank_verified || authUser?.bank_verified)) {
                setError('Please upload your blank check for KYC');
                setLoading(false);
                return;
            }

            const payload = {
                ...formData,
                date_of_birth: formData.date_of_birth ? new Date(formData.date_of_birth).toISOString() : null,
                latitude: formData.latitude ? parseFloat(formData.latitude) : null,
                longitude: formData.longitude ? parseFloat(formData.longitude) : null
            };

            await (initialData ? buyerService.updateProfile(payload) : buyerService.createProfile(payload));

            localStorage.removeItem(`buyer_profile_draft_${authUser?.user_id}`);
            onComplete && onComplete();
        } catch (err) {
            const detail = err.response?.data?.detail;
            setError(Array.isArray(detail) ? detail.map(e => e.msg).join(', ') : (detail || "Failed to save profile."));
        } finally {
            setLoading(false);
        }
    };

    const renderStep = () => {
        // Step 1: Face Verification (only for new/unverified users)
        if (isFaceCheckStep(currentStep)) {
            return (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                    {formData.photo_verified ? (
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-blue-50/50 border border-blue-100 rounded-3xl p-10 text-center space-y-6">
                            <div className="size-24 bg-[#0369A1] text-white rounded-full flex items-center justify-center mx-auto shadow-xl shadow-blue-500/20">
                                <ShieldCheck size={48} />
                            </div>
                            <div>
                                <h4 className="text-2xl font-black text-blue-900 mb-2">Biometrics Verified</h4>
                                <p className="text-blue-900/60 font-bold text-sm max-w-sm mx-auto">Your face verification is already completed and securely stored. You may proceed.</p>
                            </div>
                        </motion.div>
                    ) : (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-6 rounded-[2.5rem]">
                                <div className="space-y-4">
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Buyer Photo</label>
                                    <div
                                        className={`aspect-square rounded-3xl border-2 border-dashed flex items-center justify-center cursor-pointer transition-all relative ${uploadedPhoto ? 'border-[#0369A1] bg-white' : 'border-slate-200 bg-white hover:border-[#0369A1]'}`}
                                        onClick={() => document.getElementById('face-photo-buyer').click()}
                                        style={uploadedPhoto ? { backgroundImage: `url(${uploadedPhoto})`, backgroundSize: 'cover' } : {}}
                                    >
                                        {!uploadedPhoto && !isUploadingPhoto && <Upload className="text-slate-300" />}
                                        {isUploadingPhoto && (
                                            <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                                                <Loader2 className="animate-spin text-blue-600" size={32} />
                                                <p className="text-[10px] font-black uppercase tracking-widest text-blue-600">Uploading to cloud...</p>
                                            </div>
                                        )}
                                        <input type="file" id="face-photo-buyer" hidden accept="image/*" onChange={async (e) => {
                                            const file = e.target.files[0];
                                            if (file) {
                                                const isImage = file.type.startsWith('image/');
                                                const limit = isImage ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
                                                if (file.size > limit) { setError(`File size must be under ${isImage ? '2MB' : '5MB'}`); return; }
                                                const reader = new FileReader();
                                                reader.onload = async (ev) => {
                                                    const base64Str = ev.target.result;
                                                    setUploadedPhoto(base64Str);
                                                    setFaceMatch(null);
                                                    setIsUploadingPhoto(true);
                                                    try {
                                                        const res = await authService.uploadFile(file);
                                                        setFormData(p => ({ ...p, photo_url: res.data.url }));
                                                    } catch (err) {
                                                        setError("Failed to upload photo to cloud storage. Please try again.");
                                                        setUploadedPhoto(null);
                                                    } finally {
                                                        setIsUploadingPhoto(false);
                                                    }
                                                };
                                                reader.readAsDataURL(file);
                                            }
                                        }} />
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Live Capture</label>
                                    <CameraCapture
                                        onCapture={url => { setCameraPhoto(url); setFormData(p => ({ ...p, camera_capture_url: url })); setFaceMatch(null); }}
                                        capturedUrl={cameraPhoto}
                                    />
                                </div>
                            </div>

                            <AnimatePresence mode="wait">
                                {faceChecking && (
                                    <motion.div className="flex items-center gap-4 bg-blue-50 border border-blue-100 rounded-2xl p-4">
                                        <Loader2 className="animate-spin text-blue-600" />
                                        <p className="text-blue-900 font-bold text-sm">Matching Biometrics...</p>
                                    </motion.div>
                                )}
                                {faceMatch && (
                                    <motion.div className={`flex items-center gap-4 border rounded-[2rem] p-5 ${faceMatch.matched ? 'bg-blue-50 border-blue-100' : 'bg-red-50 border-red-100'}`}>
                                        <div className={`size-12 rounded-2xl flex items-center justify-center text-white ${faceMatch.matched ? 'bg-[#0369A1]' : 'bg-red-600'}`}>
                                            {faceMatch.matched ? <Check /> : <AlertCircle />}
                                        </div>
                                        <div>
                                            <p className="font-bold text-sm">{faceMatch.matched ? 'Identity Verified' : 'Check Mismatch'}</p>
                                            <p className="text-xs opacity-70">{faceMatch.matched ? 'Biometric data match confirmed.' : 'Faces do not match. Please retake.'}</p>
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>
                        </>
                    )}
                </motion.div>
            );
        }

        // Remaining steps rendered by section title (using helpers, NOT hardcoded numbers)
        if (isPersonalInfoStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        {!!(initialData?.village || initialData?.address) && (
                            <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 flex items-center gap-4 text-blue-700">
                                <ShieldCheck size={24} className="shrink-0" />
                                <div className="text-[10px] font-black uppercase tracking-[0.15em] leading-relaxed">
                                    Primary identity & registration details are locked for security.
                                    <br />To use a different delivery address, select "Add New Address" during the checkout process.
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">First Name</label>
                                <input type="text" name="first_name" value={formData.first_name} onChange={handleInputChange} disabled={isLocked('first_name') || !!initialData} className={`input-field ${(isLocked('first_name') || !!initialData) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="First Name" />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Middle Name</label>
                                <input type="text" name="middle_name" value={formData.middle_name || ''} onChange={handleInputChange} disabled={isLocked('middle_name') || !!initialData} className={`input-field ${(isLocked('middle_name') || !!initialData) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Optional" />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Last Name</label>
                                <input type="text" name="last_name" value={formData.last_name} onChange={handleInputChange} disabled={isLocked('last_name') || !!initialData} className={`input-field ${(isLocked('last_name') || !!initialData) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Last Name" />
                            </div>

                            <div className="md:col-span-6 space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Date of Birth</label>
                                <div className="relative">
                                    <input 
                                        type="date" 
                                        name="date_of_birth" 
                                        value={formData.date_of_birth} 
                                        onChange={handleInputChange} 
                                        disabled={isLocked('date_of_birth') || !!initialData}
                                        className={`input-field ${(isLocked('date_of_birth') || !!initialData) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} 
                                        max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]}
                                    />
                                    <Calendar size={16} className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                                </div>
                            </div>
                            <div className="md:col-span-6 space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Gender</label>
                                <div className="relative">
                                    <select name="gender" value={formData.gender} onChange={handleInputChange} disabled={isLocked('gender') || !!initialData} className={`input-field ${(isLocked('gender') || !!initialData) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`}>
                                    <option value="">Select</option>
                                    {options?.genders?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                                    <ChevronRight size={20} className="absolute right-5 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none" />
                                </div>
                            </div>

                            <div className="md:col-span-4 space-y-2 opacity-60">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Mobile (Linked)</label>
                                <input type="text" value={formData.mobile_number || ''} readOnly className="input-field" />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Education</label>
                                <div className="relative">
                                    <select name="education_level" value={formData.education_level || ''} onChange={handleInputChange} className={`input-field appearance-none`}>
                                        <option value="">Select Education Level</option>
                                        {options?.education_levels?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                    </select>
                                    <ChevronRight size={20} className="absolute right-5 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none" />
                                </div>
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Language</label>
                                <div className="relative">
                                    <select name="preferred_language" value={formData.preferred_language || 'English'} onChange={handleInputChange} className={`input-field appearance-none`}>
                                        {options?.languages?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                    </select>
                                    <ChevronRight size={20} className="absolute right-5 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none" />
                                </div>
                            </div>

                            <div className="md:col-span-12 space-y-2">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Buyer Type</label>
                                <div className="relative">
                                    <select name="buyer_type" value={formData.buyer_type || ''} onChange={handleInputChange} className={`input-field appearance-none border-blue-600/20`}>
                                        <option value="">Select Buyer Classification</option>
                                        {options?.buyer_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                    </select>
                                    <ChevronRight size={20} className="absolute right-5 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none" />
                                </div>
                                <p className="text-[10px] text-slate-400 font-medium mt-1 ml-1">Select the category that best describes your business operations.</p>
                            </div>
                        </div>
                    </motion.div>
                );
        }

        if (isLocationStep(currentStep)) {
                const allCountries = locationData.getAllCountries();
                const states = formData.country ? locationData.getStatesByCountry(allCountries.find(c => c.name === formData.country)?.isoCode) : [];
                const districts = (formData.country && formData.state) ? locationData.getDistrictsByState(
                    allCountries.find(c => c.name === formData.country)?.isoCode,
                    states.find(s => s.name === formData.state)?.isoCode
                ) : [];

                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        {!!(initialData?.village || initialData?.address) && (
                            <div className="bg-blue-50/50 p-6 rounded-2xl border border-blue-100 flex items-center gap-4 text-blue-700">
                                <Info size={24} className="shrink-0" />
                                <div className="text-[10px] font-black uppercase tracking-[0.15em] leading-relaxed">
                                    Your profile address is used as your default delivery point.
                                    <br />You can manage additional shipping addresses for specific orders during checkout.
                                </div>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Country</label>
                                <select
                                    name="country" value={formData.country || ''}
                                    onChange={(e) => {
                                        const country = e.target.value;
                                        setFormData(prev => ({ ...prev, country, state: '', district: '', pincode: '', village: '' }));
                                    }} required disabled={isLocked('country')} className="input-field"
                                >
                                    <option value="">Select Country</option>
                                    {allCountries.map(c => <option key={c.isoCode} value={c.name}>{c.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">State / Province</label>
                                <select
                                    name="state" value={formData.state || ''}
                                    onChange={(e) => {
                                        const state = e.target.value;
                                        setFormData(prev => ({ ...prev, state, district: '', pincode: '', village: '' }));
                                    }} required disabled={!formData.country || isLocked('state')} className="input-field"
                                >
                                    <option value="">Select State</option>
                                    {states.map(s => <option key={s.isoCode} value={s.name}>{s.name}</option>)}
                                </select>
                            </div>
                            <div className="space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">District / City</label>
                                <select
                                    name="district" value={formData.district || ''}
                                    onChange={async (e) => {
                                        const districtName = e.target.value;
                                        setDistrictData([]);
                                        setDetectedVillages([]);
                                        setFormData(prev => ({ ...prev, district: districtName, pincode: '', village: '' }));

                                        if (districtName) {
                                            setPincodeLoading(true);
                                            try {
                                                const res = await fetch(`https://api.postalpincode.in/postoffice/${districtName}`);
                                                const data = await res.json();
                                                if (data[0].Status === 'Success') setDistrictData(data[0].PostOffice);
                                            } catch (err) { } finally { setPincodeLoading(false); }
                                        }
                                    }} required disabled={!formData.state || isLocked('district')} className="input-field"
                                >
                                    <option value="">Select District</option>
                                    {districts.map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                            <div className="md:col-span-4 space-y-2 relative">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Pincode</label>
                                <div className="relative">
                                    <input
                                        type="text" name="pincode" value={formData.pincode || ''} maxLength="10"
                                        onChange={async (e) => {
                                            const val = e.target.value.trim();
                                            setFormData(prev => ({ ...prev, pincode: val, village: '' }));
                                            setShowPincodeSuggestions(true);

                                            if (val.length >= 4 && formData.country) {
                                                setPincodeLoading(true);
                                                try {
                                                    const data = await locationData.lookupPincode(formData.country, val);
                                                    if (data && data.places) {
                                                        const pos = data.places;
                                                        setDistrictData(pos);
                                                        setDetectedVillages(pos.map(p => p['place name']));

                                                        const first = pos[0];
                                                        setFormData(prev => {
                                                            const updates = { pincode: val };
                                                            if (!prev.state || prev.state === '') updates.state = first.state;
                                                            if (!prev.district || prev.district === '') updates.district = first.district;
                                                            if (pos.length === 1) {
                                                                updates.village = first['place name'];
                                                            }
                                                            if (first.latitude && first.longitude) {
                                                                 updates.latitude = parseFloat(first.latitude);
                                                                 updates.longitude = parseFloat(first.longitude);
                                                            }
                                                            return { ...prev, ...updates };
                                                        });
                                                    }
                                                } catch (err) { } finally { setPincodeLoading(false); }
                                            }
                                        }}
                                        onFocus={() => setShowPincodeSuggestions(true)}
                                        onBlur={() => setTimeout(() => setShowPincodeSuggestions(false), 200)}
                                        className="input-field" placeholder="Enter postal code"
                                        disabled={isLocked('pincode')}
                                    />
                                    {pincodeLoading && <div className="absolute right-4 top-1/2 -translate-y-1/2"><Loader2 className="animate-spin text-blue-600" size={20} /></div>}
                                    {showPincodeSuggestions && districtData.length > 0 && !pincodeLoading && (
                                        <div className="absolute z-50 left-0 right-0 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 max-h-48 overflow-y-auto custom-scrollbar">
                                            {detectedVillages.map((village, idx) => (
                                                <button
                                                    key={`${village}-${idx}`} type="button" onClick={() => {
                                                        const place = districtData[idx];
                                                        setFormData(prev => ({
                                                            ...prev,
                                                            village: village,
                                                            latitude: place.latitude ? parseFloat(place.latitude) : prev.latitude,
                                                            longitude: place.longitude ? parseFloat(place.longitude) : prev.longitude
                                                        }));
                                                        setShowPincodeSuggestions(false);
                                                    }} className="w-full text-left px-5 py-3 hover:bg-slate-50 text-sm font-medium text-slate-700 transition-colors flex items-center justify-between border-b border-slate-50 last:border-0"
                                                >
                                                    <span>{village}</span>
                                                    <span className="text-[10px] text-slate-400 uppercase tracking-widest bg-slate-100 px-2 py-0.5 rounded-full">Suggested Area</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="md:col-span-8 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Village / Town</label>
                                {detectedVillages.length > 0 ? (
                                    <select
                                        name="village"
                                        value={formData.village || ''}
                                        onChange={handleInputChange}
                                        className="input-field"
                                        disabled={isLocked('village')}
                                    >
                                        <option value="">Select Village/Area</option>
                                        {detectedVillages.map(v => <option key={v} value={v}>{v}</option>)}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        name="village"
                                        value={formData.village || ''}
                                        onChange={handleInputChange}
                                        className="input-field"
                                        placeholder="Enter village/town name"
                                        disabled={isLocked('village')}
                                    />
                                )}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Full Address</label>
                            <textarea name="address" value={formData.address || ''} onChange={handleInputChange} className="input-field h-24 py-3 resize-none" placeholder="House no, Street, Landmark..." disabled={isLocked('address')} />
                        </div>

                        {/* Geospatial Coordinates panel */}
                        <div className="bg-[#F8FAFC] border border-slate-100 rounded-2xl p-5 flex flex-col md:flex-row items-center justify-between gap-6 relative overflow-hidden">
                            <div className="flex items-center gap-4 flex-1">
                                <div className="size-10 rounded-xl bg-white border border-slate-200/50 text-[#0369A1] flex items-center justify-center shrink-0 shadow-sm">
                                    <Navigation size={18} />
                                </div>
                                <div>
                                    <h4 className="text-slate-800 font-extrabold text-sm">Geospatial Coordinates</h4>
                                    <div className="flex items-center gap-6 mt-1">
                                        <div>
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Latitude</span>
                                            <span className="text-xs font-bold text-slate-755 font-mono">{formData.latitude ? Number(formData.latitude).toFixed(6) : 'Not Detected'}</span>
                                        </div>
                                        <div>
                                            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block">Longitude</span>
                                            <span className="text-xs font-bold text-slate-755 font-mono">{formData.longitude ? Number(formData.longitude).toFixed(6) : 'Not Detected'}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => {
                                    if (navigator.geolocation) {
                                        navigator.geolocation.getCurrentPosition(
                                            p => setFormData(v => ({ ...v, latitude: p.coords.latitude, longitude: p.coords.longitude })),
                                            err => alert("Please allow location access to calculate shipping distances automatically.")
                                        );
                                    }
                                }}
                                className="px-5 py-2.5 bg-white border border-blue-200 text-[#0369A1] hover:bg-blue-50 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all flex items-center gap-1.5 shadow-sm"
                            >
                                <Navigation size={12} />
                                {formData.latitude ? 'Update GPS' : 'Pick Location From GPS'}
                            </button>
                        </div>
                    </motion.div>
                );
        }

        if (isKycStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        {isLocked('id_document_url') && (
                            <div className="bg-blue-50/50 p-4 rounded-2xl border border-blue-100 flex items-center gap-3 text-[#0369A1]">
                                <ShieldCheck size={20} className="shrink-0" />
                                <span className="text-[10px] font-black uppercase tracking-[0.12em] leading-normal">
                                    Your identity & KYC documents are verified and locked for security. To update these details, please contact support.
                                </span>
                            </div>
                        )}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">ID Type</label>
                                    <div className="relative">
                                        <select name="id_type" value={formData.id_type || ''} onChange={handleInputChange} disabled={isLocked('id_type') || !!initialData} className={`input-field appearance-none ${(isLocked('id_type') || !!initialData) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`}>
                                            <option value="">Select ID Type</option>
                                            {options?.id_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                        </select>
                                        <ChevronRight size={20} className="absolute right-5 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Document Number</label>
                                    <input type="text" name="id_number" value={formData.id_number || ''} onChange={handleInputChange} disabled={isLocked('id_number') || !!initialData} className={`input-field ${(isLocked('id_number') || !!initialData) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Enter ID number" />
                                </div>
                            </div>

                            <div className="space-y-4">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">ID Document Upload</label>
                                <div
                                    className={`aspect-video rounded-3xl border-2 border-dashed flex flex-col items-center justify-center overflow-hidden group relative transition-all ${
                                        (isLocked('id_document_url') || !!initialData)
                                            ? 'border-slate-200 bg-slate-50/30 cursor-not-allowed'
                                            : 'cursor-pointer ' + (formData.id_document_url ? 'border-[#0369A1] bg-white shadow-md' : 'border-stone-200 bg-slate-50 hover:bg-white hover:border-[#0369A1]')
                                    }`}
                                    onClick={() => !(isLocked('id_document_url') || !!initialData) && document.getElementById('id-upload').click()}
                                    style={formData.id_document_url ? { backgroundImage: `url(${formData.id_document_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
                                >
                                    {!formData.id_document_url && !isUploadingDoc ? (
                                        (isLocked('id_document_url') || !!initialData) ? (
                                            <div className="text-center p-6 text-slate-400">
                                                <Shield size={24} className="mx-auto mb-1 text-slate-400" />
                                                <p className="font-bold text-slate-500 text-xs">KYC Document Locked</p>
                                            </div>
                                        ) : (
                                            <div className="text-center p-6">
                                                <Upload size={24} className="text-[#0369A1] mx-auto mb-1" />
                                                <p className="font-bold text-stone-800 text-xs">Click to Upload ID</p>
                                            </div>
                                        )
                                    ) : isUploadingDoc ? (
                                        <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                                            <Loader2 className="animate-spin text-[#0369A1]" size={24} />
                                            <p className="text-[9px] font-black uppercase tracking-widest text-[#0369A1]">Uploading document...</p>
                                        </div>
                                    ) : (
                                        !(isLocked('id_document_url') || !!initialData) && (
                                            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                                <button
                                                    type="button" onClick={(e) => { e.stopPropagation(); setFormData({ ...formData, id_document_url: '' }); }}
                                                    className="bg-white text-slate-900 px-6 py-2.5 rounded-xl font-bold text-sm shadow-xl"
                                                >
                                                    Replace Document
                                                </button>
                                            </div>
                                        )
                                    )}
                                    <input type="file" id="id-upload" hidden disabled={isLocked('id_document_url') || !!initialData} accept="image/*" onChange={async (e) => {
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
                                                setFormData(p => ({ ...p, id_document_url: ev.target.result }));
                                                setIsUploadingDoc(true);
                                                try {
                                                    const res = await authService.uploadFile(file);
                                                    setFormData(p => ({ ...p, id_document_url: res.data.url }));
                                                } catch (err) {
                                                    setError("Failed to upload ID document. Please try again.");
                                                    setFormData(p => ({ ...p, id_document_url: '' }));
                                                } finally {
                                                    setIsUploadingDoc(false);
                                                }
                                            };
                                            reader.readAsDataURL(file);
                                        }
                                    }} />
                                </div>
                            </div>
                        </div>

                        {/* Secure Data Encryption Alert Banner */}
                        <div className="bg-[#F0F9FF] border border-blue-100 rounded-3xl p-6 flex items-start gap-4">
                            <div className="size-10 rounded-xl bg-blue-50 border border-blue-100 text-[#0369A1] flex items-center justify-center shrink-0">
                                <ShieldCheck size={20} />
                            </div>
                            <div>
                                <h4 className="text-[#0369A1] font-black text-xs uppercase tracking-wider mb-1">Secure Data Encryption</h4>
                                <p className="text-[#0369A1]/80 text-[10px] font-bold uppercase tracking-wide leading-relaxed">
                                    Your personal information and ID documents are protected with bank-grade AES-256 encryption. We never share your sensitive data with unauthorized third parties.
                                </p>
                            </div>
                        </div>
                    </motion.div>
                );
        }

        if (isPayoutStep(currentStep)) {
                return (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                        {/* Live Bank KYC Verifier */}
                        <motion.div
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }} className="w-full"
                    >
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
                    </motion.div>

                        {/* Refund Policy */}
                        <div className="bg-[#F0F9FF] border border-blue-100 rounded-3xl p-6 space-y-4">
                            <div className="flex items-center gap-3">
                                <div className="size-10 rounded-xl bg-[#0369A1] flex items-center justify-center text-white shadow-lg shadow-blue-200/50">
                                    <Info size={20} />
                                </div>
                                <h4 className="text-blue-900 font-extrabold uppercase tracking-tight text-sm">Automated Refund Policy</h4>
                            </div>
                            <ul className="space-y-3 text-xs text-[#0369A1]/70 font-bold uppercase tracking-widest">
                                <li className="flex items-start gap-3">
                                    <div className="size-1.5 rounded-full bg-[#0369A1] mt-1.5 shrink-0" />
                                    <span>Refunds for cancelled orders are processed automatically to this verified account.</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <div className="size-1.5 rounded-full bg-[#0369A1] mt-1.5 shrink-0" />
                                    <span>Secure escrow protection ensures your money is safe until delivery is confirmed.</span>
                                </li>
                                <li className="flex items-start gap-3">
                                    <div className="size-1.5 rounded-full bg-[#0369A1] mt-1.5 shrink-0" />
                                    <span>Standard processing time for refunds is 5-7 business days as per banking norms.</span>
                                </li>
                            </ul>
                        </div>

                        {/* Payout/Refund Toggle */}
                        <label className="flex items-center gap-4 cursor-pointer group bg-blue-50/30 border border-blue-100/50 rounded-2xl p-5 transition-all hover:bg-blue-50/70">
                            <div className={`size-7 rounded-xl border-2 flex items-center justify-center transition-all ${formData.payout_enabled ? 'bg-[#0369A1] border-[#0369A1] text-white shadow-lg shadow-blue-200' : 'bg-white border-slate-200 group-hover:border-blue-600'}`}>
                                {formData.payout_enabled && <Check size={16} strokeWidth={4} />}
                            </div>
                            <input
                                type="checkbox" name="payout_enabled" checked={formData.payout_enabled}
                                onChange={handleInputChange} className="hidden"
                            />
                            <div className="flex-1">
                                <span className="text-slate-800 font-extrabold text-sm uppercase tracking-tight block">Enable Automated Settlements</span>
                                <span className="text-[#0369A1]/60 text-[10px] font-black uppercase tracking-[0.15em] mt-0.5">Recommended for faster refund processing</span>
                            </div>
                        </label>
                    </motion.div>
                );
        }

        if (isTermsStep(currentStep)) {
                    return (
                        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                            {/* Terms and Conditions Section */}
                            <div>
                                <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide mb-3 flex items-center gap-2">
                                    <FileText size={16} className="text-[#3B7E85]" />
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
                                        <div className="w-5 h-5 rounded border-2 border-slate-300 peer-checked:bg-[#3B7E85] peer-checked:border-[#3B7E85] flex items-center justify-center transition-colors group-hover:border-[#3B7E85]">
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
        <div className="max-w-4xl mx-auto px-4 py-4 compact-form buyer-profile-form">
            <div className="relative mb-8 px-2">
                <div className="absolute top-5 left-1/2 -translate-x-1/2 w-[calc(100%-80px)] h-0.5 bg-stone-100 hidden md:block">
                    <motion.div className="h-full bg-[#0369A1]" initial={{ width: '0%' }} animate={{ width: `${((currentStep - 1) / (activeSections.length - 1)) * 100}%` }} />
                </div>
                <div className="flex justify-between items-start max-w-3xl mx-auto relative z-10">
                    {activeSections.map((s) => (
                        <div key={s.id} className="flex flex-col items-center">
                            <button type="button" onClick={() => currentStep > s.id && setCurrentStep(s.id)} className={`size-10 rounded-xl flex items-center justify-center transition-all ${currentStep >= s.id ? 'bg-[#0369A1] text-white shadow-md' : 'bg-white text-slate-400 border'}`}>
                                {currentStep > s.id ? <Check size={16} /> : <s.icon size={16} />}
                            </button>
                            <span className="mt-2 text-[9px] font-bold uppercase tracking-widest text-slate-900">{s.title}</span>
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
                        {currentStep > 1 && (
                            <button
                                type="button"
                                onClick={handleBack}
                                className="w-full md:w-auto px-6 py-3 rounded-xl border-2 text-slate-400 font-bold hover:bg-slate-50 transition-all flex items-center justify-center gap-2"
                            >
                                <ChevronLeft size={20} /> Previous
                            </button>
                        )}
                        <div className="flex-1 w-full">
                            {currentStep < maxSteps ? (
                                <button
                                    type="button"
                                    onClick={handleNext}
                                    disabled={isUploadingPhoto || isUploadingDoc}
                                    className="w-full py-3 rounded-xl bg-[#0369A1] text-white font-bold shadow-xl transition-all flex items-center justify-center gap-2 disabled:bg-[#0369A1]/50"
                                >
                                    Continue <ChevronRight size={20} />
                                </button>
                            ) : (
                                <button
                                    type="submit"
                                    disabled={loading || isUploadingPhoto || isUploadingDoc}
                                    className="w-full py-3 rounded-xl bg-[#0369A1] text-white font-bold shadow-xl flex items-center justify-center gap-2 disabled:bg-[#0369A1]/50"
                                >
                                    {loading ? <Loader2 className="animate-spin" size={20} /> : 'Complete Enrollment'}
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            </div>

            {error && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="bg-white p-8 rounded-3xl max-w-sm w-full shadow-2xl border-2 border-red-50">
                        <div className="size-16 bg-red-50 rounded-2xl flex items-center justify-center mb-6 text-red-500"><AlertCircle size={32} /></div>
                        <h3 className="text-xl font-bold mb-2">Error</h3>
                        <p className="text-slate-500 mb-6">{error}</p>
                        <button onClick={() => setError('')} className="w-full py-4 bg-slate-900 text-white rounded-xl font-bold">Close</button>
                    </motion.div>
                </div>
            )}
        </div>
    );
};

export default BuyerProfileForm;
