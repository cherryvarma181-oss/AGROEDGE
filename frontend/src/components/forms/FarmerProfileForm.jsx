import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    User, MapPin, Sprout, Shield,
    ChevronRight, ChevronLeft,
    Check, Info, Search, X, FileText,
    AlertCircle, ShieldCheck, FileCheck, ShieldAlert,
    Loader2, LocateFixed, Navigation, Wallet, Landmark,
    Upload, Map, Settings, Banknote, Calendar, ScanFace, CheckCircle2
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import FaceVerificationFlow from '../common/FaceVerificationFlow';
import { farmerService } from '../../services/farmer';
import { locationData } from '../../services/locationData';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/auth';
import BankKycVerifier from './BankKycVerifier';
import { useOptions } from '../../hooks/useOptions';
import { getCropIcon } from '../../utils/cropIcons';
import { validateIFSCFormat, validateAccountNumber } from '../../services/bankKyc';



const buildFarmerSections = (isAlreadyVerified) => [
    ...(!isAlreadyVerified ? [{ id: 1, title: 'Face Check', icon: ScanFace }] : []),
    { id: !isAlreadyVerified ? 2 : 1, title: 'Personal Info', icon: User },
    { id: !isAlreadyVerified ? 3 : 2, title: 'Location Details', icon: Map },
    { id: !isAlreadyVerified ? 4 : 3, title: 'Agronomic Data', icon: Settings },
    { id: !isAlreadyVerified ? 5 : 4, title: 'Identity & KYC', icon: Shield },
    { id: !isAlreadyVerified ? 6 : 5, title: 'Payout & Bank', icon: Banknote },
    { id: !isAlreadyVerified ? 7 : 6, title: 'Terms', icon: FileCheck }
];

const getLinkedMobileNumber = (userData) => (
    userData?.mobile_number ||
    userData?.mobile ||
    userData?.phone_number ||
    userData?.phone ||
    ''
);

