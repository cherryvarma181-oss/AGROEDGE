import React from 'react';
import { User as UserIcon, Info, Clock, Truck, Package, Navigation, MapPin, CheckCircle2, ShieldCheck, ToggleRight, ToggleLeft } from 'lucide-react';
import TransporterProfileForm from '../forms/TransporterProfileForm';

const ProfileField = ({ label, value, icon: Icon, mono = false }) => (
    <div className="flex items-center justify-between p-6 bg-slate-50 rounded-[12px] border border-slate-200 group hover:border-[#E05C1A]/40 hover:bg-white transition-all duration-300">
        <div className="flex items-center gap-4">
            <Icon size={16} className="text-slate-400 group-hover:text-[#E05C1A] transition-colors" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{label}</span>
        </div>
        <span className={`text-xs font-black text-slate-800 tracking-tighter uppercase ${mono ? 'font-mono' : ''}`}>{value}</span>
    </div>
);

const ProfileDetails = ({ profile, isEditingProfile, setIsEditingProfile, fetchData }) => {
    if (isEditingProfile) {
        return (
            <div className="py-10">
                <div className="flex items-center gap-6 mb-12">
                    <button 
                        onClick={() => setIsEditingProfile(false)}
                        className="size-12 rounded-[12px] bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-700 hover:bg-[#E05C1A] hover:text-white hover:border-[#E05C1A] transition-all group"
                    >
                        <ToggleLeft size={20} className="group-hover:-translate-x-1 transition-transform" />
                    </button>
                    <h3 className="text-xl font-serif font-black text-slate-900 uppercase tracking-tight">Update Profile Info</h3>
                </div>
                <TransporterProfileForm 
                    initialData={profile} 
                    onComplete={() => {
                        setIsEditingProfile(false);
                        fetchData();
                    }} 
                />
            </div>
        );
    }

    return (
        <div className="bg-white rounded-[12px] border border-slate-200 overflow-hidden shadow-sm hover:shadow-md transition-all duration-300">
            <div className="bg-white border-b border-slate-200 p-12 text-slate-800">
                <div className="flex flex-col md:flex-row items-center justify-between gap-8">
                    <div className="flex items-center gap-8">
                        {profile.face_photo_url ? (
                            <div className="relative">
                                <img 
                                    src={profile.face_photo_url} 
                                    alt="Profile" 
                                    className="size-24 rounded-[12px] object-cover border-4 border-slate-100 shadow-sm"
                                />
                                {profile.is_verified && (
                                    <div className="absolute -bottom-2 -right-2 bg-[#E05C1A] text-white p-1.5 rounded-full border-4 border-white">
                                        <CheckCircle2 size={16} />
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="size-24 rounded-[12px] bg-[#FFF1EE] flex items-center justify-center text-[#E05C1A] border border-orange-100 shadow-sm relative">
                                <Truck size={48} />
                                {profile.is_verified && (
                                    <div className="absolute -bottom-2 -right-2 bg-[#E05C1A] text-white p-1.5 rounded-full border-4 border-white">
                                        <CheckCircle2 size={16} />
                                    </div>
                                )}
                            </div>
                        )}
                        <div className="text-left">
                            <h2 className="text-4xl font-serif font-black tracking-tight mb-2 uppercase text-slate-900">{profile.business_name}</h2>
                            <div className="flex flex-wrap items-center gap-4">
                                <span className="px-4 py-1.5 bg-[#E05C1A] text-white rounded-full text-[10px] font-black uppercase tracking-widest">{profile.business_type}</span>
                                <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${profile.is_available ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-slate-50 border-slate-200 text-slate-400'}`}>
                                    {profile.is_available ? 'Online' : 'Offline'}
                                </span>
                                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Partner ID #{profile.id}</span>
                            </div>
                        </div>
                    </div>
                    <button 
                        onClick={() => setIsEditingProfile(true)}
                        className="px-8 py-4 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-[12px] text-[10px] font-black uppercase tracking-widest transition-all shadow-sm flex items-center gap-3"
                    >
                        Edit Profile <ShieldCheck size={16} />
                    </button>
                </div>
            </div>
            <div className="p-12">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12">
                    {/* Personal & Business Column */}
                    <div className="space-y-10">
                        <div className="text-left">
                            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6">Personal & Business</h3>
                            <div className="space-y-4">
                                <ProfileField label="Full Name" value={`${profile.first_name || ''} ${profile.middle_name || ''} ${profile.last_name || ''}`.replace(/\s+/g, ' ').trim() || 'N/A'} icon={UserIcon} />
                                <ProfileField label="Firm Name" value={profile.business_name} icon={Info} mono />
                                <ProfileField label="Structure" value={profile.business_type} icon={Truck} />
                            </div>
                        </div>
                    </div>

                    {/* Operational Column */}
                    <div className="space-y-10">
                        <div className="text-left">
                            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6">Operations</h3>
                            <div className="space-y-4">
                                <ProfileField label="Unit Number" value={profile.vehicle_number} icon={Truck} mono />
                                <ProfileField label="Payload Cap" value={`${profile.capacity_kg} KG`} icon={Package} mono />
                                <ProfileField label="Service Radius" value={`${profile.service_radius_km} KM`} icon={Navigation} mono />
                                <ProfileField 
                                    label="Base GPS" 
                                    value={profile.current_location_lat ? `${profile.current_location_lat.toFixed(4)}, ${profile.current_location_lng.toFixed(4)}` : 'NOT SET'} 
                                    icon={MapPin} 
                                    mono 
                                />
                            </div>
                        </div>
                    </div>

                    {/* Compliance Column */}
                    <div className="space-y-10">
                        <div className="text-left">
                            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] mb-6">Fleet Compliance</h3>
                            <div className="space-y-4">
                                {[
                                    { label: 'Driving License', field: 'license_front_url' },
                                    { label: 'Vehicle RC', field: 'rc_book_url' },
                                    { label: 'Insurance', field: 'vehicle_insurance_url' },
                                    { label: 'Selfie', field: 'face_photo_url' },
                                ].map((doc) => (
                                    <div key={doc.label} className="flex items-center justify-between p-6 bg-white rounded-[12px] border border-slate-200 group hover:border-[#E05C1A]/40 transition-all duration-300">
                                        <div className="flex items-center gap-4">
                                            <div className={`size-2 rounded-full ${!profile[doc.field] ? 'bg-slate-300' : 'bg-emerald-500 animate-pulse'}`} />
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{doc.label}</span>
                                        </div>
                                        <span className={`text-[10px] font-black uppercase tracking-widest ${!profile[doc.field] ? 'text-slate-500' : 'text-emerald-600'}`}>
                                            {profile[doc.field] ? 'UPLOADED' : 'MISSING'}
                                        </span>
                                    </div>
                                ))}

                                {/* KYC Status Badge */}
                                <div className="mt-8 pt-8 border-t border-slate-200">
                                    <div className="flex items-center justify-between p-6 bg-slate-50 rounded-[12px] border border-slate-200">
                                        <div className="flex items-center gap-4">
                                            <ShieldCheck size={16} className="text-[#E05C1A]" />
                                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Verification Status</span>
                                        </div>
                                        <span className={`px-4 py-1 rounded-full text-[9px] font-black uppercase tracking-widest ${
                                            profile.kyc_status === 'APPROVED' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                            profile.kyc_status === 'REJECTED' ? 'bg-rose-50 text-rose-700 border border-rose-200' :
                                            'bg-amber-50 text-amber-700 border border-amber-200'
                                        }`}>
                                            {profile.kyc_status}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ProfileDetails;
