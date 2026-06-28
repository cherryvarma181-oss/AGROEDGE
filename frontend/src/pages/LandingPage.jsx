import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Sprout, ChevronRight, BarChart3, ShieldCheck, Map, Menu, X, Landmark, Globe,
    TrendingUp, Gavel, Hammer, Truck, Brain, CreditCard, UserCheck, Activity, Scale,
    Compass, CheckCircle2, ChevronDown, Sparkles, AlertTriangle, Home, ShoppingBag,
    Users, Award, HelpCircle, Phone, ShieldAlert, ArrowRight, Heart, MapPin, Wallet
} from 'lucide-react';
import { motion, AnimatePresence, useScroll, useTransform } from 'framer-motion';

import SEO from '../components/common/SEO';
import { useAuth } from '../context/AuthContext';
import riceFieldBg from '../assets/rice-field.jpg';

const LandingPage = () => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [locationData, setLocationData] = useState({
        cropName: 'WHEAT',
        locationStr: '',
        city: 'LOCAL',
        price: '2,610',
        trend: '+5.0%',
        action: 'HOLD',
        isLoading: true
    });

    const [mandiData, setMandiData] = useState({
        crop: 'WHEAT',
        price: 2485,
        bids: 0, // Starts at 0 to show dummy
        lots: 32,
        trend: '▲ 4.2%'
    });

    useEffect(() => {
        // Simulate live bids coming in
        const bidInterval = setInterval(() => {
            setMandiData(prev => ({
                ...prev,
                bids: prev.bids === 0 ? Math.floor(Math.random() * 5) + 1 : prev.bids + Math.floor(Math.random() * 3),
                price: prev.price + Math.floor(Math.random() * 10 - 2)
            }));
        }, 4000);
        return () => clearInterval(bidInterval);
    }, []);

    useEffect(() => {
        // Fetch real data based on user location
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    try {
                        // Reverse geocoding to get city/state name
                        const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${position.coords.latitude}&lon=${position.coords.longitude}`);
                        const data = await res.json();
                        const city = data.address.city || data.address.town || data.address.state_district || data.address.state || 'LOCAL';

                        setLocationData({
                            city: city.toUpperCase(),
                            cropName: 'PADDY',
                            locationStr: `(${city.toUpperCase()})`,
                            price: '2,840',
                            trend: '+3.2%',
                            action: 'SELL',
                            isLoading: false
                        });
                    } catch (e) {
                        // Fallback
                        setLocationData({
                            city: 'LOCAL',
                            cropName: 'PADDY',
                            locationStr: '(LOCAL)',
                            price: '2,840',
                            trend: '+3.2%',
                            action: 'SELL',
                            isLoading: false
                        });
                    }
                },
                (error) => {
                    // Fallback
                    setLocationData(prev => ({ ...prev, isLoading: false }));
                }
            );
        } else {
            setLocationData(prev => ({ ...prev, isLoading: false }));
        }
    }, []);

    // Track scroll for animations
    const { scrollYProgress } = useScroll();

    // 1. Sky Color transition (Sunrise -> Daylight -> Sunset)
    const skyBg = useTransform(
        scrollYProgress,
        [0, 0.25, 0.5, 0.75, 1],
        [
            'linear-gradient(to bottom, #fef2e6 0%, #fffcf5 60%, #ecfdf5 100%)', // Sunrise
            'linear-gradient(to bottom, #fffdf0 0%, #fafbec 60%, #edf7e1 100%)', // Mid-morning
            'linear-gradient(to bottom, #e0f2fe 0%, #f0fdf4 60%, #e6f0db 100%)', // Daylight
            'linear-gradient(to bottom, #fef3c7 0%, #fde68a 60%, #f7e6c9 100%)', // Golden Hour
            'linear-gradient(to bottom, #ea580c 0%, #9a3412 50%, #604329 100%)'  // Sunset (lighter warm brown at bottom)
        ]
    );

    // 2. Sun coordinates (Arc path spanning from left to right)
    const sunX = useTransform(scrollYProgress, [0, 1], ['5%', '95%']);
    const sunY = useTransform(scrollYProgress, [0, 0.5, 1], ['75%', '10%', '80%']);
    const sunColor = useTransform(
        scrollYProgress,
        [0, 0.25, 0.5, 0.75, 1],
        ['#f59e0b', '#fef08a', '#fef08a', '#f97316', '#dc2626']
    );
    const sunGlow = useTransform(
        scrollYProgress,
        [0, 0.5, 1],
        [
            '0 0 50px rgba(245, 158, 11, 0.5)',
            '0 0 90px rgba(254, 240, 138, 0.8)',
            '0 0 60px rgba(220, 38, 38, 0.6)'
        ]
    );
    const sunSize = useTransform(scrollYProgress, [0, 0.5, 1], ['120px', '160px', '140px']);
    const sunOpacity = useTransform(
        scrollYProgress,
        [0, 0.05, 0.15, 0.85, 0.95, 1],
        [0, 0, 1, 1, 0, 0]
    );


    // Floating particles config
    const particles = Array.from({ length: 15 }).map((_, i) => ({
        left: `${10 + Math.random() * 80}%`,
        delay: `${Math.random() * -15}s`,
        size: 3 + Math.random() * 5,
    }));

    // SEO FAQ Data (Also used for JSON-LD schema)
    const faqData = [
        {
            question: "How can I sell crops online in India using Vaman?",
            answer: "Farmers can register on the Vaman app, list their harvest, and either set a fixed farm-gate price or start a live crop auction. Verified buyers bid directly, eliminating middlemen and ensuring the best market price."
        },
        {
            question: "Does Vaman provide live mandi prices and crop rates?",
            answer: "Yes, Vaman provides real-time mandi prices, live crop rates, and AI-powered weather forecasts. This helps farmers and buyers make data-driven decisions on when to buy, sell, or hold their crops."
        },
        {
            question: "How does direct farm buying work on this agriculture marketplace?",
            answer: "Wholesale buyers can browse fresh produce, grains, and spices directly from verified farmers. You can negotiate via chat, participate in sealed-bid auctions, and use our secure escrow payment system."
        },
        {
            question: "Does Vaman handle farm logistics and crop transport?",
            answer: "Absolutely. Once a deal is struck, our platform connects you with verified transporters. You can track your agriculture delivery live via GPS from pickup to the warehouse."
        },
        {
            question: "Can I get agriculture credit or buy now pay later (BNPL) for farming?",
            answer: "Yes. Vaman's fintech credit layer builds your trust score with every transaction. Good behavior unlocks dynamic credit limits and BNPL options for both farmers purchasing supplies and buyers procuring crops."
        }
    ];

    return (
        <div className="min-h-screen relative font-outfit overflow-x-hidden selection:bg-[#059669]/10 selection:text-[#059669]">
            <SEO
                title="VAMAN – India's Best Agro Platform & Agriculture Services"
                description="Looking for the best agro services? VAMAN is the best agriculture platform in India to buy & sell crops online, check live mandi prices, and access top farm logistics."
                keywords="best agro services, best agro platforms, best agriculture, best agriculture platform india, vaman agriculture, buy crops online, sell crops online, kisan marketplace"
                faqItems={faqData}
            />

            {/* Custom Styles Injection */}
            <style>{`
                @keyframes sway {
                    0% { transform: rotate(-4deg); }
                    100% { transform: rotate(4deg); }
                }
                .wheat-sway {
                    transform-origin: bottom center;
                    animation: sway 5s ease-in-out infinite alternate;
                }
                @keyframes float-p {
                    0% { transform: translateY(105vh) translateX(0px) scale(1); opacity: 0; }
                    40% { opacity: 0.6; }
                    90% { opacity: 0.2; }
                    100% { transform: translateY(-10vh) translateX(60px) scale(0.4); opacity: 0; }
                }
                .floating-dust {
                    animation: float-p 18s linear infinite;
                }
            `}</style>

            {/* 1. SCROLL-LINKED FIXED BACKDROP */}
            <div className="fixed inset-0 pointer-events-none -z-20 overflow-hidden">
                {/* Sky Gradient */}
                <motion.div className="absolute inset-0" style={{ background: skyBg }} />

                {/* Sun */}
                <motion.div
                    className="absolute rounded-full border border-white/10"
                    style={{
                        left: sunX,
                        top: sunY,
                        width: sunSize,
                        height: sunSize,
                        background: sunColor,
                        boxShadow: sunGlow,
                        opacity: sunOpacity,
                        transform: 'translate(-50%, -50%)',
                    }}
                />

                {/* Floating Dust Particles */}
                {particles.map((p, idx) => (
                    <div
                        key={idx}
                        className="absolute bottom-0 rounded-full bg-[#fde68a]/30 blur-[1px] floating-dust"
                        style={{
                            left: p.left,
                            width: p.size,
                            height: p.size,
                            animationDelay: p.delay,
                        }}
                    />
                ))}

            </div>

            {/* 2. FLOATING GLASS NAVIGATION HEADER */}
            <nav className="fixed top-4 inset-x-4 h-16 bg-white/70 backdrop-blur-xl border border-white/50 px-6 rounded-full flex items-center justify-between z-50 shadow-sm max-w-7xl mx-auto">
                <div className="flex items-center gap-3 cursor-pointer group" onClick={() => navigate('/')}>
                    <img src="/vaman-favicon1.png" alt="Vaman Logo" className="h-10 w-auto group-hover:scale-105 transition-transform" />
                    <span className="text-xl font-black text-slate-900 tracking-tight font-display uppercase hidden sm:block">VAMAN</span>
                </div>

                {/* Desktop Menu */}
                <div className="hidden md:flex items-center gap-8">
                    <a href="#about" className="text-sm font-semibold text-slate-600 hover:text-[#059669] transition-colors">About</a>
                    <a href="#features" className="text-sm font-semibold text-slate-600 hover:text-[#059669] transition-colors">Features</a>
                    <a href="#trust" className="text-sm font-semibold text-slate-600 hover:text-[#059669] transition-colors">Trust</a>
                    <a href="#how-it-works" className="text-sm font-semibold text-slate-600 hover:text-[#059669] transition-colors">How it works</a>
                    <button
                        onClick={() => navigate('/login')}
                        className="px-6 py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-full text-xs font-black uppercase tracking-wider transition-all"
                    >
                        Get Started
                    </button>
                </div>

                {/* Mobile Menu Trigger */}
                <button
                    className="md:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                    onClick={() => setIsMenuOpen(!isMenuOpen)}
                >
                    {isMenuOpen ? <X size={20} /> : <Menu size={20} />}
                </button>

                {/* Mobile Menu Panel */}
                <AnimatePresence>
                    {isMenuOpen && (
                        <motion.div
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className="absolute top-20 inset-x-0 bg-white/95 backdrop-blur-xl border border-slate-200/50 p-6 flex flex-col gap-4 md:hidden shadow-xl rounded-3xl"
                        >
                            <a href="#about" className="text-base font-semibold text-slate-700" onClick={() => setIsMenuOpen(false)}>About</a>
                            <a href="#features" className="text-base font-semibold text-slate-700" onClick={() => setIsMenuOpen(false)}>Features</a>
                            <a href="#trust" className="text-base font-semibold text-slate-700" onClick={() => setIsMenuOpen(false)}>Trust</a>
                            <a href="#how-it-works" className="text-base font-semibold text-slate-700" onClick={() => setIsMenuOpen(false)}>How it works</a>
                            <hr className="border-slate-100 my-2" />
                            <button
                                onClick={() => { setIsMenuOpen(false); navigate('/login'); }}
                                className="w-full py-3 bg-[#059669] hover:bg-[#047857] text-white rounded-full text-sm font-black uppercase tracking-wider transition-all"
                            >
                                Get Started
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>
            </nav>

            {/* 3. HERO SECTION WITH BACKGROUND IMAGE */}
            <div className="relative z-20 w-full overflow-hidden border-b border-slate-200/30">
                {/* Background Image with Overlay */}
                <div
                    className="absolute inset-0 bg-cover bg-center bg-no-repeat"
                    style={{ backgroundImage: `url(${riceFieldBg})` }}
                >
                    {/* Gradient Overlay for Text Readability & Premium Aesthetics */}
                    <div className="absolute inset-0 bg-gradient-to-r from-white/15 via-white/40 to-white/10 md:from-white/75 md:via-white/40 md:to-transparent" />
                </div>

                <header className="relative pt-36 pb-20 px-6 md:px-12 max-w-7xl mx-auto grid md:grid-cols-12 gap-12 items-center min-h-[90vh]">
                    <div className="md:col-span-7 space-y-8">
                        {/* Ecosystem Pill */}
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-full text-xs font-bold text-amber-700">
                            <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                            AI-Powered Agri Ecosystem
                        </div>

                        {/* Titles matching images */}
                        <h1 className="text-6xl md:text-8xl font-black text-slate-900 leading-[1.05] tracking-tight font-display">
                            VAMAN<br />
                            <span className="text-[#e05c1a] font-serif italic font-normal tracking-wide">Small Steps.</span><br />
                            Big Impact.
                        </h1>

                        <p className="text-base md:text-lg text-slate-600 leading-relaxed font-semibold max-w-xl">
                            An AI-powered Agri Marketplace + Logistics + Trust + Credit platform connecting Farmers, Buyers, and Transporters.
                        </p>

                        {/* Buttons */}
                        <div className="flex flex-wrap items-center gap-4">
                            <button
                                onClick={() => navigate('/register')}
                                className="h-12 px-8 bg-[#059669] hover:bg-[#047857] text-white rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-md flex items-center gap-2"
                            >
                                Get Started <ArrowRight size={14} />
                            </button>
                            <button
                                onClick={() => navigate('/marketplace')}
                                className="h-12 px-8 bg-white/60 hover:bg-white border border-slate-200 text-slate-700 rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-sm flex items-center gap-2"
                            >
                                <ShoppingBag size={14} className="text-slate-500" /> Explore Marketplace
                            </button>
                        </div>

                        {/* Hero Stats */}
                        <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200/50 max-w-md">
                            <div>
                                <p className="text-3xl font-black text-slate-900 font-display">12K+</p>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1">Farmers</p>
                            </div>
                            <div>
                                <p className="text-3xl font-black text-slate-900 font-display">₹240Cr</p>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1">Traded</p>
                            </div>
                            <div>
                                <p className="text-3xl font-black text-slate-900 font-display">98%</p>
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none mt-1">Trust Score</p>
                            </div>
                        </div>
                    </div>

            {/* Hero Right Widget (Mandi Price Sparkline Card) */}
            <div className="md:col-span-5 relative">
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.2 }}
                    className="w-full bg-white/45 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-8 relative overflow-hidden"
                >
                    {/* Soft light ray glow */}
                    <div className="absolute -top-10 -right-10 size-32 bg-amber-400/20 rounded-full blur-3xl pointer-events-none" />

                    <div className="flex justify-between items-start">
                        <div>
                            <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase">
                                {locationData.isLoading ? 'LIVE MANDI PRICE' : `LIVE MANDI PRICE - ${mandiData.crop} (${locationData.city})`}
                            </p>
                            <p className="text-4xl font-black text-slate-900 mt-2 font-display">
                                ₹{mandiData.price.toLocaleString()} <span className="text-sm font-semibold text-slate-500">/quintal</span>
                            </p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-3 py-1 bg-emerald-500/10 text-emerald-700 text-xs font-black uppercase rounded-full border border-emerald-500/20 transition-all">
                            {mandiData.trend}
                        </span>
                    </div>

                    {/* Mandi Price Sparkline */}
                    <div className="w-full h-24 mt-6">
                        <svg className="w-full h-full" viewBox="0 0 300 100" preserveAspectRatio="none">
                            <defs>
                                <linearGradient id="hero-chart-grad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#f97316" stopOpacity="0.2" />
                                    <stop offset="100%" stopColor="#f97316" stopOpacity="0.0" />
                                </linearGradient>
                            </defs>
                            <path
                                d="M 0 70 C 50 65, 100 80, 150 45 C 200 15, 250 35, 300 25"
                                fill="none"
                                stroke="#e05c1a"
                                strokeWidth="3.5"
                                strokeLinecap="round"
                            />
                            <path
                                d="M 0 70 C 50 65, 100 80, 150 45 C 200 15, 250 35, 300 25 L 300 100 L 0 100 Z"
                                fill="url(#hero-chart-grad)"
                            />
                            <circle cx="300" cy="25" r="5.5" fill="#e05c1a" stroke="white" strokeWidth="1.5" />
                        </svg>
                    </div>

                    {/* Metric Columns */}
                    <div className="grid grid-cols-3 gap-2 mt-6 pt-6 border-t border-slate-200/50">
                        <div className="text-center">
                            <p className="text-base font-black text-slate-800">
                                {mandiData.bids > 0 ? mandiData.bids : <span className="text-slate-400 text-xs">NO BIDS</span>}
                            </p>
                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mt-1">BIDS</p>
                        </div>
                        <div className="text-center border-x border-slate-200/50">
                            <p className="text-base font-black text-slate-800">{mandiData.lots}</p>
                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mt-1">LOTS</p>
                        </div>
                        <div className="text-center">
                            <p className="text-base font-black text-slate-800">A+</p>
                            <p className="text-[8px] font-black text-slate-400 uppercase tracking-widest mt-1">TRUST</p>
                        </div>
                    </div>
                </motion.div>

                {/* Floating Pill below card */}
                <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6, delay: 0.5 }}
                    className="absolute -bottom-6 left-8 bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-full border border-slate-100 shadow-lg flex items-center gap-2 z-20"
                >
                    <span className="text-sm">🌽</span>
                    <span className="text-xs font-black text-slate-800">New auction: <span className="text-[#059669]">Basmati · 50 qtl</span></span>
                </motion.div>
            </div>
        </header>
            </div >

    {/* 4. SECTION 1: ABOUT VAMAN */ }
    < section id = "about" className = "py-24 px-6 md:px-12 max-w-7xl mx-auto relative z-20" >
        <div className="max-w-3xl mb-16 space-y-4">
            <p className="text-xs font-black tracking-widest text-[#e05c1a] uppercase">ABOUT VAMAN</p>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight">
                A full-stack <span className="text-[#e05c1a]">agri marketplace</span> for the new economy.
            </h2>
            <p className="text-base md:text-lg text-slate-500 font-semibold leading-relaxed">
                VAMAN brings together every link of the chain — farmers, buyers, transporters, financiers — into one intelligent, trust-first platform.
            </p>
        </div>

{/* 6 Grid Cards */ }
<div className="grid grid-cols-1 md:grid-cols-3 gap-6">
    <AboutCard
        icon={<TrendingUp size={24} />}
        title="Real-time crop trading"
        description="Live mandi-style markets with transparent pricing."
    />
    <AboutCard
        icon={<Hammer size={24} />}
        title="Auction price discovery"
        description="Open & sealed auctions for fair value."
    />
    <AboutCard
        icon={<Truck size={24} />}
        title="Smart logistics"
        description="Coordinated pickup, transit, and delivery."
    />
    <AboutCard
        icon={<ShieldCheck size={24} />}
        title="Trust & verification"
        description="Verified identities and reputation scoring."
    />
    <AboutCard
        icon={<Brain size={24} />}
        title="AI decision support"
        description="Forecasts and recommendations that move with you."
    />
    <AboutCard
        icon={<CreditCard size={24} />}
        title="Credit & BNPL"
        description="Working capital where it's needed most."
    />
</div>
            </section >

    {/* 5. SECTION 2: WHO CAN USE VAMAN */ }
    < section className = "py-24 px-6 md:px-12 max-w-7xl mx-auto relative z-20" >
        <div className="max-w-3xl mb-16 space-y-4">
            <p className="text-xs font-black tracking-widest text-[#e05c1a] uppercase">WHO IT'S FOR</p>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight">
                One platform. Three superpowers.
            </h2>
            <p className="text-base md:text-lg text-slate-500 font-semibold leading-relaxed">
                Built for the people who actually move the food on our plates.
            </p>
        </div>

{/* 3 Role Cards */ }
<div className="grid grid-cols-1 md:grid-cols-3 gap-8">
    {/* Farmer */}
    <RoleCard
        gradientClass="from-emerald-500/10 to-emerald-50/10 border-emerald-500/15"
        iconBg="bg-emerald-800 text-white"
        icon={<Sprout size={24} />}
        roleTitle="Farmer"
        bullets={[
            "Sell crops directly",
            "Manage inventory",
            "Join live auctions"
        ]}
    />

    {/* Buyer */}
    <RoleCard
        gradientClass="from-amber-500/10 to-amber-50/10 border-amber-500/15"
        iconBg="bg-amber-500 text-white"
        icon={<ShoppingBag size={24} />}
        roleTitle="Buyer"
        bullets={[
            "Discover quality crops",
            "Bid in auctions",
            "Trust-scored orders"
        ]}
    />

    {/* Transporter */}
    <RoleCard
        gradientClass="from-orange-500/10 to-orange-50/10 border-orange-500/15"
        iconBg="bg-orange-800 text-white"
        icon={<Truck size={24} />}
        roleTitle="Transporter"
        bullets={[
            "Bid on logistics jobs",
            "Track deliveries live",
            "Build performance score"
        ]}
    />
</div>
            </section >

    {/* 6. SECTION 3: CORE FEATURES */ }
    < section id = "features" className = "py-24 px-6 md:px-12 max-w-7xl mx-auto relative z-20" >
        <div className="max-w-3xl mb-16 space-y-4">
            <p className="text-xs font-black tracking-widest text-[#e05c1a] uppercase">CORE FEATURES</p>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight">
                Every tool for the new agri economy.
            </h2>
        </div>

{/* Grid of 10 feature cards */ }
<div className="grid grid-cols-2 md:grid-cols-5 gap-4">
    <GridFeatureCard icon={<TrendingUp size={20} />} label="Real-time marketplace" />
    <GridFeatureCard icon={<Gavel size={20} />} label="Fixed-price & auction" />
    <GridFeatureCard icon={<Activity size={20} />} label="Inventory intelligence" />
    <GridFeatureCard icon={<Users size={20} />} label="Demand-supply matching" />
    <GridFeatureCard icon={<ShieldCheck size={20} />} label="Verified trust scoring" />
    <GridFeatureCard icon={<Map size={20} />} label="Smart logistics tracking" />
    <GridFeatureCard icon={<CreditCard size={20} />} label="Secure payments" />
    <GridFeatureCard icon={<Landmark size={20} />} label="Credit score & BNPL" />
    <GridFeatureCard icon={<Brain size={20} />} label="AI price forecasting" />
    <GridFeatureCard icon={<Compass size={20} />} label="Decision recommendations" />
</div>
            </section >

    {/* 7. SECTION 4: TRUST & VERIFICATION */ }
    < section id = "trust" className = "py-24 px-6 md:px-12 max-w-7xl mx-auto relative z-20 grid md:grid-cols-12 gap-12 items-center" >
        <div className="md:col-span-6 space-y-8">
            <div className="space-y-4">
                <p className="text-xs font-black tracking-widest text-[#e05c1a] uppercase">TRUST & VERIFICATION</p>
                <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight">
                    Trust isn't a tagline. It's <span className="text-[#e05c1a]">infrastructure</span>.
                </h2>
                <p className="text-base md:text-lg text-slate-500 font-semibold leading-relaxed">
                    Every counterparty is verified, every transaction scored, every dispute resolvable.
                </p>
            </div>

            {/* Floating Badge Capsules */}
            <div className="flex flex-wrap gap-3">
                <BadgeCapsule icon={<UserCheck size={16} />} text="Verified Farmer" />
                <BadgeCapsule icon={<ShieldCheck size={16} />} text="Verified Buyer" />
                <BadgeCapsule icon={<Truck size={16} />} text="Verified Transporter" />
                <BadgeCapsule icon={<Activity size={16} />} text="Trust Score Engine" />
                <BadgeCapsule icon={<Scale size={16} />} text="Dispute Resolution" />
            </div>
        </div>

{/* Trust Dashboard Widget on the Right */ }
<div className="md:col-span-6">
    <div className="w-full bg-white/45 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-8 relative overflow-hidden">
        {/* Soft ambient orange/sun glow */}
        <div className="absolute -top-12 -left-12 size-40 bg-amber-400/20 rounded-full blur-[40px] pointer-events-none" />

        <div className="flex justify-between items-start mb-6">
            <div>
                <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase">TRUST DASHBOARD</p>
                <h3 className="text-2xl font-bold text-slate-900 mt-1 font-display">
                    {user?.full_name || user?.name || 'Durgaprasad'} · {user?.role ? user.role.charAt(0).toUpperCase() + user.role.slice(1) : 'Farmer'}
                </h3>
                <p className="text-xs font-semibold text-slate-500 flex items-center gap-1 mt-1 uppercase">
                    <MapPin size={12} className="text-[#059669]" /> {user?.village || user?.district || user?.state || 'EAST GODAVARI'}
                </p>
            </div>
            <span className="px-3.5 py-1.5 bg-emerald-500/10 text-emerald-700 text-xs font-black uppercase tracking-wider rounded-full border border-emerald-500/20">
                VERIFIED
            </span>
        </div>

        {/* Progress Bar */}
        <div className="mb-8">
            <div className="flex justify-between text-xs font-black text-slate-700 uppercase tracking-wide mb-2">
                <span>Trust Score</span>
                <span className="text-[#e05c1a]">100 / 100</span>
            </div>
            <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200/50">
                <motion.div
                    className="h-full bg-gradient-to-r from-[#e05c1a] to-[#f97316] rounded-full"
                    initial={{ width: 0 }}
                    whileInView={{ width: '100%' }}
                    viewport={{ once: true }}
                    transition={{ duration: 1.5, ease: 'easeOut' }}
                />
            </div>
        </div>

        {/* Stats Columns */}
        <div className="grid grid-cols-3 gap-4 border-t border-slate-200/60 pt-6">
            <div className="text-center">
                <p className="text-2xl font-black text-[#e05c1a] font-display">248</p>
                <p className="text-[8px] font-black tracking-widest text-slate-400 uppercase mt-1 leading-none">DEALS</p>
            </div>
            <div className="text-center border-x border-slate-200/60">
                <p className="text-2xl font-black text-[#e05c1a] font-display">98%</p>
                <p className="text-[8px] font-black tracking-widest text-slate-400 uppercase mt-1 leading-none">ON-TIME</p>
            </div>
            <div className="text-center">
                <p className="text-2xl font-black text-[#e05c1a] font-display">0</p>
                <p className="text-[8px] font-black tracking-widest text-slate-400 uppercase mt-1 leading-none">DISPUTES</p>
            </div>
        </div>
    </div>
</div>
            </section >

    {/* 8. SECTION 5: AI SMART PLATFORM */ }
    < section className = "py-24 px-6 md:px-12 max-w-7xl mx-auto relative z-20 grid md:grid-cols-12 gap-12 items-center" >
        {/* 30-Day Forecast Widget on the Left */ }
        < div className = "md:col-span-6 order-2 md:order-1" >
            <div className="w-full bg-white/45 backdrop-blur-xl border border-white/60 shadow-xl rounded-[2.5rem] p-8 relative overflow-hidden">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase">
                            {locationData.isLoading ? 'DETECTING LOCATION...' : `${locationData.cropName} ${locationData.locationStr} · 10-DAY FORECAST`}
                        </p>
                        <p className="text-4xl font-black text-slate-900 mt-2 font-display">
                            ₹{locationData.price} <span className="text-xs font-black text-[#e05c1a] ml-1">{locationData.trend}</span>
                        </p>
                    </div>
                    <span className="px-3.5 py-1.5 bg-amber-500/10 text-amber-700 text-xs font-black uppercase tracking-wider rounded-full border border-amber-500/20">
                        {locationData.action}
                    </span>
                </div>

                {/* Interactive AI Forecast Chart */}
                <div className="w-full h-48 mt-6">
                    <svg className="w-full h-full" viewBox="0 0 400 200" preserveAspectRatio="none">
                        <defs>
                            <linearGradient id="ai-chart-grad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#f97316" stopOpacity="0.25" />
                                <stop offset="100%" stopColor="#f97316" stopOpacity="0.0" />
                            </linearGradient>
                        </defs>
                        {/* Dashed guide grid lines */}
                        <line x1="0" y1="50" x2="400" y2="50" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="6,6" />
                        <line x1="0" y1="100" x2="400" y2="100" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="6,6" />
                        <line x1="0" y1="150" x2="400" y2="150" stroke="#e2e8f0" strokeWidth="1" strokeDasharray="6,6" />

                        <path
                            d="M 0 160 C 100 135, 200 95, 300 80 C 350 72, 380 65, 400 60"
                            fill="none"
                            stroke="#e05c1a"
                            strokeWidth="4"
                            strokeLinecap="round"
                        />
                        <path
                            d="M 0 160 C 100 135, 200 95, 300 80 C 350 72, 380 65, 400 60 L 400 200 L 0 200 Z"
                            fill="url(#ai-chart-grad)"
                        />
                        <circle cx="400" cy="60" r="6" fill="#e05c1a" stroke="white" strokeWidth="2" />
                    </svg>
                </div>
            </div>
                </div >

    <div className="md:col-span-6 space-y-8 order-1 md:order-2">
        <div className="space-y-4">
            <p className="text-xs font-black tracking-widest text-[#e05c1a] uppercase">AI SMART PLATFORM</p>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight">
                Intelligence that <span className="text-[#e05c1a]">grows with you</span>.
            </h2>
            <p className="text-base md:text-lg text-slate-500 font-semibold leading-relaxed">
                Models trained on regional, seasonal, and behavioural data — surfacing the right call at the right moment.
            </p>
        </div>

        {/* Features list */}
        <div className="space-y-4">
            <AIFeatureRow icon={<TrendingUp size={18} />} text="Market price prediction" />
            <AIFeatureRow icon={<Map size={18} />} text="Demand heatmaps" />
            <AIFeatureRow icon={<Brain size={18} />} text="Sell-now / hold guidance" />
            <AIFeatureRow icon={<Activity size={18} />} text="Profit optimization" />
            <AIFeatureRow icon={<Globe size={18} />} text="Weather-aware forecasts" />
        </div>
    </div>
            </section >

    {/* 9. SECTION 6: LOGISTICS EXECUTION */ }
    < section className = "py-24 px-6 md:px-12 max-w-7xl mx-auto relative z-20 grid md:grid-cols-12 gap-12 items-center" >
        <div className="md:col-span-6 space-y-8">
            <div className="space-y-4">
                <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight">
                    From <span className="text-[#e05c1a]">farm gate</span> to warehouse — visibly.
                </h2>
                <p className="text-base md:text-lg text-slate-500 font-semibold leading-relaxed font-outfit">
                    Move every load with confidence. Track every kilometre. Reward every on-time delivery.
                </p>
            </div>

            {/* Feature Rows */}
            <div className="grid grid-cols-2 gap-4">
                <LogisticsFeature icon={<Truck size={20} />} title="Transport selection" desc="Real-time, end-to-end." />
                <LogisticsFeature icon={<MapPin size={20} />} title="Pickup tracking" desc="Real-time, end-to-end." />
                <LogisticsFeature icon={<Activity size={20} />} title="Delivery timeline" desc="Real-time, end-to-end." />
                <LogisticsFeature icon={<Compass size={20} />} title="GPS tracking" desc="Real-time, end-to-end." />
                <LogisticsFeature icon={<ShieldAlert size={20} />} className="col-span-2" title="Performance monitoring" desc="Real-time, end-to-end." />
            </div>
        </div>

{/* Animated Truck Visual Card */ }
<div className="md:col-span-6">
    <div className="relative w-full h-72 bg-gradient-to-b from-[#bae6fd] to-[#f0fdf4] rounded-[2.5rem] overflow-hidden border border-white/60 shadow-lg">
        {/* Sky & Clouds */}
        <div className="absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-[#7dd3fc] to-[#e0f2fe]" />
        <div className="absolute top-10 left-[15%] w-16 h-8 bg-white/70 rounded-full blur-[2px] animate-pulse" />
        <div className="absolute top-16 left-[60%] w-24 h-10 bg-white/60 rounded-full blur-[3px]" />

        {/* Wheat Field backdrop inside the mockup card */}
        <div className="absolute bottom-0 left-0 w-full h-32 bg-[#a7f3d0]/40 flex items-end">
            <div className="w-full h-20 bg-gradient-to-t from-[#15803d]/40 to-[#22c55e]/0" />
        </div>

        {/* Road */}
        <div className="absolute bottom-12 left-0 w-full h-4 bg-stone-700/80 flex items-center">
            <div className="w-full border-t border-dashed border-white/60 h-px" />
        </div>

        {/* Moving Truck */}
        <motion.div
            className="absolute bottom-11 flex items-end"
            animate={{ x: ['-25%', '115%'] }}
            transition={{ repeat: Infinity, duration: 8, ease: "linear" }}
        >
            {/* Cabin */}
            <div className="w-4 h-6 bg-[#064e3b] rounded-t-md relative flex items-center justify-center">
                <div className="w-2.5 h-2 bg-[#e0f2fe] rounded-sm absolute top-1 right-0.5" />
            </div>
            {/* Trailer */}
            <div className="w-12 h-7 bg-[#16a34a] rounded-sm shadow-sm" />
            {/* Wheels */}
            <div className="absolute -bottom-1 left-1 w-3 h-3 bg-stone-950 rounded-full border border-stone-600" />
            <div className="absolute -bottom-1 left-11 w-3 h-3 bg-stone-950 rounded-full border border-stone-600" />
        </motion.div>

        {/* Floating GPS card */}
        <div className="absolute top-6 left-6 bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-white shadow-sm flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-[#10b981] animate-ping" />
            <div className="w-2.5 h-2.5 rounded-full bg-[#10b981] absolute top-3.5 left-7" />
            <div>
                <p className="text-[9px] font-black tracking-widest text-[#059669]">LIVE GPS</p>
                <p className="text-xs font-bold text-slate-800 leading-none mt-0.5">ETA - 1h 24m - 86 km</p>
            </div>
        </div>
    </div>
</div>
            </section >

    {/* 10. SECTION 7: FINTECH CREDIT LAYER */ }
    < section className = "py-24 px-6 md:px-12 max-w-7xl mx-auto relative z-20" >
        <div className="max-w-3xl mb-16 space-y-4">
            <p className="text-xs font-black tracking-widest text-[#e05c1a] uppercase font-outfit">FINTECH CREDIT LAYER</p>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900 leading-tight">
                Capital that flows where <span className="text-[#e05c1a]">it grows</span>.
            </h2>
            <p className="text-base md:text-lg text-slate-500 font-semibold leading-relaxed">
                A native financial layer — credit, BNPL, and risk — engineered for agri trade.
            </p>
        </div>

{/* 5 Dark-themed Fintech Cards */ }
<div className="grid grid-cols-1 md:grid-cols-5 gap-6">
    <FintechCard icon={<CreditCard size={20} />} title="Credit scoring" desc="Behaviour-based credit grading." progress={75} />
    <FintechCard icon={<TrendingUp size={20} />} title="Dynamic credit limits" desc="Limits that grow with reputation." progress={90} />
    <FintechCard icon={<Wallet size={20} />} title="Buy Now Pay Later" desc="Flexible terms for buyers." progress={60} />
    <FintechCard icon={<AlertTriangle size={20} />} title="Risk engine" desc="Always-on portfolio monitoring." progress={45} />
    <FintechCard icon={<Landmark size={20} />} title="Trust infrastructure" desc="Built for lenders & partners." progress={80} />
</div>
            </section >

    {/* 11. SECTION 8: HOW VAMAN WORKS */ }
    < section id = "how-it-works" className = "py-24 px-6 md:px-12 max-w-7xl mx-auto relative z-20" >
        <div className="text-center mb-20 space-y-4">
            <p className="text-xs font-black tracking-widest text-[#e05c1a] uppercase">HOW VAMAN WORKS</p>
            <h2 className="text-4xl md:text-5xl font-black text-slate-900">
                Seven steps. <span className="text-[#e05c1a]">One seamless flow</span>.
            </h2>
        </div>

{/* Step Timeline */ }
<div className="relative max-w-4xl mx-auto">
    {/* Centered line */}
    <div className="absolute left-1/2 -translate-x-1/2 top-4 bottom-4 w-0.5 bg-[#e05c1a]/30" />

    <TimelineStep step={1} side="left" title="Community Discovery" desc="Find farmers, buyers, and transporters near you." icon={<Users size={18} />} />
    <TimelineStep step={2} side="right" title="Chat Negotiation" desc="Built-in chat to align terms transparently." icon={<Globe size={18} />} />
    <TimelineStep step={3} side="left" title="Marketplace Transaction" desc="List, bid, or buy — fixed or auction." icon={<ShoppingBag size={18} />} />
    <TimelineStep step={4} side="right" title="Payment Processing" desc="Secure escrow & instant settlements." icon={<CreditCard size={18} />} />
    <TimelineStep step={5} side="left" title="Logistics Execution" desc="Pickup, transit, and delivery — tracked." icon={<Truck size={18} />} />
    <TimelineStep step={6} side="right" title="Rating & Credit Update" desc="Reputation and credit move together." icon={<Award size={18} />} />
    <TimelineStep step={7} side="left" title="AI Intelligence Feedback" desc="Every action sharpens future decisions." icon={<Brain size={18} />} />
</div>
            </section >

    {/* 12. SECTION 9: CALL TO ACTION & SUNSET FOOTER */ }
    < section className = "relative pt-32 pb-16 px-6 md:px-12 overflow-hidden bg-gradient-to-b from-transparent to-[#604329]/90 relative z-20" >

        <div className="max-w-4xl mx-auto text-center space-y-8 relative z-10">
            <h2 className="text-4xl md:text-6xl font-black text-white leading-tight">
                Join the future of agriculture
            </h2>
            <p className="text-base md:text-lg text-amber-100 font-semibold leading-relaxed max-w-xl mx-auto">
                Powered by intelligence, trust, and finance — built farmer-first.
            </p>

            {/* CTA Register Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-4">
                <button
                    onClick={() => navigate('/register?role=farmer')}
                    className="h-12 px-6 bg-white hover:bg-slate-50 text-[#059669] rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-lg flex items-center gap-2"
                >
                    Register as Farmer <ArrowRight size={14} />
                </button>
                <button
                    onClick={() => navigate('/register?role=seller')}
                    className="h-12 px-6 bg-white hover:bg-slate-50 text-[#059669] rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-lg flex items-center gap-2"
                >
                    Register as Seller <ArrowRight size={14} />
                </button>
                <button
                    onClick={() => navigate('/register?role=buyer')}
                    className="h-12 px-6 bg-white hover:bg-slate-50 text-[#059669] rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-lg flex items-center gap-2"
                >
                    Register as Buyer <ArrowRight size={14} />
                </button>
                <button
                    onClick={() => navigate('/register?role=transporter')}
                    className="h-12 px-6 bg-white hover:bg-slate-50 text-[#059669] rounded-full text-xs font-black uppercase tracking-wider transition-all shadow-lg flex items-center gap-2"
                >
                    Register as Transporter <ArrowRight size={14} />
                </button>
            </div>
        </div>

            </section >

    {/* 12.5. SECTION: FAQ (SEO Rich Results) */ }
    < section className = "py-24 px-6 md:px-12 max-w-4xl mx-auto relative z-20" >
                <div className="text-center mb-16 space-y-4">
                    <p className="text-xs font-black tracking-widest text-[#e05c1a] uppercase">FREQUENTLY ASKED QUESTIONS</p>
                    <h2 className="text-3xl md:text-5xl font-black text-slate-900">
                        Everything you need to know about <span className="text-[#e05c1a]">Vaman</span>.
                    </h2>
                </div>

                <div className="space-y-6">
                    {faqData.map((faq, idx) => (
                        <div key={idx} className="bg-white/60 backdrop-blur-md border border-slate-200/60 p-6 rounded-2xl shadow-sm hover:shadow-md transition-all">
                            <h3 className="text-lg font-bold text-slate-900 mb-2">{faq.question}</h3>
                            <p className="text-sm font-semibold text-slate-600 leading-relaxed">{faq.answer}</p>
                        </div>
                    ))}
                </div>
            </section >

    {/* 13. FOOTER SECTION */ }
    < footer className = "bg-[#604329] w-full pt-10 pb-8 px-6 md:px-12 relative z-20 border-t border-[#78593c]/30" >
        <div className="max-w-7xl mx-auto">
            <div className="grid grid-cols-2 md:grid-cols-6 gap-8 mb-8">
                <div className="col-span-2 space-y-4">
                    <div className="flex items-center gap-3">
                        <img src="/vaman-favicon1.png" alt="Vaman Logo" className="h-10 w-10 object-contain rounded bg-white p-1" />
                        <span className="text-xl font-bold tracking-tight text-white font-serif uppercase">VAMAN</span>
                    </div>
                    <p className="text-sm font-semibold text-[#cbbba9] max-w-xs leading-relaxed font-outfit">
                        Small Steps. Big Impact. An AI-powered ecosystem for farmers, buyers, and transporters.
                    </p>
                </div>
                <div>
                    <h4 className="text-base font-bold text-white font-serif mb-6">About</h4>
                    <ul className="space-y-4 text-sm font-medium text-[#cbbba9]">
                        <li><a href="#" className="hover:text-white transition-colors">Our story</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Mission</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Press</a></li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-base font-bold text-white font-serif mb-6">Services</h4>
                    <ul className="space-y-4 text-sm font-medium text-[#cbbba9]">
                        <li><a href="#" className="hover:text-white transition-colors">Marketplace</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Logistics</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Credit</a></li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-base font-bold text-white font-serif mb-6">Contact</h4>
                    <ul className="space-y-4 text-sm font-medium text-[#cbbba9]">
                        <li><a href="#" className="hover:text-white transition-colors">Sales</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Partnerships</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Media</a></li>
                    </ul>
                </div>
                <div>
                    <h4 className="text-base font-bold text-white font-serif mb-6">Support</h4>
                    <ul className="space-y-4 text-sm font-medium text-[#cbbba9]">
                        <li><a href="#" className="hover:text-white transition-colors">Help center</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Community</a></li>
                        <li><a href="#" className="hover:text-white transition-colors">Status</a></li>
                    </ul>
                </div>
            </div>

            <div className="flex flex-col md:flex-row justify-between items-center pt-8 border-t border-[#78593c] text-[#cbbba9]/60 text-xs font-semibold gap-4 uppercase tracking-wider">
                <p>© 2026 VAMAN. All rights reserved.</p>
                <div className="flex gap-8">
                    <a href="#" className="hover:text-white transition-colors">Privacy Policy</a>
                    <a href="#" className="hover:text-white transition-colors">Terms</a>
                </div>
            </div>
        </div>
            </footer >
        </div >
    );
};

// Subcomponent: About VAMAN Grid Card
const AboutCard = ({ icon, title, description }) => (
    <div className="bg-white/45 backdrop-blur-xl border border-white/60 p-8 rounded-[2.5rem] shadow-premium hover:shadow-lg hover:border-[#059669]/20 transition-all group">
        <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-[#059669] border border-slate-200/50 shadow-sm group-hover:scale-105 transition-transform mb-6">
            {icon}
        </div>
        <h3 className="text-xl font-bold text-slate-900 mb-2">{title}</h3>
        <p className="text-sm font-semibold text-slate-500 leading-relaxed">{description}</p>
    </div>
);

// Subcomponent: Who It's For Role Card
const RoleCard = ({ gradientClass, iconBg, icon, roleTitle, bullets }) => (
    <div className={`bg-gradient-to-b ${gradientClass} backdrop-blur-xl border p-8 rounded-[2.5rem] shadow-premium hover:shadow-lg transition-all group`}>
        <div className={`w-12 h-12 ${iconBg} rounded-2xl flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform mb-8`}>
            {icon}
        </div>
        <h3 className="text-3xl font-black text-slate-900 font-display mb-6">{roleTitle}</h3>
        <ul className="space-y-4">
            {bullets.map((bullet, idx) => (
                <li key={idx} className="flex items-center gap-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#e05c1a]" />
                    <span className="text-sm font-semibold text-slate-700">{bullet}</span>
                </li>
            ))}
        </ul>
    </div>
);

// Subcomponent: Core Feature grid card
const GridFeatureCard = ({ icon, label }) => (
    <div className="bg-white/45 backdrop-blur-xl border border-white/60 px-4 py-6 rounded-3xl text-center flex flex-col items-center justify-center shadow-sm hover:shadow-md hover:border-amber-500/20 transition-all group">
        <div className="w-10 h-10 bg-amber-500/10 text-amber-600 rounded-xl flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
            {icon}
        </div>
        <p className="text-xs font-black text-slate-800 leading-tight uppercase tracking-wide px-1">{label}</p>
    </div>
);

// Subcomponent: Trust Capsule
const BadgeCapsule = ({ icon, text }) => (
    <div className="inline-flex items-center gap-2.5 px-5 py-3 bg-white/50 backdrop-blur-md border border-slate-200/50 rounded-full text-sm font-black text-slate-700 shadow-sm hover:shadow-md hover:bg-white/80 transition-all cursor-default">
        <div className="text-[#059669]">{icon}</div>
        <span>{text}</span>
    </div>
);

// Subcomponent: AI Feature Row
const AIFeatureRow = ({ icon, text }) => (
    <div className="flex items-center gap-4 px-5 py-3.5 bg-white/45 backdrop-blur-md border border-white/60 rounded-2xl shadow-sm hover:shadow-md transition-all">
        <div className="size-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            {icon}
        </div>
        <span className="text-sm font-black text-slate-800 uppercase tracking-wide">{text}</span>
    </div>
);

// Subcomponent: Logistics Feature Card
const LogisticsFeature = ({ icon, title, desc, className = '' }) => (
    <div className={`bg-white/45 backdrop-blur-md border border-white/60 p-5 rounded-2xl shadow-sm hover:shadow-md transition-all flex items-start gap-4 ${className}`}>
        <div className="size-10 rounded-xl bg-emerald-800/15 text-emerald-800 flex items-center justify-center shrink-0">
            {icon}
        </div>
        <div>
            <h4 className="text-base font-bold text-slate-800 leading-tight">{title}</h4>
            <p className="text-[11px] font-semibold text-slate-500 mt-0.5">{desc}</p>
        </div>
    </div>
);

// Subcomponent: Fintech Credit Card
const FintechCard = ({ icon, title, desc, progress }) => (
    <div className="bg-[#1e293b]/10 backdrop-blur-xl border border-white/10 p-6 rounded-[2rem] shadow-premium hover:shadow-lg transition-all flex flex-col justify-between min-h-[160px] group">
        <div>
            <div className="w-9 h-9 bg-amber-500/10 text-amber-500 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                {icon}
            </div>
            <h4 className="text-base font-bold text-slate-900 leading-snug">{title}</h4>
            <p className="text-[11px] font-semibold text-slate-500 mt-1 leading-normal">{desc}</p>
        </div>
        <div className="mt-6">
            <div className="w-full h-1.5 bg-slate-200/50 rounded-full overflow-hidden">
                <motion.div
                    className="h-full bg-gradient-to-r from-amber-500 to-[#e05c1a] rounded-full"
                    initial={{ width: 0 }}
                    whileInView={{ width: `${progress}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 1, delay: 0.2 }}
                />
            </div>
        </div>
    </div>
);

// Subcomponent: Timeline step
const TimelineStep = ({ step, side, title, desc, icon }) => (
    <div className={`flex items-center w-full mb-8 ${side === 'left' ? 'flex-row' : 'flex-row-reverse'}`}>
        {/* Card */}
        <div className="w-5/12 flex justify-end">
            <div className={`w-full max-w-sm bg-white/45 backdrop-blur-xl border border-white/60 p-6 rounded-[2rem] shadow-sm hover:shadow-md transition-all ${side === 'left' ? 'text-right' : 'text-left'}`}>
                <p className="text-[9px] font-black tracking-widest text-[#e05c1a] uppercase">STEP {step}</p>
                <h4 className="text-lg font-bold text-slate-900 mt-1">{title}</h4>
                <p className="text-xs font-semibold text-slate-500 mt-1.5 leading-relaxed">{desc}</p>
            </div>
        </div>

        {/* Badge Center Point */}
        <div className="w-2/12 flex justify-center z-10">
            <div className="size-10 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 flex items-center justify-center shadow-sm">
                {icon}
            </div>
        </div>

        {/* Empty space */}
        <div className="w-5/12" />
    </div>
);

export default LandingPage;