const FarmerProfileForm = ({ onComplete, initialData, onDiscard }) => {
    const [searchParams, setSearchParams] = useSearchParams();

    const { user: authUser } = useAuth();
    const { options } = useOptions();

    const [termsAccepted, setTermsAccepted] = useState(false);
    const [termsText, setTermsText] = useState('');

    // Step persistence
    const currentStep = parseInt(searchParams.get('step')) || 1;
    const setCurrentStep = (step) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('step', step);
        setSearchParams(newParams);
    };

    const isAlreadyVerified = !!(initialData?.photo_verified || initialData?.id_verified || initialData?.kyc_status === 'APPROVED');
    const SECTIONS = buildFarmerSections(isAlreadyVerified);
    const maxSteps = SECTIONS.length;

    const isFaceCheckStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Face Check';
    const isPersonalInfoStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Personal Info';
    const isLocationStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Location Details';
    const isAgronomicStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Agronomic Data';
    const isKycStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Identity & KYC';
    const isPayoutStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Payout & Bank';
    const isTermsStep = (step) => SECTIONS.find(s => s.id === step)?.title === 'Terms';

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [isUploadingDoc, setIsUploadingDoc] = useState(false);

    // Pincode detection state
    const [pincodeLoading, setPincodeLoading] = useState(false);
    const [detectedVillages, setDetectedVillages] = useState([]);
    const [districtData, setDistrictData] = useState([]); // Stores all post offices for the current district/pincode
    const [showPincodeSuggestions, setShowPincodeSuggestions] = useState(false);
    const [bankKycVerified, setBankKycVerified] = useState(false);

    // Face Verification States
    const [uploadedPhoto, setUploadedPhoto] = useState(null);
    const [cameraPhoto, setCameraPhoto] = useState(null);
    const [faceMatch, setFaceMatch] = useState(null);
    const [faceChecking, setFaceChecking] = useState(false);
    const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

    // Auto-clear error after 5 seconds
    useEffect(() => {
        if (error) {
            const timer = setTimeout(() => setError(''), 5000);
            return () => clearTimeout(timer);
        }
    }, [error]);
    const [searchTerm, setSearchTerm] = useState('');
    const [formData, setFormData] = useState(() => {
        // 1. Base fallback hydrated from cross-role KYC via AuthContext
        const baseData = {
            first_name: authUser?.first_name || '',
            middle_name: authUser?.middle_name || '',
            last_name: authUser?.last_name || '',
            gender: authUser?.gender || 'Male',
            mobile_number: getLinkedMobileNumber(authUser),
            education_level: authUser?.education_level || '',
            farming_experience_years: '',
            preferred_language: authUser?.preferred_language || 'English',
            date_of_birth: authUser?.date_of_birth ? new Date(authUser.date_of_birth).toISOString().split('T')[0] : '',
            country: authUser?.country || '',
            state: authUser?.state || '',
            district: authUser?.district || '',
            village: authUser?.village || '',
            pincode: authUser?.pincode || '',
            latitude: null,
            longitude: null,
            total_landholding: '',
            soil_test_history: false,
            irrigation_type: 'Rainfed',
            crops_familiar_with: [],
            id_type: authUser?.id_type || 'Aadhaar',
            id_number: authUser?.id_number || '',
            id_document_url: authUser?.id_document_url || null,
            bank_account_number: authUser?.bank_account_number || '',
            ifsc_code: authUser?.ifsc_code || '',
            bank_name: authUser?.bank_name || '',
            bank_verified: authUser?.bank_verified || false,
            payout_enabled: true,
            farming_type: ''
        };

        // 2. Try initialData (Official edit mode)
        if (initialData) {
            return {
                ...baseData,
                ...initialData,
                date_of_birth: initialData.date_of_birth ? new Date(initialData.date_of_birth).toISOString().split('T')[0] : '',
                crops_familiar_with: initialData.crops_familiar_with || [],
            };
        }

        // 3. Try localStorage Draft (Setup/Partial fill mode)
        const draftKey = authUser?.user_id ? `farmer_profile_draft_${authUser.user_id}` : 'farmer_profile_draft';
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
                    mobile_number: getLinkedMobileNumber(authUser) || draft.mobile_number || ''
                };
            } catch (e) {
                console.error("Failed to parse saved draft", e);
            }
        }

    });

    useEffect(() => {
        if (!initialData && authUser && !searchParams.has('step')) {
            let targetStep = 1;
            const hasBasicIdentity = authUser.first_name && authUser.last_name && authUser.date_of_birth;
            const hasLocation = authUser.state && authUser.district && authUser.village;

            if (authUser.photo_verified || formData?.photo_verified) {
                targetStep = 2; // Jump to Personal Info
                if (hasBasicIdentity) {
                    targetStep = 3; // Jump to Location
                    if (hasLocation) {
                        targetStep = 4; // Jump to Agronomic
                        if (authUser.id_verified) {
                            targetStep = 6; // Jump to Payout (Step 6)
                        }
                    }
                }
            }
            if (targetStep > 1) {
                setCurrentStep(targetStep);
            }
        }
    }, [initialData, authUser, searchParams, setCurrentStep, formData?.photo_verified]);

    useEffect(() => {
        const fetchTerms = async () => {
            try {
                const res = await authService.getTerms('farmer');
                if (res?.data?.terms_text) {
                    setTermsText(res.data.terms_text);
                }
            } catch (err) {
                console.error("Failed to fetch T&C:", err);
            }
        };
        fetchTerms();
    }, []);

    // Sync to localStorage
    useEffect(() => {
        if (!initialData && authUser?.user_id) {
            try {
                // Exclude large image data to prevent QuotaExceededError
                const { photo_url, id_document_url, camera_capture_url, ...draftData } = formData;
                localStorage.setItem(`farmer_profile_draft_${authUser.user_id}`, JSON.stringify(draftData));
            } catch (err) {
                console.warn("Failed to save farmer profile draft to localStorage:", err);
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

    const isLocked = (fieldName) => {
        if (fieldName === 'mobile_number') return true;
        // ── Cross-Role Verification Lock ──
        // Lock fields if they are already populated from authUser (collected during another role's onboarding)
        const IDENTITY_FIELDS = ['first_name', 'middle_name', 'last_name', 'date_of_birth', 'gender', 'id_type', 'id_number'];
        const BANK_FIELDS = ['bank_account_number', 'ifsc_code', 'bank_name'];

        if (IDENTITY_FIELDS.includes(fieldName) && !!authUser?.[fieldName]) return true;
        if (BANK_FIELDS.includes(fieldName) && !!authUser?.[fieldName]) return true;
        
        // Also respect verified status locks
        if (authUser?.id_verified && IDENTITY_FIELDS.includes(fieldName) && !!formData[fieldName]) return true;
        if (authUser?.bank_verified && BANK_FIELDS.includes(fieldName) && !!formData[fieldName]) return true;
        
        return false;
    };

    const isValidMobileNumber = (value) => {
        const digits = String(value || '').replace(/\D/g, '');
        return digits.length >= 10 && digits.length <= 15;
    };

    // Stable callbacks for BankKycVerifier to prevent re-render storms
    const handleBankKycChange = useCallback((updates) => {
        setFormData(prev => ({ ...prev, ...updates }));
    }, []);

    const handleBankKycVerified = useCallback((verified) => {
        setBankKycVerified(verified);
        setFormData(prev => ({ ...prev, bank_verified: verified }));
    }, []);

    const validateCurrentStep = () => {
        if (currentStep === 1) {
            // Text fields
            if (!formData.first_name?.trim() || formData.first_name.trim().length < 2)
                return "First name must be at least 2 characters";
            if (!formData.last_name?.trim() || formData.last_name.trim().length < 1)
                return "Last name is required";
            if (!isValidMobileNumber(formData.mobile_number))
                return "Please enter a valid 10-digit mobile number";
            if (!formData.gender)
                return "Please select a gender";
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
                return "Farmers must be at least 18 years old to register.";
            }

            // ID fields moved to Step 1
            if (!(initialData?.id_verified || authUser?.id_verified)) {
                if (!formData.id_type) return "Please select an ID document type";
                if (!formData.id_number?.trim()) return "Please enter your ID number";
                if (formData.id_type === 'Aadhaar') {
                    if (!/^\d{12}$/.test(formData.id_number))
                        return "Aadhaar must be exactly 12 numeric digits";
                } else if (formData.id_type === 'Passport') {
                    if (!/^[a-zA-Z0-9]{6,9}$/.test(formData.id_number))
                        return "Passport must be 6ΓÇô9 alphanumeric characters";
                } else if (formData.id_number.trim().length < 5) {
                    return `${formData.id_type} number must be at least 5 characters`;
                }
            }
        }
        if (currentStep === 2) {
            if (!formData.country) return "Please select a country";
            if (!formData.state) return "Please select a state";
            if (!formData.district) return "Please select a district";
            if (!formData.pincode || formData.pincode.length < 4 || formData.pincode.length > 10)
                return "Please enter a valid pincode (4-10 characters)";
            if (!formData.village?.trim()) return "Please enter your village/town";
            if (!formData.latitude || !formData.longitude) return "Please detect or enter GPS coordinates";
            if (!formData.total_landholding || parseFloat(formData.total_landholding) <= 0)
                return "Please enter a valid landholding area (greater than 0)";
            if (!formData.irrigation_type) return "Please select an irrigation type";
        }
        if (currentStep === 3) {
            if (formData.crops_familiar_with.length === 0)
                return "Please select at least one crop you are familiar with";
            if (!formData.education_level)
                return "Please select your education level";
            if (formData.farming_experience_years === '' || parseInt(formData.farming_experience_years) < 0)
                return "Please enter valid farming experience (0 or more years)";
            if (!formData.preferred_language)
                return "Please select your preferred language";
            if (!formData.farming_type)
                return "Please select your farming type";
        }
        if (currentStep === 4) {
            if (!formData.id_document_url && !(initialData?.id_verified || authUser?.id_verified))
                return "Please upload your ID document image";
        }
        if (currentStep === 5) {
            if (!formData.ifsc_code?.trim()) return "Please enter your IFSC code";
            if (!validateIFSCFormat(formData.ifsc_code) && !(initialData?.bank_verified || authUser?.bank_verified)) return "Please enter a valid 11-character IFSC code (e.g. SBIN0001234)";
            if (!formData.bank_account_number?.trim()) return "Please enter your bank account number";
            if (!validateAccountNumber(formData.bank_account_number) && !(initialData?.bank_verified || authUser?.bank_verified)) return "Please enter a valid account number (9-18 digits)";
            if (!formData.blank_check_url && !(initialData?.bank_verified || authUser?.bank_verified)) return "Please upload your blank check";
        }
        if (currentStep === 6) {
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
        if (!termsAccepted) {
            setError('You must accept the Terms & Conditions to continue');
            return;
        }
        setLoading(true);
        setError('');
        try {
            if (formData.first_name.length < 2) {
                setError('First name must be at least 2 characters long');
                setLoading(false);
                return;
            }
            if (!formData.last_name) {
                setError('Last name is required');
                setLoading(false);
                return;
            }

            if (!isValidMobileNumber(formData.mobile_number)) {
                setError('Please enter a valid 10-digit mobile number');
                setLoading(false);
                return;
            }

            const expNum = parseInt(formData.farming_experience_years);
            if (isNaN(expNum) || expNum < 0) {
                setError('Farming experience cannot be negative');
                setLoading(false);
                return;
            }

            if (!formData.crops_familiar_with.length) {
                setError('Please select at least one crop you are familiar with');
                setLoading(false);
                return;
            }

            // Section 4: KYC Validation
            if (!(initialData?.id_verified || authUser?.id_verified)) {
                if (formData.id_type === 'Aadhaar') {
                    if (!/^\d{12}$/.test(formData.id_number)) {
                        setError('Aadhaar must be exactly 12 numeric digits');
                        setLoading(false);
                        return;
                    }
                } else if (formData.id_type === 'Passport') {
                    if (!/^[a-zA-Z0-9]{6,9}$/.test(formData.id_number)) {
                        setError('Passport must be 6-9 alphanumeric characters');
                        setLoading(false);
                        return;
                    }
                } else if (formData.id_number.length < 5) {
                    setError(`${formData.id_type} number must be at least 5 characters`);
                    setLoading(false);
                    return;
                }
            }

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
                farming_experience_years: expNum,
                total_landholding: formData.total_landholding ? parseFloat(formData.total_landholding) : 0.1,
                latitude: formData.latitude ? parseFloat(formData.latitude) : null,
                longitude: formData.longitude ? parseFloat(formData.longitude) : null
            };

            await (initialData?.farmer_id ? farmerService.updateProfile(payload) : farmerService.createProfile(payload));

            // Clear draft on success
            localStorage.removeItem('farmer_profile_draft');
            onComplete && onComplete();
        } catch (err) {
            const detail = err.response?.data?.detail;
            setError(Array.isArray(detail) ? detail.map(e => e.msg).join(', ') : (detail || "Failed to save profile."));
        } finally {
            setLoading(false);
        }
    };
    const renderStep = () => {
        if (isFaceCheckStep(currentStep)) {
            return (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
                    {formData.photo_verified ? (
                        <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="bg-green-50/50 border border-green-100 rounded-3xl p-10 text-center space-y-6">
                            <div className="size-24 bg-[#2E760D] text-white rounded-full flex items-center justify-center mx-auto shadow-xl shadow-green-500/20">
                                <ShieldCheck size={48} />
                            </div>
                            <div>
                                <h4 className="text-2xl font-black text-green-900 mb-2">Biometrics Verified</h4>
                                <p className="text-green-900/60 font-bold text-sm max-w-sm mx-auto">Your face verification is already completed and securely stored. You may proceed.</p>
                            </div>
                        </motion.div>
                    ) : (
                        <>
                            <div>
                                <h3 className="text-lg font-bold text-slate-900 mb-0.5 flex items-center gap-2">
                                    <ScanFace className="text-[#2E760D]" size={20} /> Face Verification
                                </h3>
                                <p className="text-slate-500 text-xs">Upload a reference photo and take a live selfie to verify your identity.</p>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50 p-6 rounded-[2.5rem]">
                                <div className="space-y-4">
                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Your Photo (Reference)</label>
                                    <div
                                        className={`aspect-square rounded-3xl border-2 border-dashed flex items-center justify-center cursor-pointer transition-all relative ${uploadedPhoto ? 'border-[#2E760D] bg-white' : 'border-slate-200 bg-white hover:border-[#2E760D]'}`}
                                        onClick={() => document.getElementById('farmer-face-photo').click()}
                                        style={uploadedPhoto ? { backgroundImage: `url(${uploadedPhoto})`, backgroundSize: 'cover' } : {}}
                                    >
                                        {!uploadedPhoto && !isUploadingPhoto && <Upload className="text-slate-300" />}
                                        {isUploadingPhoto && (
                                            <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                                                <Loader2 className="animate-spin text-[#2E760D]" size={32} />
                                                <p className="text-[10px] font-black uppercase tracking-widest text-[#2E760D]">Uploading...</p>
                                            </div>
                                        )}
                                        <input type="file" id="farmer-face-photo" hidden accept="image/*" onChange={async (e) => {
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

                            <div className="min-h-[40px]">
                                <AnimatePresence mode="wait">
                                    {faceChecking ? (
                                        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -5 }} className="flex items-center justify-center gap-2 text-slate-500 py-2">
                                            <Loader2 className="animate-spin" size={16} />
                                            <span className="text-xs font-bold uppercase tracking-widest">Matching Biometrics...</span>
                                        </motion.div>
                                    ) : faceMatch ? (
                                        <motion.div initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className={`flex items-center justify-center gap-2 text-xs font-bold uppercase tracking-widest py-2 ${faceMatch.matched ? 'text-[#2E760D]' : 'text-red-500'}`}>
                                            {faceMatch.matched ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                                            <span>{faceMatch.matched ? 'Face Verified Successfully' : (faceMatch.errorMsg || 'Face Match Failed')}</span>
                                        </motion.div>
                                    ) : null}
                                </AnimatePresence>
                            </div>
                        </>
                    )}
                </motion.div>
            );
        }

        if (isPersonalInfoStep(currentStep)) {
            return (
                    <motion.div
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }} className="space-y-6"
                    >
                        {/* Section Header */}
                        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-100">
                            <div className="w-12 h-12 rounded-xl bg-[#2E760D] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#2E760D]/20">
                                <User size={20} />
                            </div>
                            <div className="flex-1">
                                <h3 className="text-lg font-bold text-slate-900">Personal Details</h3>
                                <p className="text-xs text-slate-500 font-medium mt-0.5">Please provide your details as per your government ID documents.</p>
                            </div>
                            {initialData && (
                                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl">
                                    <Shield size={13} className="text-amber-600 shrink-0" />
                                    <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider">Locked</span>
                                </div>
                            )}
                        </div>

                        {/* Personal Info Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">First Name</label>
                                <input type="text" name="first_name" value={formData.first_name} onChange={handleInputChange} disabled={isLocked('first_name') || !!initialData?.farmer_id} className={`input-field ${(isLocked('first_name') || !!initialData?.farmer_id) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="First Name" />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Middle Name</label>
                                <input type="text" name="middle_name" value={formData.middle_name} onChange={handleInputChange} disabled={isLocked('middle_name') || !!initialData?.farmer_id} className={`input-field ${(isLocked('middle_name') || !!initialData?.farmer_id) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Optional" />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Last Name</label>
                                <input type="text" name="last_name" value={formData.last_name} onChange={handleInputChange} disabled={isLocked('last_name') || !!initialData?.farmer_id} className={`input-field ${(isLocked('last_name') || !!initialData?.farmer_id) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Last Name" />
                            </div>

                            <div className="md:col-span-6 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Date of Birth</label>
                                <input
                                    type="date" name="date_of_birth" value={formData.date_of_birth} onChange={handleInputChange}
                                    disabled={isLocked('date_of_birth') || !!initialData?.farmer_id} className={`input-field ${(isLocked('date_of_birth') || !!initialData?.farmer_id) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`}
                                    max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]}
                                />
                            </div>
                            <div className="md:col-span-6 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Gender</label>
                                <div className="relative group">
                                    <select name="gender" value={formData.gender} onChange={handleInputChange} disabled={isLocked('gender') || !!initialData?.farmer_id} className={`input-field appearance-none ${(isLocked('gender') || !!initialData?.farmer_id) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`}>
                                        {options?.genders?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                    </select>
                                    <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                                </div>
                            </div>

                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Mobile Number</label>
                                <input
                                    type="tel"
                                    name="mobile_number"
                                    value={formData.mobile_number}
                                    onChange={handleInputChange}
                                    inputMode="numeric"
                                    maxLength="10"
                                    placeholder="10-digit mobile number"
                                    className="input-field"
                                    disabled
                                />
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">ID Type</label>
                                <div className="relative group">
                                    <select name="id_type" value={formData.id_type} onChange={handleInputChange} disabled={isLocked('id_type') || (!!initialData?.farmer_id && (initialData?.id_verified || !!formData.id_type))} className={`input-field appearance-none ${(isLocked('id_type') || (!!initialData?.farmer_id && (initialData?.id_verified || !!formData.id_type))) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`}>
                                        <option value="">Select Document</option>
                                        {options?.id_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                    </select>
                                    <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                                </div>
                            </div>
                            <div className="md:col-span-4 space-y-2">
                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Document Number</label>
                                <input type="text" name="id_number" value={formData.id_number} onChange={handleInputChange} disabled={isLocked('id_number') || (!!initialData?.farmer_id && (initialData?.id_verified || !!formData.id_number))} className={`input-field ${(isLocked('id_number') || (!!initialData?.farmer_id && (initialData?.id_verified || !!formData.id_number))) ? 'opacity-70 bg-slate-100 cursor-not-allowed' : ''}`} placeholder="Enter ID Number" />
                            </div>
                        </div>
                    </motion.div>
                );
        }
        if (isLocationStep(currentStep)) {
            const allCountries = locationData.getAllCountries();
            const states = formData.country ? locationData.getStatesByCountry(locationData.getAllCountries().find(c => c.name === formData.country)?.isoCode) : [];
            const districts = (formData.country && formData.state) ? locationData.getDistrictsByState(
                allCountries.find(c => c.name === formData.country)?.isoCode,
                states.find(s => s.name === formData.state)?.isoCode
            ) : [];

            return (
                <motion.div
                    initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }} className="space-y-6"
                >
                    {/* Section Header */}
                    <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-100">
                        <div className="w-12 h-12 rounded-xl bg-[#2E760D] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#2E760D]/20">
                            <MapPin size={20} />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-slate-900">Regional & Land Details</h3>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">Define your primary farming location and land specifications.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="space-y-2">
                             <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Country</label>
                             <div className="relative group">
                                 <select
                                     name="country" value={formData.country}
                                     onChange={(e) => setFormData({ ...formData, country: e.target.value, state: '', district: '', pincode: '', village: '' })}
                                     required className="input-field appearance-none"
                                 >
                                     <option value="">Select Country</option>
                                     {allCountries.map(c => <option key={c.isoCode} value={c.name}>{c.name}</option>)}
                                 </select>
                                 <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                             </div>
                         </div>

                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">State / Province</label>
                            <div className="relative group">
                                <select
                                    name="state" value={formData.state}
                                    onChange={(e) => setFormData({ ...formData, state: e.target.value, district: '', pincode: '', village: '' })}
                                    required disabled={!formData.country} className="input-field appearance-none"
                                >
                                    <option value="">Select State</option>
                                    {states.map(s => <option key={s.isoCode} value={s.name}>{s.name}</option>)}
                                </select>
                                <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                            </div>
                        </div>

                        <div className="space-y-2">
                             <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">District / City</label>
                             <div className="relative group">
                                 <select
                                     name="district" value={formData.district}
                                     onChange={(e) => {
                                         const districtName = e.target.value;
                                         setFormData(prev => ({ ...prev, district: districtName, village: '' }));
                                     }}
                                     required disabled={!formData.state} className="input-field appearance-none"
                                 >
                                     <option value="">Select District</option>
                                     {districts.map(d => <option key={d} value={d}>{d}</option>)}
                                 </select>
                                 <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                             </div>
                         </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-2 relative">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Pincode</label>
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
                                                        // Auto-fill state and district if available and currently empty or different
                                                        if (!prev.state || prev.state === '') updates.state = first.state;
                                                        if (!prev.district || prev.district === '') updates.district = first.district;

                                                        // If unique place, auto-select
                                                        if (pos.length === 1) updates.village = first['place name'];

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
                                    placeholder="Enter postal code"
                                    className="input-field"
                                />
                                {pincodeLoading && (
                                    <div className="absolute right-4 top-1/2 -translate-y-1/2">
                                        <Loader2 className="animate-spin text-primary" size={20} />
                                    </div>
                                )}

                                {/* Suggestions Dropdown */}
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
                        <div className="space-y-2">
                             <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Village / Town</label>
                             <div className="relative group">
                                 {detectedVillages.length > 0 ? (
                                     <select
                                         name="village" value={formData.village} onChange={handleInputChange}
                                         className="input-field appearance-none border-primary/30"
                                     >
                                         <option value="">Select Village/Area</option>
                                         {detectedVillages.map(v => <option key={v} value={v}>{v}</option>)}
                                     </select>
                                 ) : (
                                     <input
                                         type="text" name="village" value={formData.village} onChange={handleInputChange}
                                         placeholder="Enter village name" className="input-field"
                                     />
                                 )}
                                 {detectedVillages.length > 0 && <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />}
                             </div>
                         </div>
                    </div>

                    {/* GPS Section */}
                    <div className="bg-[#F4F6F9] rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center text-slate-700 shrink-0 shadow-sm">
                                <Navigation size={18} className="rotate-45" />
                            </div>
                            <div>
                                <h4 className="text-slate-900 font-bold text-sm">Geospatial Coordinates</h4>
                                <div className="flex items-center gap-6 mt-1">
                                    <div>
                                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">Latitude</span>
                                        <span className="text-xs font-bold text-slate-900">{formData.latitude || '—'}</span>
                                    </div>
                                    <div>
                                        <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest block">Longitude</span>
                                        <span className="text-xs font-bold text-slate-900">{formData.longitude || '—'}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                if (navigator.geolocation) {
                                    navigator.geolocation.getCurrentPosition((pos) => {
                                        setFormData(prev => ({ ...prev, latitude: pos.coords.latitude, longitude: pos.coords.longitude }));
                                    });
                                }
                            }}
                            className="px-4 py-2 bg-white border border-slate-200/80 hover:border-[#2E760D]/30 text-[#2E760D] font-bold text-xs hover:bg-[#2E760D]/5 rounded-xl transition-all flex items-center gap-1.5 shadow-sm shrink-0"
                        >
                            <Navigation size={12} className="rotate-45" /> Update GPS
                        </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Land Size (Acres)</label>
                            <input
                                type="number" step="0.01" name="total_landholding" value={formData.total_landholding}
                                onChange={handleInputChange} placeholder="e.g. 5.75" required
                                className="input-field"
                            />
                        </div>
                        <div className="space-y-2">
                             <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Irrigation Type</label>
                             <div className="relative group">
                                 <select
                                     name="irrigation_type" value={formData.irrigation_type} onChange={handleInputChange}
                                     required className="input-field appearance-none"
                                 >
                                     {['Rainfed / Natural', 'Borewell / Tube-well', 'Canal Irrigation', 'River / Stream', 'Drip Irrigation', 'Sprinkler System'].map(i => <option key={i} value={i}>{i}</option>)}
                                 </select>
                                 <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                             </div>
                         </div>
                    </div>

                    <label className="flex flex-row items-center gap-3 cursor-pointer group border border-slate-100/50 bg-[#F4F6F9] rounded-xl p-4 transition-all hover:bg-[#EBEEF3] select-none">
                        <div className="w-5 h-5 rounded border border-slate-400 bg-white flex items-center justify-center shrink-0 transition-all group-hover:border-[#2E760D]">
                            {formData.soil_test_history && (
                                <Check size={12} strokeWidth={4} className="text-[#2E760D]" />
                            )}
                        </div>
                        <input
                            type="checkbox" name="soil_test_history" checked={formData.soil_test_history}
                            onChange={handleInputChange} className="hidden"
                        />
                        <span className="text-slate-800 font-bold text-sm">I have a Soil Test History for my land</span>
                    </label>
                </motion.div>
            );
        }
        if (isAgronomicStep(currentStep)) {
            const allCrops = [
                'Rice', 'Wheat', 'Maize (Corn)', 'Cotton', 'Sugarcane',
                'Chilli', 'Groundnut', 'Soybean', 'Pulses', 'Tomato',
                'Potato', 'Onion', 'Turmeric', 'Coconut', 'Coffee',
                'Tea', 'Rubber', 'Tobacco', 'Jute', 'Mango',
                'Banana', 'Grapes', 'Apple', 'Orange', 'Pomegranate',
                'Papaya', 'Guava', 'Watermelon', 'Black Pepper', 'Cardamom',
                'Ginger', 'Clove', 'Cinnamon', 'Cumin', 'Fenugreek',
                'Mustard', 'Sunflower', 'Millet (Bajra)', 'Sorghum (Jowar)',
                'Barley', 'Oats', 'Chickpeas', 'Lentils', 'Black Gram',
                'Green Gram', 'Cauliflower', 'Cabbage', 'Brinjal (Eggplant)',
                'Lady Finger (Okra)', 'Carrot', 'Radish', 'Spinach', 'Pumpkin',
                'Bitter Gourd'
            ].sort();

            const filteredCrops = allCrops.filter(crop => crop.toLowerCase().includes(searchTerm.toLowerCase()));

            return (
                <motion.div
                    initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }} className="space-y-6"
                >
                    {/* Section Header */}
                    <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-100">
                        <div className="w-12 h-12 rounded-xl bg-[#2E760D] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#2E760D]/20">
                            <Sprout size={20} />
                        </div>
                        <div>
                            <h3 className="text-lg font-bold text-slate-900">Agronomic Profile</h3>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">Help us tailor agricultural insights to your specific expertise.</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Education Level</label>
                            <div className="relative group">
                                <select
                                    name="education_level" value={formData.education_level || ''} onChange={handleInputChange}
                                    required className="input-field appearance-none"
                                >
                                    <option value="">Select Education Level</option>
                                    {options?.education_levels?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                                <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Preferred Language</label>
                            <div className="relative group">
                                <select
                                    name="preferred_language" value={formData.preferred_language} onChange={handleInputChange}
                                    required className="input-field appearance-none"
                                >
                                    {options?.languages?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                                <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Farming Experience (Years)</label>
                            <input
                                type="number" name="farming_experience_years" value={formData.farming_experience_years}
                                onChange={handleInputChange} min="0" placeholder="e.g. 10" required
                                className="input-field"
                            />
                        </div>
                        <div className="space-y-2">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Farming Type</label>
                            <div className="relative group">
                                <select
                                    name="farming_type" value={formData.farming_type || ''} onChange={handleInputChange}
                                    required className="input-field appearance-none"
                                >
                                    <option value="">Select Farming Type</option>
                                    {options?.farming_types?.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                                </select>
                                <ChevronRight size={16} className="absolute right-4 top-1/2 -translate-y-1/2 rotate-90 text-slate-400 pointer-events-none transition-transform" />
                            </div>
                        </div>
                    </div>

                    <div className="space-y-4 pt-3 border-t border-slate-100">
                        <div>
                            <label className="text-sm font-bold text-slate-900 block mb-1">Crops Familiar With</label>
                            <p className="text-xs text-slate-500 mb-4">Select all crops you have experience cultivating.</p>
                        </div>

                        {/* Search & Selected Pills */}
                        <div className="space-y-4">
                            <div className="relative group">
                                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-primary group-focus-within:scale-110 transition-transform" size={18} />
                                <input
                                    type="text" placeholder="Search crops (e.g. Tomato, Coffee...)"
                                    value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full crop-search-input rounded-2xl bg-slate-50 border border-slate-100 focus:bg-white focus:border-primary outline-none text-stone-800 transition-all shadow-sm"
                                />
                            </div>

                            {formData.crops_familiar_with.length > 0 && (
                                <div className="flex flex-wrap gap-2 p-3">
                                    {formData.crops_familiar_with.map(crop => (
                                        <div key={crop} className="bg-primary/10 text-primary border border-primary/20 pl-3 pr-2 py-2 rounded-full flex items-center gap-2 text-xs font-bold shadow-sm transition-all hover:bg-primary/20">
                                            <img src={getCropIcon(crop)} alt={crop} className="w-5 h-5 object-contain" />
                                            {crop}
                                            <button
                                                type="button" onClick={() => setFormData({ ...formData, crops_familiar_with: formData.crops_familiar_with.filter(c => c !== crop) })}
                                                className="p-1 hover:bg-primary/30 rounded-full transition-colors"
                                            >
                                                <X size={14} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Scrollable Crop Grid */}
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pr-2 p-1 crop-grid crop-grid-scroll">
                            {filteredCrops.map(crop => {
                                const isSelected = formData.crops_familiar_with.includes(crop);
                                const iconUrl = getCropIcon(crop);
                                return (
                                    <button
                                        key={crop} type="button"
                                        onClick={() => {
                                            const crops = isSelected
                                                ? formData.crops_familiar_with.filter(c => c !== crop)
                                                 : [...formData.crops_familiar_with, crop];
                                            setFormData({ ...formData, crops_familiar_with: crops });
                                        }}
                                        className={`flex flex-col items-center justify-center p-2 rounded-xl border transition-all duration-300 gap-1.5 group relative ${isSelected
                                            ? 'bg-gradient-to-br from-[#388E12] to-[#256308] text-white border-[#256308] shadow-md shadow-primary/20 scale-[1.02] z-10'
                                            : 'bg-white text-slate-600 border-slate-100 hover:border-[#2E760D]/30 hover:bg-slate-50'
                                            }`}
                                    >
                                        <div className={`p-1.5 rounded-lg transition-all duration-300 ${isSelected ? 'bg-white/10' : 'bg-slate-50 group-hover:bg-white'}`}>
                                            <img src={iconUrl} alt={crop} className="w-7 h-7 object-contain" />
                                        </div>
                                        <span className={`text-[9px] font-black uppercase tracking-wider text-center leading-tight ${isSelected ? 'text-white' : 'text-slate-500'}`}>
                                            {crop}
                                        </span>
                                        {isSelected && (
                                            <div className="absolute top-2 right-2 bg-white text-primary rounded-full p-0.5 shadow size-4 flex items-center justify-center">
                                                <Check size={10} strokeWidth={4} />
                                            </div>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                </motion.div>
            );
        }
        if (isKycStep(currentStep)) {
            return (
                    <motion.div
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }} className="space-y-6"
                    >
                        {/* Section Header */}
                        <div className="flex items-center gap-4 mb-6 pb-6 border-b border-slate-100">
                            <div className="w-12 h-12 rounded-xl bg-[#2E760D] text-white flex items-center justify-center shrink-0 shadow-md shadow-[#2E760D]/20">
                                <ShieldCheck size={20} />
                            </div>
                            <div className="flex-1">
                                <h3 className="text-lg font-bold text-slate-900">Identity Documentation</h3>
                                <p className="text-xs text-slate-500 font-medium mt-0.5">Upload a valid ID document to finish your professional profile.</p>
                            </div>
                            {initialData?.farmer_id && (
                                <div className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-xl">
                                    <Shield size={13} className="text-amber-600 shrink-0" />
                                    <span className="text-[10px] font-black text-amber-700 uppercase tracking-wider">Locked</span>
                                </div>
                            )}
                        </div>

                        {/* ID Upload Card */}
                        <div className="space-y-4">
                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-2">
                                <ShieldCheck size={16} /> ID Document (Front View)
                            </label>
                            <div
                                className={`w-full max-w-md mx-auto aspect-[1.6/1] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center relative overflow-hidden transition-all duration-300 group ${
                                    initialData?.farmer_id
                                        ? 'border-slate-200 bg-slate-50 cursor-not-allowed'
                                        : formData.id_document_url 
                                            ? 'border-[#2E760D] bg-white shadow-md cursor-pointer' 
                                            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50 hover:border-[#2E760D]/40 cursor-pointer'
                                }`}
                                onClick={() => !initialData?.farmer_id && document.getElementById('id-doc-upload').click()}
                            >
                                {formData.id_document_url && !isUploadingDoc ? (
                                    <>
                                        {formData.id_document_url.toLowerCase().endsWith('.pdf') || formData.id_document_url.startsWith('data:application/pdf') ? (
                                            <div className="flex flex-col items-center justify-center p-6 h-full text-slate-500">
                                                <FileText size={48} className="text-red-500 mb-2" />
                                                <span className="text-xs font-bold text-slate-700">PDF Document Uploaded</span>
                                                <span className="text-[10px] text-slate-400 mt-1 truncate max-w-xs">{formData.id_document_url.startsWith('data:') ? 'Document Scan' : formData.id_document_url.split('/').pop()}</span>
                                            </div>
                                        ) : (
                                            <img 
                                                src={formData.id_document_url} 
                                                alt="ID Document" 
                                                className="w-full h-full object-contain p-2 transition-transform duration-300 group-hover:scale-[1.01]"
                                            />
                                        )}
                                        <div className="absolute inset-0 bg-stone-900/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none group-hover:pointer-events-auto flex items-center justify-center">
                                            <button
                                                type="button" onClick={(e) => { e.stopPropagation(); setFormData({ ...formData, id_document_url: null }); }}
                                                className="bg-white text-slate-900 px-6 py-2.5 rounded-xl font-bold text-sm shadow-xl hover:bg-slate-50 active:scale-95 transition-all"
                                            >
                                                Replace Document
                                            </button>
                                        </div>
                                    </>
                                ) : isUploadingDoc ? (
                                    <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                                        <Loader2 className="animate-spin text-primary" size={32} />
                                        <p className="text-[10px] font-black uppercase tracking-widest text-primary">Uploading document...</p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="bg-white p-2.5 rounded-xl shadow-sm mb-2 group-hover:scale-110 transition-transform border border-slate-100">
                                            <Upload className="text-[#2E760D]" size={20} />
                                        </div>
                                        <div className="text-center">
                                            <p className="text-xs font-bold text-slate-800">Choose File or Drag & Drop</p>
                                            <p className="text-[10px] text-slate-400 mt-0.5 uppercase tracking-wide">JPG, PNG, PDF (Max 5MB)</p>
                                        </div>
                                    </>
                                )}
                                <input id="id-doc-upload" type="file" hidden disabled={!!initialData?.farmer_id} onChange={async (e) => {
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
                        </div>

                        {/* Security Badge */}
                        <div className="bg-emerald-50 border border-emerald-100 rounded-3xl p-6 flex gap-4 items-start">
                            <div className="bg-white p-2.5 rounded-xl shadow-sm">
                                <ShieldCheck className="text-emerald-500" size={24} />
                            </div>
                            <div>
                                <h4 className="text-emerald-900 font-bold text-sm mb-1 uppercase tracking-wide">Secure Data Encryption</h4>
                                <p className="text-emerald-800/70 text-xs leading-relaxed font-medium">
                                    Your personal information and ID documents are protected with bank-grade AES-256 encryption. We never share your sensitive data with unauthorized third parties.
                                </p>
                            </div>
                        </div>
                    </motion.div>
                );
        }
        if (isPayoutStep(currentStep)) {
            return (
                    <motion.div
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }} className="w-full"
                    >
                        <BankKycVerifier
                            formData={formData}
                            readOnly={isLocked('bank_account_number')}
                            onChange={(updates) => {
                                handleBankKycChange(updates);
                                if (updates.blank_check_url) setError('');
                            }}
                            onVerified={handleBankKycVerified}
                            showUploadWarning={error && error.toLowerCase().includes('blank check')}
                        />
                    </motion.div>
                );
        }
        if (isTermsStep(currentStep)) {
            return (
                    <motion.div
                        initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: -20 }} className="w-full"
                    >
                        {/* Terms and Conditions Section */}
                        <div>
                            <h3 className="text-sm font-black text-slate-800 uppercase tracking-wide mb-3 flex items-center gap-2">
                                <FileText size={16} className="text-[#2E760D]" />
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
                                    <div className="w-5 h-5 rounded border-2 border-slate-300 peer-checked:bg-[#2E760D] peer-checked:border-[#2E760D] flex items-center justify-center transition-colors group-hover:border-[#2E760D]">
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

    const formattedDate = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' }).toUpperCase();

    return (
        <form onSubmit={handleSubmit} className="max-w-7xl mx-auto px-2 py-4 compact-form space-y-6">
            
            {/* Header: Title + Date Badge */}
            <div className="flex items-center justify-between px-2">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight text-slate-900 font-sans">Update Profile</h2>
                    <p className="text-xs text-slate-500 font-medium mt-1">Refine your credentials to maintain compliance.</p>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 border border-slate-200 bg-white text-[10px] font-black tracking-widest text-slate-500 rounded-lg shadow-sm select-none">
                    <Calendar size={12} className="text-slate-400" />
                    {formattedDate}
                </div>
            </div>

            {/* Stepper (rounded-xl squares, green-themed) */}
            <div className="mb-4 px-2 relative">
                <div className="relative py-5">
                    {/* Background line */}
                    <div className="absolute left-[10%] right-[10%] top-[44px] h-[2px] bg-slate-100 -translate-y-1/2 rounded-full" />
                    {/* Animated Fill progress bar */}
                    <div 
                        className="absolute left-[10%] top-[44px] h-[2px] bg-[#2E760D] -translate-y-1/2 transition-all duration-500 ease-out rounded-full" 
                        style={{ width: `${((currentStep - 1) / (SECTIONS.length - 1)) * 80}%` }}
                    />
                    <div className="flex items-center justify-between max-w-5xl mx-auto relative z-10">
                        {SECTIONS.map((s, idx) => {
                            const isCompleted = currentStep > s.id;
                            const isActive = currentStep === s.id;
                            return (
                                <div key={s.id} className="flex flex-col items-center text-center w-1/5 relative">
                                    <button
                                        type="button"
                                        disabled={currentStep < s.id}
                                        onClick={() => setCurrentStep(s.id)}
                                        className={`flex items-center justify-center w-12 h-12 rounded-[14px] transition-all duration-300 border-2 ${
                                            currentStep >= s.id
                                                ? 'bg-[#2E760D] text-white border-[#2E760D] shadow-sm shadow-[#2E760D]/10'
                                                : 'bg-white text-slate-300 border-slate-100'
                                        }`}
                                    >
                                        <s.icon size={18} />
                                    </button>
                                    <span className={`mt-2.5 text-[9px] font-black uppercase tracking-wider transition-colors duration-300 ${isActive ? 'text-[#2E760D]' : isCompleted ? 'text-slate-700' : 'text-slate-400'}`}>{s.title}</span>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* Form Content Card */}
            {currentStep === 5 ? (
                <AnimatePresence mode="wait">
                    {renderStep()}
                </AnimatePresence>
            ) : (
                <div className="rounded-3xl border border-slate-200/80 bg-white relative overflow-hidden min-h-[200px] compact-card p-6 shadow-sm">
                    <AnimatePresence mode="wait">
                        {renderStep()}
                    </AnimatePresence>
                </div>
            )}

            {/* Navigation Buttons (Outside Card) */}
            <div className="flex flex-row items-center justify-between pt-2 px-1">
                <div>
                    {currentStep > 1 && (
                        <button
                            type="button" onClick={handleBack}
                            className="px-6 py-2.5 rounded-xl border border-[#2E760D] text-[#2E760D] bg-white font-bold text-xs hover:bg-[#2E760D]/5 transition-all flex items-center gap-1.5"
                        >
                            <ChevronLeft size={16} /> Previous
                        </button>
                    )}
                </div>

                <div className="flex items-center gap-4">
                    {initialData?.farmer_id && onDiscard && (
                        <button
                            type="button"
                            onClick={onDiscard}
                            className="text-xs font-black text-slate-400 hover:text-slate-700 transition-colors py-2 px-3 tracking-wide"
                        >
                            Discard & Return
                        </button>
                    )}

                    {currentStep < 6 ? (
                        <button
                            type="button" onClick={handleNext}
                            disabled={isUploadingDoc}
                            className="px-8 py-2.5 rounded-xl bg-[#2E760D] text-white font-bold text-xs shadow-md shadow-[#2E760D]/20 hover:bg-[#2E760D]/90 active:scale-98 transition-all flex items-center gap-1.5 disabled:bg-[#2E760D]/50"
                        >
                            Continue to Next Step <ChevronRight size={16} />
                        </button>
                    ) : (
                        <button
                            type="submit" disabled={loading || isUploadingDoc}
                            className="px-8 py-2.5 rounded-xl bg-[#2E760D] text-white font-bold text-xs shadow-md shadow-[#2E760D]/20 hover:bg-[#2E760D]/90 active:scale-98 transition-all flex items-center gap-1.5 disabled:bg-slate-300"
                        >
                            {loading ? <Loader2 className="animate-spin" size={16} /> : <>Finish <ChevronRight size={16} /></>}
                        </button>
                    )}
                </div>
            </div>

            {/* Error Overlay */}
            {error && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-sm">
                    <motion.div
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl border border-red-100 font-sans"
                    >
                        <div className="size-16 rounded-2xl bg-red-50 flex items-center justify-center mb-6">
                            <X className="text-red-500" size={32} />
                        </div>
                        <h3 className="text-xl text-slate-900 font-bold tracking-tight mb-2">Registration Error</h3>
                        <p className="text-slate-500 mb-8 text-sm">{error}</p>
                        <button
                            onClick={() => setError(null)}
                            className="w-full h-12 rounded-xl bg-slate-900 text-white font-bold tracking-widest hover:bg-slate-800 transition-colors"
                        >
                            Understood
                        </button>
                    </motion.div>
                </div>
            )}
        </form>
    );
};



export default FarmerProfileForm;


