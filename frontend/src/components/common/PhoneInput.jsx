import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const countryCodes = [
    { code: '+91', name: 'India', flag: '🇮🇳' },
    { code: '+1', name: 'United States', flag: '🇺🇸' },
    { code: '+44', name: 'United Kingdom', flag: '🇬🇧' },
    { code: '+1', name: 'Canada', flag: '🇨🇦' },
    { code: '+61', name: 'Australia', flag: '🇦🇺' },
    { code: '+49', name: 'Germany', flag: '🇩🇪' },
    { code: '+33', name: 'France', flag: '🇫🇷' },
    { code: '+81', name: 'Japan', flag: '🇯🇵' },
    { code: '+86', name: 'China', flag: '🇨🇳' },
    { code: '+971', name: 'United Arab Emirates', flag: '🇦🇪' },
    { code: '+966', name: 'Saudi Arabia', flag: '🇸🇦' },
    { code: '+65', name: 'Singapore', flag: '🇸🇬' },
    { code: '+7', name: 'Russia', flag: '🇷🇺' },
    { code: '+55', name: 'Brazil', flag: '🇧🇷' },
    { code: '+27', name: 'South Africa', flag: '🇿🇦' },
    { code: '+82', name: 'South Korea', flag: '🇰🇷' },
    { code: '+39', name: 'Italy', flag: '🇮🇹' },
    { code: '+34', name: 'Spain', flag: '🇪🇸' },
    { code: '+52', name: 'Mexico', flag: '🇲🇽' },
    { code: '+62', name: 'Indonesia', flag: '🇮🇩' },
    { code: '+90', name: 'Turkey', flag: '🇹🇷' },
    { code: '+234', name: 'Nigeria', flag: '🇳🇬' },
    { code: '+92', name: 'Pakistan', flag: '🇵🇰' },
    { code: '+880', name: 'Bangladesh', flag: '🇧🇩' },
    { code: '+60', name: 'Malaysia', flag: '🇲🇾' },
    { code: '+66', name: 'Thailand', flag: '🇹🇭' },
    { code: '+84', name: 'Vietnam', flag: '🇻🇳' },
    { code: '+63', name: 'Philippines', flag: '🇵🇭' },
    { code: '+20', name: 'Egypt', flag: '🇪🇬' },
    { code: '+98', name: 'Iran', flag: '🇮🇷' },
    { code: '+964', name: 'Iraq', flag: '🇮🇶' },
    { code: '+93', name: 'Afghanistan', flag: '🇦🇫' },
    { code: '+213', name: 'Algeria', flag: '🇩🇿' },
    { code: '+54', name: 'Argentina', flag: '🇦🇷' },
    { code: '+43', name: 'Austria', flag: '🇦🇹' },
    { code: '+32', name: 'Belgium', flag: '🇧🇪' },
    { code: '+56', name: 'Chile', flag: '🇨🇱' },
    { code: '+57', name: 'Colombia', flag: '🇨🇴' },
    { code: '+420', name: 'Czech Republic', flag: '🇨🇿' },
    { code: '+45', name: 'Denmark', flag: '🇩🇰' },
    { code: '+358', name: 'Finland', flag: '🇫🇮' },
    { code: '+30', name: 'Greece', flag: '🇬🇷' },
    { code: '+852', name: 'Hong Kong', flag: '🇭🇰' },
    { code: '+36', name: 'Hungary', flag: '🇭🇺' },
    { code: '+353', name: 'Ireland', flag: '🇮🇪' },
    { code: '+972', name: 'Israel', flag: '🇮🇱' },
    { code: '+965', name: 'Kuwait', flag: '🇰🇼' },
    { code: '+31', name: 'Netherlands', flag: '🇳🇱' },
    { code: '+64', name: 'New Zealand', flag: '🇳🇿' },
    { code: '+47', name: 'Norway', flag: '🇳🇴' },
    { code: '+968', name: 'Oman', flag: '🇴🇲' },
    { code: '+51', name: 'Peru', flag: '🇵🇪' },
    { code: '+48', name: 'Poland', flag: '🇵🇱' },
    { code: '+351', name: 'Portugal', flag: '🇵🇹' },
    { code: '+974', name: 'Qatar', flag: '🇶🇦' },
    { code: '+40', name: 'Romania', flag: '🇷🇴' },
    { code: '+41', name: 'Switzerland', flag: '🇨🇭' },
    { code: '+46', name: 'Sweden', flag: '🇸🇪' },
    { code: '+886', name: 'Taiwan', flag: '🇹🇼' },
    { code: '+380', name: 'Ukraine', flag: '🇺🇦' },
    { code: '+58', name: 'Venezuela', flag: '🇻🇪' },
    { code: '+212', name: 'Morocco', flag: '🇲🇦' },
    { code: '+216', name: 'Tunisia', flag: '🇹🇳' },
    { code: '+218', name: 'Libya', flag: '🇱🇾' },
    { code: '+961', name: 'Lebanon', flag: '🇱🇧' },
    { code: '+962', name: 'Jordan', flag: '🇯🇴' },
    { code: '+963', name: 'Syria', flag: '🇸🇾' },
    { code: '+967', name: 'Yemen', flag: '🇾🇪' },
    { code: '+973', name: 'Bahrain', flag: '🇧🇭' },
    { code: '+94', name: 'Sri Lanka', flag: '🇱🇰' },
    { code: '+977', name: 'Nepal', flag: '🇳🇵' },
    { code: '+975', name: 'Bhutan', flag: '🇧🇹' },
    { code: '+95', name: 'Myanmar', flag: '🇲🇲' },
    { code: '+855', name: 'Cambodia', flag: '🇰🇭' },
    { code: '+856', name: 'Laos', flag: '🇱🇦' },
    { code: '+994', name: 'Azerbaijan', flag: '🇦🇿' },
    { code: '+995', name: 'Georgia', flag: '🇬🇪' },
    { code: '+374', name: 'Armenia', flag: '🇦🇲' },
    { code: '+998', name: 'Uzbekistan', flag: '🇺🇿' },
    { code: '+992', name: 'Tajikistan', flag: '🇹🇯' },
    { code: '+993', name: 'Turkmenistan', flag: '🇹🇲' },
    { code: '+996', name: 'Kyrgyzstan', flag: '🇰🇬' },
    { code: '+355', name: 'Albania', flag: '🇦🇱' },
    { code: '+376', name: 'Andorra', flag: '🇦🇩' },
    { code: '+375', name: 'Belarus', flag: '🇧🇾' },
    { code: '+387', name: 'Bosnia and Herzegovina', flag: '🇧🇦' },
    { code: '+359', name: 'Bulgaria', flag: '🇧🇬' },
    { code: '+385', name: 'Croatia', flag: '🇭🇷' },
    { code: '+357', name: 'Cyprus', flag: '🇨🇾' },
    { code: '+372', name: 'Estonia', flag: '🇪🇪' },
    { code: '+354', name: 'Iceland', flag: '🇮🇸' },
    { code: '+371', name: 'Latvia', flag: '🇱🇻' },
    { code: '+370', name: 'Lithuania', flag: '🇱🇹' },
    { code: '+352', name: 'Luxembourg', flag: '🇱🇺' },
    { code: '+389', name: 'North Macedonia', flag: '🇲🇰' },
    { code: '+356', name: 'Malta', flag: '🇲🇹' },
    { code: '+373', name: 'Moldova', flag: '🇲🇩' },
    { code: '+377', name: 'Monaco', flag: '🇲🇨' },
    { code: '+382', name: 'Montenegro', flag: '🇲🇪' },
    { code: '+381', name: 'Serbia', flag: '🇷🇸' },
    { code: '+421', name: 'Slovakia', flag: '🇸🇰' },
    { code: '+386', name: 'Slovenia', flag: '🇸🇮' }
];

