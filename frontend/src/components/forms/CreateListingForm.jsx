import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Upload, ChevronRight, CheckCircle2, ShieldCheck, Calendar as CalendarIcon } from 'lucide-react';
import marketService from '../../services/market';
import certificationService from '../../services/certification';
import { locationData } from '../../services/locationData';
import { addressService } from '../../services/address';
import AddressPicker from '../address/AddressPicker';
import { Plus, MapPin, Trash2 } from 'lucide-react';

const CreateListingForm = ({ onClose, onSuccess, initialData = null, listingId = null, isVerified = true, isSeller = false }) => {
    const [step, setStep] = useState(1);
    const [animationDone, setAnimationDone] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [openDropdown, setOpenDropdown] = useState(null); // 'mainCat', 'subCat', 'product', 'mode', 'priceType', 'farmingType', 'grade'

    useEffect(() => {
        const checkMobile = () => {
            setIsMobile(window.innerWidth < 768);
        };
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    const isEdit = !!listingId;
    const [categories, setCategories] = useState([]);
    const [formData, setFormData] = useState({
        category_id: initialData?.category_id || '',
        product_id: initialData?.product_id || '',
        title: initialData?.title || '',
        description: initialData?.description || '',
        transaction_mode: initialData?.transaction_mode || 'SELL',
        price_type: initialData?.price_type || 'FIXED',
        base_price: initialData?.base_price || '',
        min_bid_increment: initialData?.min_bid_increment || '0',
        quantity: initialData?.quantity || '',
        low_stock_threshold: initialData?.low_stock_threshold || '0',
        unit: initialData?.unit || 'kg',
        state: initialData?.state || '',
        district: initialData?.district || '',
        images: initialData?.images || [],
        video_url: initialData?.video_url || '',
        custom_category_name: initialData?.custom_category_name || '',
        custom_sub_category_name: initialData?.custom_sub_category_name || '',
        custom_product_name: initialData?.custom_product_name || '',
        auction_minutes: '0',
        grade: initialData?.grade || 'A',
        seller_discount_percent: initialData?.seller_discount_percent || 0,
        is_promoted: initialData?.is_promoted || false,
        pickup_name: initialData?.pickup_name || '',
        pickup_country: initialData?.pickup_country || '',
        pickup_state: initialData?.pickup_state || '',
        pickup_district: initialData?.pickup_district || '',
        pickup_village: initialData?.pickup_village || '',
        pickup_pincode: initialData?.pickup_pincode || '',
        weight_in_kg: initialData?.weight_in_kg || 1.0,
        farming_type: initialData?.farming_type || '',
        buy_now_price: initialData?.buy_now_price || '',
        scheduled_start_time: initialData?.scheduled_start_time || '',
        pickup_address_id: initialData?.pickup_address_id || ''
    });

    const [savedAddresses, setSavedAddresses] = useState([]);
    const [showAddressPicker, setShowAddressPicker] = useState(false);

    const [showScheduling, setShowScheduling] = useState(!!initialData?.scheduled_start_time);

    const [userCerts, setUserCerts] = useState([]);
    const [loadingCerts, setLoadingCerts] = useState(false);

    const handleDeleteAddress = async (e, id) => {
        e.stopPropagation();
        if (!window.confirm("Are you sure you want to delete this address?")) return;
        try {
            await addressService.deleteAddress(id);
            setSavedAddresses(savedAddresses.filter(a => a.id !== id));
            if (formData.pickup_address_id === id) {
                setFormData({ ...formData, pickup_address_id: '' });
            }
        } catch (err) {
            alert("Failed to delete address");
        }
    };

    const GATED_MAPPING = {
        "Organic": "Organic",
        "Natural Farming": "Organic",
        "Chemical-Free (Declared)": "Lab / Residue Report",
        "Global GAP": "Global GAP",
        "Hydroponics / Controlled": "Lab / Residue Report",
        "Integrated Farming": "Global GAP"
    };

    const [locationLists, setLocationLists] = useState({
        countries: [],
        states: [],
        districts: []
    });

    const [priceSuggestions, setPriceSuggestions] = useState(null);
    const [fetchingSuggestions, setFetchingSuggestions] = useState(false);

    const [mainCategories, setMainCategories] = useState([]);
    const [subCategories, setSubCategories] = useState([]);
    const [products, setProducts] = useState([]);
    const [selectedMainCat, setSelectedMainCat] = useState('');
    const [selectedSubCat, setSelectedSubCat] = useState('');

    const [selectedImages, setSelectedImages] = useState([]);
    const [selectedVideo, setSelectedVideo] = useState(null);
    const [uploadingMedia, setUploadingMedia] = useState(false);
    const getMediaUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('http') || url.startsWith('data:') || url.startsWith('blob:')) return url;
        if (url.startsWith('/mock-images') || url.startsWith('mock-images')) return url;
        const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
        return `${baseUrl}${url}`;
    };

    const [previews, setPreviews] = useState({
        images: initialData?.images ? initialData.images.map(img => getMediaUrl(img)) : [],
        video: initialData?.video_url ? getMediaUrl(initialData.video_url) : null
    });

    const flattenCategories = (cats, prefix = '') => {
        let items = [];
        cats.forEach(cat => {
            const label = prefix ? `${prefix} > ${cat.name}` : cat.name;
            items.push({ id: cat.id, name: label, isLeaf: !cat.children || cat.children.length === 0 });
            if (cat.children && cat.children.length > 0) {
                items = [...items, ...flattenCategories(cat.children, label)];
            }
        });
        return items;
    };

    useEffect(() => {
        marketService.getCategories().then(data => {
            setMainCategories(data);

            // If editing, try to find and set main category based on sub-category
            if (initialData?.category_id) {
                const subId = initialData.category_id;
                data.forEach(main => {
                    if (main.children?.find(sub => sub.id === subId)) {
                        setSelectedMainCat(main.id);
                        setSubCategories(main.children);
                        setSelectedSubCat(subId);

                        // Also fetch products for this sub-category
                        marketService.getProductsByCategory(subId).then(pData => {
                            setProducts(pData);
                        });
                    }
                });
            }
        });
    }, [initialData]);

    useEffect(() => {
        const fetchCerts = async () => {
            setLoadingCerts(true);
            try {
                const certs = await certificationService.getMyCertifications();
                setUserCerts(certs);
            } catch (err) {
                console.error("Failed to fetch certifications:", err);
            } finally {
                setLoadingCerts(false);
            }
        };
        fetchCerts();

        // Fetch saved addresses
        addressService.getAddresses().then(res => {
            setSavedAddresses(res.data);
            // If editing and no pickup_address_id but we have legacy fields, 
            // we could try to match or just leave it. 
            // For now, if no pickup_address_id, try to find a default.
            if (!initialData?.pickup_address_id && res.data.length > 0) {
                const def = res.data.find(a => a.is_default);
                if (def) {
                    setFormData(prev => ({ ...prev, pickup_address_id: def.id }));
                }
            }
        });
    }, []);

    useEffect(() => {
        const allCountries = locationData.getAllCountries();
        setLocationLists(prev => ({ ...prev, countries: allCountries }));

        // If editing, try to populate initial states/districts
        if (initialData?.pickup_country) {
            const country = allCountries.find(c => c.name === initialData.pickup_country);
            if (country) {
                const s = locationData.getStatesByCountry(country.isoCode);
                setLocationLists(prev => ({ ...prev, states: s }));

                if (initialData.pickup_state) {
                    const state = s.find(st => st.name === initialData.pickup_state);
                    if (state) {
                        setLocationLists(prev => ({
                            ...prev,
                            districts: locationData.getDistrictsByState(country.isoCode, state.isoCode)
                        }));
                    }
                }
            }
        }
    }, [initialData]);

    const handleCountryChange = (countryName) => {
        const country = locationLists.countries.find(c => c.name === countryName);
        setFormData(prev => ({
            ...prev,
            pickup_country: countryName,
            pickup_state: '',
            pickup_district: '',
            pickup_village: ''
        }));
        if (country) {
            setLocationLists(prev => ({
                ...prev,
                states: locationData.getStatesByCountry(country.isoCode),
                districts: []
            }));
        }
    };

    const handleStateChange = (stateName) => {
        const country = locationLists.countries.find(c => c.name === formData.pickup_country);
        const state = locationLists.states.find(s => s.name === stateName);
        setFormData(prev => ({
            ...prev,
            pickup_state: stateName,
            pickup_district: '',
            pickup_village: ''
        }));
        if (country && state) {
            setLocationLists(prev => ({
                ...prev,
                districts: locationData.getDistrictsByState(country.isoCode, state.isoCode)
            }));
        }
    };

    const handleMainCatChange = (e) => {
        const id = e.target.value;
        setSelectedMainCat(id);
        setSelectedSubCat('');
        setProducts([]);
        setFormData({
            ...formData,
            category_id: id,
            product_id: '',
            custom_category_name: '',
            custom_sub_category_name: '',
            custom_product_name: ''
        });

        if (id === 'OTHER') {
            setSubCategories([]);
        } else {
            const main = mainCategories.find(c => c.id.toString() === id.toString());
            setSubCategories(main?.children || []);
        }
    };

    const handleSubCatChange = async (e) => {
        const id = e.target.value;
        setSelectedSubCat(id);
        setFormData({
            ...formData,
            category_id: id,
            product_id: '',
            custom_sub_category_name: '',
            custom_product_name: ''
        });

        if (id === 'OTHER' || !id) {
            setProducts([]);
            return;
        }

        try {
            const data = await marketService.getProductsByCategory(id);
            setProducts(data);

        // Auto-fetch price suggestions if product and location known
            if (data.length > 0 && formData.district) {
                fetchSuggestions(data[0].name);
            }
        } catch (err) {
            console.error("Error fetching products:", err);
        }
    };

    const handleProductSelect = (val) => {
        setFormData(prev => {
            const next = { ...prev, product_id: val };
            if (val && val !== 'OTHER') {
                const p = products.find(prod => prod.id.toString() === val.toString());
                if (p && next.district) {
                    fetchSuggestions(p.name);
                }
            }
            return next;
        });
    };

    const fetchSuggestions = async (cropName) => {
        if (!cropName || !formData.district) return;
        setFetchingSuggestions(true);
        try {
            const suggestions = await marketService.getPriceSuggestions(
                cropName,
                formData.district,
                formData.state
            );
            setPriceSuggestions(suggestions);
        } catch (err) {
            console.error("Error fetching suggestions:", err);
        } finally {
            setFetchingSuggestions(false);
        }
    };

    const handleMediaUpload = async () => {
        if (selectedImages.length === 0 && !selectedVideo) return;
        setUploadingMedia(true);
        try {
            const media = await marketService.uploadMedia(selectedImages, selectedVideo);
            setFormData(prev => ({
                ...prev,
                images: media.images,
                video_url: media.video_url
            }));
            return media;
        } catch (err) {
            alert("Media upload failed");
            throw err;
        } finally {
            setUploadingMedia(false);
        }
    };

    const handleImageChange = (e) => {
        const files = Array.from(e.target.files);
        if (files.length + selectedImages.length > 3) {
            alert("You can only upload up to 3 images");
            return;
        }
        setSelectedImages([...selectedImages, ...files]);

        // Generate previews
        const newPreviews = files.map(file => URL.createObjectURL(file));
        setPreviews(prev => ({ ...prev, images: [...prev.images, ...newPreviews] }));
    };

    const handleVideoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            // Check duration (heuristic, actual check on backend or via video element)
            const videoElement = document.createElement('video');
            videoElement.preload = 'metadata';
            videoElement.onloadedmetadata = () => {
                window.URL.revokeObjectURL(videoElement.src);
                if (videoElement.duration < 5 || videoElement.duration > 10) {
                    alert("Video must be between 5 and 8 seconds (Max 10s allowed)");
                    return;
                }
                setSelectedVideo(file);
                setPreviews(prev => ({ ...prev, video: URL.createObjectURL(file) }));
            };
            videoElement.src = URL.createObjectURL(file);
        }
    };

    const FARMING_TYPES = [
        "Organic",
        "Chemical / Conventional",
        "Natural Farming",
        "Chemical-Free (Declared)",
        "Hydroponics / Controlled",
        "Integrated Farming",
        "Other"
    ];

    const getGatedCertType = (farmingType) => {
        if (!farmingType) return null;
        // Normalize search to avoid casing/whitespace issues
        const normalized = farmingType.trim();
        return GATED_MAPPING[normalized] || null;
    };

    const validateStep1 = () => {
        if (!selectedMainCat) return "Listing Category is required";
        if (selectedMainCat === 'OTHER' && !formData.custom_category_name) return "Custom Category Name is required";

        if (selectedMainCat !== 'OTHER' && !selectedSubCat && subCategories.length > 0) return "Sub Category is required";
        if (selectedSubCat === 'OTHER' && !formData.custom_sub_category_name) return "Custom Sub-Category Name is required";

        if ((selectedSubCat && selectedSubCat !== 'OTHER') && !formData.product_id && products.length > 0) return "Specific Product is required";
        if (formData.product_id === 'OTHER' && !formData.custom_product_name) return "Custom Product Name is required";

        if (!formData.title?.trim()) return "Listing Title is required";
        if (!formData.price_type) return "Price Model is required";
        if (!formData.farming_type) return "Farming Type is required";

        // Certification Validation
        const certResult = checkCertification();
        if (certResult && certResult !== "SUCCESS" && certResult !== "PENDING_CROP") return certResult;

        return null;
    };

    const checkCertification = () => {
        const { farming_type } = formData;
        const gatedCertType = getGatedCertType(farming_type);

        if (!gatedCertType) return null; // Not gated

        // Determine crop name
        let cropName = (formData.custom_product_name || formData.title || '').trim();
        if (formData.product_id && formData.product_id !== 'OTHER') {
            const p = products.find(prod => prod.id?.toString() === formData.product_id?.toString());
            if (p) cropName = p.name.trim();
        }

        if (!cropName) return "PENDING_CROP"; // Waiting for user to enter crop

        // Find valid certifications for this gated type
        const validCerts = userCerts.filter(c =>
            c.cert_type === gatedCertType &&
            c.status === 'VALID'
        );

        if (validCerts.length === 0) {
            return `Please upload the ${gatedCertType} certificate and get it verified by the administrator before you can list this crop as ${farming_type}.`;
        }

        // Verify crop coverage and expiry
        const now = new Date();
        const cropMatch = validCerts.some(cert => {
            // Check expiry
            if (!cert.is_non_expirable && cert.expiry_date) {
                const expiry = new Date(cert.expiry_date);
                if (expiry < now && expiry.toDateString() !== now.toDateString()) return false;
            }

            // Check coverage
            if (cert.applies_to_all_crops) return true;
            if (cert.crop_names) {
                try {
                    const crops = (typeof cert.crop_names === 'string')
                        ? JSON.parse(cert.crop_names)
                        : cert.crop_names;
                    if (Array.isArray(crops)) {
                        return crops.some(c => c.toLowerCase().trim() === cropName.toLowerCase());
                    }
                } catch (e) {
                    // Fallback to comma-separated or simple string match
                    const cropList = cert.crop_names.toLowerCase().split(',').map(c => c.trim());
                    return cropList.includes(cropName.toLowerCase()) || cert.crop_names.toLowerCase().includes(cropName.toLowerCase());
                }
            }
            return false;
        });

        if (!cropMatch) {
            return `None of your verified ${gatedCertType} certifications cover '${cropName}'. Please upload the certificate for this specific crop.`;
        }

        return "SUCCESS";
    };

    const validateStep2 = () => {
        if (!formData.base_price || parseFloat(formData.base_price) <= 0) return "Price per unit is required and must be greater than 0";
        if (!formData.quantity || parseFloat(formData.quantity) <= 0) return "Total available stock is required and must be greater than 0";

        if (formData.price_type === 'AUCTION' && formData.buy_now_price && parseFloat(formData.buy_now_price) <= parseFloat(formData.base_price)) {
            return "Buy Now price must be higher than the starting bid";
        }

        if (!formData.pickup_address_id) return "Pickup Location is required. Please select or add one.";

        return null;
    };

    const detectCurrentLocation = () => {
        if (!navigator.geolocation) {
            alert("Geolocation is not supported by your browser");
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => {
                setFormData(prev => ({
                    ...prev,
                    pickup_lat: position.coords.latitude,
                    pickup_lng: position.coords.longitude
                }));
            },
            () => {
                alert("Unable to retrieve your location");
            }
        );
    };

    const handleSubmit = async () => {
        // Run Step 1 validation again as a final check
        const step1Error = validateStep1();
        if (step1Error && step1Error !== "SUCCESS" && step1Error !== "PENDING_CROP") {
            alert(step1Error);
            setStep(1);
            return;
        }

        const error = validateStep2();
        if (error) {
            alert(error);
            return;
        }
        try {
            let mediaUrls = { images: formData.images, video_url: formData.video_url };
            if (selectedImages.length > 0 || selectedVideo) {
                mediaUrls = await handleMediaUpload();
            }

            // Calculate auction_end_time if it's an auction
            let auction_end_time = null;
            const startTime = (showScheduling && formData.scheduled_start_time) ? new Date(formData.scheduled_start_time) : new Date();

            if (formData.price_type === 'AUCTION') {
                const totalMinutes = (parseInt(formData.auction_days || 0) * 24 * 60) +
                    (parseInt(formData.auction_hours || 0) * 60) +
                    parseInt(formData.auction_minutes || 0);
                if (totalMinutes > 0) {
                    auction_end_time = new Date(startTime.getTime() + totalMinutes * 60000).toISOString();
                }
            }

            const submissionData = {
                ...formData,
                base_price: parseFloat(formData.base_price) || 0,
                quantity: parseFloat(formData.quantity) || 0,
                low_stock_threshold: parseFloat(formData.low_stock_threshold) || 0,
                min_bid_increment: parseFloat(formData.min_bid_increment) || 0,
                buy_now_price: formData.buy_now_price ? parseFloat(formData.buy_now_price) : null,
                images: mediaUrls.images,
                video_url: mediaUrls.video_url,
                category_id: formData.category_id === 'OTHER' ? null : formData.category_id,
                product_id: formData.product_id === 'OTHER' || !formData.product_id ? null : formData.product_id,
                custom_category_name: formData.category_id === 'OTHER' ? formData.custom_category_name : null,
                custom_sub_category_name: (formData.category_id === 'OTHER' || selectedSubCat === 'OTHER') ? formData.custom_sub_category_name : null,
                custom_product_name: (formData.category_id === 'OTHER' || selectedSubCat === 'OTHER' || formData.product_id === 'OTHER') ? formData.custom_product_name : null,
                auction_end_time,
                grade: formData.grade,
                seller_discount_percent: parseFloat(formData.seller_discount_percent) || 0,
                is_promoted: formData.is_promoted,
                pickup_name: formData.pickup_name || "",
                pickup_country: formData.pickup_country || 'India',
                pickup_state: formData.pickup_state || "",
                pickup_district: formData.pickup_district || "",
                pickup_village: formData.pickup_village || "",
                pickup_pincode: formData.pickup_pincode || "",
                pickup_lat: formData.pickup_lat ? parseFloat(formData.pickup_lat) : null,
                pickup_lng: formData.pickup_lng ? parseFloat(formData.pickup_lng) : null,
                pickup_address_id: formData.pickup_address_id || null,
                weight_in_kg: parseFloat(formData.weight_in_kg) || 1.0,
                farming_type: formData.farming_type,
                scheduled_start_time: (showScheduling && formData.scheduled_start_time) ? new Date(formData.scheduled_start_time).toISOString() : null,
                status: 'ACTIVE'
            };

            if (isEdit) {
                await marketService.updateListing(listingId, submissionData);
            } else {
                await marketService.createListing(submissionData);
            }
            onSuccess();
        } catch (err) {
            const detail = err.response?.data?.detail;
            const errorMsg = typeof detail === 'string'
                ? detail
                : (Array.isArray(detail) ? detail.map(d => `${d.loc.join('.')}: ${d.msg}`).join('\n') : "Error creating/updating listing");
            alert(errorMsg);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 md:p-4">
            <style>{`
                @keyframes modalFadeIn {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }
                @keyframes modalSlideUp {
                    from { opacity: 0; transform: scale(0.96) translateY(16px); }
                    to { opacity: 1; transform: scale(1) translateY(0); }
                }
                .animate-modal-backdrop {
                    animation: modalFadeIn 0.2s ease-out forwards;
                }
                .animate-modal-content-mobile {
                    animation: modalFadeIn 0.15s ease-out forwards;
                }
                .animate-modal-content-desktop {
                    animation: modalSlideUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards;
                }
            `}</style>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-modal-backdrop" onClick={onClose} />
            <div
                className="relative w-full h-full md:h-auto md:max-h-[90vh] max-w-4xl bg-white rounded-none md:rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-modal-content-mobile md:animate-modal-content-desktop"
            >
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-white">
                    <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-[#1a56db] flex items-center justify-center">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><polyline points="9 22 9 12 15 12 15 22" /></svg>
                        </div>
                        <span className="text-[15px] font-bold text-gray-800 tracking-tight">AgriMarket</span>
                    </div>
                    <button onClick={onClose} className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors text-gray-400 hover:text-gray-600">
                        <X size={18} />
                    </button>
                </div>

                <div className="flex flex-col md:flex-row flex-1 overflow-hidden">
                    {/* Left Sidebar - Progress */}
                    <div className="hidden md:flex w-52 shrink-0 bg-gray-50 border-r border-gray-100 flex-col justify-between p-5">
                        <div>
                            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-4">Listing Progress</p>
                            <div className="space-y-2">
                                {/* Step 1 */}
                                <div className={`rounded-xl p-3.5 transition-all ${step === 1 ? 'bg-white border-2 border-[#1a56db] shadow-sm' : 'border-2 border-transparent'}`}>
                                    <div className="flex items-center gap-2.5">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${step > 1 ? 'bg-[#1a56db] text-white' : step === 1 ? 'border-2 border-[#1a56db] text-[#1a56db]' : 'bg-gray-200 text-gray-400'}`}>
                                            {step > 1 ? (
                                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                                            ) : '1'}
                                        </div>
                                        <div>
                                            <p className={`text-[12px] font-black leading-tight ${step === 1 ? 'text-gray-800' : step > 1 ? 'text-gray-500' : 'text-gray-400'}`}>Product Details</p>
                                            <p className={`text-[9px] font-bold uppercase tracking-wide mt-0.5 ${step === 1 ? 'text-[#1a56db]' : step > 1 ? 'text-green-500' : 'text-gray-300'}`}>
                                                {step === 1 ? 'Current Step' : 'Completed'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                {/* Connector */}
                                <div className="ml-5 w-px h-3 bg-gray-200"></div>
                                {/* Step 2 */}
                                <div className={`rounded-xl p-3.5 transition-all ${step === 2 ? 'bg-white border-2 border-[#1a56db] shadow-sm' : 'border-2 border-transparent'}`}>
                                    <div className="flex items-center gap-2.5">
                                        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${step === 2 ? 'border-2 border-[#1a56db] text-[#1a56db]' : 'bg-gray-200 text-gray-400'}`}>
                                            2
                                        </div>
                                        <div>
                                            <p className={`text-[12px] font-black leading-tight ${step === 2 ? 'text-gray-800' : 'text-gray-400'}`}>Pricing & Logistics</p>
                                            <p className={`text-[9px] font-bold uppercase tracking-wide mt-0.5 ${step === 2 ? 'text-[#1a56db]' : 'text-gray-300'}`}>
                                                {step === 2 ? 'Active' : 'Coming Up'}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Help tip */}
                        <div className="mt-6 p-3.5 bg-white rounded-xl border border-gray-100 shadow-sm">
                            <p className="text-[10px] font-black text-gray-600 mb-1">
                                {step === 1 ? 'Need Help?' : 'Tip:'}
                            </p>
                            <p className="text-[10px] text-gray-400 leading-relaxed">
                                {step === 1
                                    ? 'Fill out the basic information about your agricultural product to reach 5,000+ buyers.'
                                    : 'Professional photos increase buyer trust by up to 40%.'}
                            </p>
                        </div>
                    </div>

                    {/* Right Content Panel */}
                    <div className="flex-1 flex flex-col overflow-hidden">
                        {/* Form content */}
                        <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-5 sm:px-6 sm:py-6 md:px-8" style={{ scrollbarWidth: 'thin', scrollbarColor: '#e2e8f0 transparent' }}>
                            {isVerified && (
                                <div className="flex items-center justify-between mb-6 md:hidden bg-slate-50 border border-slate-100 p-3.5 rounded-xl shrink-0">
                                    <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest bg-blue-50 px-2.5 py-1 rounded-md border border-blue-100">Step {step} of 2</span>
                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">{step === 1 ? 'Product Details' : 'Pricing & Logistics'}</span>
                                </div>
                            )}
                            {!isVerified ? (
                                <div className="py-12 flex flex-col items-center text-center space-y-6">
                                    <div className="size-20 bg-[#1a56db]/10 rounded-[2.5rem] flex items-center justify-center text-[#1a56db] border-4 border-white shadow-xl">
                                        <ShieldCheck size={40} />
                                    </div>
                                    <div className="space-y-2">
                                        <h4 className="text-2xl font-black text-gray-900 tracking-tight">Verification in Progress</h4>
                                        <p className="text-gray-500 font-medium max-w-sm mx-auto leading-relaxed">
                                            Your profile is currently being reviewed by our admin team. Once verified, you'll be able to list your products and start selling.
                                        </p>
                                    </div>
                                    <button onClick={onClose} className="px-8 py-4 bg-[#1a56db] text-white rounded-xl font-bold shadow-lg hover:bg-[#1648c0] transition-all">
                                        Understood, I'll Wait
                                    </button>
                                </div>
                            ) : step === 1 ? (
                                <div className="w-full min-w-0 max-w-full">
                                    <h2 className="text-[22px] font-black text-gray-900 mb-1 tracking-tight">{isEdit ? 'Edit Listing' : 'List a Product'}</h2>
                                    <p className="text-[12px] text-gray-400 mb-6">Tell us what you're selling. Accurate details help buyers find you faster.</p>

                                    <div className="space-y-5 w-full min-w-0 max-w-full">
                                        {/* Category + Sub-Category */}
                                        <div className="flex flex-col gap-3 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Category <span className="text-red-500">*</span></label>
                                                <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                                    <button
                                                        type="button"
                                                        onClick={() => setOpenDropdown(openDropdown === 'mainCat' ? null : 'mainCat')}
                                                        className="flex items-center justify-between w-full min-w-0 px-3 py-3 bg-white border border-gray-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] transition-all min-h-[44px]"
                                                    >
                                                        <span className="truncate text-gray-700">
                                                            {selectedMainCat 
                                                                ? (selectedMainCat === 'OTHER' 
                                                                    ? 'Other / Not Listed' 
                                                                    : mainCategories.find(cat => cat.id.toString() === selectedMainCat.toString())?.name || 'Select Main Category')
                                                                : 'Select Main Category'}
                                                        </span>
                                                        <svg className={`text-gray-405 transition-transform duration-200 ${openDropdown === 'mainCat' ? 'rotate-180' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                                                    </button>

                                                    {openDropdown === 'mainCat' && (
                                                        <>
                                                            <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setOpenDropdown(null)} />
                                                            <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                                                <button
                                                                    type="button"
                                                                    className="w-full text-left px-4 py-2.5 text-sm font-semibold text-gray-400 hover:bg-gray-50 transition-colors"
                                                                    onClick={() => {
                                                                        handleMainCatChange({ target: { value: '' } });
                                                                        setOpenDropdown(null);
                                                                    }}
                                                                >
                                                                    Select Main Category
                                                                </button>
                                                                {mainCategories.map(cat => (
                                                                    <button
                                                                        key={cat.id}
                                                                        type="button"
                                                                        className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${selectedMainCat.toString() === cat.id.toString() ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                                        onClick={() => {
                                                                            handleMainCatChange({ target: { value: cat.id } });
                                                                            setOpenDropdown(null);
                                                                        }}
                                                                    >
                                                                        {cat.name}
                                                                    </button>
                                                                ))}
                                                                <button
                                                                    type="button"
                                                                    className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${selectedMainCat === 'OTHER' ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                                    onClick={() => {
                                                                        handleMainCatChange({ target: { value: 'OTHER' } });
                                                                        setOpenDropdown(null);
                                                                    }}
                                                                >
                                                                    Other / Not Listed
                                                                </button>
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Sub-Category <span className="text-red-500">*</span></label>
                                                <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                                    <button
                                                        type="button"
                                                        disabled={!selectedMainCat || selectedMainCat === 'OTHER'}
                                                        onClick={() => setOpenDropdown(openDropdown === 'subCat' ? null : 'subCat')}
                                                        className="flex items-center justify-between w-full min-w-0 px-3 py-3 bg-white border border-gray-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] transition-all min-h-[44px] disabled:opacity-50 disabled:bg-gray-50"
                                                    >
                                                        <span className="truncate text-gray-700">
                                                            {selectedSubCat
                                                                ? (selectedSubCat === 'OTHER'
                                                                    ? 'Other / Not Listed'
                                                                    : subCategories.find(cat => cat.id.toString() === selectedSubCat.toString())?.name || 'Select Sub-Category')
                                                                : 'Select Sub-Category'}
                                                        </span>
                                                        <svg className={`text-gray-450 transition-transform duration-200 ${openDropdown === 'subCat' ? 'rotate-180' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                                                    </button>

                                                    {openDropdown === 'subCat' && (
                                                        <>
                                                            <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setOpenDropdown(null)} />
                                                            <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                                                <button
                                                                    type="button"
                                                                    className="w-full text-left px-4 py-2.5 text-sm font-semibold text-gray-400 hover:bg-gray-50 transition-colors"
                                                                    onClick={() => {
                                                                        handleSubCatChange({ target: { value: '' } });
                                                                        setOpenDropdown(null);
                                                                    }}
                                                                >
                                                                    Select Sub-Category
                                                                </button>
                                                                {subCategories.map(cat => (
                                                                    <button
                                                                        key={cat.id}
                                                                        type="button"
                                                                        className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${selectedSubCat.toString() === cat.id.toString() ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                                        onClick={() => {
                                                                            handleSubCatChange({ target: { value: cat.id } });
                                                                            setOpenDropdown(null);
                                                                        }}
                                                                    >
                                                                        {cat.name}
                                                                    </button>
                                                                ))}
                                                                {selectedMainCat && selectedMainCat !== 'OTHER' && (
                                                                    <button
                                                                        type="button"
                                                                        className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${selectedSubCat === 'OTHER' ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                                        onClick={() => {
                                                                            handleSubCatChange({ target: { value: 'OTHER' } });
                                                                            setOpenDropdown(null);
                                                                        }}
                                                                    >
                                                                        Other / Not Listed
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                    {selectedMainCat === 'OTHER' && (
                                        <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                            <label className="text-[10px] font-bold text-[#1a56db] uppercase tracking-widest block mb-1.5">Manual Category Name</label>
                                            <input type="text" placeholder="Enter category name manually..." className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-[#1a56db]/5 border border-[#1a56db]/20 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30" value={formData.custom_category_name} onChange={(e) => setFormData({ ...formData, custom_category_name: e.target.value })} />
                                        </div>
                                    )}

                                    {(selectedMainCat === 'OTHER' || selectedSubCat === 'OTHER') && (
                                        <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                            <label className="text-[10px] font-bold text-[#1a56db] uppercase tracking-widest block mb-1.5">Manual Sub-Category Name</label>
                                            <input type="text" placeholder="Enter sub-category name manually..." className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-[#1a56db]/5 border border-[#1a56db]/20 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30" value={formData.custom_sub_category_name} onChange={(e) => setFormData({ ...formData, custom_sub_category_name: e.target.value })} />
                                        </div>
                                    )}

                                    {/* Specific Product */}
                                    <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                        <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Specific Product <span className="text-red-500">*</span></label>
                                        <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                            <button
                                                type="button"
                                                disabled={!selectedSubCat || selectedSubCat === 'OTHER' || selectedMainCat === 'OTHER'}
                                                onClick={() => setOpenDropdown(openDropdown === 'product' ? null : 'product')}
                                                className="flex items-center justify-between w-full min-w-0 px-3 py-3 bg-white border border-gray-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] transition-all min-h-[44px] disabled:opacity-50 disabled:bg-gray-50"
                                            >
                                                <span className="truncate text-gray-700">
                                                    {formData.product_id
                                                        ? (formData.product_id === 'OTHER'
                                                            ? 'Other / Not Listed'
                                                            : products.find(p => p.id.toString() === formData.product_id.toString())?.name || 'Choose a product...')
                                                        : 'Choose a product...'}
                                                </span>
                                                <svg className={`text-gray-450 transition-transform duration-200 ${openDropdown === 'product' ? 'rotate-180' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                                            </button>

                                            {openDropdown === 'product' && (
                                                <>
                                                    <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setOpenDropdown(null)} />
                                                    <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                                        <button
                                                            type="button"
                                                            className="w-full text-left px-4 py-2.5 text-sm font-semibold text-gray-400 hover:bg-gray-50 transition-colors"
                                                            onClick={() => {
                                                                handleProductSelect('');
                                                                setOpenDropdown(null);
                                                            }}
                                                        >
                                                            Choose a product...
                                                        </button>
                                                        {products.map(p => (
                                                            <button
                                                                key={p.id}
                                                                type="button"
                                                                className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${formData.product_id.toString() === p.id.toString() ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                                onClick={() => {
                                                                    handleProductSelect(p.id.toString());
                                                                    setOpenDropdown(null);
                                                                }}
                                                            >
                                                                {p.name}
                                                            </button>
                                                        ))}
                                                        {selectedSubCat && selectedSubCat !== 'OTHER' && (
                                                            <button
                                                                type="button"
                                                                className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${formData.product_id === 'OTHER' ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                                onClick={() => {
                                                                    handleProductSelect('OTHER');
                                                                    setOpenDropdown(null);
                                                                }}
                                                            >
                                                                Other / Not Listed
                                                            </button>
                                                        )}
                                                    </div>
                                                </>
                                            )}
                                        </div>
                                    </div>

                                    {(selectedMainCat === 'OTHER' || selectedSubCat === 'OTHER' || formData.product_id === 'OTHER') && (
                                        <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                            <label className="text-[10px] font-bold text-[#1a56db] uppercase tracking-widest block mb-1.5">Manual Product Name</label>
                                            <input type="text" placeholder="Enter product name manually..." className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-[#1a56db]/5 border border-[#1a56db]/20 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30" value={formData.custom_product_name} onChange={(e) => setFormData({ ...formData, custom_product_name: e.target.value })} />
                                        </div>
                                    )}

                            {/* Listing Title */}
                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Listing Title <span className="text-red-500">*</span></label>
                                <input
                                    type="text"
                                    placeholder="e.g., Organic Alphonso Mangoes - Export Quality"
                                    className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-3 py-3 sm:px-4 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] transition-all min-h-[44px]"
                                    value={formData.title}
                                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                                />
                            </div>

                            {/* Mode + Pricing Model */}
                            <div className="flex flex-col gap-3 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Mode</label>
                                    <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                        <button
                                            type="button"
                                            onClick={() => setOpenDropdown(openDropdown === 'mode' ? null : 'mode')}
                                            className="flex items-center justify-between w-full min-w-0 px-3 py-3 bg-white border border-gray-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] transition-all min-h-[44px]"
                                        >
                                            <span className="truncate text-gray-700">
                                                {formData.transaction_mode === 'SELL' && 'Direct Sell'}
                                                {formData.transaction_mode === 'BUY' && 'Buyer Request'}
                                                {formData.transaction_mode === 'RENT' && 'Rent'}
                                                {formData.transaction_mode === 'LEASE' && 'Lease'}
                                            </span>
                                            <svg className={`text-gray-420 transition-transform duration-200 ${openDropdown === 'mode' ? 'rotate-180' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                                        </button>

                                        {openDropdown === 'mode' && (
                                            <>
                                                <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setOpenDropdown(null)} />
                                                <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                                    {[
                                                        ['SELL', 'Direct Sell'],
                                                        ['BUY', 'Buyer Request'],
                                                        ['RENT', 'Rent'],
                                                        ['LEASE', 'Lease']
                                                    ].map(([val, lbl]) => (
                                                        <button
                                                            key={val}
                                                            type="button"
                                                            className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${formData.transaction_mode === val ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                            onClick={() => {
                                                                setFormData({ ...formData, transaction_mode: val });
                                                                setOpenDropdown(null);
                                                            }}
                                                        >
                                                            {lbl}
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Pricing Model <span className="text-red-500">*</span></label>
                                    <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                        <button
                                            type="button"
                                            onClick={() => setOpenDropdown(openDropdown === 'priceType' ? null : 'priceType')}
                                            className="flex items-center justify-between w-full min-w-0 px-3 py-3 bg-white border border-gray-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] transition-all min-h-[44px]"
                                        >
                                            <span className="truncate text-gray-700">
                                                {formData.price_type === 'FIXED' ? 'Fixed Price' : 'Bidding / Auction'}
                                            </span>
                                            <svg className={`text-gray-430 transition-transform duration-200 ${openDropdown === 'priceType' ? 'rotate-180' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                                        </button>

                                        {openDropdown === 'priceType' && (
                                            <>
                                                <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setOpenDropdown(null)} />
                                                <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                                    {[
                                                        ['FIXED', 'Fixed Price'],
                                                        ['AUCTION', 'Bidding / Auction']
                                                    ].map(([val, lbl]) => (
                                                        <button
                                                            key={val}
                                                            type="button"
                                                            className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${formData.price_type === val ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                            onClick={() => {
                                                                setFormData({ ...formData, price_type: val });
                                                                setOpenDropdown(null);
                                                            }}
                                                        >
                                                            {lbl}
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Farming Type */}
                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <div className="flex items-center justify-between mb-1.5">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Farming Type <span className="text-red-500">*</span></label>
                                    {formData.farming_type && getGatedCertType(formData.farming_type) && (
                                        <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-[9px] font-black uppercase tracking-wide ${checkCertification() === "SUCCESS" ? 'bg-[#eaeffa] text-[#1a56db] border border-[#b3c8ee]' : checkCertification() === "PENDING_CROP" ? 'bg-gray-50 text-gray-400 border border-gray-100' : 'bg-red-50 text-red-500 border border-red-100'}`}>
                                            <ShieldCheck size={10} />
                                            {checkCertification() === "SUCCESS" ? 'Certified' : checkCertification() === "PENDING_CROP" ? 'Enter Crop Name' : 'Verification Needed'}
                                        </div>
                                    )}
                                </div>
                                <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                    <button
                                        type="button"
                                        onClick={() => setOpenDropdown(openDropdown === 'farmingType' ? null : 'farmingType')}
                                        className="flex items-center justify-between w-full min-w-0 px-3 py-3 bg-white border border-gray-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] transition-all min-h-[44px]"
                                    >
                                        <span className="truncate text-gray-700">
                                            {formData.farming_type || 'Select Farming Type'}
                                        </span>
                                        <svg className={`text-gray-440 transition-transform duration-200 ${openDropdown === 'farmingType' ? 'rotate-180' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                                    </button>

                                    {openDropdown === 'farmingType' && (
                                        <>
                                            <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setOpenDropdown(null)} />
                                            <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                                <button
                                                    type="button"
                                                    className="w-full text-left px-4 py-2.5 text-sm font-semibold text-gray-400 hover:bg-gray-50 transition-colors"
                                                    onClick={() => {
                                                        setFormData({ ...formData, farming_type: '' });
                                                        setOpenDropdown(null);
                                                    }}
                                                >
                                                    Select Farming Type
                                                </button>
                                                {FARMING_TYPES.map(type => (
                                                    <button
                                                        key={type}
                                                        type="button"
                                                        className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${formData.farming_type === type ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                        onClick={() => {
                                                            setFormData({ ...formData, farming_type: type });
                                                            setOpenDropdown(null);
                                                        }}
                                                    >
                                                        {type}
                                                    </button>
                                                ))}
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Schedule for Future */}
                            <div className="flex items-center justify-between px-4 py-3.5 bg-gray-50 rounded-xl border border-gray-100">
                                <div className="flex items-center gap-2.5">
                                    <CalendarIcon size={15} className="text-[#1a56db]" />
                                    <span className="text-[12px] font-bold text-gray-600 uppercase tracking-wide">Schedule for Future?</span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowScheduling(!showScheduling)}
                                    className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors focus:outline-none ${showScheduling ? 'bg-[#1a56db]' : 'bg-gray-200'}`}
                                >
                                    <span className={`inline-block size-3.5 transform rounded-full bg-white transition-transform shadow-sm ${showScheduling ? 'translate-x-4' : 'translate-x-0.5'}`} />
                                </button>
                            </div>

                            {showScheduling && (
                                <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} className="space-y-1.5">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Go-Live Date & Time</label>
                                    <input type="datetime-local" className="w-full px-4 py-3 bg-white border border-gray-200 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db]" value={formData.scheduled_start_time} onChange={(e) => setFormData({ ...formData, scheduled_start_time: e.target.value })} />
                                    <p className="text-[10px] text-gray-400 font-medium">Listing will automatically start at this time after approval.</p>
                                </motion.div>
                            )}

                            {/* Auction Duration */}
                            {formData.price_type === 'AUCTION' && (
                                <div className="space-y-3 p-4 bg-gray-50 rounded-xl border border-gray-100">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block">Auction Duration</label>
                                    <div className="grid grid-cols-3 gap-3">
                                        {[['Days', 'auction_days'], ['Hours', 'auction_hours'], ['Minutes', 'auction_minutes']].map(([lbl, key]) => (
                                            <div key={key}>
                                                <label className="text-[10px] text-gray-400 font-bold uppercase block mb-1">{lbl}</label>
                                                <input type="number" min="0" className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-lg text-base md:text-[13px] font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30" value={formData[key]} onChange={(e) => setFormData({ ...formData, [key]: e.target.value })} />
                                            </div>
                                        ))}
                                    </div>
                                    <p className="text-[10px] text-[#1a56db] font-bold">The auction will automatically start and close based on this duration.</p>
                                </div>
                            )}

                            {/* Grade / Promote */}
                            <div className="flex flex-col gap-3 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Grade / Quality</label>
                                    <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                        <button
                                            type="button"
                                            onClick={() => setOpenDropdown(openDropdown === 'grade' ? null : 'grade')}
                                            className="flex items-center justify-between w-full min-w-0 px-3 py-3 bg-white border border-gray-200 rounded-lg text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] transition-all min-h-[44px]"
                                        >
                                            <span className="truncate text-gray-700">
                                                {formData.grade === 'A' && 'Grade A (Premium)'}
                                                {formData.grade === 'B' && 'Grade B (Standard)'}
                                                {formData.grade === 'C' && 'Grade C (Bulk)'}
                                            </span>
                                            <svg className={`text-gray-450 transition-transform duration-200 ${openDropdown === 'grade' ? 'rotate-180' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9" /></svg>
                                        </button>

                                        {openDropdown === 'grade' && (
                                            <>
                                                <div className="fixed inset-0 z-40 bg-transparent" onClick={() => setOpenDropdown(null)} />
                                                <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-xl z-50 py-1 max-h-60 overflow-y-auto">
                                                    {[
                                                        ['A', 'Grade A (Premium)'],
                                                        ['B', 'Grade B (Standard)'],
                                                        ['C', 'Grade C (Bulk)']
                                                    ].map(([val, lbl]) => (
                                                        <button
                                                            key={val}
                                                            type="button"
                                                            className={`w-full text-left px-4 py-2.5 text-sm font-semibold hover:bg-gray-50 transition-colors ${formData.grade === val ? 'bg-blue-50 text-[#1a56db]' : 'text-gray-700'}`}
                                                            onClick={() => {
                                                                setFormData({ ...formData, grade: val });
                                                                setOpenDropdown(null);
                                                            }}
                                                        >
                                                            {lbl}
                                                        </button>
                                                    ))}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Promote Listing?</label>
                                    <div
                                        className={`flex items-center gap-3 px-4 py-3 rounded-lg cursor-pointer transition-all border ${formData.is_promoted ? 'bg-[#1a56db]/8 border-[#1a56db]/30 text-[#1a56db]' : 'bg-white border-gray-200 text-gray-500'}`}
                                        onClick={() => setFormData({ ...formData, is_promoted: !formData.is_promoted })}
                                    >
                                        <div className={`size-4 rounded border-2 flex items-center justify-center transition-all ${formData.is_promoted ? 'bg-[#1a56db] border-[#1a56db]' : 'bg-white border-gray-300'}`}>
                                            {formData.is_promoted && <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="2 6 5 9 10 3" /></svg>}
                                        </div>
                                        <span className="text-[13px] font-bold">Boost Visibility</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    ) : (
                    /* ── STEP 2 ── */
                    <div className="space-y-5 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                        {/* Price + Discount */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">
                                    {formData.price_type === 'AUCTION' ? 'Starting Bid' : `Price per ${formData.unit} (INR)`} <span className="text-red-500">*</span>
                                </label>
                                <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 text-[13px] font-bold">₹</span>
                                    <input type="number" step="0.01" className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full pl-8 pr-4 py-3 bg-white border border-gray-200 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db]" value={formData.base_price} onChange={(e) => setFormData({ ...formData, base_price: e.target.value })} placeholder="0.00" />
                                </div>
                                {priceSuggestions && (
                                    <div className="mt-2 p-2.5 bg-[#1a56db]/5 rounded-lg border border-[#1a56db]/10 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                        <div className="flex justify-between text-[10px] font-bold text-[#1a56db]/70 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                            <span>Market: ₹{priceSuggestions.market_price}/{formData.unit}</span>
                                            <span>₹{priceSuggestions.min_recommended}–₹{priceSuggestions.max_recommended}</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Total Available Stock ({formData.unit}) <span className="text-red-500">*</span></label>
                                <input type="number" step="0.01" className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-white border border-gray-200 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db]" value={formData.quantity} onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} placeholder="500" />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Seller Discount (%)</label>
                                <div className="relative w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                    <input type="number" className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-white border border-gray-200 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 pr-8 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db]" placeholder="5" value={formData.seller_discount_percent} onChange={(e) => setFormData({ ...formData, seller_discount_percent: e.target.value })} />
                                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-[12px] font-bold">%</span>
                                </div>
                            </div>
                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Low Stock Alert Level ({formData.unit})</label>
                                <input type="number" step="0.01" className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-white border border-gray-200 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db]" placeholder="50" value={formData.low_stock_threshold} onChange={(e) => setFormData({ ...formData, low_stock_threshold: e.target.value })} />
                            </div>
                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Unit Weight (kg) <span className="text-red-500">*</span></label>
                                <input type="number" step="0.01" className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-white border border-gray-200 rounded-lg text-base md:text-[13px] font-semibold text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db]" placeholder="1.0" value={formData.weight_in_kg} onChange={(e) => setFormData({ ...formData, weight_in_kg: e.target.value })} />
                            </div>
                        </div>

                        {formData.price_type === 'AUCTION' && (
                            <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Buy Now Price (Optional)</label>
                                <input type="number" step="0.01" placeholder="Instant Purchase Price" className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-[#1a56db]/5 border border-[#1a56db]/20 rounded-lg text-base md:text-[13px] font-semibold text-[#1a56db] focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30" value={formData.buy_now_price} onChange={(e) => setFormData({ ...formData, buy_now_price: e.target.value })} />
                                <p className="text-[10px] text-gray-400 font-medium mt-1">Ends auction immediately when purchased.</p>
                            </div>
                        )}

                        {/* Pickup Logistics */}
                        <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                            <div className="flex items-center gap-2 mb-3">
                                <MapPin size={15} className="text-[#1a56db]" />
                                <h3 className="text-[14px] font-black text-[#1a56db]">Pickup Logistics</h3>
                            </div>
                            <p className="text-[11px] text-gray-500 font-medium mb-3">Select Pickup Location</p>

                            <div className="flex flex-wrap gap-2 items-center w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                {savedAddresses.length === 0 ? (
                                    <p className="text-[11px] text-gray-400">No saved addresses.</p>
                                ) : (
                                    savedAddresses.map(addr => (
                                        <button
                                            key={addr.id}
                                            type="button"
                                            onClick={() => setFormData({
                                                ...formData,
                                                pickup_address_id: addr.id,
                                                pickup_name: addr.label || "",
                                                pickup_state: addr.state || "",
                                                pickup_district: addr.district || "",
                                                pickup_village: addr.city || addr.area || "",
                                                pickup_pincode: addr.pincode || "",
                                                pickup_lat: addr.latitude,
                                                pickup_lng: addr.longitude,
                                                state: addr.state || "",
                                                district: addr.district || ""
                                            })}
                                            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-[12px] font-bold transition-all border ${formData.pickup_address_id === addr.id ? 'bg-[#1a56db] text-white border-[#1a56db]' : 'bg-white border-gray-200 text-gray-600 hover:border-[#1a56db] hover:text-[#1a56db]'}`}
                                        >
                                            <MapPin size={11} />
                                            {addr.label?.toUpperCase() || addr.city}
                                            {addr.is_default && <span className="ml-1 text-[9px] opacity-70 flex items-center gap-0.5"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg></span>}
                                            <button onClick={(e) => handleDeleteAddress(e, addr.id)} className={`ml-0.5 hover:text-red-400 transition-colors ${formData.pickup_address_id === addr.id ? 'text-white/60' : 'text-gray-300'}`}><X size={10} /></button>
                                        </button>
                                    ))
                                )}
                                <button
                                    type="button"
                                    onClick={() => setShowAddressPicker(true)}
                                    className="w-8 h-8 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-500 hover:bg-[#1a56db]/10 hover:text-[#1a56db] hover:border-[#1a56db]/30 transition-all"
                                >
                                    <Plus size={14} />
                                </button>
                            </div>

                            {showAddressPicker && (
                                <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
                                    <div className="bg-white text-slate-900 w-full max-w-xl rounded-2xl p-6 shadow-2xl">
                                        <div className="flex justify-between items-center mb-6">
                                            <h3 className="text-xl font-black">Add Pickup Address</h3>
                                            <button onClick={() => setShowAddressPicker(false)} className="p-2 hover:bg-slate-50 rounded-xl"><X size={20} /></button>
                                        </div>
                                        <AddressPicker
                                            role="seller"
                                            onSelect={async (details) => {
                                                try {
                                                    const res = await addressService.createAddress(details);
                                                    setSavedAddresses([...savedAddresses, res.data]);
                                                    const addr = res.data;
                                                    setFormData({
                                                        ...formData,
                                                        pickup_address_id: addr.id,
                                                        pickup_name: addr.label || "",
                                                        pickup_state: addr.state || "",
                                                        pickup_district: addr.district || "",
                                                        pickup_village: addr.city || addr.area || "",
                                                        pickup_pincode: addr.pincode || "",
                                                        pickup_lat: addr.latitude,
                                                        pickup_lng: addr.longitude
                                                    });
                                                    setShowAddressPicker(false);
                                                } catch (err) {
                                                    alert("Failed to save address");
                                                }
                                            }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Media Upload */}
                        <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                            <label className="text-[11px] font-bold text-gray-600 block mb-2">Media Upload (Images & Video)</label>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                                {/* Cover photo slot / existing images */}
                                {previews.images.map((src, i) => (
                                    <div key={i} className="aspect-square bg-gray-50 rounded-xl overflow-hidden border-2 border-dashed border-gray-200 relative group">
                                        <img src={src} className="w-full h-full object-cover rounded-xl" alt="" />
                                        <button onClick={() => {
                                            setSelectedImages(selectedImages.filter((_, idx) => idx !== i));
                                            setPreviews(prev => ({ ...prev, images: prev.images.filter((_, idx) => idx !== i) }));
                                        }} className="absolute top-1 right-1 p-1 bg-white/80 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"><X size={10} /></button>
                                        {i === 0 && <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[8px] font-bold text-[#1a56db] bg-white/90 px-1.5 py-0.5 rounded-full">Cover</span>}
                                    </div>
                                ))}
                                {/* Add image slot */}
                                {previews.images.length === 0 && (
                                    <label className="aspect-square bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:bg-blue-50 hover:border-[#1a56db]/40 transition-all group">
                                        <svg className="text-[#1a56db] mb-1" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" /></svg>
                                        <span className="text-[9px] font-bold text-[#1a56db]">Cover Photo</span>
                                        <input type="file" hidden accept="image/*" multiple onChange={handleImageChange} />
                                    </label>
                                )}
                                {selectedImages.length > 0 && selectedImages.length < 3 && (
                                    <label className="aspect-square bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl flex items-center justify-center cursor-pointer hover:bg-blue-50 hover:border-[#1a56db]/40 transition-all">
                                        <span className="text-2xl text-gray-300 font-light">+</span>
                                        <input type="file" hidden accept="image/*" multiple onChange={handleImageChange} />
                                    </label>
                                )}
                                {selectedImages.length === 1 && (
                                    <label className="aspect-square bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl flex items-center justify-center cursor-pointer hover:bg-blue-50 hover:border-[#1a56db]/40 transition-all">
                                        <span className="text-2xl text-gray-300 font-light">+</span>
                                        <input type="file" hidden accept="image/*" multiple onChange={handleImageChange} />
                                    </label>
                                )}
                                {/* Video slot */}
                                {previews.video ? (
                                    <div className="aspect-square bg-gray-50 rounded-xl overflow-hidden border-2 border-dashed border-gray-200 relative group">
                                        <video src={previews.video} className="w-full h-full object-cover rounded-xl" />
                                        <button onClick={() => { setSelectedVideo(null); setPreviews(prev => ({ ...prev, video: null })); }} className="absolute top-1 right-1 p-1 bg-white/80 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"><X size={10} /></button>
                                    </div>
                                ) : (
                                    <label className="aspect-square bg-gray-50 border-2 border-dashed border-gray-200 rounded-xl flex flex-col items-center justify-center cursor-pointer hover:bg-blue-50 hover:border-[#1a56db]/40 transition-all">
                                        <svg className="text-gray-300" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="3" width="20" height="18" rx="2" /><path d="M8 12h8M12 8v8" /></svg>
                                        <input type="file" hidden accept="video/*" onChange={handleVideoChange} />
                                    </label>
                                )}
                            </div>
                            <p className="text-[10px] text-gray-400 mt-2">Min 2 photos and one 5-8s video.</p>
                        </div>

                        {/* Description */}
                        <div className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full">
                            <label className="text-[10px] font-bold text-gray-500 uppercase tracking-widest block mb-1.5">Description</label>
                            <textarea
                                rows="4"
                                className="w-full min-w-0 max-w-[calc(100vw-40px)] sm:max-w-full px-4 py-3 bg-[#fff] border border-gray-200 rounded-lg text-base md:text-[13px] font-medium text-gray-700 focus:outline-none focus:ring-2 focus:ring-[#1a56db]/30 focus:border-[#1a56db] resize-y"
                                placeholder="Tell buyers more about your product quality, harvest date, and variety..."
                                value={formData.description}
                                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            ></textarea>
                        </div>
                    </div>
                            )}
                </div>

                {/* Footer Actions */}
                {isVerified && (
                    <div className="px-5 md:px-8 py-4 border-t border-gray-100 bg-white flex items-center justify-between shrink-0">
                        {step > 1 ? (
                            <button
                                onClick={() => setStep(step - 1)}
                                className="flex items-center gap-1.5 text-[13px] text-gray-500 font-bold hover:text-gray-800 transition-colors"
                            >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="15 18 9 12 15 6" /></svg>
                                <span className="hidden sm:inline">Previous Step</span>
                                <span className="sm:hidden">Back</span>
                            </button>
                        ) : (
                            <button onClick={onClose} className="flex items-center gap-1.5 text-[13px] text-gray-400 font-bold hover:text-gray-700 transition-colors">
                                <X size={13} />
                                <span className="hidden sm:inline">Cancel Listing</span>
                                <span className="sm:hidden">Cancel</span>
                            </button>
                        )}

                        <div className="flex items-center gap-2.5">
                            {step === 2 && (
                                <button
                                    onClick={() => { }} // save as draft not wired to backend, kept as UI
                                    className="px-4 md:px-5 py-2.5 rounded-lg border border-gray-200 text-[13px] font-bold text-gray-500 hover:bg-gray-50 hover:border-gray-300 transition-all"
                                >
                                    <span className="hidden sm:inline">Save as Draft</span>
                                    <span className="sm:hidden">Draft</span>
                                </button>
                            )}
                            <button
                                onClick={() => {
                                    if (step === 1) {
                                        const error = validateStep1();
                                        if (error) { alert(error); return; }
                                        setStep(2);
                                    } else {
                                        handleSubmit();
                                    }
                                }}
                                disabled={uploadingMedia}
                                className="flex items-center gap-1.5 px-5 md:px-6 py-2.5 bg-[#1a56db] text-white rounded-lg text-[13px] font-bold shadow-md shadow-[#1a56db]/25 hover:bg-[#1648c0] transition-all disabled:opacity-50"
                            >
                                {uploadingMedia ? 'Uploading...' : step === 1 ? (
                                    <>
                                        <span className="hidden sm:inline">Next Step</span>
                                        <span className="sm:hidden">Next</span>
                                    </>
                                ) : (
                                    <>
                                        <span className="hidden sm:inline">{isEdit ? 'Update Listing' : 'Confirm Listing'}</span>
                                        <span className="sm:hidden">{isEdit ? 'Update' : 'Confirm'}</span>
                                    </>
                                )}
                                {!uploadingMedia && <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="9 18 15 12 9 6" /></svg>}
                            </button>
                        </div>
                    </div>
                )}
        </div>
                </div >
            </div>
        </div >
    );
};

export default CreateListingForm;
