import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Info, ShoppingBag, TrendingUp, AlertCircle, MapPin, ShieldCheck, Clock, Calendar, Bell, Truck, Sparkles, Loader2 } from 'lucide-react';
import { usePlatformSettings } from '../../context/PlatformSettingsContext';
import intelligenceService from '../../services/intelligence';

const FixedPriceInterface = ({
    listing,
    requestedQuantity,
    setRequestedQuantity,
    handleInitiatePurchase,
    isPurchasing,
    isOwner,
    user,
    buyerProfile,
    navigate,
    deliveryFee = 0,
    deliveryDistance = 0,
    deliveryMessage = '',
    deliveryBreakdown = null,
    theme
}) => {
    const isVerified = buyerProfile?.id_verified === true;
    const { getSettingNumber } = usePlatformSettings();
    const platformFeePercent = getSettingNumber('platform_fee_percent', 0);
    const platformGstPercent = getSettingNumber('platform_gst_percent', 0);
    const logisticsGstPercent = getSettingNumber('logistics_gst_percent', 0);

    const handleQuantityChange = (e) => {
        const val = e.target.value;
        if (val === '') {
            setRequestedQuantity('');
            return;
        }
        const num = parseInt(val);
        if (isNaN(num)) return;
        
        if (num > listing.quantity) {
            setRequestedQuantity(listing.quantity.toString());
        } else if (num < 1) {
            setRequestedQuantity('1');
        } else {
            setRequestedQuantity(num.toString());
        }
    };

    const handleQuantityBlur = () => {
        if (!requestedQuantity || parseInt(requestedQuantity) < 1) {
            setRequestedQuantity('1');
        }
    };

    const itemSubtotal = Number(requestedQuantity || 0) * Number(listing.base_price || 0) * (1 - (Number(listing.buyer_visible_discount_percent || 0) / 100));
    const effectiveDeliveryFee = Number(deliveryFee) || 0;
    const platformFee = itemSubtotal * (platformFeePercent / 100);
    const platformGst = platformFee * (platformGstPercent / 100);
    const logisticsGst = effectiveDeliveryFee * (logisticsGstPercent / 100);
    const grandTotal = itemSubtotal + effectiveDeliveryFee + platformFee + platformGst + logisticsGst;

    // ── AI Price Verification State ──
    const [priceCheckResult, setPriceCheckResult] = useState(null);
    const [priceChecking, setPriceChecking] = useState(false);
    const [priceCheckError, setPriceCheckError] = useState(null);

    const handlePriceCheck = async () => {
        if (!listing.crop_name && !listing.product_name && !listing.title) return;
        setPriceChecking(true);
        setPriceCheckError(null);
        setPriceCheckResult(null);
        try {
            const cropName = listing.product?.name || listing.custom_product_name || listing.crop_name || listing.product_name || listing.title;
            const res = await intelligenceService.verifyListingPrice(
                cropName, 
                listing.base_price, 
                buyerProfile?.state || '', 
                buyerProfile?.district || ''
            );
            setPriceCheckResult(res);
        } catch (err) {
            if (err.response?.status === 429) {
                setPriceCheckError('AI is analyzing too many requests. Try again in 60 seconds.');
            } else {
                setPriceCheckError('Could not verify price right now. You can still proceed.');
            }
        } finally {
            setPriceChecking(false);
        }
    };

    return (
        <div className="space-y-6">
            {listing.status === 'SCHEDULED' && (
                <div className="p-8 bg-amber-50 rounded-[2.5rem] border-2 border-amber-200 text-center space-y-6 relative overflow-hidden">
                    <div className="absolute top-0 right-0 p-6 opacity-10">
                        <Calendar size={100} className="rotate-12 text-amber-600" />
                    </div>
                    <div className="size-16 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-amber-200/50">
                        <Clock size={32} className="animate-pulse" />
                    </div>
                    <div className="space-y-2 relative z-10">
                        <h3 className="text-2xl font-black text-slate-900 tracking-tight">Direct Buy Starting Soon</h3>
                        <p className="text-sm font-bold text-slate-500 max-w-sm mx-auto">
                            This product will be available for purchase at <span className="text-amber-600 font-black">{new Date(listing.scheduled_start_time).toLocaleString('en-IN', { weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: true })}</span>.
                        </p>
                    </div>
                    <div className="pt-4 relative z-10">
                        <div className="inline-flex items-center gap-3 px-6 py-3 bg-white rounded-2xl shadow-md border border-amber-100">
                            <Bell size={16} className="text-amber-500" />
                            <span className="text-xs font-black text-slate-900 uppercase tracking-widest">Added to Marketplace Upcoming List</span>
                        </div>
                    </div>
                </div>
            )}
            {listing.status === 'ACTIVE' ? (
                isOwner ? (
                    <div className="p-8 bg-[#E2FBEB] rounded-[2.5rem] border border-[#10B981]/20 text-center space-y-4 relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-10">
                            <ShoppingBag size={80} className="rotate-12 text-[#10B981]" />
                        </div>
                        <div className="size-16 bg-white text-[#10B981] rounded-2xl flex items-center justify-center mx-auto shadow-sm">
                            <ShieldCheck size={32} />
                        </div>
                        <h3 className="text-xl font-black text-slate-900 tracking-tight relative z-10">Your Product is Live</h3>
                        <p className="text-sm font-bold text-emerald-800 max-w-sm mx-auto relative z-10">
                            You cannot purchase your own product. This listing is currently visible to buyers on the marketplace.
                        </p>
                    </div>
                ) : (
                <div className="flex flex-col space-y-4">
                    {!isVerified && user?.role === 'buyer' && (
                        <div className="p-6 bg-amber-50 rounded-[2rem] border border-amber-200 space-y-4 mb-2 relative overflow-hidden">
                            <div className="flex items-center gap-3 text-amber-600">
                                <AlertCircle size={20} />
                                <p className="text-[10px] font-black uppercase tracking-widest">Verification Required</p>
                            </div>
                            <p className="text-xs text-slate-700 font-bold leading-relaxed">
                                Please <span className="text-amber-600 underline">complete your profile verification</span> to purchase agriculture products.
                            </p>
                            <button
                                onClick={() => navigate('/buyer-dashboard?tab=profile')}
                                className="w-full bg-amber-600 text-white py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-700 transition-colors shadow-lg shadow-amber-200 flex items-center justify-center gap-2"
                            >
                                Complete Verification Now
                            </button>
                        </div>
                    )}
                    {/* Quantity & Counter Block matching Image 2 */}
                    <div className="bg-[#FAFBF9] border border-[#EAECE6] rounded-[2rem] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                        {/* Current Price */}
                        <div className="flex-1 text-center sm:text-left">
                            <p className="text-[8px] font-black text-[#8D9686] uppercase tracking-widest mb-1.5">CURRENT PRICE</p>
                            <p className="text-3xl font-serif font-black text-[#172216]">
                                ₹{Number(listing.base_price * (1 - (listing.buyer_visible_discount_percent || 0) / 100)).toLocaleString()} 
                                <span className="text-[10px] font-sans font-bold text-[#8D9686]"> / {listing.unit || 'crate'}</span>
                            </p>
                        </div>

                        {/* Quantity Counter */}
                        <div className="flex-1 flex flex-col items-center">
                            <p className="text-[8px] font-black text-[#8D9686] uppercase tracking-widest mb-2.5">QUANTITY</p>
                            <div className="flex items-center gap-4 bg-white border border-[#EAECE6] rounded-full px-3 py-1 shadow-sm">
                                <button 
                                    onClick={() => setRequestedQuantity(Math.max(1, (parseInt(requestedQuantity) || 1) - 1).toString())}
                                    className="size-8 rounded-full flex items-center justify-center font-black text-slate-500 hover:bg-slate-50 active:scale-90 transition-all text-lg"
                                >
                                    -
                                </button>
                                <input
                                    type="number"
                                    min="1"
                                    max={listing.quantity}
                                    value={requestedQuantity}
                                    onChange={handleQuantityChange}
                                    onBlur={handleQuantityBlur}
                                    className="font-black text-base text-[#172216] w-12 text-center focus:outline-none focus:ring-0 rounded border border-transparent focus:border-transparent [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                />
                                <button 
                                    onClick={() => setRequestedQuantity(Math.min(listing.quantity, (parseInt(requestedQuantity) || 1) + 1).toString())}
                                    className="size-8 rounded-full flex items-center justify-center font-black text-slate-500 hover:bg-slate-50 active:scale-90 transition-all text-lg"
                                >
                                    +
                                </button>
                            </div>
                        </div>

                        {/* Est. Total */}
                        <div className="flex-1 text-center sm:text-right">
                            <p className="text-[8px] font-black text-[#8D9686] uppercase tracking-widest mb-1.5">EST. TOTAL</p>
                            <p className={`text-3xl font-serif font-black ${theme?.textPrimary || 'text-[#2E760D]'}`}>
                                ₹{Number((parseInt(requestedQuantity) || 1) * listing.base_price * (1 - (listing.buyer_visible_discount_percent || 0) / 100)).toLocaleString()}
                            </p>
                            <span className="text-[8px] font-bold text-[#8D9686] uppercase block mt-0.5">Inclusive of taxes</span>
                        </div>
                    </div>

                    {/* BUY NOW Button */}
                    <button
                        onClick={handleInitiatePurchase}
                        disabled={isPurchasing || listing.quantity <= 0 || !isVerified}
                        className={`w-full py-5 rounded-[2rem] font-sans font-black text-sm uppercase tracking-widest transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-3 ${
                            !isVerified 
                                ? 'bg-slate-200 text-slate-400 cursor-not-allowed' 
                                : `${theme?.bgPrimary || 'bg-[#1E4611]'} text-white ${theme?.bgPrimaryHover || 'hover:bg-[#15310C]'} hover:shadow-lg ${theme?.shadowPrimary || 'hover:shadow-emerald-950/10'}`
                        }`}
                    >
                        <ShoppingBag size={18} />
                        {isPurchasing ? 'Processing...' : 'BUY NOW'}
                    </button>

                    <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100">
                        {listing.buyer_visible_discount_percent > 0 && (
                            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-100 flex items-center justify-between gap-3 mb-4">
                                <div className="flex items-center gap-2">
                                    <TrendingUp size={14} className="text-emerald-500" />
                                    <p className="text-[10px] font-black text-emerald-800 uppercase tracking-tight">Active Promotion Applied</p>
                                </div>
                                <span className="px-2 py-1 bg-emerald-500 text-white text-[10px] font-black rounded-lg">-{listing.buyer_visible_discount_percent}% OFF</span>
                            </div>
                        )}
                        <div className="space-y-4">
                            <div className="flex justify-between items-center opacity-60">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Unit Price</span>
                                <span className="text-sm font-black text-slate-900">₹{Number(listing.base_price * (1 - (listing.buyer_visible_discount_percent || 0) / 100)).toLocaleString()}</span>
                            </div>
                            
                            <div className="flex justify-between items-center">
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                                    Delivery 
                                    {deliveryFee > 0 && deliveryDistance > 0 && (
                                        <span className="text-[8px] bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full">{deliveryDistance}km</span>
                                    )}
                                </span>
                                <div className="text-right">
                                    {deliveryFee > 0 ? (
                                        <span className="text-sm font-black text-slate-900">₹{Number(deliveryFee).toLocaleString()}</span>
                                    ) : (
                                        <span className="text-[8px] font-black text-amber-600 bg-amber-50 px-2 py-1 rounded-md uppercase tracking-tight">Calculate at checkout</span>
                                    )}
                                </div>
                            </div>

                            {/* Estimated Delivery Time */}
                            {deliveryBreakdown?.estimated_eta && (
                                <div className="flex items-center justify-between p-3 bg-blue-50 rounded-2xl border border-blue-100">
                                    <div className="flex items-center gap-2">
                                        <div className="size-7 rounded-lg bg-blue-500 text-white flex items-center justify-center">
                                            <Truck size={14} />
                                        </div>
                                        <span className="text-[10px] font-black text-blue-900 uppercase tracking-widest">Estimated Delivery</span>
                                    </div>
                                    <span className="text-xs font-black text-blue-700">
                                        {deliveryBreakdown.estimated_eta.display_text}
                                    </span>
                                </div>
                            )}

                            {/* AI Smart Price Check */}
                            <div className="pt-2 pb-1">
                                {!priceCheckResult && !priceChecking && !priceCheckError && (
                                    <button
                                        onClick={handlePriceCheck}
                                        className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 text-indigo-700 text-[10px] font-black uppercase tracking-widest hover:from-indigo-100 hover:to-purple-100 transition-all"
                                    >
                                        <Sparkles size={12} />
                                        AI Market Price Check
                                    </button>
                                )}
                                {priceChecking && (
                                    <div className="flex items-center justify-center gap-2 py-3 text-indigo-500">
                                        <Loader2 size={14} className="animate-spin" />
                                        <span className="text-[10px] font-black uppercase tracking-widest">Analyzing market data...</span>
                                    </div>
                                )}
                                <AnimatePresence>
                                    {priceCheckError && (
                                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="p-3 bg-amber-50 rounded-2xl border border-amber-100 flex items-center gap-2">
                                            <AlertCircle size={14} className="text-amber-500 flex-shrink-0" />
                                            <span className="text-[9px] font-bold text-amber-700">{priceCheckError}</span>
                                        </motion.div>
                                    )}
                                    {priceCheckResult && (priceCheckResult.price_range_kg === 'Data unavailable' || priceCheckResult.price_range_kg === 'Unavailable') && (
                                        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-start gap-2">
                                            <Info size={14} className="text-slate-500 flex-shrink-0 mt-0.5" />
                                            <div>
                                                <p className="text-[10px] font-black text-slate-700 uppercase tracking-tight">Market Data Unavailable</p>
                                                <p className="text-[9px] font-bold text-slate-500 mt-1">
                                                    {priceCheckResult.suggested_message || 'Market data and AI estimations are currently unavailable for this location. Please try again later.'}
                                                </p>
                                            </div>
                                        </motion.div>
                                    )}
                                    {priceCheckResult && priceCheckResult.price_range_kg !== 'Data unavailable' && priceCheckResult.price_range_kg !== 'Unavailable' && (
                                        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={`p-3 rounded-2xl border flex items-start gap-2 w-full ${priceCheckResult.is_higher ? 'bg-red-50 border-red-100' : 'bg-emerald-50 border-emerald-100'}`}>
                                            {priceCheckResult.is_higher ? (
                                                <div className="flex gap-2 w-full">
                                                    <AlertCircle size={14} className="text-red-500 flex-shrink-0 mt-0.5" />
                                                    <div className="flex-1">
                                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 w-full">
                                                            <p className="text-[10px] font-black text-red-800 uppercase tracking-tight">Price Above Market</p>
                                                            {priceCheckResult.accuracy && (
                                                                <span className={`text-[8px] px-1.5 py-0.5 rounded border font-bold w-fit ${
                                                                    priceCheckResult.accuracy.includes('98%') ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                                                                    priceCheckResult.accuracy.includes('70%') ? 'bg-indigo-100 text-indigo-700 border-indigo-200' :
                                                                    priceCheckResult.accuracy.includes('85%') ? 'bg-blue-100 text-blue-800 border-blue-300' :
                                                                    'bg-slate-100 text-slate-700 border-slate-200'
                                                                }`}>✓ {priceCheckResult.accuracy}</span>
                                                            )}
                                                        </div>
                                                        <p className="text-[9px] font-bold text-red-600 mt-1">
                                                            Market range: {priceCheckResult.retail_price_range_kg || priceCheckResult.price_range_kg || 'N/A'} per kg. This listing may take longer to sell.
                                                        </p>
                                                    </div>
                                                </div>
                                            ) : (
                                                <div className="flex gap-2 w-full">
                                                    <ShieldCheck size={14} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                                                    <div className="flex-1">
                                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 w-full">
                                                            <p className="text-[10px] font-black text-emerald-800 uppercase tracking-tight">Competitive Price</p>
                                                            {priceCheckResult.accuracy && (
                                                                <span className={`text-[8px] px-1.5 py-0.5 rounded border font-bold w-fit ${
                                                                    priceCheckResult.accuracy.includes('98%') ? 'bg-emerald-100 text-emerald-700 border-emerald-200' :
                                                                    priceCheckResult.accuracy.includes('70%') ? 'bg-indigo-100 text-indigo-700 border-indigo-200' :
                                                                    priceCheckResult.accuracy.includes('85%') ? 'bg-blue-100 text-blue-800 border-blue-300' :
                                                                    'bg-slate-100 text-slate-700 border-slate-200'
                                                                }`}>✓ {priceCheckResult.accuracy}</span>
                                                            )}
                                                        </div>
                                                        <p className="text-[9px] font-bold text-emerald-600 mt-1">
                                                            This price is within the current market range{priceCheckResult.retail_price_range_kg ? ` (${priceCheckResult.retail_price_range_kg}/kg)` : (priceCheckResult.price_range_kg ? ` (₹${priceCheckResult.price_range_kg}/kg)` : '')}.
                                                        </p>
                                                    </div>
                                                </div>
                                            )}
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>

                            {(platformFee > 0 || platformGst > 0 || logisticsGst > 0) && (
                                <div className="space-y-2 pt-3 pb-1">
                                    {platformFee > 0 && (
                                        <div className="flex justify-between items-center">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Platform Fee ({platformFeePercent}%)</span>
                                            <span className="text-[9px] font-black text-slate-500">+ ₹{platformFee.toFixed(2)}</span>
                                        </div>
                                    )}
                                    {platformGst > 0 && (
                                        <div className="flex justify-between items-center">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Platform GST ({platformGstPercent}%)</span>
                                            <span className="text-[9px] font-black text-slate-500">+ ₹{platformGst.toFixed(2)}</span>
                                        </div>
                                    )}
                                    {logisticsGst > 0 && effectiveDeliveryFee > 0 && (
                                        <div className="flex justify-between items-center">
                                            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Logistics GST ({logisticsGstPercent}%)</span>
                                            <span className="text-[9px] font-black text-slate-500">+ ₹{logisticsGst.toFixed(2)}</span>
                                        </div>
                                    )}
                                </div>
                            )}

                            <div className="pt-4 border-t border-slate-200 flex justify-between items-center">
                                <div className="flex flex-col">
                                    <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">Est. Total</span>
                                    <span className="text-[8px] font-bold text-slate-400 uppercase">All taxes & fees included</span>
                                </div>
                                <div className="text-right">
                                    <span className={`text-3xl font-black ${theme?.textPrimary || 'text-emerald-600'}`}>₹{grandTotal.toLocaleString(undefined, {minimumFractionDigits: 0, maximumFractionDigits: 2})}</span>
                                </div>
                            </div>

                            <div className="pt-2 flex items-center gap-2 text-[9px] font-black text-slate-400 uppercase tracking-widest justify-center">
                                <ShieldCheck size={12} className={theme?.textPrimary || 'text-emerald-500'} /> 100% Secure Transaction
                            </div>
                        </div>
                    </div>

                    {listing.quantity <= 10 && (
                        <motion.p
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="text-[10px] font-black text-amber-500 text-center uppercase tracking-widest flex items-center justify-center gap-2"
                        >
                            <Info size={12} />
                            Hurry! Only {listing.quantity} {listing.unit} remaining
                        </motion.p>
                    )}
                </div>
                )
            ) : null}
            
        </div>
    );
};

export default FixedPriceInterface;
