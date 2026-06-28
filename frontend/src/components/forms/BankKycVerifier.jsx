import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Landmark, Search, CheckCircle2, XCircle, Loader2,
    Building2, MapPin, Phone, AlertTriangle, ChevronDown,
    Shield, Eye, EyeOff, RefreshCw, Info, Check, Lock, AlertCircle
} from 'lucide-react';
import {
    lookupIFSC,
    validateIFSCFormat,
    validateAccountNumber,
    getBankFromIFSC,
    POPULAR_BANKS
} from '../../services/bankKyc';
import { authService } from '../../services/auth';
import { Upload } from 'lucide-react';

/**
 * BankKycVerifier - Full bank KYC verification component
 *
 * Props:
 *  - formData: { bank_account_number, ifsc_code, bank_name }
 *  - onChange(updates): called with partial updates to merge into formData
 *  - onVerified(verified: bool): called when verification state changes
 *  - readOnly: boolean (for view mode)
 */
const BankKycVerifier = ({ 
    formData, 
    onChange, 
    readOnly = false, 
    onVerified, 
    theme = 'green',
    showUploadWarning = false
}) => {
    const isBlue = theme === 'blue';
    /* ── State ─────────────────────────────────────── */
    const [ifscInput, setIfscInput]       = useState(formData?.ifsc_code || '');
    const [ifscLookup, setIfscLookup]     = useState(null);   // result from API
    const [ifscStatus, setIfscStatus]     = useState('idle'); // idle | loading | success | error
    const [ifscError, setIfscError]       = useState('');

    const [bankSearch, setBankSearch]     = useState('');
    const [showBankDrop, setShowBankDrop] = useState(false);

    const [accountNo, setAccountNo]       = useState(formData?.bank_account_number || '');
    const [confirmAccountNo, setConfirmAccountNo] = useState(formData?.bank_account_number || '');
    const [showAccount, setShowAccount]   = useState(false);
    const [showConfirm, setShowConfirm]   = useState(false);
    const [accountValid, setAccountValid] = useState(null); // null | true | false

    const [kycVerified, setKycVerified]   = useState(false);
    const [isUploadingCheck, setIsUploadingCheck] = useState(false);
    const [checkError, setCheckError] = useState('');

    const debounceRef = useRef(null);
    const bankDropRef = useRef(null);

    /* ── Derived ─────────────────────────────────── */
    const filteredBanks = POPULAR_BANKS.filter(b =>
        b.name.toLowerCase().includes(bankSearch.toLowerCase()) ||
        b.shortName.toLowerCase().includes(bankSearch.toLowerCase()) ||
        b.code.toLowerCase().includes(bankSearch.toLowerCase())
    );

    /* ── Close bank dropdown on outside click ───── */
    useEffect(() => {
        if (!showBankDrop) return;
        const handler = (e) => { if (!bankDropRef.current?.contains(e.target)) setShowBankDrop(false); };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, [showBankDrop]);

    /* ── Sync initial formData ───────────────────── */
    useEffect(() => {
        if (formData?.ifsc_code) {
            setIfscInput(formData.ifsc_code);
            // If we have a full IFSC code on mount, trigger lookup to show bank details
            if (validateIFSCFormat(formData.ifsc_code)) {
                doIFSCLookup(formData.ifsc_code);
            }
        }
        if (formData?.bank_account_number) {
            setAccountNo(formData.bank_account_number);
            setConfirmAccountNo(formData.bank_account_number);
            setAccountValid(validateAccountNumber(formData.bank_account_number));
        }
        if (formData?.bank_verified) {
            setKycVerified(true);
        }
    }, []); // run once on mount

    /* ── IFSC lookup with 700ms debounce ─────────── */
    const doIFSCLookup = useCallback(async (code) => {
        if (!validateIFSCFormat(code)) {
            setIfscStatus('error');
            setIfscError('Invalid IFSC format. (e.g. SBIN0...)');
            setIfscLookup(null);
            return;
        }
        setIfscStatus('loading');
        setIfscError('');
        try {
            const info = await lookupIFSC(code);
            setIfscLookup(info);
            setIfscStatus('success');
            // Auto-fill bank name from API result
            onChange({ ifsc_code: code, bank_name: info.bank });
            checkKycVerified(code, accountNo, confirmAccountNo, info);
        } catch (err) {
            setIfscStatus('error');
            setIfscError(err.message);
            setIfscLookup(null);
            const fallbackBank = getBankFromIFSC(code);
            onChange({ ifsc_code: code, bank_name: fallbackBank ? fallbackBank.name : (formData?.bank_name || '') });
            checkKycVerified(code, accountNo, confirmAccountNo, null);
        }
    }, [accountNo]);

    const handleIfscChange = (val) => {
        const clean = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
        setIfscInput(clean);
        setIfscStatus('idle');
        setIfscLookup(null);

        clearTimeout(debounceRef.current);
        if (clean.length >= 4) {
            // Auto-fill bank name from local list as user types
            const matched = getBankFromIFSC(clean);
            if (matched) {
                onChange({ ifsc_code: clean, bank_name: matched.name });
            } else {
                onChange({ ifsc_code: clean });
            }
        } else {
            onChange({ ifsc_code: clean });
        }

        if (clean.length === 11) {
            if (validateIFSCFormat(clean)) {
                debounceRef.current = setTimeout(() => doIFSCLookup(clean), 400);
            } else {
                setIfscStatus('error');
                setIfscError('Invalid format: 5th character must be "0" (e.g. SBIN0...)');
            }
        } else if (clean.length > 11) {
            setIfscStatus('error');
            setIfscError('IFSC code must be exactly 11 characters.');
        }
    };

    /* ── Account number change ───────────────────── */
    const handleAccountChange = (val) => {
        const clean = val.replace(/\D/g, '');
        setAccountNo(clean);
        onChange({ bank_account_number: clean });
        const valid = validateAccountNumber(clean);
        setAccountValid(clean.length > 0 ? valid : null);
        checkKycVerified(ifscInput, clean, confirmAccountNo, ifscLookup);
    };

    const handleConfirmChange = (val) => {
        const clean = val.replace(/\D/g, '');
        setConfirmAccountNo(clean);
        checkKycVerified(ifscInput, accountNo, clean, ifscLookup);
    };

    /* ── KYC verified check ──────────────────────── */
    const checkKycVerified = (ifsc, acct, confirm, lookup, checkUrl = formData?.blank_check_url) => {
        const verified = 
            validateIFSCFormat(ifsc) && 
            validateAccountNumber(acct) && 
            acct === confirm &&
            !!checkUrl;
        setKycVerified(verified);
        onVerified?.(verified);
    };

    useEffect(() => {
        const verified = 
            validateIFSCFormat(ifscInput) && 
            validateAccountNumber(accountNo) && 
            accountNo === confirmAccountNo &&
            !!formData?.blank_check_url;
        if (verified !== kycVerified) {
            setKycVerified(verified);
            onVerified?.(verified);
        }
    }, [ifscInput, accountNo, confirmAccountNo, formData?.blank_check_url, onVerified, kycVerified]);

    /* ── Select bank from dropdown to pre-fill IFSC prefix ── */
    const handleBankSelect = (bank) => {
        const prefix = bank.code + '0';
        setIfscInput(prefix);
        onChange({ ifsc_code: prefix, bank_name: bank.name });
        setShowBankDrop(false);
        setBankSearch('');
        setIfscStatus('idle');
        setIfscLookup(null);
    };

    /* ── Manual re-fetch ─────────────────────────── */
    const handleRetryLookup = () => doIFSCLookup(ifscInput);

    /* ── Render ──────────────────────────────────── */
    return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">
            {/* Left Main Form Card */}
            <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-3xl p-6 shadow-sm space-y-6">
                
                {/* Section Header */}
                <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
                    <div className={`w-12 h-12 rounded-xl ${isBlue ? 'bg-[#153f86]/5 text-[#153f86] border-[#153f86]/10' : 'bg-emerald-50 text-[#2E760D] border-emerald-100'} flex items-center justify-center shrink-0 border`}>
                        <Landmark size={20} />
                    </div>
                    <div>
                        <h3 className="text-lg font-bold text-slate-900">Payout & Bank Details</h3>
                        <p className="text-xs text-slate-500 font-medium mt-0.5">Define your primary bank account for secure settlements.</p>
                    </div>
                </div>

                {/* Bank Account Verification Status */}
                <div className="flex items-center justify-between p-4 bg-[#FFFDF5] border border-amber-200/80 rounded-xl gap-4">
                    <div className="flex items-center gap-3">
                        <AlertTriangle className="text-amber-600 shrink-0" size={18} />
                        <div>
                            <p className="font-bold text-amber-800 text-xs">Bank Account Verification</p>
                            <p className="text-amber-700/80 text-[10px] font-medium mt-0.5">Currently awaiting validation from central treasury</p>
                        </div>
                    </div>
                    <div className="bg-[#AC6A0B] text-white text-[9px] font-black px-2.5 py-1 rounded-[6px] tracking-wider uppercase select-none">
                        PENDING
                    </div>
                </div>

                {/* Bank dropdown selection */}
                {!readOnly && (
                    <div className="space-y-2 relative" ref={bankDropRef}>
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Select Bank <span className="text-red-500 font-bold ml-0.5">*</span></label>
                        <button
                            type="button"
                            onClick={() => setShowBankDrop(v => !v)}
                            className={`w-full flex items-center justify-between h-11 px-4 rounded-xl bg-[#F4F6F9] hover:bg-[#EBEEF3] transition-all text-left border border-transparent focus:outline-none ${isBlue ? 'focus:border-[#153f86]' : 'focus:border-[#2E760D]'}`}
                        >
                            <span className="text-sm font-bold text-slate-800">
                                {formData?.bank_name || 'Choose your bank to get started…'}
                            </span>
                            <ChevronDown size={14} className={`text-slate-500 transition-transform duration-200 ${showBankDrop ? 'rotate-180' : ''}`} />
                        </button>

                        <AnimatePresence>
                            {showBankDrop && (
                                <motion.div
                                    initial={{ opacity: 0, y: -8, scale: 0.98 }}
                                    animate={{ opacity: 1, y: 0, scale: 1 }}
                                    exit={{ opacity: 0, y: -8, scale: 0.98 }}
                                    transition={{ duration: 0.15 }}
                                    className="absolute z-50 left-0 right-0 top-full mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden"
                                >
                                    <div className="p-3 border-b border-slate-50">
                                        <div className="relative">
                                            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                            <input
                                                type="text"
                                                placeholder="Search bank name…"
                                                value={bankSearch}
                                                onChange={e => setBankSearch(e.target.value)}
                                                autoFocus
                                                className={`w-full pl-9 pr-4 py-2 text-sm bg-slate-50 rounded-xl border border-slate-100 focus:outline-none focus:bg-white transition-all ${isBlue ? 'focus:border-[#153f86]' : 'focus:border-primary'}`}
                                            />
                                        </div>
                                    </div>
                                    <div className="max-h-64 overflow-y-auto custom-scrollbar">
                                        {filteredBanks.length === 0 ? (
                                            <div className="px-5 py-8 text-center text-slate-400 text-sm">No banks found</div>
                                        ) : filteredBanks.map(bank => (
                                            <button
                                                key={bank.code}
                                                type="button"
                                                onClick={() => handleBankSelect(bank)}
                                                className={`w-full flex items-center justify-between px-5 py-3.5 ${isBlue ? 'hover:bg-[#153f86]/5' : 'hover:bg-[#2E760D]/5'} transition-colors text-left border-b border-slate-50 last:border-0 group`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className={`size-8 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 ${isBlue ? 'group-hover:bg-[#153f86]/10' : 'group-hover:bg-[#2E760D]/10'} transition-colors`}>
                                                        <span className={`text-[10px] font-black text-slate-500 ${isBlue ? 'group-hover:text-[#153f86]' : 'group-hover:text-[#2E760D]'}`}>{bank.code.substring(0, 3)}</span>
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-semibold text-slate-800">{bank.name}</p>
                                                        <p className="text-[10px] text-slate-400 uppercase tracking-widest">{bank.code}0XXXXXX</p>
                                                    </div>
                                                </div>
                                                {formData?.bank_name === bank.name && (
                                                    <Check size={14} className={`${isBlue ? 'text-[#153f86]' : 'text-[#2E760D]'} shrink-0`} />
                                                )}
                                            </button>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                )}

                {/* IFSC & Account Number columns */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* IFSC Code */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">IFSC Code <span className="text-red-500 font-bold ml-0.5">*</span></label>
                        <div className="relative">
                            <input
                                type="text"
                                value={ifscInput}
                                onChange={e => handleIfscChange(e.target.value)}
                                placeholder="e.g. SBIN0001234"
                                maxLength={11}
                                readOnly={readOnly}
                                className={`input-field uppercase font-sans pr-10 ${
                                    ifscStatus === 'success' ? `${isBlue ? 'text-[#153f86] bg-[#153f86]/5' : 'text-[#2E760D] bg-emerald-50/20'} font-extrabold` : ''
                                }`}
                            />
                            {ifscStatus === 'loading' && (
                                <div className="absolute right-3 top-1/2 -translate-y-1/2">
                                    <Loader2 size={14} className={`${isBlue ? 'text-[#153f86]' : 'text-[#2E760D]'} animate-spin`} />
                                </div>
                            )}
                        </div>
                        <div className="flex justify-between items-center">
                            <p className="text-[9px] text-slate-400">Standard 11-digit bank identifier</p>
                            {ifscStatus === 'error' && <p className="text-[10px] text-red-500 font-bold">{ifscError}</p>}
                        </div>
                        
                        <AnimatePresence>
                            {ifscStatus === 'success' && ifscLookup && (
                                <motion.div 
                                    initial={{ opacity: 0, height: 0 }} 
                                    animate={{ opacity: 1, height: 'auto' }} 
                                    exit={{ opacity: 0, height: 0 }}
                                    className={`p-3 rounded-xl border mt-2 space-y-2 overflow-hidden ${isBlue ? 'bg-[#153f86]/5 border-[#153f86]/10' : 'bg-emerald-50 border-emerald-100'}`}
                                >
                                    <InfoRow icon={Building2} label="Bank" value={ifscLookup.bank} theme={theme} />
                                    <InfoRow icon={MapPin} label="Branch" value={`${ifscLookup.branch}, ${ifscLookup.city}`} theme={theme} />
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Account Number */}
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Account Number <span className="text-red-500 font-bold ml-0.5">*</span></label>
                        <div className="relative">
                            <input
                                type={showAccount ? 'text' : 'password'}
                                value={accountNo}
                                onChange={e => handleAccountChange(e.target.value)}
                                placeholder="Enter your account number"
                                readOnly={readOnly}
                                className="input-field font-sans pr-10"
                            />
                            <button
                                type="button"
                                onClick={() => setShowAccount(v => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-1"
                            >
                                {showAccount ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Confirm Account Number */}
                {!readOnly && (
                    <div className="space-y-2">
                        <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Confirm Account Number <span className="text-red-500 font-bold ml-0.5">*</span></label>
                        <div className="relative">
                            <input
                                type={showConfirm ? 'text' : 'password'}
                                value={confirmAccountNo}
                                onChange={e => handleConfirmChange(e.target.value)}
                                placeholder="Re-enter your full account number"
                                className="input-field font-sans pr-10"
                            />
                            <button
                                type="button"
                                onClick={() => setShowConfirm(v => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors p-1"
                            >
                                {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                        {confirmAccountNo.length > 0 && confirmAccountNo !== accountNo && (
                            <p className="text-[11px] text-red-500 ml-1">Account numbers do not match</p>
                        )}
                    </div>
                )}
                
                {/* Blank Check Upload */}
                <div className="space-y-4 pt-4 border-t border-slate-100">
                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        Blank Check Upload <span className="text-red-500 font-bold">*</span>
                        <span className="text-[9px] text-slate-400 font-medium">(Required for KYC)</span>
                    </label>
                    <div
                        className={`aspect-video md:aspect-[3/1] rounded-2xl border-2 border-dashed flex flex-col items-center justify-center overflow-hidden group relative transition-all ${
                            readOnly
                                ? 'border-slate-200 bg-slate-50/30 cursor-not-allowed'
                                : 'cursor-pointer ' + (formData?.blank_check_url ? 'border-[#0369A1] bg-white shadow-md' : 'border-stone-200 bg-slate-50 hover:bg-white hover:border-[#0369A1]')
                        }`}
                        onClick={() => !readOnly && document.getElementById('check-upload').click()}
                        style={formData?.blank_check_url ? { backgroundImage: `url(${formData.blank_check_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}}
                    >
                        {!formData?.blank_check_url && !isUploadingCheck ? (
                            readOnly ? (
                                <div className="text-center p-6 text-slate-400">
                                    <Shield size={24} className="mx-auto mb-1 text-slate-400" />
                                    <p className="font-bold text-slate-500 text-xs">Locked</p>
                                </div>
                            ) : (
                                <div className="text-center p-6">
                                    <Upload size={24} className="text-[#0369A1] mx-auto mb-1" />
                                    <p className="font-bold text-stone-800 text-xs">Click to Upload Blank Check</p>
                                </div>
                            )
                        ) : isUploadingCheck ? (
                            <div className="absolute inset-0 bg-white/70 backdrop-blur-sm flex flex-col items-center justify-center gap-2">
                                <Loader2 className="animate-spin text-[#0369A1]" size={24} />
                                <p className="text-[9px] font-black uppercase tracking-widest text-[#0369A1]">Uploading...</p>
                            </div>
                        ) : (
                            !readOnly && (
                                <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                    <button
                                        type="button" onClick={(e) => { e.stopPropagation(); onChange({ blank_check_url: '' }); checkKycVerified(ifscInput, accountNo, confirmAccountNo, ifscLookup, ''); }}
                                        className="bg-white text-slate-900 px-6 py-2.5 rounded-xl font-bold text-sm shadow-xl"
                                    >
                                        Replace Check
                                    </button>
                                </div>
                            )
                        )}
                        <input type="file" id="check-upload" hidden accept="image/*" onChange={async (e) => {
                            const file = e.target.files[0];
                            if (file) {
                                const isImage = file.type.startsWith('image/');
                                const limit = isImage ? 5 * 1024 * 1024 : 5 * 1024 * 1024;
                                if (file.size > limit) {
                                    setCheckError(`File size must be under 5MB`);
                                    return;
                                }
                                setIsUploadingCheck(true);
                                setCheckError('');
                                try {
                                    const res = await authService.uploadFile(file);
                                    onChange({ blank_check_url: res.data.url });
                                    checkKycVerified(ifscInput, accountNo, confirmAccountNo, ifscLookup, res.data.url);
                                } catch (err) {
                                    setCheckError("Failed to upload blank check. Please try again.");
                                    onChange({ blank_check_url: '' });
                                    checkKycVerified(ifscInput, accountNo, confirmAccountNo, ifscLookup, '');
                                } finally {
                                    setIsUploadingCheck(false);
                                }
                            }
                        }} />
                    </div>
                    {checkError && <p className="text-red-500 text-xs mt-1">{checkError}</p>}
                    {showUploadWarning && !formData?.blank_check_url && (
                        <div className="flex items-start gap-2 p-3 mt-2 bg-red-50 border border-red-200 rounded-xl text-red-600 animate-in fade-in slide-in-from-top-2 duration-300">
                            <AlertCircle size={16} className="shrink-0 mt-0.5" />
                            <p className="text-xs font-bold leading-tight">A blank check image is mandatory for KYC approval. Please upload it to proceed to the next step.</p>
                        </div>
                    )}
                </div>

                {/* Payout Toggle (for integration) */}
                <label className="flex flex-row items-center gap-3 cursor-pointer group border border-slate-100/50 bg-[#F4F6F9] rounded-xl p-4 transition-all hover:bg-[#EBEEF3] select-none">
                    <div className={`w-5 h-5 rounded border border-slate-400 bg-white flex items-center justify-center shrink-0 transition-all ${isBlue ? 'group-hover:border-[#153f86]' : 'group-hover:border-[#2E760D]'}`}>
                        {formData?.payout_enabled && (
                            <Check size={12} strokeWidth={4} className={isBlue ? 'text-[#153f86]' : 'text-[#2E760D]'} />
                        )}
                    </div>
                    <input
                        type="checkbox"
                        checked={formData?.payout_enabled || false}
                        onChange={() => onChange({ payout_enabled: !formData?.payout_enabled })}
                        className="hidden"
                    />
                    <div>
                        <span className="text-slate-800 font-bold text-sm block">Enable Automated Payouts</span>
                        <span className="text-slate-400 text-[9px] font-black uppercase tracking-wider">Highly recommended for faster settlement</span>
                    </div>
                </label>

                {/* Lock footer */}
                <div className="flex items-center justify-center gap-2 pt-4 border-t border-slate-100 text-[10px] text-slate-400 select-none">
                    <Lock size={12} className="text-slate-400" />
                    <span>Secure Encryption: Encrypted with AES-256 - never stored in plain text.</span>
                </div>
            </div>

            {/* Right Sidebar */}
            <div className="lg:col-span-4 space-y-4">
                
                {/* Important Payout Note */}
                <div className="bg-[#FAFBF7] border border-slate-200/80 rounded-2xl p-5 shadow-sm space-y-3">
                    <div className="flex items-center gap-2 text-slate-800 font-bold text-xs uppercase tracking-wider">
                        <AlertTriangle size={16} className="text-slate-600" />
                        <span>Important Payout Notice</span>
                    </div>
                    <p className="text-slate-500 text-[11px] leading-relaxed">
                        Changing bank details mid-harvest cycle may result in a 7-day security hold on all outgoing funds. Ensure your IFSC and Account numbers match your physical passbook exactly to avoid rejected transfers.
                    </p>
                </div>

                {/* Verified Business Account (Green or Blue Card) */}
                <div className={`text-white rounded-2xl p-5 shadow-md space-y-5 relative overflow-hidden ${isBlue ? 'bg-[#153f86] shadow-[#153f86]/10' : 'bg-[#2E760D] shadow-[#2E760D]/10'}`}>
                    <div className="absolute right-0 bottom-0 opacity-10 pointer-events-none transform translate-x-4 translate-y-4">
                        <Landmark size={150} />
                    </div>
                    
                    <div className="flex items-center gap-2">
                        <div className="bg-white/10 p-1.5 rounded-lg">
                            <Shield size={14} className="text-white" />
                        </div>
                        <span className="text-[9px] font-bold uppercase tracking-widest text-white/95">Verified Business Account</span>
                    </div>

                    <div>
                        <span className="text-[8px] font-bold uppercase tracking-widest text-white/70 block">Payout Destination</span>
                        <span className="text-xl font-extrabold tracking-widest mt-1 block">
                            ****  ****  {formData?.bank_account_number ? formData.bank_account_number.slice(-4) : '2812'}
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-4 pt-2 border-t border-white/10">
                        <div>
                            <span className="text-[7px] font-bold uppercase tracking-widest text-white/60 block">Entity Name</span>
                            <span className="text-[10px] font-black truncate max-w-[140px] block mt-0.5">
                                {(() => {
                                    const name = [formData?.first_name, formData?.middle_name, formData?.last_name].filter(Boolean).join(' ');
                                    return name.toUpperCase() || 'ADMIN AGRI HUB LTD';
                                })()}
                            </span>
                        </div>
                        <div>
                            <span className="text-[7px] font-bold uppercase tracking-widest text-white/60 block">IFSC</span>
                            <span className="text-[10px] font-black block mt-0.5">
                                {formData?.ifsc_code || 'ADMINAGRIP'}
                            </span>
                        </div>
                    </div>
                </div>

                {/* Commonly Asked Questions */}
                <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-sm">
                    <h4 className="font-bold text-slate-800 text-sm mb-3">Commonly Asked Questions</h4>
                    <div className="divide-y divide-slate-100">
                        {[
                            'How do I change my primary bank?',
                            'Are there limits on payout amounts?',
                            'Is my data shared with tax authorities?'
                        ].map((q, idx) => (
                            <div key={idx} className="flex items-center justify-between py-2.5 text-xs text-slate-500 hover:text-slate-800 transition-colors cursor-pointer group">
                                <span>{q}</span>
                                <ChevronDown size={14} className="text-slate-400 -rotate-90 group-hover:text-slate-600 transition-colors" />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

/* Small helper component */
const InfoRow = ({ icon: Icon, label, value, theme = 'green' }) => {
    const isBlue = theme === 'blue';
    return (
        <div className="flex items-start gap-2">
            <Icon size={13} className={`${isBlue ? 'text-[#153f86]' : 'text-emerald-600'} mt-0.5 shrink-0`} />
            <div>
                <p className={`text-[10px] font-bold ${isBlue ? 'text-[#153f86]' : 'text-emerald-700'} uppercase tracking-widest`}>{label}</p>
                <p className={`text-xs ${isBlue ? 'text-[#153f86]' : 'text-emerald-900'} font-medium leading-tight`}>{value || '-'}</p>
            </div>
        </div>
    );
};

export default BankKycVerifier;
