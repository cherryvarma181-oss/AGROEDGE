import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Sprout, Truck, CheckCircle2, Phone, Mail } from 'lucide-react';

const SellerInfo = ({ listing, getMediaUrl, theme }) => {
    const navigate = useNavigate();
    const seller = listing.seller || {};
    const fullName = [seller.first_name, seller.middle_name, seller.last_name].filter(Boolean).join(' ') || seller.username || 'Durga Prasad Galla';
    const initials = (seller.first_name || seller.username || 'D')[0].toUpperCase();
    const location = [seller.village || seller.pickup_village, seller.district || seller.pickup_district, seller.state || seller.pickup_state].filter(Boolean).join(', ') || 'Pedavemali, Vizianagaram, AP';
    const phone = seller.mobile_number || '+91 12345 67890';
    const email = seller.email || `${seller.username || 'durga.galla'}@example.com`;

    // Dynamic theme properties with fallbacks
    const textPrimary = theme?.textPrimary || 'text-[#2E760D]';
    const bgLight = theme?.bgLight || 'bg-[#E2FBEB]';
    const accentBg = theme?.accentBg || 'bg-[#EFF8E0]';
    const accentText = theme?.accentText || 'text-[#2E760D]';
    const borderLight = theme?.borderLight || 'border-[#C9E79A]';

    return (
        <div className="space-y-6 w-full">
            {/* Top Badges */}
            <div className="flex justify-end gap-3 flex-wrap">
                <div className={`flex items-center gap-1.5 px-3 py-1.5 ${accentBg} border ${borderLight} rounded-xl text-[8px] font-black ${accentText} uppercase tracking-wider shadow-sm`}>
                    <Shield size={12} strokeWidth={2.5} /> Secure Payment
                </div>
                <div className={`flex items-center gap-1.5 px-3 py-1.5 ${accentBg} border ${borderLight} rounded-xl text-[8px] font-black ${accentText} uppercase tracking-wider shadow-sm`}>
                    <Sprout size={12} strokeWidth={2.5} /> 100% Organic
                </div>
                <div className={`flex items-center gap-1.5 px-3 py-1.5 ${accentBg} border ${borderLight} rounded-xl text-[8px] font-black ${accentText} uppercase tracking-wider shadow-sm`}>
                    <Truck size={12} strokeWidth={2.5} /> Fast Delivery
                </div>
            </div>

            {/* Title */}
            <div className="flex items-center gap-2">
                <h3 className="text-lg font-serif font-black text-[#172216] tracking-tight">Farmer Information</h3>
                <CheckCircle2 size={16} className={theme?.isSeller ? 'text-blue-600' : 'text-[#2E760D]'} fill={theme?.isSeller ? '#dce6f7' : '#E2FBEB'} />
            </div>

            {/* Farmer Card */}
            <div className="bg-white border border-[#EAECE6] rounded-[2rem] shadow-sm overflow-hidden flex flex-col">
                <div className="p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#F4F6F2]">
                    {/* Left: Avatar & Identity */}
                    <div className="flex items-center gap-4">
                        <div className={`relative size-16 shrink-0 rounded-2xl ${bgLight} border ${borderLight} flex items-center justify-center ${accentText} font-serif font-black text-2xl`}>
                            {initials}
                            <div className="absolute -bottom-1 -right-1 bg-white rounded-full p-0.5 shadow-sm">
                                <CheckCircle2 size={14} className={theme?.isSeller ? 'text-blue-600' : 'text-[#2E760D]'} fill={theme?.isSeller ? '#dce6f7' : '#E2FBEB'} />
                            </div>
                        </div>
                        <div className="space-y-1">
                            <h4 className="font-serif font-black text-xl text-[#172216] leading-none tracking-tight">{fullName}</h4>
                            <p className="text-[10px] font-bold text-[#8D9686] flex items-center gap-1">
                                📍 {location}
                            </p>
                            {seller.id_verified !== false && (
                                <div className={`inline-flex items-center gap-1 px-2.5 py-0.5 ${bgLight} ${accentText} text-[8px] font-black uppercase tracking-wider rounded-md border ${borderLight}`}>
                                    <CheckCircle2 size={10} className={accentText} /> Identity Verified
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right: Metrics */}
                    <div className="flex gap-6 items-center shrink-0">
                        <div className="text-center">
                            <p className="text-xl font-serif font-black text-[#172216]">8+</p>
                            <p className="text-[8px] font-bold text-[#8D9686] uppercase tracking-widest mt-0.5">YEARS EXP.</p>
                        </div>
                        <div className="text-center border-l border-[#F4F6F2] pl-6">
                            <p className="text-xl font-serif font-black text-[#172216]">250+</p>
                            <p className="text-[8px] font-bold text-[#8D9686] uppercase tracking-widest mt-0.5">ORDERS COMPLETED</p>
                        </div>
                        <div className="text-center border-l border-[#F4F6F2] pl-6">
                            <p className={`text-xl font-serif font-black ${accentText}`}>98%</p>
                            <p className="text-[8px] font-bold text-[#8D9686] uppercase tracking-widest mt-0.5">ON TIME DELIVERY</p>
                        </div>
                    </div>
                </div>

                {/* Contact Footer Panel inside card */}
                <div className="flex flex-col md:flex-row md:items-center gap-4 p-6 bg-[#FAFBF9]">
                    <div className="flex flex-col md:flex-row gap-6">
                        <div className="flex items-center gap-3">
                            <div className={`size-8 rounded-full ${bgLight} flex items-center justify-center ${accentText} shrink-0`}>
                                <Phone size={14} />
                            </div>
                            <span className="text-xs font-black text-[#172216]">{phone}</span>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className={`size-8 rounded-full ${bgLight} flex items-center justify-center ${accentText} shrink-0`}>
                                <Mail size={14} />
                            </div>
                            <span className="text-xs font-black text-[#172216]">{email}</span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default SellerInfo;
