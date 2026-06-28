import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    X, MapPin, Truck, ShieldCheck, ChevronRight,
    CreditCard, ShoppingBag, Info, AlertCircle,
    LocateFixed, Navigation, CheckCircle2, Loader2,
    Calendar, Check, Phone, Trash2
} from 'lucide-react';
import { locationData } from '../../services/locationData';
import marketService from '../../services/market';
import { addressService } from '../../services/address';
import AddressPicker from '../address/AddressPicker';
import { usePlatformSettings } from '../../context/PlatformSettingsContext';
const CheckoutModal = ({
    isOpen,
    onClose,
    listing,
    requestedQuantity,
    buyerProfile,
    onComplete,
    onAddressUpdate,
    isPurchasing: globalIsPurchasing,
    deliveryFee,
    deliveryDistance,
    deliveryMessage,
    deliveryBreakdown,
    checkoutType
}) => {
    const getMediaUrl = (url) => {
        if (!url) return '';
        if (url.startsWith('http') || url.startsWith('data:')) return url;
        if (url.startsWith('/mock-images') || url.startsWith('mock-images')) return url;
        const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:9000/api/v1').replace('/api/v1', '');
        return `${baseUrl}${url}`;
    };

    const [step, setStep] = useState('ADDRESS');
    const { getSettingNumber } = usePlatformSettings();
    const [addressMode, setAddressMode] = useState('SELECT'); // SELECT, NEW
    const [deliveryMethod, setDeliveryMethod] = useState('DELIVERY'); // DELIVERY, PICKUP
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Multi-address logic
    const [savedAddresses, setSavedAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState('profile'); // 'profile' or UUID
    const [editingAddressId, setEditingAddressId] = useState(null);

    const [formData, setFormData] = useState({
        name: '',
        first_name: '',
        last_name: '',
        mobile_number: '',
        country: 'India',
        state: '',
        district: '',
        village: '',
        pincode: '',
        address: '',
        latitude: null,
        longitude: null
    });

    const [locationLists, setLocationLists] = useState({
        countries: [],
        states: [],
        districts: []
    });

    useEffect(() => {
        const allCountries = locationData.getAllCountries();
        setLocationLists(prev => ({ ...prev, countries: allCountries }));
    }, []);

    const handleCountryChange = (countryName) => {
        const country = locationLists.countries.find(c => c.name === countryName);
        setFormData(prev => ({
            ...prev,
            country: countryName,
            state: '',
            district: '',
            village: ''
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
        const country = locationLists.countries.find(c => c.name === formData.country);
        const state = locationLists.states.find(s => s.name === stateName);
        setFormData(prev => ({
            ...prev,
            state: stateName,
            district: '',
            village: ''
        }));
        if (country && state) {
            setLocationLists(prev => ({
                ...prev,
                districts: locationData.getDistrictsByState(country.isoCode, state.isoCode)
            }));
        }
    };

    useEffect(() => {
        if (isOpen) {
            fetchSavedAddresses();
        }
    }, [isOpen]);

    const fetchSavedAddresses = async () => {
        try {
            const res = await addressService.getAddresses();
            setSavedAddresses(res.data);
            const defaultAddr = res.data.find(a => a.is_default);
            if (defaultAddr) {
                setSelectedAddressId(defaultAddr.id);
            }
        } catch (err) {
            console.error("Failed to fetch addresses:", err);
        }
    };

    const getSelectedAddressData = () => {
        if (selectedAddressId === 'profile') {
            return {
                first_name: buyerProfile?.first_name || '',
                last_name: buyerProfile?.last_name || '',
                mobile_number: buyerProfile?.mobile_number || '',
                address: buyerProfile?.address || '',
                village: buyerProfile?.village || '',
                district: buyerProfile?.district || '',
                state: buyerProfile?.state || '',
                pincode: buyerProfile?.pincode || '',
                latitude: buyerProfile?.latitude || null,
                longitude: buyerProfile?.longitude || null
            };
        }
        const addr = savedAddresses.find(a => a.id === selectedAddressId);
        if (!addr) return {};
        return {
            first_name: addr.label || 'Address',
            last_name: '',
            mobile_number: '', // Unified address doesn't have mobile, we should use profile mobile
            address: `${addr.house_no ? addr.house_no + ', ' : ''}${addr.street ? addr.street + ', ' : ''}${addr.area ? addr.area + ', ' : ''}${addr.city}`,
            village: addr.area || addr.city,
            district: addr.district || '',
            state: addr.state || '',
            pincode: addr.pincode || '',
            latitude: addr.latitude || null,
            longitude: addr.longitude || null,
            name: addr.label
        };
    };

    const handleSwitchAddress = (id) => {
        setSelectedAddressId(id);
    };

    // Recalculate delivery fee when address selection changes
    useEffect(() => {
        if (!onAddressUpdate) return;

        if (addressMode === 'SELECT') {
            const finalAddressId = selectedAddressId === 'profile' ? null : selectedAddressId;
            onAddressUpdate(finalAddressId);
        } else if (addressMode === 'NEW') {
            // For new address, only update if we have enough info to calculate (Pincode or District)
            if (formData.pincode?.length === 6 || formData.district) {
                onAddressUpdate(formData);
            }
        }
    }, [selectedAddressId, formData.pincode, formData.district, addressMode, onAddressUpdate]);

    const formatError = (err) => {
        if (!err) return '';
        if (typeof err === 'string') return err;
        if (err.response?.data?.detail) {
            const detail = err.response.data.detail;
            if (Array.isArray(detail)) {
                return detail.map(d => `${d.loc.join('.')}: ${d.msg}`).join(', ');
            }
            if (typeof detail === 'object') return JSON.stringify(detail);
            return detail;
        }
        return err.message || 'An unexpected error occurred';
    };

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSaveAddress = async (details) => {
        setLoading(true);
        setError('');
        try {
            const res = await addressService.createAddress({ ...details, role: 'buyer' });
            setSavedAddresses(prev => [res.data, ...prev]);
            setSelectedAddressId(res.data.id);
            setStep('SUMMARY');
            setAddressMode('SELECT');
            setEditingAddressId(null);
        } catch (err) {
            setError(formatError(err));
        } finally {
            setLoading(false);
        }
    };

    const handleEditAddress = (addr) => {
        if (addr) {
            setEditingAddressId(addr.id);
            setFormData({
                name: addr.name || '',
                first_name: addr.first_name || '',
                last_name: addr.last_name || '',
                mobile_number: addr.mobile_number || '',
                address: addr.address || '',
                village: addr.village || '',
                district: addr.district || '',
                state: addr.state || '',
                pincode: addr.pincode || '',
                country: addr.country || 'India',
                latitude: addr.latitude || null,
                longitude: addr.longitude || null
            });
            setAddressMode('NEW');
        }
    };

    const handleDeleteAddress = async (e, addressId) => {
        e.stopPropagation();
        if (!window.confirm('Are you sure you want to delete this address?')) return;
        try {
            await addressService.deleteAddress(addressId);
            setSavedAddresses(prev => prev.filter(a => a.id !== addressId));
            if (selectedAddressId === addressId) {
                setSelectedAddressId('profile');
            }
        } catch (err) {
            setError('Failed to delete address');
        }
    };

    const handleFinalPurchase = async () => {
        setLoading(true);
        try {
            const addressId = selectedAddressId === 'profile' ? null : selectedAddressId;
            await onComplete(addressId, 'PURCHASE', deliveryMethod);
        } catch (err) {
            setError(formatError(err));
        } finally {
            setLoading(false);
        }
    };


    const getPricePerUnit = () => {
        if (checkoutType === 'BUY_NOW_AUCTION') return Number(listing.buy_now_price || 0) / (listing.quantity || 1);
        if (listing.price_type === 'AUCTION' && listing.winner) return Number(listing.winner.amount || 0) / (listing.winner.quantity || listing.quantity || 1);
        return Number(listing.base_price || 0) * (1 - (Number(listing.buyer_visible_discount_percent || 0)) / 100);
    };

    const getQuantity = () => {
        if (checkoutType === 'BUY_NOW_AUCTION') return listing.quantity;
        if (listing.price_type === 'AUCTION' && listing.winner) return listing.winner.quantity || listing.quantity;
        return requestedQuantity;
    };

    const subtotal = checkoutType === 'BUY_NOW_AUCTION' 
        ? Number(listing.buy_now_price || 0)
        : (listing.price_type === 'AUCTION' && listing.winner)
            ? Number(listing.winner.amount || 0) * (1 - (Number(listing.buyer_visible_discount_percent || 0)) / 100)
            : Number(requestedQuantity || 0) * Number(listing.base_price || 0) * (1 - (Number(listing.buyer_visible_discount_percent || 0)) / 100);
            
    const effectiveDeliveryFee = deliveryMethod === 'PICKUP' ? 0 : (Number(deliveryFee) || 0);

    const platformFeePercent = getSettingNumber('platform_fee_percent', 0);
    const platformGstPercent = getSettingNumber('platform_gst_percent', 0);
    const logisticsGstPercent = getSettingNumber('logistics_gst_percent', 0);

    const platformFee = subtotal * (platformFeePercent / 100);
    const platformGst = platformFee * (platformGstPercent / 100);
    const logisticsGst = effectiveDeliveryFee * (logisticsGstPercent / 100);

    const grandTotal = subtotal + effectiveDeliveryFee + platformFee + platformGst + logisticsGst;

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6">
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={onClose}
                    className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                />

                <motion.div
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="relative w-full max-w-2xl bg-white rounded-[3rem] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                >
                    {/* Header */}
                    <div className="px-8 py-6 border-b border-slate-100 flex items-center justify-between shrink-0 bg-white z-10">
                        <div className="flex items-center gap-4">
                            <div className="size-12 bg-primary/10 text-primary rounded-2xl flex items-center justify-center">
                                <ShoppingBag size={24} />
                            </div>
                            <div>
                                <h2 className="text-xl font-black text-slate-900 uppercase tracking-tight leading-none mb-1">
                                    {step === 'ADDRESS' ? 'Delivery Address' : 'Order Summary'}
                                </h2>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                                    Step {step === 'ADDRESS' ? '1 of 2' : '2 of 2'}: Checkout Progress
                                </p>
                            </div>
                        </div>
                        <button onClick={onClose} className="p-3 hover:bg-slate-50 rounded-2xl text-slate-400 transition-colors">
                            <X size={20} />
                        </button>
                    </div>

                    {/* Content */}
                    <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                        {error && (
                            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-center gap-3 text-red-600 text-xs font-bold animate-shake">
                                <AlertCircle size={16} /> {error}
                            </div>
                        )}

                        <AnimatePresence mode="wait">
                            {step === 'ADDRESS' ? (
                                <motion.div
                                    key="address"
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    className="space-y-8"
                                >
                                    {addressMode === 'SELECT' ? (
                                        <div className="space-y-6">
                                            <div className="flex items-center justify-between">
                                                <h3 className="text-xs font-black text-slate-400 uppercase tracking-[0.2em] ml-1">Select Delivery Location</h3>
                                                <button onClick={() => {
                                                    setEditingAddressId(null);
                                                    setFormData({
                                                        name: '',
                                                        first_name: buyerProfile?.first_name || '',
                                                        last_name: buyerProfile?.last_name || '',
                                                        mobile_number: buyerProfile?.mobile_number || '',
                                                        country: 'India',
                                                        state: '', district: '', village: '', pincode: '', address: '', latitude: null, longitude: null
                                                    });
                                                    setAddressMode('NEW');
                                                }} className="text-[10px] font-black text-primary uppercase bg-primary/5 px-4 py-2 rounded-xl border border-primary/10 hover:bg-primary hover:text-white transition-all">
                                                    + Add New Address
                                                </button>
                                            </div>

                                            <div className="space-y-4">
                                                <div
                                                    role="button"
                                                    onClick={() => handleSwitchAddress('profile')}
                                                    className={`w-full text-left p-6 rounded-[2rem] transition-all relative group border-2 cursor-pointer ${selectedAddressId === 'profile' ? 'bg-white border-primary shadow-xl shadow-primary/5' : 'bg-slate-50 border-transparent hover:border-slate-200 opacity-60 hover:opacity-100'}`}
                                                >
                                                    {selectedAddressId === 'profile' && (
                                                        <div className="absolute top-6 right-6 size-5 bg-primary text-white rounded-full flex items-center justify-center">
                                                            <Check size={12} strokeWidth={4} />
                                                        </div>
                                                    )}
                                                    <div className="flex items-center gap-4 mb-3">
                                                        <div className={`size-8 rounded-lg flex items-center justify-center ${selectedAddressId === 'profile' ? 'bg-primary/10 text-primary' : 'bg-slate-200 text-slate-400'}`}>
                                                            <MapPin size={16} />
                                                        </div>
                                                        <div className="flex-1">
                                                            <span className="text-[9px] font-black uppercase tracking-widest text-primary">Registration Address</span>
                                                            <p className="text-xs font-black text-slate-900 uppercase tracking-tight">{buyerProfile?.first_name} {buyerProfile?.last_name}</p>
                                                        </div>
                                                    </div>
                                                    <p className="text-[11px] text-slate-500 font-bold leading-relaxed pr-8">
                                                        {buyerProfile?.address}, {buyerProfile?.village}, {buyerProfile?.district}, {buyerProfile?.state} - {buyerProfile?.pincode}
                                                    </p>
                                                </div>

                                                {savedAddresses.map(addr => (
                                                    <div
                                                        key={addr.id}
                                                        role="button"
                                                        onClick={() => handleSwitchAddress(addr.id)}
                                                        className={`w-full text-left p-6 rounded-[2rem] transition-all relative group border-2 cursor-pointer ${selectedAddressId === addr.id ? 'bg-white border-primary shadow-xl shadow-primary/5' : 'bg-slate-50 border-transparent hover:border-slate-200 opacity-60 hover:opacity-100'}`}
                                                    >
                                                        {selectedAddressId === addr.id && (
                                                            <div className="absolute top-6 right-6 size-5 bg-primary text-white rounded-full flex items-center justify-center">
                                                                <Check size={12} strokeWidth={4} />
                                                            </div>
                                                        )}
                                                        <div className="flex items-center gap-4 mb-3">
                                                            <div className={`size-8 rounded-lg flex items-center justify-center ${selectedAddressId === addr.id ? 'bg-primary/10 text-primary' : 'bg-slate-200 text-slate-400'}`}>
                                                                <Truck size={16} />
                                                            </div>
                                                            <div className="flex-1">
                                                                <div className="flex items-center justify-between">
                                                                    <span className="text-[9px] font-black uppercase tracking-widest text-primary">{addr.name || 'Shipping Address'}</span>
                                                                    <div className="flex items-center gap-3">
                                                                        <button onClick={(e) => { e.stopPropagation(); handleEditAddress(addr); }} className="text-[9px] font-bold text-slate-400 hover:text-primary uppercase">Edit</button>
                                                                        <button onClick={(e) => handleDeleteAddress(e, addr.id)} className="text-slate-300 hover:text-red-500 transition-colors">
                                                                            <Trash2 size={12} />
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                                <p className="text-xs font-black text-slate-900 uppercase tracking-tight">{addr.first_name} {addr.last_name}</p>
                                                            </div>
                                                        </div>
                                                        <div className="space-y-1">
                                                            <p className="text-[11px] text-slate-500 font-bold leading-relaxed pr-8">
                                                                {addr.address}, {addr.village}, {addr.district}, {addr.state} - {addr.pincode}
                                                            </p>
                                                            <div className="flex items-center gap-1.5 text-primary">
                                                                <Phone size={10} />
                                                                <span className="text-[10px] font-black">{addr.mobile_number}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="space-y-6">
                                            <div className="flex items-center justify-between">
                                                <h3 className="text-xs font-black text-slate-900 uppercase tracking-[0.2em] ml-1">New Delivery Location</h3>
                                                <button onClick={() => { setAddressMode('SELECT'); setEditingAddressId(null); }} className="text-[10px] font-black text-slate-400 uppercase hover:text-primary transition-all">Cancel</button>
                                            </div>
                                            
                                            <AddressPicker 
                                                role="buyer" 
                                                onSelect={handleSaveAddress} 
                                            />
                                        </div>
                                    )}
                                </motion.div>
                            ) : (
                                <motion.div
                                    key="summary"
                                    initial={{ opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: -20 }}
                                    className="space-y-8"
                                >
                                    <div className="flex items-start gap-6 bg-slate-50 p-6 rounded-[2.5rem] border border-slate-100">
                                        <div className="size-24 rounded-2xl overflow-hidden shrink-0">
                                            <img src={getMediaUrl(listing.images?.[0])} className="w-full h-full object-cover" alt={listing.title} />
                                        </div>
                                        <div className="flex-1 space-y-2">
                                            <h3 className="font-black text-slate-900 text-lg uppercase tracking-tight">{listing.title}</h3>
                                            <div className="flex gap-4">
                                                <div>
                                                    <span className="text-[9px] font-black text-slate-400 uppercase">Qty</span>
                                                    <p className="text-sm font-black text-slate-900">{getQuantity()} {listing.unit}</p>
                                                </div>
                                                <div>
                                                    <span className="text-[9px] font-black text-slate-400 uppercase">Unit Price</span>
                                                    <p className="text-sm font-black text-slate-900">₹{getPricePerUnit().toLocaleString()}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Delivery Method Selection */}
                                    <div className="p-2 bg-slate-100 rounded-[2rem] flex gap-2">
                                        <button 
                                            onClick={() => setDeliveryMethod('DELIVERY')}
                                            className={`flex-1 py-4 rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${deliveryMethod === 'DELIVERY' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                                        >
                                            <Truck size={14} /> Home Delivery
                                        </button>
                                        <button 
                                            onClick={() => setDeliveryMethod('PICKUP')}
                                            className={`flex-1 py-4 rounded-[1.5rem] text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 ${deliveryMethod === 'PICKUP' ? 'bg-white text-primary shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                                        >
                                            <Navigation size={14} /> Self-Pickup
                                        </button>
                                    </div>

                                    <div className="p-6 bg-white rounded-[2.5rem] border border-slate-100 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                                <MapPin size={12} className="text-primary" /> Delivery Destination
                                            </h4>
                                            <button onClick={() => setStep('ADDRESS')} className="text-[9px] font-black text-primary uppercase underline">Change</button>
                                        </div>
                                        <div className="space-y-2">
                                            <div>
                                                {getSelectedAddressData().name && <span className="text-[9px] font-black text-primary uppercase tracking-widest block mb-1">{getSelectedAddressData().name}</span>}
                                                <p className="text-sm font-black text-slate-900 uppercase">{getSelectedAddressData().first_name} {getSelectedAddressData().last_name}</p>
                                            </div>
                                            <p className="text-xs text-slate-600 font-bold leading-relaxed">
                                                {getSelectedAddressData().address}, {getSelectedAddressData().village}, {getSelectedAddressData().district}, {getSelectedAddressData().state} - {getSelectedAddressData().pincode}
                                            </p>
                                            <div className="flex items-center gap-1.5 text-slate-400">
                                                <Phone size={10} />
                                                <span className="text-[10px] font-black">{getSelectedAddressData().mobile_number}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="space-y-4 bg-slate-900 p-8 rounded-[3rem] text-white">
                                        <div className="flex justify-between items-center opacity-70">
                                            <span className="text-[10px] font-black uppercase tracking-widest">Item Subtotal</span>
                                            <span className="text-sm font-black">₹{subtotal.toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between items-start opacity-70 border-b border-white/5 pb-4">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] font-black uppercase tracking-widest">Shipping & Delivery</span>
                                                    {deliveryDistance > 0 && <span className="bg-white/10 px-2 py-0.5 rounded-lg text-[8px]">{deliveryDistance}km</span>}
                                                    {deliveryBreakdown?.calculation_source?.pickup?.pincode && (
                                                        <span className="bg-white/10 px-2 py-0.5 rounded-lg text-[8px] opacity-60 flex items-center gap-1">
                                                            <MapPin size={8} /> {deliveryBreakdown.calculation_source.pickup.pincode}
                                                        </span>
                                                    )}
                                                </div>
                                                {deliveryBreakdown?.is_free ? (
                                                    <p className="text-[9px] text-primary font-black uppercase mt-1">Free Delivery Reached!</p>
                                                ) : deliveryBreakdown && (
                                                    <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1 opacity-60">
                                                        <span className="text-[8px] font-bold uppercase">Base: ₹{deliveryBreakdown.base_fee}</span>
                                                        <span className="text-[8px] font-bold uppercase">Dist_Fee: ₹{deliveryBreakdown.distance_fee}</span>
                                                        <span className="text-[8px] font-bold uppercase">Weight: ₹{deliveryBreakdown.weight_fee}</span>
                                                    </div>
                                                )}
                                            </div>
                                            <span className="text-sm font-black text-right">
                                                {deliveryMethod === 'PICKUP' ? '₹0' : (deliveryBreakdown?.is_free ? '₹0' : `+ ₹${effectiveDeliveryFee.toLocaleString()}`)}
                                            </span>
                                        </div>

                                        {(platformFee > 0 || platformGst > 0 || logisticsGst > 0) && (
                                            <div className="space-y-3 pt-3 pb-3 border-b border-white/5 opacity-80">
                                                {platformFee > 0 && (
                                                    <div className="flex justify-between items-center text-[11px] font-medium">
                                                        <span className="uppercase tracking-wider">Platform Fee ({platformFeePercent}%)</span>
                                                        <span>+ ₹{platformFee.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                                                    </div>
                                                )}
                                                {platformGst > 0 && (
                                                    <div className="flex justify-between items-center text-[11px] font-medium">
                                                        <span className="uppercase tracking-wider">Platform GST ({platformGstPercent}% on Fee)</span>
                                                        <span>+ ₹{platformGst.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                                                    </div>
                                                )}
                                                {logisticsGst > 0 && (
                                                    <div className="flex justify-between items-center text-[11px] font-medium">
                                                        <span className="uppercase tracking-wider">Logistics GST ({logisticsGstPercent}% on Delivery)</span>
                                                        <span>+ ₹{logisticsGst.toLocaleString(undefined, {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        {deliveryBreakdown?.out_of_radius && (
                                            <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                                                <AlertCircle size={14} className="text-amber-500" />
                                                <p className="text-[10px] font-black text-amber-500 uppercase tracking-widest">
                                                    Distance exceeds standard limit. Extra charges may apply.
                                                </p>
                                            </div>
                                        )}

                                        {/* ETA Display */}
                                        {deliveryMethod !== 'PICKUP' && deliveryBreakdown?.estimated_eta && (
                                            <div className="flex items-center justify-between p-4 bg-blue-500/10 rounded-2xl border border-blue-400/20">
                                                <div className="flex items-center gap-3">
                                                    <div className="size-8 rounded-xl bg-blue-500 text-white flex items-center justify-center">
                                                        <Truck size={16} />
                                                    </div>
                                                    <div>
                                                        <p className="text-[9px] font-black text-blue-300/80 uppercase tracking-widest leading-none mb-1">Estimated Delivery</p>
                                                        <p className="text-sm font-black text-white">{deliveryBreakdown.estimated_eta.display_text}</p>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <span className="text-[8px] font-bold text-blue-300/60 uppercase">Transit: ~{Math.round(deliveryBreakdown.estimated_eta.transit_hours)}h</span>
                                                </div>
                                            </div>
                                        )}

                                        <div className="flex justify-between items-end pt-2">
                                            <div>
                                                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-primary/80 mb-1">Grand Total</span>
                                                <p className="text-4xl font-black tracking-tighter">₹{grandTotal.toLocaleString(undefined, {minimumFractionDigits: 0, maximumFractionDigits: 2})}</p>
                                            </div>
                                            <div className="flex items-center gap-2 text-primary bg-primary/10 px-4 py-2 rounded-2xl border border-primary/20">
                                                <ShieldCheck size={16} />
                                                <span className="text-[9px] font-black uppercase tracking-widest">Secure</span>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>

                    {/* Footer */}
                    <div className="px-8 py-6 border-t border-slate-100 bg-white shrink-0">
                        {step === 'ADDRESS' ? (
                            <button
                                onClick={() => {
                                    if (addressMode === 'SELECT') {
                                        setStep('SUMMARY');
                                    } else {
                                        // handleSaveAddress is now called by AddressPicker's onSelect
                                    }
                                }}
                                disabled={loading || (addressMode === 'SELECT' && selectedAddressId === null)}
                                className="w-full bg-slate-950 text-white py-5 rounded-[2rem] font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-primary transition-all disabled:opacity-50"
                            >
                                {loading ? <Loader2 className="animate-spin" size={20} /> : (
                                    <>Continue to Summary <ChevronRight size={18} /></>
                                )}
                            </button>
                        ) : (
                            <div className="grid grid-cols-2 gap-4">
                                <button onClick={() => setStep('ADDRESS')} className="px-6 py-5 rounded-[2rem] font-black text-[10px] uppercase tracking-widest text-slate-400 border border-slate-100 hover:bg-slate-50 transition-all">Back</button>
                                <button
                                    onClick={handleFinalPurchase}
                                    disabled={loading || globalIsPurchasing}
                                    className="px-6 py-5 bg-emerald-600 text-white rounded-[2rem] font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3 hover:bg-emerald-700 transition-all disabled:opacity-50"
                                >
                                    {loading || globalIsPurchasing ? <Loader2 className="animate-spin" size={20} /> : (
                                        listing.price_type === 'AUCTION' && (checkoutType === 'BUY_NOW_AUCTION' || (listing.winner && !['AWAITING_PAYMENT'].includes(listing.winner.status))) ? (
                                            <><CheckCircle2 size={18} /> {checkoutType === 'BUY_NOW_AUCTION' ? 'Confirm Buy Now Request' : 'Confirm Win Acceptance'}</>
                                        ) : (
                                            <><CreditCard size={18} /> Pay ₹{grandTotal.toLocaleString()}</>
                                        )
                                    )}
                                </button>
                            </div>
                        )}
                        <p className="text-center text-[9px] font-bold text-slate-400 mt-4 uppercase tracking-[0.1em]">Transparent Pricing Policy • Quality Guaranteed</p>
                    </div>
                </motion.div>
            </div>
        </AnimatePresence>
    );
};

export default CheckoutModal;
