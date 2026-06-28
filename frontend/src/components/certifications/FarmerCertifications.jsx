import React, { useState, useEffect, useRef } from 'react';

import { motion, AnimatePresence } from 'framer-motion';

import {

    Award, Upload, Trash2, CheckCircle, Clock, XCircle,

    AlertTriangle, FileText, Plus, Calendar, Building2,

    Leaf, ChevronDown, ExternalLink, RefreshCw,

    Download, ChevronRight, Bell, HelpCircle, ShieldCheck,

    SlidersHorizontal, Star, MoreVertical, Link,

    FlaskConical, Landmark, Mountain, Droplets, BookOpen, File

} from 'lucide-react';

import certificationService from '../../services/certification';



const CERT_TYPE_ICONS = {
    'Organic':              <Leaf size={18} className="text-emerald-600" />,
    'Global GAP':           <Award size={18} className="text-blue-600" />,
    'Lab / Residue Report': <FlaskConical size={18} className="text-purple-600" />,
    'FSSAI':                <Landmark size={18} className="text-orange-600" />,
    'Soil Test Report':     <Mountain size={18} className="text-amber-600" />,
    'Water Quality Report': <Droplets size={18} className="text-cyan-600" />,
    'Training Certificate': <BookOpen size={18} className="text-indigo-600" />,
    'Other':                <File size={18} className="text-slate-500" />,
};

const CERT_TYPES = [
    { value: 'Organic',              label: 'Organic Certification',   color: 'emerald', gated: true  },
    { value: 'Global GAP',           label: 'Global GAP',              color: 'blue',    gated: true  },
    { value: 'Lab / Residue Report', label: 'Lab / Residue Report',    color: 'purple',  gated: false },
    { value: 'FSSAI',                label: 'FSSAI License',           color: 'orange',  gated: false },
    { value: 'Soil Test Report',     label: 'Soil Test Report',        color: 'amber',   gated: false },
    { value: 'Water Quality Report', label: 'Water Quality Report',    color: 'cyan',    gated: false },
    { value: 'Training Certificate', label: 'Training Certificate',    color: 'indigo',  gated: false },
    { value: 'Other',                label: 'Other',                   color: 'slate',   gated: false },
];



const STATUS_CONFIG = {

    PENDING:  { label: 'Under Review', icon: Clock,          color: 'text-amber-600 bg-amber-50 border-amber-200' },

    VALID:    { label: 'Verified',      icon: CheckCircle,    color: 'text-[var(--cp)] bg-[#f0effc] border-[#8a81e1]/30' },

    REJECTED: { label: 'Rejected',      icon: XCircle,        color: 'text-red-600 bg-red-50 border-red-200' },

    EXPIRED:  { label: 'Expired',       icon: AlertTriangle,  color: 'text-slate-600 bg-slate-100 border-slate-200' },

};



const getStatusConfig = (cert) => {

    if (cert.status === 'VALID' && cert.is_expired) return STATUS_CONFIG['EXPIRED'];

    return STATUS_CONFIG[cert.status] || STATUS_CONFIG['PENDING'];

};



const CROP_SUGGESTIONS = [

    'Rice', 'Wheat', 'Maize', 'Tomato', 'Potato', 'Onion', 'Cotton',

    'Sugarcane', 'Soybean', 'Groundnut', 'Mango', 'Banana', 'Papaya',

    'Brinjal', 'Capsicum', 'Cucumber', 'Watermelon', 'Grapes', 'Turmeric',

];



/* -- Demo / seed certs - always visible for UI completeness -- */

const DEMO_CERTS = [];



/* helper - merge demo + real, real certs win by cert_id */

function mergeCerts(real) {

    return real;

}



/* --- tiny stat card --------------------------------------- */

