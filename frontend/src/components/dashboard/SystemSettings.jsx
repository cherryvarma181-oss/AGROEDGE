import React, { useState, useEffect } from 'react';
import { Settings, Shield, Clock, CreditCard, Truck, FileText, Check, AlertCircle } from 'lucide-react';
import adminService from '../../services/admin';

const SystemSettings = () => {
    const [settings, setSettings] = useState([]);
    const [isUpdating, setIsUpdating] = useState(false);
    const [localSettings, setLocalSettings] = useState({});
    const [updateStatus, setUpdateStatus] = useState({ key: null, status: null }); // {key: '...', status: 'success' | 'error'}

    const [activeTab, setActiveTab] = useState('financial');
    const [hasChanges, setHasChanges] = useState(false);

    useEffect(() => {
        const fetchSettings = async () => {
            try {
                const data = await adminService.getSettings();
                setSettings(data);

                const initialLocal = {};
                data.forEach(s => {
                    initialLocal[s.key] = s.value;
                });
                setLocalSettings(initialLocal);
                setHasChanges(false);
            } catch (err) {
                console.error("Failed to fetch settings", err);
            }
        };
        fetchSettings();
    }, []);

    const handleLocalUpdate = (key, value) => {
        setLocalSettings(prev => {
            const next = { ...prev, [key]: value };
            // Check if any value is different from original
            const changed = Object.keys(next).some(k => {
                const original = settings.find(s => s.key === k)?.value;
                return next[k] !== original;
            });
            setHasChanges(changed);
            return next;
        });
    };

    const handleSaveChanges = async () => {
        setIsUpdating(true);
        setUpdateStatus({ key: 'global', status: 'updating' });
        try {
            // Find all changed settings
            const updates = [];
            for (const key of Object.keys(localSettings)) {
                const original = settings.find(s => s.key === key)?.value;
                if (localSettings[key] !== original) {
                    updates.push(adminService.updateSetting(key, localSettings[key]));
                }
            }
            
            await Promise.all(updates);
            
            const updated = await adminService.getSettings();
            setSettings(updated);
            setHasChanges(false);
            setUpdateStatus({ key: 'global', status: 'success' });
            
            // Force a reload to ensure the entire admin dashboard immediately reflects new global parameters
            setTimeout(() => {
                window.location.reload();
            }, 1000);
        } catch (err) {
            console.error("Save failed", err);
            setUpdateStatus({ key: 'global', status: 'error' });
            setTimeout(() => setUpdateStatus({ key: null, status: null }), 3000);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleBlur = (key, originalValue) => {
        const currentLocal = localSettings[key];
        if (!key.startsWith('terms_') && (currentLocal === "" || isNaN(parseFloat(currentLocal)))) {
            handleLocalUpdate(key, originalValue);
        }
    };

    const SettingSection = ({ title, description, icon: Icon, children }) => (
        <div className="glass-card rounded-[2.5rem] bg-white border border-slate-100 shadow-xl shadow-stone-900/5 relative overflow-hidden mb-8">
            <div className="p-8 md:p-10 border-b border-slate-50 flex items-start gap-5">
                <div className="p-4 bg-slate-50 rounded-2xl">
                    <Icon size={24} className="text-slate-600" />
                </div>
                <div>
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight">{title}</h3>
                    <p className="text-sm text-slate-500 font-medium mt-1">{description}</p>
                </div>
            </div>
            <div className="p-8 md:p-10 space-y-10">
                {children}
            </div>
        </div>
    );

    const NumericSetting = ({ 
        settingKey, 
        label, 
        description, 
        min, 
        max, 
        step, 
        suffix, 
        presetValues, 
        presetFormatter,
        colorTheme = 'primary'
    }) => {
        const originalSetting = settings.find(s => s.key === settingKey)?.value || '0';
        const isSaving = updateStatus.key === settingKey && updateStatus.status === 'updating';
        const isSuccess = updateStatus.key === settingKey && updateStatus.status === 'success';

        const colorClasses = {
            primary: 'text-primary bg-primary/5 border-primary/20 focus:ring-primary',
            blue: 'text-blue-600 bg-blue-50 border-blue-200 focus:ring-blue-500',
            orange: 'text-orange-600 bg-orange-50 border-orange-200 focus:ring-orange-500',
            emerald: 'text-emerald-600 bg-emerald-50 border-emerald-200 focus:ring-emerald-500',
            purple: 'text-purple-600 bg-purple-50 border-purple-200 focus:ring-purple-500',
            amber: 'text-amber-600 bg-amber-50 border-amber-200 focus:ring-amber-500',
            indigo: 'text-indigo-600 bg-indigo-50 border-indigo-200 focus:ring-indigo-500',
            rose: 'text-rose-600 bg-rose-50 border-rose-200 focus:ring-rose-500',
        };

        const activeColorTheme = parseFloat(localSettings[settingKey]) < 0 ? 'blue' : colorTheme;

        return (
            <div className="flex flex-col lg:flex-row gap-6 items-start lg:items-center justify-between group">
                <div className="flex-1">
                    <div className="flex items-center gap-3">
                        <label className="text-sm font-bold text-slate-800">{label}</label>
                        {isSaving && <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">Saving...</span>}
                        {isSuccess && <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 uppercase tracking-widest"><Check size={12}/> Saved</span>}
                    </div>
                    <p className="text-xs text-slate-500 font-medium mt-1 leading-relaxed max-w-lg">{description}</p>
                </div>
                
                <div className="flex flex-col sm:flex-row items-center gap-4 w-full lg:w-auto">
                    {presetValues && (
                        <div className="flex bg-slate-50 p-1 rounded-xl w-full sm:w-auto">
                            {presetValues.map(val => (
                                <button
                                    key={val}
                                    onClick={() => handleLocalUpdate(settingKey, val.toString())}
                                    disabled={isUpdating}
                                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${localSettings[settingKey] === val.toString()
                                        ? `bg-white text-slate-900 shadow-sm border border-slate-200`
                                        : 'text-slate-400 hover:text-slate-600 hover:bg-slate-100/50'
                                    }`}
                                >
                                    {presetFormatter ? presetFormatter(val) : `${val}${suffix}`}
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="relative flex items-center">
                        <input
                            type="number"
                            step={step}
                            min={min}
                            max={max}
                            value={localSettings[settingKey] ?? ''}
                            onChange={(e) => handleLocalUpdate(settingKey, e.target.value)}
                            onBlur={() => handleBlur(settingKey, originalSetting)}
                            disabled={isUpdating}
                            className={`w-28 text-center text-sm font-black px-4 py-2.5 rounded-xl border focus:outline-none focus:ring-2 ${colorClasses[activeColorTheme]} transition-colors`}
                        />
                        <span className={`absolute right-4 text-xs font-black text-slate-400`}>{suffix}</span>
                    </div>
                </div>
            </div>
        );
    };

    const tabs = [
        { id: 'financial', label: 'Financial', icon: CreditCard },
        { id: 'taxes', label: 'Taxes', icon: FileText },
        { id: 'timeouts', label: 'Timeouts', icon: Clock },
        { id: 'disputes', label: 'Disputes & SLAs', icon: AlertCircle },
        { id: 'logistics', label: 'Logistics', icon: Truck },
        { id: 'compliance', label: 'Compliance', icon: Shield },
    ];

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Header with Save Button */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-6">
                <div>
                    <div className="flex items-center gap-2 text-[10px] font-bold text-primary tracking-[0.3em] mb-3">
                        <span className="size-2 bg-primary rounded-full animate-pulse" />
                        System Administration
                    </div>
                    <h2 className="text-3xl md:text-4xl font-bold text-slate-900 tracking-tight font-sans">Global Settings</h2>
                    <p className="text-slate-500 font-medium mt-2 max-w-2xl">Configure platform-wide financial parameters, operational timeouts, and legal compliance.</p>
                </div>
                <div className="flex items-center gap-4">
                    {updateStatus.status === 'success' && (
                        <span className="flex items-center gap-1 text-sm font-bold text-emerald-500 animate-in fade-in slide-in-from-right-4"><Check size={16}/> Saved Successfully</span>
                    )}
                    {updateStatus.status === 'error' && (
                        <span className="flex items-center gap-1 text-sm font-bold text-red-500 animate-in fade-in slide-in-from-right-4"><AlertCircle size={16}/> Save Failed</span>
                    )}
                    <button 
                        onClick={handleSaveChanges}
                        disabled={!hasChanges || isUpdating}
                        className={`px-8 py-3.5 rounded-2xl text-sm font-bold transition-all flex items-center gap-2 ${hasChanges ? 'bg-primary text-white shadow-xl shadow-primary/20 hover:scale-[1.02] active:scale-95' : 'bg-slate-100 text-slate-400 cursor-not-allowed'}`}
                    >
                        {isUpdating ? 'Saving Changes...' : 'Save Changes'}
                    </button>
                </div>
            </div>

            {/* Tabs */}
            <div className="flex overflow-x-auto custom-scrollbar border-b border-slate-200">
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex items-center gap-2 px-6 py-4 text-sm font-bold transition-all whitespace-nowrap border-b-2 ${activeTab === tab.id ? 'border-primary text-primary' : 'border-transparent text-slate-400 hover:text-slate-600 hover:bg-slate-50/50'}`}
                    >
                        <tab.icon size={16} />
                        {tab.label}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 gap-8 mt-8">
                {activeTab === 'financial' && (
                <SettingSection 
                    title="Financial Parameters" 
                    description="Configure the platform's core revenue generation percentages and margins."
                    icon={CreditCard}
                >
                    <NumericSetting
                        settingKey="auction_participation_fee_percent"
                        label="Buyer Participation Fee"
                        description="Fee charged to buyers to participate in auctions. Negative fees represent platform-funded rewards."
                        min="-50" max="50" step="0.1" suffix="%"
                        presetValues={[-5, 0, 1.0, 2.0]}
                        presetFormatter={(val) => val < 0 ? `Reward ${Math.abs(val)}%` : `${val}%`}
                        colorTheme="primary"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="commission_fee_percent"
                        label="Seller Commission Fee"
                        description="Global commission rate taken from successful sales. Negative values represent platform incentives given to sellers."
                        min="-50" max="50" step="0.1" suffix="%"
                        presetValues={[-2, 2.0, 5.0, 10.0]}
                        presetFormatter={(val) => val < 0 ? `Incentive ${Math.abs(val)}%` : `${val}%`}
                        colorTheme="emerald"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="promotion_margin_percent"
                        label="Promotion Margin Fee"
                        description="Platform margin taken from the seller's discount when they activate 'Boost Visibility'."
                        min="0" max="100" step="0.1" suffix="%"
                        presetValues={[0, 2.0, 4.0, 8.0]}
                        presetFormatter={(val) => val === 0 ? 'Free' : `${val}%`}
                        colorTheme="primary"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="platform_margin_limit_percent"
                        label="Platform Margin Limit"
                        description="Maximum allowed platform margin (Seller Discount - Buyer Discount). This protects pricing fairness."
                        min="0" max="50" step="0.1" suffix="%"
                        presetValues={[5.0, 10.0, 15.0, 20.0]}
                        colorTheme="rose"
                    />
                </SettingSection>
                )}

                {activeTab === 'taxes' && (
                <SettingSection 
                    title="Taxes & Duties" 
                    description="Configure GST and other regulatory tax rates applied across different platform services."
                    icon={FileText}
                >
                    <NumericSetting
                        settingKey="platform_gst_percent"
                        label="Platform Service Tax (GST)"
                        description="GST rate applied to the Vaman Platform Service Fee."
                        min="0" max="100" step="0.1" suffix="%"
                        presetValues={[0, 5.0, 12.0, 18.0]}
                        colorTheme="rose"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="logistics_gst_percent"
                        label="Logistics Service Tax (GST)"
                        description="GST rate applied to Logistics & Delivery Fees."
                        min="0" max="100" step="0.1" suffix="%"
                        presetValues={[0, 5.0, 12.0, 18.0]}
                        colorTheme="indigo"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="product_gst_percent"
                        label="Agricultural Product Tax (GST)"
                        description="Standard GST rate applied to the actual agricultural products sold."
                        min="0" max="100" step="0.1" suffix="%"
                        presetValues={[0, 5.0, 12.0, 18.0]}
                        colorTheme="emerald"
                    />
                </SettingSection>
                )}

                {activeTab === 'timeouts' && (
                <SettingSection 
                    title="Operational Timeouts" 
                    description="Define the duration limits for critical user actions across the platform."
                    icon={Clock}
                >
                    <NumericSetting
                        settingKey="payment_timeout_minutes"
                        label="Payment Timeout"
                        description="Time limit for buyers to pay after a seller accepts their bid."
                        min="1" max="1440" step="1" suffix="min"
                        presetValues={[15, 30, 60, 1440]}
                        presetFormatter={(val) => val >= 60 ? (val === 1440 ? '24h' : `${val/60}h`) : `${val}m`}
                        colorTheme="purple"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="winner_confirmation_timeout_minutes"
                        label="Winner Confirmation Timeout"
                        description="Time limit for auction winners to confirm their bid before it passes to the next rank."
                        min="1" max="60" step="1" suffix="min"
                        presetValues={[2, 5, 10, 15]}
                        colorTheme="blue"
                    />
                </SettingSection>
                )}

                {activeTab === 'disputes' && (
                <SettingSection 
                    title="Disputes & SLAs" 
                    description="Configure the time limits for raising disputes and the resolution Service Level Agreements (SLAs)."
                    icon={AlertCircle}
                >
                    <NumericSetting
                        settingKey="auto_confirm_delivery_hours"
                        label="Dispute Raising Window (Auto-Confirm)"
                        description="Time in hours after DELIVERY during which a buyer can raise a dispute. If no dispute is raised, the order is auto-confirmed."
                        min="1" max="168" step="1" suffix="hrs"
                        presetValues={[24, 48, 72]}
                        presetFormatter={(val) => `${val}h`}
                        colorTheme="amber"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="standard_dispute_window_hours"
                        label="Standard Resolution SLA"
                        description="Maximum time allowed for support to resolve standard disputes."
                        min="1" max="168" step="1" suffix="hrs"
                        presetValues={[12, 24, 48]}
                        presetFormatter={(val) => `${val}h`}
                        colorTheme="blue"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="premium_dispute_window_hours"
                        label="Premium Resolution SLA"
                        description="Accelerated maximum time allowed for support to resolve premium disputes."
                        min="1" max="168" step="1" suffix="hrs"
                        presetValues={[6, 12, 24]}
                        presetFormatter={(val) => `${val}h`}
                        colorTheme="indigo"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="premium_dispute_trust_score_threshold"
                        label="Premium SLA Trust Score Required"
                        description="Minimum Trust Score a user must have to qualify for the Premium Resolution SLA."
                        min="0" max="100" step="1" suffix=""
                        presetValues={[70, 80, 90]}
                        colorTheme="emerald"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="premium_dispute_order_value_threshold"
                        label="Premium SLA Order Value Required"
                        description="Minimum order value in ₹ required to automatically trigger the Premium Resolution SLA."
                        min="1000" max="1000000" step="1000" suffix="₹"
                        presetValues={[10000, 20000, 50000]}
                        presetFormatter={(val) => `${val/1000}k`}
                        colorTheme="primary"
                    />
                </SettingSection>
                )}

                {activeTab === 'logistics' && (
                <SettingSection 
                    title="Logistics Configuration" 
                    description="Parameters controlling the intelligent assignment and tracking of transporters."
                    icon={Truck}
                >
                    <NumericSetting
                        settingKey="logistics_auto_assign_timeout_minutes"
                        label="Auto-Assign Window"
                        description="Time allowed for a targeted transporter to accept a priority job assignment."
                        min="0.1" max="60" step="0.1" suffix="min"
                        presetValues={[0.5, 1, 2, 5]}
                        colorTheme="blue"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="logistics_broadcast_timeout_minutes"
                        label="Broadcast Duration"
                        description="How long a job is broadcasted to all nearby transporters before opening for general bidding."
                        min="1" max="120" step="1" suffix="min"
                        presetValues={[1, 5, 15, 30]}
                        colorTheme="indigo"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="logistics_veteran_bonus"
                        label="Veteran Bonus Time"
                        description="Extra head-start time given to top-tier transporters."
                        min="0" max="60" step="1" suffix="sec"
                        presetValues={[0, 5, 10, 20]}
                        presetFormatter={(val) => `${val}s`}
                        colorTheme="emerald"
                    />
                    <div className="h-px bg-slate-50" />
                    <NumericSetting
                        settingKey="logistics_movement_check_minutes"
                        label="Movement Threshold"
                        description="Time allowed for a transporter to start moving after acceptance before auto-reassignment."
                        min="1" max="120" step="1" suffix="min"
                        presetValues={[5, 10, 15, 30]}
                        colorTheme="orange"
                    />
                </SettingSection>
                )}

                {activeTab === 'compliance' && (
                <SettingSection 
                    title="Legal & Compliance" 
                    description="Manage Terms and Conditions that must be accepted during registration for each user role."
                    icon={Shield}
                >
                    {['farmer', 'buyer', 'seller', 'transporter'].map((role, idx) => (
                        <div key={role}>
                            <div className="flex flex-col gap-3">
                                <div className="flex items-center justify-between">
                                    <label className="text-sm font-bold text-slate-800 capitalize">{role} Terms & Conditions</label>
                                    <div className="flex items-center gap-3">
                                        {updateStatus.key === `terms_${role}` && updateStatus.status === 'updating' && <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">Saving...</span>}
                                        {updateStatus.key === `terms_${role}` && updateStatus.status === 'success' && <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 uppercase tracking-widest"><Check size={12}/> Saved</span>}
                                    </div>
                                </div>
                                <textarea
                                    rows="6"
                                    value={localSettings[`terms_${role}`] ?? ''}
                                    onChange={(e) => handleLocalUpdate(`terms_${role}`, e.target.value)}
                                    onBlur={() => handleBlur(`terms_${role}`, settings.find(s => s.key === `terms_${role}`)?.value || '')}
                                    disabled={isUpdating}
                                    placeholder={`Enter terms and conditions for ${role}s...`}
                                    className="w-full text-sm font-medium p-4 rounded-2xl border border-slate-200 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 text-slate-700 bg-slate-50 transition-all resize-y custom-scrollbar"
                                />
                            </div>
                            {idx < 3 && <div className="h-px bg-slate-50 my-8" />}
                        </div>
                    ))}
                </SettingSection>
                )}
            </div>
        </div>
    );
};

export default SystemSettings;