const PhoneInput = ({ value, onChange, onValidityChange, disabled, placeholder = 'Phone Number', className = '', glass = false }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [search, setSearch] = useState('');
    const [selectedCountry, setSelectedCountry] = useState(countryCodes[0]);
    const dropdownRef = useRef(null);

    // Parse initial value if it starts with a known country code
    useEffect(() => {
        if (value && typeof value === 'string') {
            const found = countryCodes.find(c => value.startsWith(c.code));
            if (found) {
                setSelectedCountry(found);
            }
            if (onValidityChange) {
                // Relaxed validation for testing environments
                onValidityChange(value.length >= 8);
            }
        }
    }, []);

    // Helper to get number without country code
    const getLocalNumber = (fullNumber) => {
        if (!fullNumber) return '';
        if (fullNumber.startsWith(selectedCountry.code)) {
            return fullNumber.slice(selectedCountry.code.length).trim();
        }
        return fullNumber;
    };

    const handleNumberChange = (e) => {
        const num = e.target.value.replace(/\D/g, ''); // Allow only digits
        const fullNumber = `${selectedCountry.code}${num}`;
        onChange(fullNumber);
        if (onValidityChange) {
            onValidityChange(num.length >= 5);
        }
    };

    const handleCountrySelect = (country) => {
        const localNum = getLocalNumber(value);
        const fullNumber = `${country.code}${localNum}`;
        setSelectedCountry(country);
        onChange(fullNumber);
        if (onValidityChange) {
            onValidityChange(localNum.length >= 5);
        }
        setIsOpen(false);
        setSearch('');
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const filteredCountries = countryCodes.filter(c => 
        c.name.toLowerCase().includes(search.toLowerCase()) || 
        c.code.includes(search)
    );

    const btnClasses = glass
        ? "h-14 px-2.5 sm:px-4 rounded-2xl bg-white/5 border border-white/10 text-white flex items-center gap-1.5 sm:gap-2 hover:bg-white/10 hover:border-white/20 transition-all min-w-[85px] sm:min-w-[100px] justify-between group shrink-0"
        : "h-14 px-2.5 sm:px-4 rounded-2xl bg-white border-2 border-slate-100 flex items-center gap-1.5 sm:gap-2 hover:border-primary/50 transition-all min-w-[85px] sm:min-w-[100px] justify-between group shrink-0";

    const spanTextClasses = glass ? "font-bold text-white/90 text-sm sm:text-base" : "font-bold text-slate-700 text-sm sm:text-base";

    const inputClasses = glass
        ? `flex-1 h-14 pl-3.5 sm:pl-5 ${disabled ? 'pr-16' : 'pr-3.5 sm:pr-5'} rounded-2xl bg-white/5 border border-white/10 text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:bg-white/10 transition-all duration-300 outline-none min-w-0`
        : `input-field flex-1 ${disabled ? 'pr-16' : ''} min-w-0`;

    const dropdownClasses = glass
        ? "absolute top-full left-0 mt-2 w-64 bg-slate-900 border border-white/10 rounded-3xl shadow-2xl z-50 overflow-hidden text-white backdrop-blur-2xl"
        : "absolute top-full left-0 mt-2 w-64 bg-white rounded-3xl border border-slate-100 shadow-2xl z-50 overflow-hidden";

    const dropdownSearchContainerClasses = glass
        ? "p-3 border-b border-white/5 bg-slate-900"
        : "p-3 border-b border-slate-50";

    const dropdownSearchInputClasses = glass
        ? "w-full pl-9 pr-4 py-2 bg-white/5 rounded-xl text-xs font-medium outline-none border border-transparent focus:border-white/10 text-white"
        : "w-full pl-9 pr-4 py-2 bg-slate-50 rounded-xl text-xs font-medium outline-none border border-transparent focus:border-primary/20";

    return (
        <div className={`relative flex items-stretch gap-1.5 sm:gap-2 w-full ${className}`}>
            <div className="relative" ref={dropdownRef}>
                <button
                    type="button"
                    onClick={() => !disabled && setIsOpen(!isOpen)}
                    disabled={disabled}
                    className={btnClasses}
                >
                    <span className="text-lg">{selectedCountry.flag}</span>
                    <span className={spanTextClasses}>{selectedCountry.code}</span>
                    <ChevronDown size={16} className={`text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>

                <AnimatePresence>
                    {isOpen && (
                        <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            className={dropdownClasses}
                        >
                            <div className={dropdownSearchContainerClasses}>
                                <div className="relative">
                                    <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Search country..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        className={dropdownSearchInputClasses}
                                        autoFocus
                                    />
                                </div>
                            </div>
                            <div className="max-h-60 overflow-y-auto custom-scrollbar p-2">
                                {filteredCountries.map((c) => {
                                    const isSelected = selectedCountry.code === c.code;
                                    const itemClasses = glass
                                        ? `w-full flex items-center gap-3 p-3 rounded-xl transition-colors ${
                                            isSelected ? 'bg-white/10 text-white' : 'hover:bg-white/5 text-slate-200'
                                        }`
                                        : `w-full flex items-center gap-3 p-3 rounded-xl transition-colors ${
                                            isSelected ? 'bg-primary/10 text-primary' : 'hover:bg-slate-50'
                                        }`;
                                    const itemNameClasses = glass
                                        ? "flex-1 text-left font-bold text-xs text-white"
                                        : "flex-1 text-left font-bold text-xs text-slate-700";

                                    return (
                                        <button
                                            key={c.code}
                                            type="button"
                                            onClick={() => handleCountrySelect(c)}
                                            className={itemClasses}
                                        >
                                            <span className="text-xl">{c.flag}</span>
                                            <span className={itemNameClasses}>{c.name}</span>
                                            <span className="text-xs font-black text-slate-400">{c.code}</span>
                                        </button>
                                    );
                                })}
                                {filteredCountries.length === 0 && (
                                    <div className="p-4 text-center text-slate-400 text-xs font-bold uppercase tracking-widest">
                                        No country found
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>

            <input
                type="tel"
                placeholder={placeholder}
                value={getLocalNumber(value)}
                onChange={handleNumberChange}
                disabled={disabled}
                required
                className={inputClasses}
            />
        </div>
    );
};

export default PhoneInput;