function StatCard({ value, label, icon, borderColor, iconBg, valueColor }) {

    return (

        <div className={`flex items-center gap-3 bg-white rounded-xl border ${borderColor} px-5 py-4 flex-1 min-w-[130px]`}>

            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${iconBg}`}>

                {icon}

            </div>

            <div>

                <p className={`text-2xl font-black leading-none ${valueColor}`}>{value}</p>

                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-0.5">{label}</p>

            </div>

        </div>

    );

}



export default function Certifications({ className = '', primaryColor = '#2E760D' }) {

    // Compute CSS variable shades from primaryColor
    const hexToRgba = (hex, alpha) => {
        const h = hex.replace('#', '');
        const r = parseInt(h.substring(0, 2), 16);
        const g = parseInt(h.substring(2, 4), 16);
        const b = parseInt(h.substring(4, 6), 16);
        return `rgba(${r},${g},${b},${alpha})`;
    };
    const pc       = primaryColor;
    const pc10     = hexToRgba(primaryColor, 0.10);
    const pc20     = hexToRgba(primaryColor, 0.20);
    const pc30     = hexToRgba(primaryColor, 0.30);
    const pc90     = hexToRgba(primaryColor, 0.90);

    const [certs, setCerts]                 = useState([]);

    const [loading, setLoading]             = useState(true);

    const [showForm, setShowForm]           = useState(false);

    const [submitting, setSubmitting]       = useState(false);

    const [uploadProgress, setUploadProgress] = useState(0);

    const [cropInput, setCropInput]         = useState('');

    const [cropTags, setCropTags]           = useState([]);

    const [sortOrder, setSortOrder]         = useState('Latest');

    const [showDownloadMenu, setShowDownloadMenu] = useState(false);

    const [activeMenuId, setActiveMenuId]         = useState(null);

    const downloadMenuRef                   = useRef();

    const [form, setForm] = useState({

        cert_type: '',

        cert_name: '',

        cert_number: '',

        issuer: '',

        applies_to_all_crops: true,

        issue_date: '',

        is_non_expirable: false,

        expiry_date: '',

        file_url: '',

    });

    const [selectedFile, setSelectedFile]   = useState(null);

    const fileRef                           = useRef();



    /* -- data fetching ------------------------------------- */

    const fetchCerts = async () => {

        try {

            setLoading(true);

            const data = await certificationService.getMyCertifications();

            setCerts(mergeCerts(data));

        } catch (e) {

            console.error('Failed to load certifications', e);

            // Even on error, show demo certs

            setCerts(DEMO_CERTS);

        } finally {

            setLoading(false);

        }

    };



    useEffect(() => { fetchCerts(); }, []);



    /* -- file upload --------------------------------------- */

    const handleFileChange = async (e) => {

        const file = e.target.files[0];

        if (!file) return;

        const isImage = file.type.startsWith('image/');
        const isVideo = file.type.startsWith('video/');
        const limit = isImage ? 2 * 1024 * 1024 : (isVideo ? 15 * 1024 * 1024 : 5 * 1024 * 1024);
        if (file.size > limit) {
            alert(`File size must be under ${isImage ? '2MB' : (isVideo ? '15MB' : '5MB')}`);
            return;
        }
        setSelectedFile(file);

        setUploadProgress(10);

        try {

            const res = await certificationService.uploadFile(file);

            setUploadProgress(100);

            setForm(prev => ({ ...prev, file_url: res.file_url }));

        } catch (err) {

            alert('File upload failed. Only PDF, JPG, PNG allowed.');

            setUploadProgress(0);

        }

    };



    /* -- crop tags ----------------------------------------- */

    const addCropTag = () => {

        const crop = cropInput.trim();

        if (crop && !cropTags.includes(crop)) setCropTags(prev => [...prev, crop]);

        setCropInput('');

    };

    const removeCropTag = (c) => setCropTags(prev => prev.filter(x => x !== c));



    /* -- form reset ---------------------------------------- */

    const resetForm = () => {

        setForm({ cert_type: '', cert_name: '', cert_number: '', issuer: '',

                  applies_to_all_crops: true, issue_date: '', is_non_expirable: false,

                  expiry_date: '', file_url: '' });

        setCropTags([]); setCropInput(''); setSelectedFile(null);

        setUploadProgress(0); setShowForm(false);

    };



    /* -- submit -------------------------------------------- */

    const handleSubmit = async (e) => {

        e.preventDefault();

        if (!form.file_url)  { alert('Please upload a certificate file first.'); return; }

        if (!form.cert_type) { alert('Please select a certificate type.');        return; }

        if (!form.is_non_expirable && !form.expiry_date) {

            alert('Please provide an expiry date, or check "This certificate never expires".');

            return;

        }

        setSubmitting(true);

        try {

            await certificationService.addCertification({

                ...form,

                applies_to_all_crops: form.applies_to_all_crops,

                crop_names: !form.applies_to_all_crops && cropTags.length > 0

                    ? JSON.stringify(cropTags) : null,

                expiry_date: form.is_non_expirable ? null : form.expiry_date,

            });

            await fetchCerts();

            resetForm();

        } catch (err) {

            alert(err?.response?.data?.detail || 'Failed to add certification. Try again.');

        } finally {

            setSubmitting(false);

        }

    };



    /* -- delete -------------------------------------------- */

    const handleDelete = async (certId) => {

        // demo certs cannot be deleted via backend

        if (certId.startsWith('demo-')) {

            alert('This is a demo certificate and cannot be deleted.');

            return;

        }

        if (!window.confirm('Delete this certification?')) return;

        try {

            await certificationService.deleteCertification(certId);

            setCerts(prev => {

                const afterDelete = prev.filter(c => c.cert_id !== certId);

                // re-merge to restore any demo slots that were shadowed by this real cert

                const realOnly = afterDelete.filter(c => !c.cert_id.startsWith('demo-'));

                return mergeCerts(realOnly);

            });

        } catch (err) {

            alert(err?.response?.data?.detail || 'Cannot delete this certification.');

        }

    };



    /* -- derived counts ------------------------------------ */

    const totalCerts    = certs.length;

    const verifiedCerts = certs.filter(c => c.status === 'VALID' && !c.is_expired).length;

    const expiringSoon  = certs.filter(c => {

        if (!c.expiry_date || c.is_non_expirable) return false;

        const daysLeft = (new Date(c.expiry_date) - Date.now()) / 86400000;

        return daysLeft >= 0 && daysLeft <= 30;

    }).length;

    const expiredCerts  = certs.filter(c => c.is_expired || (c.status === 'VALID' && c.is_expired)).length;



    /* -- sorted list --------------------------------------- */

    const sortedCerts = [...certs].sort((a, b) => {

        if (sortOrder === 'Latest') return new Date(b.issue_date) - new Date(a.issue_date);

        if (sortOrder === 'Oldest') return new Date(a.issue_date) - new Date(b.issue_date);

        return 0;

    });



    /* -- pending review cert (first PENDING) --------------- */

    const pendingCert = certs.find(c => c.status === 'PENDING');



    /* -- cert type conf lookup ----------------------------- */

    const certTypeConfig = CERT_TYPES.find(c => c.value === form.cert_type);



    /* -- expiring-soon cert for alert ---------------------- */

    const expiringAlertCert = certs.find(c => {

        if (!c.expiry_date || c.is_non_expirable) return false;

        const daysLeft = (new Date(c.expiry_date) - Date.now()) / 86400000;

        return daysLeft >= 0 && daysLeft <= 30;

    });



    return (

        <div className={`space-y-5 ${className}`} style={{ '--cp': pc, '--cp10': pc10, '--cp20': pc20, '--cp30': pc30, '--cp90': pc90 }}>



            {/* -- Header ------------------------------------ */}

            <div className="flex items-center justify-between flex-wrap gap-3">

                <div>

                    <h2 className="text-2xl font-black text-[#172216] flex items-center gap-2.5">

                        <CheckCircle size={22} className="text-[var(--cp)]" />

                        My Certifications

                    </h2>

                    <p className="text-xs text-slate-500 mt-0.5">

                        Upload certificates to earn verified badges on your listings

                    </p>

                </div>

                <div className="flex items-center gap-2">

                    <button

                        onClick={fetchCerts}

                        className="p-2 text-slate-400 hover:text-[var(--cp)] hover:bg-[#f0effc] rounded-xl transition-colors border border-slate-200 bg-white"

                        title="Refresh"

                    >

                        <RefreshCw size={15} />

                    </button>



                    {/* Download Report with dropdown */}

                    <div className="relative" ref={downloadMenuRef}>

                        <button

                            onClick={() => setShowDownloadMenu(v => !v)}

                            className="flex items-center gap-2 bg-white border border-slate-200 text-slate-700 px-4 py-2 rounded-xl font-bold text-sm hover:bg-slate-50 transition-colors shadow-sm"

                        >

                            <Download size={14} />

                            Download Report

                            <ChevronDown size={12} className={`transition-transform ${showDownloadMenu ? 'rotate-180' : ''}`} />

                        </button>

                        <AnimatePresence>

                            {showDownloadMenu && (

                                <motion.div

                                    initial={{ opacity: 0, y: -6, scale: 0.97 }}

                                    animate={{ opacity: 1, y: 0, scale: 1 }}

                                    exit={{ opacity: 0, y: -6, scale: 0.97 }}

                                    transition={{ duration: 0.15 }}

                                    className="absolute right-0 mt-2 w-44 bg-white border border-slate-200 rounded-xl shadow-lg z-50 overflow-hidden"

                                >

                                    <button

                                        onClick={() => { setShowDownloadMenu(false); alert('Downloading PDF report...'); }}

                                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors text-left"

                                    >

                                        <FileText size={14} className="text-red-500" />

                                        PDF Format

                                    </button>

                                    <div className="h-px bg-slate-100 mx-3" />

                                    <button

                                        onClick={() => { setShowDownloadMenu(false); alert('Downloading CSV report...'); }}

                                        className="w-full flex items-center gap-3 px-4 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition-colors text-left"

                                    >

                                        <FileText size={14} className="text-[var(--cp)]" />

                                        CSV Format

                                    </button>

                                </motion.div>

                            )}

                        </AnimatePresence>

                    </div>



                    <button

                        onClick={() => setShowForm(v => !v)}

                        className="flex items-center gap-2 text-white px-4 py-2 rounded-xl font-bold text-sm transition-colors shadow-lg hover:opacity-90"

                        style={{ backgroundColor: pc }}

                    >

                        <Plus size={15} />

                        Add Certificate

                    </button>

                </div>

            </div>



            {/* -- Stats Row --------------------------------- */}

            <div className="flex flex-wrap gap-3">

                <StatCard

                    value={totalCerts}

                    label="Total Certificates"

                    icon={<Award size={16} className="text-slate-500" />}

                    borderColor="border-slate-200"

                    iconBg="bg-slate-100"

                    valueColor="text-[#172216]"

                />

                <StatCard

                    value={verifiedCerts}

                    label="Verified"

                    icon={<CheckCircle size={16} className="text-[var(--cp)]" />}

                    borderColor="border-[var(--cp)]/20"

                    iconBg="bg-[#f0effc]"

                    valueColor="text-[var(--cp)]"

                />

                <StatCard

                    value={expiringSoon}

                    label="Expiring Soon"

                    icon={<Clock size={16} className="text-orange-500" />}

                    borderColor="border-orange-200"

                    iconBg="bg-orange-50"

                    valueColor="text-orange-600"

                />

                <StatCard

                    value={expiredCerts}

                    label="Expired"

                    icon={<XCircle size={16} className="text-red-400" />}

                    borderColor="border-red-200"

                    iconBg="bg-red-50"

                    valueColor="text-red-500"

                />

            </div>



            {/* -- Review-in-Progress Banner ------------------ */}

            {pendingCert && (

                <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex items-center justify-between gap-4 shadow-sm">

                    <div className="flex-1 min-w-0">

                        <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-0.5">Review in Progress</p>

                        <p className="text-sm text-slate-700">

                            <span className="font-bold">

                                {pendingCert.cert_name || `${pendingCert.cert_type} Certificate`}

                            </span>

                            <span className="text-amber-500 font-bold ml-2">• Waiting for review</span>

                        </p>

                        <div className="w-full h-2 bg-slate-100 rounded-full mt-2.5 overflow-hidden">

                            <div className="h-full rounded-full transition-all duration-700" style={{ width: '60%', backgroundColor: pc }} />

                        </div>

                    </div>

                    <span className="text-[10px] font-black text-[var(--cp)] px-3 py-1.5 rounded-lg whitespace-nowrap border border-[#8a81e1]/30 shrink-0" style={{ backgroundColor: '#f0effc' }}>

                        60% COMPLETE

                    </span>

                </div>

            )}







            {/* -- Add Certificate Form ----------------------- */}

            <AnimatePresence>

                {showForm && (

                    <motion.div

                        initial={{ opacity: 0, height: 0 }}

                        animate={{ opacity: 1, height: 'auto' }}

                        exit={{ opacity: 0, height: 0 }}

                        className="overflow-hidden"

                    >

                        <form onSubmit={handleSubmit} className="bg-gradient-to-br from-[#f0effc] to-slate-50 rounded-2xl p-6 border border-[#8a81e1]/20 space-y-5">

                            <h3 className="font-black text-slate-800 text-base">New Certification</h3>



                            {/* Certificate Type */}

                            <div className="space-y-2">

                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">

                                    Certificate Type <span className="text-red-500">*</span>

                                </label>

                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">

                                    {CERT_TYPES.map(ct => (

                                        <button

                                            key={ct.value}

                                            type="button"

                                            onClick={() => setForm(prev => ({ ...prev, cert_type: ct.value }))}

                                            className={`flex flex-col items-center gap-1 p-3 rounded-2xl border-2 text-center transition-all text-xs font-bold

                                                ${form.cert_type === ct.value

                                                    ? 'border-[var(--cp)] bg-[#f0effc] text-[var(--cp)] shadow-md'

                                                    : 'border-slate-200 bg-white text-slate-600 hover:border-[#8a81e1]'}`}

                                        >

                                            <span className="text-lg">{ct.icon}</span>

                                            <span className="leading-tight">{ct.label}</span>

                                            {ct.gated && <span className="text-[8px] font-black text-[var(--cp)] bg-[var(--cp)]/10 px-1.5 py-0.5 rounded-full">Required for Verified Badge</span>}

                                        </button>

                                    ))}

                                </div>

                            </div>



                            {/* Custom name for 'Other' */}

                            {form.cert_type === 'Other' && (

                                <div className="space-y-1">

                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Custom Certificate Name</label>

                                    <input

                                        type="text"

                                        className="w-full p-3 bg-white border border-slate-200 rounded-xl font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[#8a81e1]/50"

                                        placeholder="e.g., State Agriculture Award"

                                        value={form.cert_name}

                                        onChange={e => setForm(p => ({ ...p, cert_name: e.target.value }))}

                                    />

                                </div>

                            )}



                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                                <div className="space-y-1">

                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">

                                        Issuing Authority <span className="text-red-500">*</span>

                                    </label>

                                    <input

                                        required type="text"

                                        className="w-full p-3 bg-white border border-slate-200 rounded-xl font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[#8a81e1]/50"

                                        placeholder="e.g., APEDA, SGS India, FSSAI"

                                        value={form.issuer}

                                        onChange={e => setForm(p => ({ ...p, issuer: e.target.value }))}

                                    />

                                </div>

                                <div className="space-y-1">

                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Certificate / License Number</label>

                                    <input

                                        type="text"

                                        className="w-full p-3 bg-white border border-slate-200 rounded-xl font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[#8a81e1]/50"

                                        placeholder="Official ID (optional)"

                                        value={form.cert_number}

                                        onChange={e => setForm(p => ({ ...p, cert_number: e.target.value }))}

                                    />

                                </div>

                            </div>



                            {/* Crop Coverage */}

                            <div className="space-y-2">

                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Crop Coverage <span className="text-red-500">*</span></label>

                                <div className="flex gap-3">

                                    <button type="button" onClick={() => setForm(p => ({ ...p, applies_to_all_crops: true }))}

                                        className={`flex-1 py-2.5 px-4 rounded-xl border-2 text-sm font-bold transition-all ${form.applies_to_all_crops ? 'border-[var(--cp)] bg-[#f0effc] text-[var(--cp)]' : 'border-slate-200 bg-white text-slate-600 hover:border-[#8a81e1]'}`}>

                                        Covers All My Products

                                    </button>

                                    <button type="button" onClick={() => setForm(p => ({ ...p, applies_to_all_crops: false }))}

                                        className={`flex-1 py-2.5 px-4 rounded-xl border-2 text-sm font-bold transition-all ${!form.applies_to_all_crops ? 'border-[var(--cp)] bg-[#f0effc] text-[var(--cp)]' : 'border-slate-200 bg-white text-slate-600 hover:border-[#8a81e1]'}`}>

                                        Specific Crops Only

                                    </button>

                                </div>

                                {!form.applies_to_all_crops && (

                                    <div className="bg-white rounded-2xl border border-slate-200 p-3 space-y-2">

                                        <div className="flex flex-wrap gap-2">

                                            {cropTags.map(c => (

                                                <span key={c} className="flex items-center gap-1 bg-[var(--cp)]/10 text-[var(--cp)] text-xs font-bold px-2.5 py-1 rounded-full">

                                                    {c}

                                                    <button type="button" onClick={() => removeCropTag(c)} className="hover:text-red-500">×</button>

                                                </span>

                                            ))}

                                        </div>

                                        <div className="flex gap-2">

                                            <input

                                                type="text" list="crop-suggestions"

                                                className="flex-1 p-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#8a81e1]/50 font-medium"

                                                placeholder="Type crop name and press Add..."

                                                value={cropInput}

                                                onChange={e => setCropInput(e.target.value)}

                                                onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addCropTag())}

                                            />

                                            <datalist id="crop-suggestions">

                                                {CROP_SUGGESTIONS.map(c => <option key={c} value={c} />)}

                                            </datalist>

                                            <button type="button" onClick={addCropTag} className="px-3 py-2 bg-[var(--cp)] text-white rounded-xl text-sm font-bold hover:bg-[var(--cp)]/90">Add</button>

                                        </div>

                                    </div>

                                )}

                            </div>



                            {/* Dates */}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

                                <div className="space-y-1">

                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Issue Date <span className="text-red-500">*</span></label>

                                    <input required type="date" max={new Date().toISOString().split('T')[0]}

                                        className="w-full p-3 bg-white border border-slate-200 rounded-xl font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[#8a81e1]/50"

                                        value={form.issue_date} onChange={e => setForm(p => ({ ...p, issue_date: e.target.value }))} />

                                </div>

                                <div className="space-y-1">

                                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Expiry Date</label>

                                    <input type="date" min={new Date().toISOString().split('T')[0]} disabled={form.is_non_expirable}

                                        className="w-full p-3 bg-white border border-slate-200 rounded-xl font-medium text-sm focus:outline-none focus:ring-2 focus:ring-[#8a81e1]/50 disabled:opacity-40"

                                        value={form.expiry_date} onChange={e => setForm(p => ({ ...p, expiry_date: e.target.value }))} />

                                </div>

                                <div className="space-y-1 flex flex-col justify-end">

                                    <label className="flex items-center gap-2 cursor-pointer p-3 bg-white border border-slate-200 rounded-xl hover:border-[#8a81e1]">

                                        <input type="checkbox" checked={form.is_non_expirable}

                                            onChange={e => setForm(p => ({ ...p, is_non_expirable: e.target.checked, expiry_date: e.target.checked ? '' : p.expiry_date }))}

                                            className="accent-[var(--cp)] w-4 h-4" />

                                        <span className="text-xs font-bold text-slate-700">Never Expires (Lifetime)</span>

                                    </label>

                                </div>

                            </div>



                            {/* File Upload */}

                            <div className="space-y-2">

                                <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">

                                    Certificate File (PDF / JPG / PNG) <span className="text-red-500">*</span>

                                </label>

                                <div onClick={() => fileRef.current?.click()}

                                    className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${form.file_url ? 'border-[#8a81e1] bg-[#f0effc]' : 'border-slate-300 hover:border-[#8a81e1] bg-white'}`}>

                                    <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png" className="hidden" onChange={handleFileChange} />

                                    {form.file_url ? (

                                        <div className="flex flex-col items-center gap-2">

                                            <CheckCircle size={28} className="text-[var(--cp)]" />

                                            <p className="text-sm font-bold text-[var(--cp)]">File uploaded successfully</p>

                                            <p className="text-xs text-slate-500">{selectedFile?.name}</p>

                                        </div>

                                    ) : (

                                        <div className="flex flex-col items-center gap-2">

                                            <Upload size={28} className="text-slate-400" />

                                            <p className="text-sm font-bold text-slate-600">Click to upload certificate</p>

                                            <p className="text-xs text-slate-400">PDF, JPG or PNG • Max 10MB</p>

                                        </div>

                                    )}

                                </div>

                                {uploadProgress > 0 && uploadProgress < 100 && (

                                    <div className="w-full bg-slate-100 rounded-full h-1.5">

                                        <div className="bg-[var(--cp)] h-1.5 rounded-full transition-all" style={{ width: `${uploadProgress}%` }} />

                                    </div>

                                )}

                            </div>



                            {/* Form Actions */}

                            <div className="flex justify-between pt-2">

                                <button type="button" onClick={resetForm} className="px-5 py-2.5 text-slate-600 border border-slate-200 rounded-xl font-bold text-sm hover:bg-slate-50">

                                    Cancel

                                </button>

                                <button type="submit" disabled={submitting} className="px-6 py-2.5 bg-[var(--cp)] text-white rounded-xl font-bold text-sm hover:bg-[var(--cp)]/90 shadow-lg shadow-[var(--cp)] disabled:opacity-50">

                                    {submitting ? 'Submitting...' : 'Submit for Review'}

                                </button>

                            </div>

                        </form>

                    </motion.div>

                )}

            </AnimatePresence>



            {/* -- Main Two-Column Layout -------------------- */}

            <div className="flex flex-col lg:flex-row gap-5 items-start">



                {/* LEFT: Active Certificates ---------------- */}

                <div className="flex-1 min-w-0 space-y-4">

                    {/* Section header */}

                    <div className="flex items-center justify-between">

                        <h3 className="text-base font-black text-[#172216]">Active Certificates</h3>

                        <div className="relative">

                            <select

                                value={sortOrder}

                                onChange={e => setSortOrder(e.target.value)}

                                className="appearance-none text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-lg pl-3 pr-7 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#8a81e1]/50 cursor-pointer"

                            >

                                <option>Latest</option>

                                <option>Oldest</option>

                            </select>

                            <ChevronDown size={12} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />

                        </div>

                    </div>



                    {/* Loading */}

                    {loading ? (

                        <div className="flex items-center justify-center py-14 text-slate-400">

                            <RefreshCw size={22} className="animate-spin mr-3" />

                            Loading certifications...

                        </div>

                    ) : sortedCerts.length === 0 ? (

                        <div className="bg-slate-50 rounded-2xl p-10 text-center border border-dashed border-slate-200">

                            <Award size={32} className="text-slate-300 mx-auto mb-3" />

                            <p className="text-slate-600 font-bold text-sm">No certifications yet</p>

                            <p className="text-slate-400 text-xs mt-1">

                                Add your Organic, Global GAP, or Lab Report certificates to earn verified badges.

                            </p>

                        </div>

                    ) : (

                        <div className="space-y-3">

                            {sortedCerts.map((cert, idx) => {

                                const statusConf = getStatusConfig(cert);

                                const StatusIcon = statusConf.icon;

                                const typeConf   = CERT_TYPES.find(c =>

                                    c.value === cert.cert_type ||

                                    c.value.toLowerCase().replace(/\s/g,'') === (cert.cert_type||'').toLowerCase().replace(/\s/g,'')

                                ) || CERT_TYPES.at(-1);

                                const isVerified = cert.status === 'VALID' && !cert.is_expired;



                                return (

                                    <motion.div

                                        key={cert.cert_id}

                                        layout

                                        initial={{ opacity: 0, y: 8 }}

                                        animate={{ opacity: 1, y: 0 }}

                                        transition={{ delay: idx * 0.04 }}

                                        className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-all p-5"

                                    >

                                        <div className="flex items-center justify-between gap-4">

                                            {/* Icon + Name + Issuer */}

                                            <div className="flex items-center gap-4 flex-1 min-w-0">

                                                <div className="w-11 h-11 rounded-xl bg-[#f0effc] border border-[#8a81e1]/20 flex items-center justify-center shrink-0">

                                                    {CERT_TYPE_ICONS[cert.cert_type] || <File size={18} className="text-slate-500" />}

                                                </div>

                                                <div className="min-w-0">

                                                    <div className="flex items-center gap-2 flex-wrap">

                                                        <p className="font-black text-[#172216] text-sm leading-tight">

                                                            {cert.cert_type === 'Other' ? (cert.cert_name || 'Other Certificate') : cert.cert_type}

                                                        </p>

                                                        {isVerified && (

                                                            <span className="flex items-center gap-1 text-[9px] font-black text-[var(--cp)] bg-[#f0effc] border border-[#8a81e1]/30 px-2 py-0.5 rounded-full uppercase tracking-wider">

                                                                <CheckCircle size={8} /> VERIFIED

                                                            </span>

                                                        )}

                                                        {cert.status === 'PENDING' && (

                                                            <span className="flex items-center gap-1 text-[9px] font-black text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full uppercase tracking-wider">

                                                                <Clock size={8} /> UNDER REVIEW

                                                            </span>

                                                        )}

                                                        {cert.status === 'REJECTED' && (

                                                            <span className="flex items-center gap-1 text-[9px] font-black text-red-600 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full uppercase tracking-wider">

                                                                <XCircle size={8} /> REJECTED

                                                            </span>

                                                        )}

                                                    </div>

                                                    <p className="text-xs text-slate-500 mt-0.5 truncate">{cert.issuer}</p>

                                                    <div className="flex items-center gap-4 mt-1.5 flex-wrap">

                                                        {cert.issue_date && (

                                                            <span className="flex items-center gap-1 text-[11px] text-slate-400 font-semibold">

                                                                <Calendar size={10} />

                                                                Issued: {new Date(cert.issue_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}

                                                            </span>

                                                        )}

                                                        {!cert.is_non_expirable && cert.expiry_date && (

                                                            <span className="flex items-center gap-1 text-[11px] text-slate-400 font-semibold">

                                                                <Calendar size={10} />

                                                                Expiry: {new Date(cert.expiry_date).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}

                                                            </span>

                                                        )}

                                                        {cert.is_non_expirable && (

                                                            <span className="text-[11px] text-[var(--cp)] font-semibold">Lifetime</span>

                                                        )}

                                                    </div>

                                                </div>

                                            </div>



                                            {/* Right side: 3-dots action menu */}
                                            <div className="relative shrink-0">
                                                <button
                                                    onClick={() => setActiveMenuId(activeMenuId === cert.cert_id ? null : cert.cert_id)}
                                                    className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all duration-200"
                                                    title="Actions"
                                                >
                                                    <MoreVertical size={16} />
                                                </button>

                                                <AnimatePresence>
                                                    {activeMenuId === cert.cert_id && (
                                                        <>
                                                            {/* Backdrop overlay to capture click outside and close */}
                                                            <div 
                                                                className="fixed inset-0 z-40" 
                                                                onClick={() => setActiveMenuId(null)} 
                                                            />
                                                            <motion.div
                                                                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                                                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                                                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                                                                transition={{ duration: 0.15 }}
                                                                className="absolute right-0 mt-2 w-48 bg-white border border-slate-200 rounded-2xl shadow-xl shadow-[#172216]/5 z-50 p-2 flex flex-col gap-0.5"
                                                            >
                                                                <a
                                                                    href={cert.file_url.startsWith('http') ? cert.file_url : `http://localhost:9000${cert.file_url}`}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    onClick={() => setActiveMenuId(null)}
                                                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all text-left"
                                                                >
                                                                    <ExternalLink size={14} className="text-slate-400" />
                                                                    View Certificate
                                                                </a>
                                                                <a
                                                                    href={cert.file_url.startsWith('http') ? cert.file_url : `http://localhost:9000${cert.file_url}`}
                                                                    download
                                                                    onClick={() => setActiveMenuId(null)}
                                                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all text-left"
                                                                >
                                                                    <Download size={14} className="text-slate-400" />
                                                                    Download File
                                                                </a>
                                                                <button
                                                                    onClick={() => {
                                                                        setActiveMenuId(null);
                                                                        const fullUrl = cert.file_url.startsWith('http') ? cert.file_url : `http://localhost:9000${cert.file_url}`;
                                                                        navigator.clipboard.writeText(fullUrl)
                                                                            .then(() => alert('Certificate link copied to clipboard!'))
                                                                            .catch(err => console.error('Could not copy link: ', err));
                                                                    }}
                                                                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-50 transition-all text-left"
                                                                >
                                                                    <Link size={14} className="text-slate-400" />
                                                                    Copy Link
                                                                </button>
                                                                {cert.status !== 'VALID' && (
                                                                    <>
                                                                        <div className="h-px bg-slate-100 my-1 mx-2" />
                                                                        <button
                                                                            onClick={() => {
                                                                                setActiveMenuId(null);
                                                                                handleDelete(cert.cert_id);
                                                                            }}
                                                                            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-black text-rose-600 hover:bg-rose-50 transition-all text-left"
                                                                        >
                                                                            <Trash2 size={14} className="text-rose-500" />
                                                                            Delete Certificate
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </motion.div>
                                                        </>
                                                    )}
                                                </AnimatePresence>
                                            </div>
                                        </div>



                                        {/* Rejection note */}

                                        {cert.status === 'REJECTED' && cert.admin_notes && (

                                            <div className="mt-3 bg-red-50 border border-red-100 rounded-xl p-2.5 text-xs text-red-700">

                                                <p className="font-bold mb-0.5">Rejection Reason:</p>

                                                <p>{cert.admin_notes}</p>

                                            </div>

                                        )}

                                    </motion.div>

                                );

                            })}

                        </div>

                    )}

                </div>



                {/* RIGHT: Sidebar --------------------------- */}

                <div className="w-full lg:w-64 shrink-0 space-y-4">



                    {/* Verification Steps */}

                    <div className="bg-white border border-slate-200 rounded-2xl p-5">

                                                <h4 className="text-sm font-black text-[#172216] flex items-center gap-2 mb-4">

                                                    <CheckCircle size={15} className="text-[var(--cp)]" />

                                                    Verification Steps

                                                </h4>

                                                <div className="space-y-4">

                                                    {[

                                                        {

                                                            icon: <Upload size={14} className="text-slate-500" />,

                                                            bg: 'bg-slate-100',

                                                            title: 'Upload Documents',

                                                            desc: 'Securely upload PDF, JPG, or PNG files for review.',

                                                            done: false,

                                                        },

                                                        {

                                                            icon: <ShieldCheck size={14} className="text-slate-500" />,

                                                            bg: 'bg-slate-100',

                                                            title: 'Internal Audit',

                                                            desc: 'Our team verifies details within 1-3 business days.',

                                                            done: false,

                                                        },

                                                        {

                                                            icon: <CheckCircle size={14} className="text-[var(--cp)]" />,

                                                            bg: 'bg-[#f0effc]',

                                                            title: 'Badge Issued',

                                                            desc: 'Verified badge appears instantly on your crop listings.',

                                                            done: true,

                                                        },

                                                    ].map((step, i) => (

                                <div key={i} className="flex gap-3">

                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${step.bg}`}>

                                        {step.icon}

                                    </div>

                                    <div>

                                        <p className="text-xs font-black text-slate-700">{step.title}</p>

                                        <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{step.desc}</p>

                                    </div>

                                </div>

                            ))}

                        </div>

                    </div>



                    {/* Expiration Alerts */}

                    {expiringAlertCert ? (

                        <div className="bg-white border border-slate-200 rounded-2xl p-5">

                            <h4 className="text-sm font-black text-red-500 flex items-center gap-2 mb-2">

                                <Bell size={14} className="text-red-400" />

                                Expiration Alerts

                            </h4>

                            <p className="text-xs text-slate-600 leading-relaxed">

                                <span className="font-bold">{expiringAlertCert.cert_type} Certification</span> renewal window opens in{' '}

                                <span className="text-red-500 font-black">

                                    {Math.ceil((new Date(expiringAlertCert.expiry_date) - Date.now()) / 86400000)} days

                                </span>.

                            </p>

                            <button className="mt-3 text-[11px] font-black text-[var(--cp)] uppercase tracking-widest hover:underline">

                                START RENEWAL

                            </button>

                        </div>

                    ) : expiringSoon === 0 && !loading && certs.length > 0 ? (

                        <div className="bg-white border border-slate-200 rounded-2xl p-5">

                            <h4 className="text-sm font-black text-[var(--cp)] flex items-center gap-2 mb-1">

                                <CheckCircle size={14} />

                                All Clear

                            </h4>

                            <p className="text-xs text-slate-400">No certificates expiring in the next 30 days.</p>

                        </div>

                    ) : null}



                    {/* Help & FAQ */}

                    <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between hover:shadow-sm transition-shadow cursor-pointer group">

                        <div className="flex items-center gap-3">

                            <div className="w-9 h-9 bg-[#f0effc] rounded-xl flex items-center justify-center">

                                <HelpCircle size={16} className="text-[var(--cp)]" />

                            </div>

                            <div>

                                <p className="text-sm font-black text-[#172216]">Help &amp; FAQ</p>

                                <p className="text-[11px] text-[var(--cp)] font-semibold">Certificate guidelines</p>

                            </div>

                        </div>

                        <ChevronRight size={16} className="text-slate-300 group-hover:text-slate-500 transition-colors" />

                    </div>

                </div>

            </div>

        </div>

    );

}

