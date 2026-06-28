import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
    Truck, 
    Package, 
    LayoutDashboard, 
    Settings, 
    LogOut, 
    User as UserIcon, 
    CheckCircle2, 
    Clock, 
    Info,
    AlertCircle,
    Menu,
    X,
    Radio,
    Gavel,
    Map,
    ShieldCheck,
    ShieldX,
    Lock,
    FileText,
    Navigation2,
    Zap,
    Plus,
    MapPin,
    IndianRupee,
    Wallet,
    SlidersHorizontal,
    ShieldAlert
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { logisticsService } from '../services/logistics';
import WalletView from '../components/dashboard/WalletView';
import UserDisputesCenter from '../components/dashboard/UserDisputesCenter';
import WeatherIntelligenceWidget from '../components/dashboard/WeatherIntelligenceWidget';
import marketService from '../services/market';
import { toast } from 'react-hot-toast';
import SEO from '../components/common/SEO';
import TransporterProfileForm from '../components/forms/TransporterProfileForm';
import TransporterSidebar from '../components/logistics/TransporterSidebar';
import DashboardHeader from '../components/logistics/DashboardHeader';
import DashboardStats from '../components/logistics/DashboardStats';
import RecentJobs from '../components/logistics/RecentJobs';
import ProfileDetails from '../components/logistics/ProfileDetails';
import OrderNotificationModal from '../components/logistics/OrderNotificationModal';
import AvailableJobs from '../components/logistics/AvailableJobs';
import LoadBoard from '../components/logistics/LoadBoard';
import LiveTrackingMap from '../components/logistics/LiveTrackingMap';
import JobActionModal from '../components/logistics/JobActionModal';
import TransporterDeliveryFlow from '../components/logistics/TransporterDeliveryFlow';
import TransporterLiveCenter from './TransporterLiveCenter';
import CapacityHUD from '../components/logistics/CapacityHUD';
import PoolingMatchCard from '../components/logistics/PoolingMatchCard';
import TransporterAnalytics from '../components/logistics/TransporterAnalytics';
import TrustGauge from '../components/common/TrustGauge';
import TrustScoreHistory from '../components/dashboard/TrustScoreHistory';
import { playUrgentAlertSound, playSuccessSound, playNotificationSound } from '../utils/notificationSound';
import RoleSwitcher from '../components/common/RoleSwitcher';
import HeaderWalletBalance from '../components/logistics/HeaderWalletBalance';

// v1.0.1 - Dashboard stabilization
const DASHBOARD_VERSION = "1.0.1";

// ── KYC Lock Screen ─────────────────────────────────────────────────────────
const KycLockedScreen = ({ onGoToProfile }) => (
    <div className="p-16 text-center bg-white rounded-[12px] shadow-sm border border-slate-200">
        <div className="bg-amber-50 size-16 rounded-[12px] flex items-center justify-center mx-auto mb-8 border border-amber-200">
            <Lock size={32} className="text-amber-500" />
        </div>
        <h2 className="text-2xl font-serif font-black text-slate-900 mb-4 uppercase tracking-tight">Access Locked</h2>
        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px] max-w-sm mx-auto leading-loose mb-8">
            Your KYC verification must be approved by admin before you can access this feature.
        </p>
        <button
            onClick={onGoToProfile}
            className="px-6 py-3 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-[12px] text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 flex items-center gap-2 mx-auto shadow-sm"
        >
            <FileText size={14} />
            Go to Profile &amp; Submit Documents
        </button>
    </div>
);

const TransporterDashboard = () => {
    const { logout, user, accessToken } = useAuth();
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const [profile, setProfile] = useState(null);
    const [jobs, setJobs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [isEditingProfile, setIsEditingProfile] = useState(false);
    const [historyPage, setHistoryPage] = useState(1);
    
    // WebSocket & Notification state
    const wsRef = useRef(null);
    const [showJobModal, setShowJobModal] = useState(false);
    const [incomingJob, setIncomingJob] = useState(null);
    const [trackingDeliveryId, setTrackingDeliveryId] = useState(null);
    
    // Available jobs & bidding counts for nav badges
    const [availableCount, setAvailableCount] = useState(0);
    const [biddingCount, setBiddingCount] = useState(0);
    const [priorityCount, setPriorityCount] = useState(0);
    const [selectedJob, setSelectedJob] = useState(null);
    const [isJobModalOpen, setIsJobModalOpen] = useState(false);
    const [isAccepting, setIsAccepting] = useState(false);
    const [suggestedPooling, setSuggestedPooling] = useState([]);

    // Helper functions for Missions page status styling and formatting
    const getMissionColors = (status) => {
        const isGreenTheme = ['OUT_FOR_DELIVERY', 'IN_TRANSIT', 'PICKED_UP', 'PICKUP_COMPLETED'].includes(status);
        if (isGreenTheme) {
            return {
                iconBg: 'bg-[#E8F8EE]',
                iconColor: 'text-[#10B981]',
                badgeBg: 'bg-[#E8F8EE]',
                badgeColor: 'text-[#10B981]',
            };
        } else {
            return {
                iconBg: 'bg-[#FFF1EE]',
                iconColor: 'text-[#E05C1A]',
                badgeBg: 'bg-[#FFF1EE]',
                badgeColor: 'text-[#E05C1A]',
            };
        }
    };

    const getStatusLabel = (status) => {
        switch (status) {
            case 'OUT_FOR_DELIVERY': return 'OUT FOR DELIVERY';
            case 'IN_TRANSIT': return 'IN TRANSIT';
            case 'GOING_TO_PICKUP': return 'GOING TO PICKUP';
            case 'ARRIVED_AT_PICKUP': return 'ARRIVED AT PICKUP';
            case 'TRANSPORTER_ASSIGNED': return 'TRANSPORTER ASSIGNED';
            case 'ASSIGNED': return 'TRANSPORTER ASSIGNED';
            case 'PICKUP_COMPLETED': return 'PICKUP COMPLETED';
            case 'PICKED_UP': return 'PICKED UP';
            default: return status.replace(/_/g, ' ');
        }
    };
    const [isPoolingLoading, setIsPoolingLoading] = useState(false);
    const [dismissedPoolingIds, setDismissedPoolingIds] = useState(new Set());

    // Trust Score State
    const [isHistoryOpen, setIsHistoryOpen] = useState(false);

    useEffect(() => {
        const handleScoreUpdate = (e) => {
            if (e.detail && e.detail.new_score !== undefined) {
                setProfile(prev => prev ? {
                    ...prev,
                    credit_score: {
                        ...prev.credit_score,
                        score: e.detail.new_score
                    }
                } : prev);
            }
        };

        const handleOpenHistory = () => {
            setIsHistoryOpen(true);
        };

        window.addEventListener('creditScoreUpdate', handleScoreUpdate);
        window.addEventListener('openHistoryModal', handleOpenHistory);
        
        return () => {
            window.removeEventListener('creditScoreUpdate', handleScoreUpdate);
            window.removeEventListener('openHistoryModal', handleOpenHistory);
        };
    }, []);

    const activeTab = searchParams.get('tab') || 'dashboard';
    const setActiveTab = (tab) => {
        const newParams = new URLSearchParams(searchParams);
        newParams.set('tab', tab);
        setSearchParams(newParams);
        setIsMobileMenuOpen(false);
        if (tab !== 'profile') setIsEditingProfile(false);
    };

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            // 1. Fetch profile first — always accessible regardless of KYC status
            const profileRes = await logisticsService.getProfile();
            setProfile(profileRes.data);
        } catch (err) {
            if (err.response?.status === 404 || err.response?.status === 403) {
                setProfile(null); // No profile yet — show registration form
            } else {
                console.error("Profile fetch failed:", err);
            }
        }

        // 2. Fetch jobs separately — may fail 403 if KYC not approved (that's fine)
        try {
            const jobsRes = await logisticsService.getJobs();
            setJobs(jobsRes.data || []);
        } catch (err) {
            // KYC not approved yet — just show empty jobs, don't reset profile
            if (err.response?.status !== 403) {
                console.error("Jobs fetch failed:", err);
            }
            setJobs([]);
        }

        setLoading(false);
    }, []);

    const isKycApproved = profile?.is_verified === true && profile?.kyc_status === 'APPROVED';
    const isAdmin = user?.role === 'admin' || user?.role === 'superadmin';

    const fetchPooling = useCallback(async () => {
        if (!isKycApproved) return;
        try {
            const res = await logisticsService.getSuggestedPooling();
            setSuggestedPooling(res.data || []);
        } catch (err) {
            console.error("Failed to fetch pooling:", err);
        }
    }, [isKycApproved]);

    // Fetch available job counts for nav badges
    const fetchAvailableCounts = useCallback(async () => {
        if (!isAdmin && !isKycApproved) return;
        try {
            const res = await logisticsService.getAvailableJobs();
            const all = res.data || [];
            setAvailableCount(all.filter(j => ['BROADCAST', 'AUTO_ASSIGN'].includes(j.dispatch_stage)).length);
            setPriorityCount(all.filter(j => j.dispatch_stage === 'AUTO_ASSIGN').length);
            setBiddingCount(all.filter(j => j.dispatch_stage === 'BIDDING').length);
        } catch (err) {
            if (err.response?.status !== 403) {
                console.error("Failed to fetch badge counts:", err);
            }
        }
    }, [isAdmin, isKycApproved]);

    useEffect(() => {
        fetchData();
    }, []);

    // Refresh badge counts when profile/approval status changes
    // Polling removed to optimize database load. Relies on WebSockets for real-time updates.
    useEffect(() => {
        if (isAdmin || isKycApproved) {
            fetchAvailableCounts();
            fetchPooling();
        }
    }, [isAdmin, isKycApproved, fetchAvailableCounts, fetchPooling]);

    // ===== WebSocket Connection for Real-Time Job Alerts =====
    useEffect(() => {
        const userId = user?.id || user?.user_id || user?.farmer_id || user?.seller_id;
        if (!userId) return;

        let reconnectTimeout = null;
        let pingInterval = null;
        let retryCount = 0;
        let isMounted = true;
        const MAX_RETRIES = 5;

        const connectWebSocket = () => {
            if (!isMounted || retryCount >= MAX_RETRIES) return;
            
            try {
                const wsUrl = marketService.getNotificationWebSocketUrl(userId);
                const ws = new WebSocket(wsUrl);
                wsRef.current = ws;

                ws.onopen = () => {
                    if (!isMounted) {
                        ws.close();
                        return;
                    }
                    retryCount = 0; 
                    pingInterval = setInterval(() => {
                        if (ws.readyState === WebSocket.OPEN) {
                            ws.send(JSON.stringify({ type: 'PING' }));
                        }
                    }, 30000);
                };

                ws.onmessage = (event) => {
                    if (!isMounted) return;
                    try {
                        const data = JSON.parse(event.data);
                        if (data.type === 'PONG') return;

                        if (data.type === 'NOTIFICATION') {
                            const payload = data.payload;
                            if (payload.type === 'NEW_JOB_ASSIGNMENT' || payload.type === 'JOB_BROADCAST') {
                                let deliveryId = null;
                                if (payload.link) {
                                    const parts = payload.link.split('/');
                                    deliveryId = parts[parts.length - 1];
                                }
                                handleIncomingJobNotification(payload, deliveryId);
                            }
                            if (payload.type === 'BID_ACCEPTED') {
                                fetchData();
                                fetchAvailableCounts();
                            }
                            if (payload.type === 'LOAD_BOARD_UPDATE') {
                                fetchAvailableCounts();
                            }
                        }
                    } catch (e) {
                        console.error('❌ WebSocket message parse error:', e);
                    }
                };

                ws.onclose = (event) => {
                    if (pingInterval) clearInterval(pingInterval);
                    if (isMounted && !event.wasClean) {
                        retryCount++;
                        const delay = Math.min(5000 * Math.pow(2, retryCount - 1), 30000);
                        reconnectTimeout = setTimeout(connectWebSocket, delay);
                    }
                };

                ws.onerror = () => {
                    ws.close();
                };
            } catch (e) {
                if (isMounted) {
                    retryCount++;
                    const delay = Math.min(5000 * Math.pow(2, retryCount - 1), 30000);
                    reconnectTimeout = setTimeout(connectWebSocket, delay);
                }
            }
        };

        const initialTimeout = setTimeout(connectWebSocket, 500);

        return () => {
            isMounted = false;
            clearTimeout(initialTimeout);
            if (reconnectTimeout) clearTimeout(reconnectTimeout);
            if (pingInterval) clearInterval(pingInterval);
            if (wsRef.current && wsRef.current.readyState < 2) {
                wsRef.current.close();
            }
        };
    }, [user?.id]);

    const handleIncomingJobNotification = useCallback(async (payload, deliveryId) => {
        try {
            // If we have a specific deliveryId, try to fetch its details directly
            // Otherwise fallback to fetching all available and finding the best match
            const res = await logisticsService.getAvailableJobs();
            const availableJobs = res.data || [];
            
            let targetJob = null;
            if (deliveryId) {
                targetJob = availableJobs.find(j => j.id === deliveryId);
            }
            
            // If not found by ID, fallback to most recent (availableJobs are likely sorted)
            if (!targetJob && availableJobs.length > 0) {
                targetJob = availableJobs[0];
            }

            if (targetJob) {
                setIncomingJob(targetJob);
                setShowJobModal(true);
                playUrgentAlertSound(); // 🔔 Alert transporter of incoming job
                fetchAvailableCounts();
            }
        } catch (err) {
            console.error('Failed to fetch job for notification:', err);
        }
    }, [fetchAvailableCounts]);

    const handleAcceptFromModal = async (jobId) => {
        // Find the job in suggested pooling matches, active jobs, or incoming notification jobs case-insensitively
        const job = suggestedPooling.find(j => String(j.id).toLowerCase() === String(jobId).toLowerCase()) || 
                    jobs.find(j => String(j.id).toLowerCase() === String(jobId).toLowerCase()) ||
                    (incomingJob && String(incomingJob.id).toLowerCase() === String(jobId).toLowerCase() ? incomingJob : null);
        
        const toastId = toast.loading('Processing shared freight invitation...');
        setIsAccepting(true);
        try {
            if (job && job.dispatch_stage === 'BIDDING') {
                const amount = job.order_details?.delivery_fee || job.estimated_price || 0;
                await logisticsService.submitBid(jobId, amount, "AI Pooling Auto-Bid");
                toast.success(`🎉 Auto-bid of ₹${amount} submitted! Redirecting to Load Board...`, { id: toastId });
                setActiveTab('loadboard');
            } else {
                await logisticsService.acceptDelivery(jobId);
                toast.success('🚛 Job accepted! Redirecting to jobs...', { id: toastId });
                setShowJobModal(false);
                setIncomingJob(null);
                setActiveTab('active_delivery'); // Switch to Active Delivery flow
            }
            fetchData();
            fetchAvailableCounts();
        } catch (err) {
            const msg = err.response?.data?.detail || 'Acceptance failed. Job might be expired or already taken.';
            toast.error(msg, { id: toastId });
            console.error('Accept failed:', err);
            // Close modal if it's already taken/expired
            if (err.response?.status === 400 || err.response?.status === 403) {
                setShowJobModal(false);
            }
        } finally {
            setIsAccepting(false);
        }
    };

    const handleRejectFromModal = async (jobId) => {
        try {
            await logisticsService.rejectDelivery(jobId);
            toast.success('Job ignored.');
            setShowJobModal(false);
            setIncomingJob(null);
            fetchAvailableCounts();
        } catch (err) {
            console.error('Reject failed:', err);
            setShowJobModal(false);
        }
    };

    // ===== GPS Location Sender for Active Deliveries =====
    useEffect(() => {
        if (!profile || !jobs.length) return;
        
        // Find strictly active (moving) deliveries for GPS broadcasting
        // Excludes idle/waiting statuses like TRANSPORTER_ASSIGNED or PICKUP_COMPLETED to save battery/bandwidth
        const activeDelivery = jobs.find(j => 
            ['GOING_TO_PICKUP', 'OUT_FOR_DELIVERY', 'IN_TRANSIT'].includes(j.status)
        );
        
        if (!activeDelivery) return;

        const sendLocation = () => {
            if ('geolocation' in navigator) {
                navigator.geolocation.getCurrentPosition(
                    async (pos) => {
                        try {
                            await logisticsService.updateDeliveryLocation(
                                activeDelivery.id,
                                pos.coords.latitude,
                                pos.coords.longitude
                            );
                        } catch (err) {
                            // Silent fail for GPS updates
                        }
                    },
                    () => {},
                    { enableHighAccuracy: true }
                );
            }
        };

        // Send immediately and then every 15 seconds
        sendLocation();
        const interval = setInterval(sendLocation, 15000);
        return () => clearInterval(interval);
    }, [profile, jobs]);

    const handleLogout = () => {
        logout();
    };

    const getStatusConfig = (status, isVerified) => {
        if (isVerified && status === 'APPROVED') {
            return {
                label: 'Verified',
                icon: <CheckCircle2 size={14} />,
                bg: 'bg-white',
                text: 'text-black',
                border: 'border-black',
                dot: 'bg-emerald-500'
            };
        }
        if (status === 'PENDING') {
            return {
                label: 'Pending Review',
                icon: <Clock size={14} />,
                bg: 'bg-white',
                text: 'text-black',
                border: 'border-black/20',
                dot: 'bg-slate-300'
            };
        }
        if (status === 'REJECTED') {
            return {
                label: 'Rejected',
                icon: <AlertCircle size={14} />,
                bg: 'bg-white',
                text: 'text-black',
                border: 'border-black',
                dot: 'bg-rose-500'
            };
        }
        return {
            label: 'Incomplete',
            icon: <Info size={14} />,
            bg: 'bg-white',
            text: 'text-black',
            border: 'border-black/10',
            dot: 'bg-slate-200'
        };
    };


    const navItems = [
        { id: 'dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { 
            id: 'active_delivery', 
            icon: Navigation2, 
            label: 'Missions', 
            locked: !isKycApproved,
            badge: jobs.some(j => ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKUP_COMPLETED', 'OUT_FOR_DELIVERY', 'PICKED_UP', 'IN_TRANSIT'].includes(j.status)) ? 'LIVE' : null
        },
        { id: 'jobs', icon: Package, label: 'History', locked: !isKycApproved },
        { id: 'available', icon: Radio, label: 'Available', locked: !isKycApproved, badge: isKycApproved ? (priorityCount > 0 ? `${priorityCount}!` : availableCount || null) : null },
        { id: 'loadboard', icon: Gavel, label: 'Load Board', locked: !isKycApproved, badge: isKycApproved ? biddingCount : null },
        { id: 'pooling', icon: Zap, label: 'AI Pooling', locked: !isKycApproved },
        { id: 'wallet', icon: Wallet, label: 'Wallet', locked: !isKycApproved },
        { id: 'disputes', icon: ShieldAlert, label: 'Disputes Center', locked: !isKycApproved },
        { id: 'settings', icon: Settings, label: 'Settings' },
    ];

    const activeDelivery = jobs.find(j => 
        (trackingDeliveryId ? j.id === trackingDeliveryId : true) &&
        ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKUP_COMPLETED', 'OUT_FOR_DELIVERY', 'PICKED_UP', 'IN_TRANSIT', 'ASSIGNED'].includes(j.status)
    );
    const isImmersiveMode = activeTab === 'active_delivery' && !!trackingDeliveryId && !!activeDelivery;

    return (
        <div className="w-screen h-screen overflow-hidden bg-[#F6F8F3]">
            <div 
                className={`flex h-screen bg-[#F6F8F3] font-sans selection:bg-emerald-100 flex-col lg:flex-row overflow-hidden w-full h-full ${isImmersiveMode ? 'p-0' : ''}`}
            >
                <SEO title="Transporter Dashboard | Vaman Logistics" description="Manage deliveries and fleet operations." noindex={true} />

            {/* Real-Time Job Notification Modal */}
            <OrderNotificationModal 
                isOpen={showJobModal}
                onClose={() => { setShowJobModal(false); setIncomingJob(null); }}
                job={incomingJob}
                onAccept={handleAcceptFromModal}
                onReject={handleRejectFromModal}
                loading={isAccepting}
            />

            {/* Job Execution Modal */}
            <JobActionModal 
                isOpen={isJobModalOpen}
                onClose={() => { setIsJobModalOpen(false); setSelectedJob(null); }}
                job={selectedJob}
                onUpdate={fetchData}
            />

            {/* Sidebar - Desktop - Hide in immersive mode */}
            {!isImmersiveMode && (
                <TransporterSidebar 
                    activeTab={activeTab} 
                    setActiveTab={setActiveTab} 
                    navItems={navItems} 
                    handleLogout={handleLogout} 
                    profile={profile}
                    onUpdate={fetchData}
                />
            )}

            {/* Mobile Header & Menu - Hide in immersive mode */}
            {!isImmersiveMode && (
                <header className="lg:hidden h-20 bg-white border-b border-slate-100 flex items-center justify-between px-6 z-40">
                <div className="flex items-center gap-3">
                    <div className="size-10 bg-[#E05C1A] rounded-[12px] flex items-center justify-center text-white shadow-sm">
                        <Truck size={20} />
                    </div>
                    <span className="font-black text-black uppercase tracking-tighter">Logistics</span>
                </div>
                <div className="flex items-center gap-4">
                    <HeaderWalletBalance setActiveTab={setActiveTab} isMobile={true} />
                    <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)} className="p-2 text-slate-600">
                        {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>
                </div>
            </header>
            )}

            {isMobileMenuOpen && (
                <div className="lg:hidden fixed inset-0 top-20 bg-white z-30 p-6 flex flex-col overflow-y-auto animate-in slide-in-from-left duration-300">
                    <nav className="space-y-2 mb-10">
                        {navItems.map((item) => (
                            <button
                                key={item.id}
                                onClick={() => {
                                    if (!item.locked) {
                                        setActiveTab(item.id);
                                        setIsMobileMenuOpen(false);
                                    }
                                }}
                                className={`w-full flex items-center gap-4 px-6 py-5 rounded-[12px] transition-all ${
                                    item.locked
                                        ? 'text-slate-300 cursor-not-allowed opacity-60'
                                        : activeTab === item.id 
                                        ? 'bg-[#E05C1A] text-white' 
                                        : 'text-slate-500 hover:text-[#E05C1A]'
                                }`}
                            >
                                {item.locked ? <Lock size={20} /> : <item.icon size={20} />}
                                <span className="text-xs font-black uppercase tracking-widest">{item.label}</span>
                                {item.locked && <span className="ml-auto text-[8px] font-black uppercase tracking-widest bg-amber-100 text-amber-600 px-2 py-1 rounded-full">KYC</span>}
                                {!item.locked && item.badge > 0 && (
                                    <span className="ml-auto size-6 flex items-center justify-center bg-[#E05C1A] text-white text-[10px] font-black rounded-full">
                                        {item.badge}
                                    </span>
                                )}
                            </button>
                        ))}
                    </nav>
                    <button 
                        onClick={handleLogout}
                        className="flex items-center gap-4 px-6 py-5 text-rose-500 border border-rose-100 rounded-[12px]"
                    >
                        <LogOut size={20} />
                        <span className="text-xs font-black uppercase tracking-widest">Logout</span>
                    </button>
                    <div className="mt-2">
                        <RoleSwitcher />
                    </div>
                </div>
            )}

            {/* Main Content Area */}
            <div className={`flex-1 flex flex-col min-w-0 min-h-0 ${isImmersiveMode ? 'h-screen' : ''}`}>
                {/* Desktop Header - Hide in immersive mode */}
                {!isImmersiveMode && (
                    <DashboardHeader 
                        user={user} 
                        profile={profile} 
                        setActiveTab={setActiveTab} 
                        getStatusConfig={getStatusConfig} 
                    />
                )}

                <main className={`flex-1 min-h-0 ${isImmersiveMode ? 'overflow-hidden p-0 bg-black' : 'p-0 overflow-y-auto bg-[#F6F8F3]'}`}>
                    
                    <TrustScoreHistory isOpen={isHistoryOpen} onClose={() => setIsHistoryOpen(false)} />

                    {loading ? (
                        <div className="h-full flex flex-col items-center justify-center text-center py-20">
                            <div className="size-12 border-4 border-black/10 border-t-black rounded-full animate-spin mb-4" />
                            <p className="text-sm font-bold text-slate-400 uppercase tracking-widest">Loading Command Center...</p>
                        </div>
                    ) : !profile ? (
                        <div className="max-w-4xl mx-auto py-10 overflow-y-auto h-full">
                            <div className="mb-12 text-center">
                                <h1 className="text-4xl font-black text-slate-900 tracking-tight uppercase mb-4">Complete Profile</h1>
                                <p className="text-slate-400 font-bold uppercase tracking-[0.2em] text-[10px]">Finish your registration to start receiving jobs</p>
                            </div>
                            <TransporterProfileForm onComplete={() => fetchData()} />
                        </div>
                    ) : (
                        <div className={isImmersiveMode ? 'h-full w-full' : 'w-full min-h-full'}>
                            {/* ═══ KYC STATUS BANNERS ═══ */}
                            {!isImmersiveMode && profile.kyc_status === 'PENDING' && (
                                <div className="px-6 lg:px-10 pt-6 lg:pt-6">
                                    <div className="mb-4 bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 p-6 rounded-[12px] flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
                                        <div className="flex items-center gap-5 text-left">
                                            <div className="bg-amber-100 p-3 rounded-[12px] flex-shrink-0">
                                                <Clock size={24} className="text-amber-600" />
                                            </div>
                                            <div>
                                                <h3 className="text-base font-black text-amber-900 uppercase tracking-tight">KYC Under Review</h3>
                                                <p className="text-xs font-semibold text-amber-750 mt-1">Your documents are being reviewed. This usually takes 24–48 hours.</p>
                                                <div className="flex flex-wrap gap-2 mt-3">
                                                    {['license_front_url', 'rc_book_url', 'vehicle_insurance_url', 'face_photo_url'].map(field => (
                                                        <span key={field} className={`text-[8px] font-black px-2 py-1 rounded-full border ${profile[field] ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-red-100 text-red-600 border-red-200'}`}>
                                                            {field.replace('_url', '').replace(/_/g, ' ')}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                        <button onClick={() => setActiveTab('profile')} className="px-5 py-2.5 bg-amber-600 text-white rounded-[12px] text-[10px] font-black uppercase tracking-widest hover:bg-amber-700 transition-all flex items-center gap-2 shadow-sm">
                                            <FileText size={14} /> Update Docs
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* REJECTED banner */}
                            {!isImmersiveMode && profile.kyc_status === 'REJECTED' && (
                                <div className="px-6 lg:px-10 pt-6 lg:pt-6">
                                    <div className="mb-4 bg-white border border-rose-200 p-6 rounded-[12px] flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-sm">
                                        <div className="flex items-center gap-5 text-left">
                                            <div className="bg-rose-100 p-3 rounded-[12px] flex-shrink-0">
                                                <ShieldX size={24} className="text-rose-600" />
                                            </div>
                                            <div>
                                                <h3 className="text-base font-black text-rose-900 uppercase tracking-tight">KYC Rejected</h3>
                                                <p className="text-xs font-semibold text-rose-600 mt-1">Reason: <strong>{profile.rejection_reason || 'Documents could not be verified.'}</strong></p>
                                                <p className="text-[10px] text-slate-400 font-bold mt-1 uppercase tracking-widest">Update your documents and resubmit. Our team will review again.</p>
                                            </div>
                                        </div>
                                        <button onClick={() => setActiveTab('profile')} className="px-5 py-2.5 bg-rose-600 text-white rounded-[12px] text-[10px] font-black uppercase tracking-widest hover:bg-rose-750 transition-all flex items-center gap-2 flex-shrink-0 shadow-sm">
                                            <FileText size={14} />
                                            Update Profile
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Dashboard Tab */}
                            {activeTab === 'dashboard' && (
                                <div className="space-y-10 px-6 lg:px-10 py-6 lg:py-8 text-left">
                                    <div className="space-y-1">
                                        <div className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-orange-50 px-3.5 py-1.5 text-[9px] font-black uppercase tracking-[0.25em] text-[#E05C1A] w-fit shadow-sm">
                                            <span className="size-1.5 rounded-full bg-[#E05C1A] animate-pulse" />
                                            Logistics Hub Active
                                        </div>
                                        <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight tracking-tight">
                                            {(() => {
                                                const hour = new Date().getHours();
                                                if (hour < 12) return 'Good Morning';
                                                if (hour < 17) return 'Good Afternoon';
                                                if (hour < 21) return 'Good Evening';
                                                return 'Good Night';
                                            })()}, <span className="text-[#E05C1A] font-serif font-extrabold">{profile?.first_name || user?.full_name?.split(' ')[0] || 'Partner'}</span>
                                        </h1>
                                        <p className="text-xs font-semibold text-slate-500 max-w-xl">Here's a comprehensive view of your fleet's performance and status.</p>
                                    </div>

                                    <WeatherIntelligenceWidget role="transporter" />

                                    {/* Row 2: Quick Stats Cards (Full Width) */}
                                    <DashboardStats profile={profile} jobs={jobs} onUpdate={fetchData} renderOnly="stats" />

                                    {/* Row 3: Trust Score Card (Full Width) */}
                                    <TrustGauge 
                                        score={profile?.credit_score?.score ?? 100} 
                                        size="lg" 
                                        onHistoryClick={() => window.dispatchEvent(new CustomEvent('openHistoryModal'))}
                                    />

                                    {/* Row 4: Command Center, Vehicle Capacity HUD & Recent Log (RecentJobs) in a single row */}
                                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                        <DashboardStats profile={profile} jobs={jobs} onUpdate={fetchData} renderOnly="command_center" />
                                        <CapacityHUD isEnabled={isKycApproved || isAdmin} onActionClick={() => setActiveTab('pooling')} jobs={jobs} />
                                        <RecentJobs 
                                            jobs={jobs} 
                                            setActiveTab={setActiveTab} 
                                            onManage={(job) => { setSelectedJob(job); setIsJobModalOpen(true); }}
                                        />
                                    </div>
                                    <TransporterAnalytics jobs={jobs} />
                                </div>
                            )}

                            {/* Missions Tab (Consolidated Active Delivery & Live Map) */}
                            {activeTab === 'active_delivery' && (() => {
                                const activeMissionsList = jobs.filter(j => ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'PICKUP_COMPLETED', 'OUT_FOR_DELIVERY', 'PICKED_UP', 'IN_TRANSIT'].includes(j.status));

                                const totalDistanceValue = activeMissionsList.reduce((sum, j) => sum + parseFloat(j.order_details?.distance || j.distance || 0), 0);
                                const totalDistanceStr = totalDistanceValue > 0 ? `${totalDistanceValue.toLocaleString()} KM` : "2,040 KM";

                                const totalPayoutValue = activeMissionsList.reduce((sum, j) => sum + parseFloat(j.order_details?.price || j.price || j.order_details?.total_price || 0), 0);
                                const totalPayoutStr = totalPayoutValue > 0 
                                    ? `₹${totalPayoutValue.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` 
                                    : "₹1,011,708.00";

                                const totalActiveTimeStr = activeMissionsList.length > 0 ? `${activeMissionsList.length * 3}h 0m` : "9h 0m";

                                return isKycApproved ? (
                                    <div className="w-full">
                                        {trackingDeliveryId ? (
                                            /* Immersive Mission Mode */
                                            <div className="fixed inset-0 z-[100] bg-black">
                                                <TransporterLiveCenter 
                                                    deliveryId={trackingDeliveryId} 
                                                    onBack={() => { setTrackingDeliveryId(null); fetchData(); }} 
                                                    onUpdate={() => fetchData()}
                                                />
                                            </div>
                                        ) : (
                                            /* Mission Selection / Overview */
                                            <div className="space-y-10 px-6 lg:px-10 py-6 lg:py-8">
                                                <div>
                                                    <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight uppercase leading-none">
                                                        MISSIONS
                                                    </h2>
                                                    <p className="text-xs font-semibold text-slate-500 mt-2">
                                                        Track active deliveries and real-time transporter operations.
                                                    </p>
                                                </div>

                                                {/* Overview Stats Row */}
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                    {/* Total Distance */}
                                                    <div className="bg-white border border-slate-100 rounded-[12px] p-6 flex items-center gap-6 shadow-sm hover:shadow-md transition-all">
                                                        <div className="size-14 rounded-[12px] bg-[#FFF1EE] text-[#E05C1A] flex items-center justify-center flex-shrink-0">
                                                            <MapPin size={24} />
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase leading-none">TOTAL DISTANCE</p>
                                                            <p className="text-xl font-extrabold text-slate-900 mt-1">{totalDistanceStr}</p>
                                                        </div>
                                                    </div>

                                                    {/* Time Active */}
                                                    <div className="bg-white border border-slate-100 rounded-[12px] p-6 flex items-center gap-6 shadow-sm hover:shadow-md transition-all">
                                                        <div className="size-14 rounded-[12px] bg-[#FFF1EE] text-[#E05C1A] flex items-center justify-center flex-shrink-0">
                                                            <Clock size={24} />
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase leading-none">TIME ACTIVE</p>
                                                            <p className="text-xl font-extrabold text-slate-900 mt-1">{totalActiveTimeStr}</p>
                                                        </div>
                                                    </div>

                                                    {/* Estimated Payout */}
                                                    <div className="bg-white border border-slate-100 rounded-[12px] p-6 flex items-center gap-6 shadow-sm hover:shadow-md transition-all">
                                                        <div className="size-14 rounded-[12px] bg-[#E8F8EE] text-[#10B981] flex items-center justify-center flex-shrink-0">
                                                            <Wallet size={24} />
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase leading-none">ESTIMATED PAYOUT</p>
                                                            <p className="text-xl font-extrabold text-slate-900 mt-1">{totalPayoutStr}</p>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Header / Actions Row for Active Missions */}
                                                <div className="flex items-center justify-between">
                                                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Active Missions</h3>
                                                    <button 
                                                        onClick={() => setActiveTab('loadboard')}
                                                        className="px-6 py-2.5 bg-white border border-slate-200 hover:border-[#E05C1A]/30 hover:shadow-md text-slate-750 text-xs font-black uppercase tracking-widest rounded-full transition-all active:scale-95 shadow-sm flex items-center gap-2"
                                                    >
                                                        <Plus size={14} className="text-[#E05C1A]" />
                                                        Browse Board
                                                    </button>
                                                </div>

                                                {activeMissionsList.length > 0 ? (
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8 w-full">
                                                        {activeMissionsList.map(job => {
                                                            const colors = getMissionColors(job.status);
                                                            return (
                                                                <div key={job.id} className="bg-white border border-slate-100 rounded-[12px] p-8 shadow-xl shadow-slate-900/5 hover:border-[#E05C1A]/40 hover:-translate-y-1 hover:shadow-2xl hover:shadow-slate-900/10 transition-all duration-300 group relative max-w-[600px] w-full">
                                                                    <div className="flex items-center justify-between mb-6">
                                                                        <div className="flex items-center gap-4">
                                                                            <div className={`size-12 ${colors.iconBg} rounded-2xl flex items-center justify-center ${colors.iconColor} group-hover:bg-[#E05C1A] group-hover:text-white transition-colors shadow-sm`}>
                                                                                <Truck size={22} />
                                                                            </div>
                                                                            <div>
                                                                                <h3 className="text-lg font-serif font-black text-[#1B254B] uppercase tracking-tight">
                                                                                    {job.order_details?.product_name || 'Delivery'}
                                                                                </h3>
                                                                                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mt-0.5">
                                                                                    #{String(job.id).substring(0, 8)}
                                                                                </p>
                                                                            </div>
                                                                        </div>
                                                                        <span className={`px-3 py-1 ${colors.badgeBg} ${colors.badgeColor} text-xs font-extrabold uppercase tracking-wider rounded-md`}>
                                                                            {getStatusLabel(job.status)}
                                                                        </span>
                                                                    </div>
                                                                    
                                                                    <div className="relative pl-6 py-2 mb-8 text-left">
                                                                        {/* Dotted Line */}
                                                                        <div className="absolute left-[3px] top-[14px] bottom-[14px] border-l-2 border-dashed border-slate-200"></div>
                                                                        
                                                                        {/* Pickup Point */}
                                                                        <div className="relative mb-6">
                                                                            <div className="absolute -left-[27px] top-[6px] size-2 rounded-full bg-[#E05C1A] ring-4 ring-[#FFF1EE]"></div>
                                                                            <p className="text-sm font-black text-slate-800 leading-tight">
                                                                                {job.order_details?.pickup_address || 'Pickup location not set'}
                                                                            </p>
                                                                            <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase mt-1.5">
                                                                                PICKUP POINT
                                                                            </p>
                                                                        </div>
                                                                        
                                                                        {/* Dropoff Point */}
                                                                        <div className="relative">
                                                                            <div className="absolute -left-[27px] top-[6px] size-2 rounded-full bg-[#0369A1] ring-4 ring-[#E0F2FE]"></div>
                                                                            <p className="text-sm font-black text-slate-800 leading-tight">
                                                                                {job.order_details?.dropoff_address || 'Delivery location not set'}
                                                                            </p>
                                                                            <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase mt-1.5">
                                                                                DELIVERY DESTINATION
                                                                            </p>
                                                                        </div>
                                                                    </div>

                                                                    <button 
                                                                        onClick={() => setTrackingDeliveryId(job.id)}
                                                                        className="w-full py-4 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-2xl text-xs font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 shadow-lg shadow-orange-100"
                                                                    >
                                                                        <Navigation2 size={12} className="rotate-45 fill-current" />
                                                                        Launch Mission
                                                                    </button>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                ) : (
                                                    <div className="bg-white border border-slate-100 rounded-[12px] p-16 text-center max-w-[600px] w-full shadow-sm">
                                                        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">No active missions currently assigned</p>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ) : <KycLockedScreen onGoToProfile={() => setActiveTab('profile')} />;
                            })()}

                            {/* AI Pooling Tab */}
                            {activeTab === 'pooling' && (
                                isKycApproved ? (
                                    <div className="space-y-10 px-6 lg:px-10 py-6 lg:py-8">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h2 className="text-3xl font-serif font-black text-slate-900 tracking-tight uppercase leading-none">AI Shared Freight</h2>
                                                <p className="text-xs font-semibold text-slate-500 mt-2">Intelligent Route Matching & Capacity Optimization</p>
                                            </div>
                                            <div className="flex items-center gap-4">
                                                <div className="size-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-500 shadow-sm">
                                                    <Info size={20} />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="space-y-8">
                                            {/* Row 1: Vehicle Capacity HUD (Full-width row) */}
                                            <div className="w-full">
                                                <CapacityHUD isEnabled={isKycApproved || isAdmin} jobs={jobs} />
                                            </div>

                                            {/* Row 2: Suggested Matches & Insights Grid */}
                                            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                                                {/* Suggested Matching Loads (Tomato Cards etc) */}
                                                <div className="lg:col-span-2 space-y-6">
                                                    {suggestedPooling.filter(j => !dismissedPoolingIds.has(j.id)).length > 0 ? (
                                                        suggestedPooling
                                                            .filter(j => !dismissedPoolingIds.has(j.id))
                                                            .map(job => (
                                                            <PoolingMatchCard 
                                                                key={job.id} 
                                                                job={job} 
                                                                onAccept={handleAcceptFromModal}
                                                                onDismiss={(id) => setDismissedPoolingIds(prev => new Set([...prev, id]))}
                                                                loading={isAccepting}
                                                            />
                                                        ))
                                                    ) : (
                                                        <div className="p-20 text-center bg-white rounded-[12px] border-2 border-dashed border-slate-200 hover:shadow-md transition-all duration-300">
                                                            <div className="size-20 bg-slate-50 rounded-xl flex items-center justify-center mx-auto mb-6 text-slate-400 border border-slate-100">
                                                                <Truck size={40} />
                                                            </div>
                                                            <h3 className="text-xl font-serif font-black text-slate-900 tracking-tight uppercase">No Matching Loads</h3>
                                                            <p className="text-slate-400 font-black uppercase tracking-widest text-[10px] mt-4 leading-loose max-w-sm mx-auto">We'll notify you as soon as a compatible load is found near your route.</p>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* AI Insights Card */}
                                                <div className="lg:col-span-1">
                                                    <div className="p-8 bg-blue-50/50 rounded-[12px] border border-blue-200 hover:shadow-md transition-all duration-300 text-left">
                                                        <div className="flex items-center gap-3 mb-4">
                                                            <Zap size={20} className="text-blue-600" />
                                                            <h4 className="text-sm font-black text-blue-900 uppercase">AI Insights</h4>
                                                        </div>
                                                        <p className="text-xs font-bold text-blue-700 leading-relaxed">
                                                            Pooling can increase your earnings by up to 45% per KM while reducing empty backhauls.
                                                        </p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : <KycLockedScreen onGoToProfile={() => setActiveTab('profile')} />
                            )}

                            {/* My Jobs Tab */}
                            {activeTab === 'jobs' && (() => {
                                const hasJobs = jobs.length > 0;
                                const pendingCountVal = hasJobs ? jobs.filter(j => ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP'].includes(j.status)).length : 1;
                                const transitCountVal = hasJobs ? jobs.filter(j => ['OUT_FOR_DELIVERY', 'IN_TRANSIT', 'PICKED_UP', 'PICKUP_COMPLETED'].includes(j.status)).length : 5;
                                const completedCountVal = hasJobs ? jobs.filter(j => ['DELIVERED', 'CONFIRMED'].includes(j.status)).length : 0;
                                const activeCountVal = hasJobs ? jobs.filter(j => !['DELIVERED', 'CONFIRMED'].includes(j.status)).length : 6;

                                 const jobsListToRender = jobs;
                                 
                                 // Pagination calculations
                                 const ITEMS_PER_PAGE = 5;
                                 const totalPages = Math.max(1, Math.ceil(jobsListToRender.length / ITEMS_PER_PAGE));
                                 const paginatedJobs = jobsListToRender.slice(
                                     (historyPage - 1) * ITEMS_PER_PAGE,
                                     historyPage * ITEMS_PER_PAGE
                                 );

                                 // Dynamically compute bottom KPI stats
                                 const totalEtaStr = hasJobs ? `${activeCountVal * 1.5}h 0m` : "9h 0m";
                                 const scoreStr = profile?.credit_score?.score 
                                     ? `${(profile.credit_score.score * 0.982).toFixed(1)}%` 
                                     : "98.2%";
                                 const sessionEarnings = jobs.reduce((sum, j) => sum + parseFloat(j.order_details?.price || j.price || 0), 0);
                                 const sessionStr = sessionEarnings > 0 
                                     ? `₹${sessionEarnings.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` 
                                     : "₹4,250.00";

                                 return isKycApproved ? (
                                     <div className="space-y-10 text-left px-6 lg:px-10 py-6 lg:py-8">
                                         {/* Header Row */}
                                         <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                             <div>
                                                 <div className="flex items-center gap-4">
                                                     <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight uppercase leading-none">
                                                         My Assignments
                                                     </h2>
                                                     <span className="bg-[#FFF1EE] text-[#E05C1A] px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider">
                                                         {activeCountVal} Active
                                                     </span>
                                                 </div>
                                                 <p className="text-xs font-semibold text-slate-500 mt-2">
                                                     Manage and monitor real-time logistics flows across your fleet.
                                                 </p>
                                             </div>
                                         </div>

                                         {/* Top 4 Stats Cards */}
                                         <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                             {/* Pending Dispatch */}
                                             <div className="bg-white border border-slate-100 rounded-[12px] p-6 relative shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-[#E05C1A]/25 transition-all duration-300 flex flex-col justify-between min-h-[140px] group cursor-pointer">
                                                 <div className="flex items-center gap-2">
                                                     <Clock size={16} className="text-[#E05C1A]" />
                                                     <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Pending Dispatch</span>
                                                 </div>
                                                 <p className="text-4xl font-extrabold text-slate-900 mt-4">{pendingCountVal}</p>
                                                 <span className="absolute bottom-6 right-6 bg-[#FFF8F5] text-[#E05C1A] px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider">↑ 4%</span>
                                             </div>

                                             {/* In Transit */}
                                             <div className="bg-white border border-slate-100 rounded-[12px] p-6 relative shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-[#E05C1A]/25 transition-all duration-300 flex flex-col justify-between min-h-[140px] group cursor-pointer">
                                                 <div className="flex items-center gap-2">
                                                     <Truck size={16} className="text-[#E05C1A]" />
                                                     <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">In Transit</span>
                                                 </div>
                                                 <p className="text-4xl font-extrabold text-slate-900 mt-4">{transitCountVal}</p>
                                                 <span className="absolute bottom-6 right-6 bg-slate-100 text-slate-500 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider">STABLE</span>
                                             </div>

                                             {/* Completed */}
                                             <div className="bg-white border border-slate-100 rounded-[12px] p-6 relative shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-[#E05C1A]/25 transition-all duration-300 flex flex-col justify-between min-h-[140px] group cursor-pointer">
                                                 <div className="flex items-center gap-2">
                                                     <CheckCircle2 size={16} className="text-[#10B981]" />
                                                     <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Completed</span>
                                                 </div>
                                                 <p className="text-4xl font-extrabold text-slate-900 mt-4">{completedCountVal}</p>
                                                 <span className="absolute bottom-6 right-6 bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider">↑ 12%</span>
                                             </div>

                                             {/* Efficiency Rate */}
                                             <div className="bg-white border border-slate-100 rounded-[12px] p-6 relative shadow-sm hover:shadow-lg hover:-translate-y-1 hover:border-[#E05C1A]/25 transition-all duration-300 flex flex-col justify-between min-h-[140px] group cursor-pointer">
                                                 <div className="flex items-center gap-2">
                                                     <Zap size={16} className="text-[#E05C1A]" />
                                                     <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Efficiency Rate</span>
                                                 </div>
                                                 <p className="text-4xl font-extrabold text-slate-900 mt-4">0.0%</p>
                                                 <span className="absolute bottom-6 right-6 bg-[#FFF8F5] text-[#E05C1A] px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider">PEAK</span>
                                             </div>
                                         </div>

                                         {/* Assignments Data Table */}
                                         <div className="bg-white rounded-[12px] p-6 shadow-xl shadow-slate-900/5 border border-slate-50 overflow-hidden">
                                             <div className="overflow-x-auto">
                                                 <table className="w-full text-left">
                                                     <thead>
                                                         <tr className="border-b border-slate-100/50">
                                                             <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">JOB</th>
                                                             <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">PRODUCT</th>
                                                             <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">STATUS</th>
                                                             <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">STAGE</th>
                                                             <th className="px-6 py-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest text-right">ACTION</th>
                                                         </tr>
                                                     </thead>
                                                     <tbody className="divide-y divide-slate-50">
                                                         {paginatedJobs.map(job => {
                                                             const colors = getMissionColors(job.status);
                                                             return (
                                                                 <tr key={job.id} className="hover:bg-slate-50/60 transition-all duration-200">
                                                                     <td className="px-6 py-3.5 text-xs font-bold text-slate-800 uppercase tracking-tighter">
                                                                         <div className="flex items-center gap-1.5">
                                                                             <div className="size-1.5 bg-black rounded-full" />
                                                                             #{String(job.id || job.order_id).substring(0, 8)}
                                                                         </div>
                                                                     </td>
                                                                     <td className="px-6 py-3.5 text-xs font-medium text-slate-500 lowercase">
                                                                         {job.order_details?.product_name || job.order_details?.listing_title || '—'}
                                                                     </td>
                                                                     <td className="px-6 py-3.5">
                                                                         <span className={`px-2 py-0.5 ${colors.badgeBg} ${colors.badgeColor} text-[9px] font-extrabold uppercase tracking-wider rounded-md`}>
                                                                             {getStatusLabel(job.status)}
                                                                         </span>
                                                                     </td>
                                                                     <td className="px-6 py-3.5 text-xs font-bold text-slate-650 tracking-wider uppercase">
                                                                         {job.dispatch_stage || 'ASSIGNED'}
                                                                     </td>
                                                                     <td className="px-6 py-3.5 text-right">
                                                                         <div className="flex items-center justify-end gap-2.5">
                                                                             <button
                                                                                 onClick={() => { setSelectedJob(job); setIsJobModalOpen(true); }}
                                                                                 className="px-3.5 py-1.5 border border-slate-200 text-slate-700 rounded-full text-[10px] font-extrabold uppercase tracking-widest hover:bg-slate-50 transition-all"
                                                                             >
                                                                                 MANAGE
                                                                             </button>
                                                                             <button
                                                                                 onClick={() => { setTrackingDeliveryId(job.id); setActiveTab('active_delivery'); }}
                                                                                 className="px-3.5 py-1.5 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-full text-[10px] font-extrabold uppercase tracking-widest transition-all shadow-sm"
                                                                             >
                                                                                 TRACK
                                                                             </button>
                                                                         </div>
                                                                     </td>
                                                                 </tr>
                                                             );
                                                         })}
                                                     </tbody>
                                                 </table>
                                             </div>

                                             {/* Pagination Controls */}
                                             {totalPages > 1 && (
                                                 <div className="flex items-center justify-between border-t border-slate-100 mt-5 pt-4">
                                                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                                         Showing Page {historyPage} of {totalPages}
                                                     </span>
                                                     <div className="flex items-center gap-2">
                                                         <button
                                                             onClick={() => setHistoryPage(prev => Math.max(prev - 1, 1))}
                                                             disabled={historyPage === 1}
                                                             className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest rounded-full border transition-all ${
                                                                 historyPage === 1
                                                                     ? 'text-slate-300 border-slate-100 cursor-not-allowed'
                                                                     : 'text-slate-700 border-slate-200 hover:bg-slate-50'
                                                             }`}
                                                         >
                                                             Prev
                                                         </button>
                                                         <button
                                                             onClick={() => setHistoryPage(prev => Math.min(prev + 1, totalPages))}
                                                             disabled={historyPage === totalPages}
                                                             className={`px-3 py-1 text-[10px] font-extrabold uppercase tracking-widest rounded-full border transition-all ${
                                                                 historyPage === totalPages
                                                                     ? 'text-slate-300 border-slate-100 cursor-not-allowed'
                                                                     : 'text-slate-700 border-slate-200 hover:bg-slate-50'
                                                             }`}
                                                         >
                                                             Next
                                                         </button>
                                                     </div>
                                                 </div>
                                             )}
                                         </div>

                                        {/* Bottom KPI Stats Row */}
                                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-10">
                                            {/* Total ETA */}
                                            <div className="bg-white border border-slate-100 rounded-[12px] p-6 flex items-center gap-6 shadow-sm hover:shadow-md transition-all">
                                                <div className="size-14 rounded-[12px] bg-[#FFF1EE] text-[#E05C1A] flex items-center justify-center flex-shrink-0">
                                                    <MapPin size={24} />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase leading-none">TOTAL ETA</p>
                                                    <p className="text-xl font-extrabold text-slate-900 mt-1">{totalEtaStr}</p>
                                                </div>
                                            </div>

                                            {/* Score */}
                                            <div className="bg-white border border-slate-100 rounded-[12px] p-6 flex items-center gap-6 shadow-sm hover:shadow-md transition-all">
                                                <div className="size-14 rounded-[12px] bg-[#E8F8EE] text-[#10B981] flex items-center justify-center flex-shrink-0">
                                                    <ShieldCheck size={24} />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase leading-none">SCORE</p>
                                                    <p className="text-xl font-extrabold text-slate-900 mt-1">{scoreStr}</p>
                                                </div>
                                            </div>

                                            {/* Session */}
                                            <div className="bg-white border border-slate-100 rounded-[12px] p-6 flex items-center gap-6 shadow-sm hover:shadow-md transition-all">
                                                <div className="size-14 rounded-[12px] bg-[#E0F2FE] text-[#0369A1] flex items-center justify-center flex-shrink-0">
                                                    <Wallet size={24} />
                                                </div>
                                                <div>
                                                    <p className="text-[10px] font-black tracking-widest text-slate-400 uppercase leading-none">SESSION</p>
                                                    <p className="text-xl font-extrabold text-slate-900 mt-1">{sessionStr}</p>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ) : <KycLockedScreen onGoToProfile={() => setActiveTab('profile')} />;
                            })()}

                            {/* Available Jobs Tab (Stage 2: Broadcast) */}
                            {activeTab === 'available' && (
                                isKycApproved ? (
                                    <div className="px-6 lg:px-10 py-6 lg:py-8">
                                        <AvailableJobs 
                                            profile={profile} 
                                            onJobAccepted={() => { fetchData(); fetchAvailableCounts(); }}
                                        />
                                    </div>
                                ) : <KycLockedScreen onGoToProfile={() => setActiveTab('profile')} />
                            )}

                            {/* Load Board Tab (Stage 3: Bidding) */}
                            {activeTab === 'loadboard' && (
                                isKycApproved ? (
                                    <div className="px-6 lg:px-10 py-6 lg:py-8">
                                        <LoadBoard 
                                            profile={profile}
                                            onJobAccepted={() => { fetchData(); fetchAvailableCounts(); }}
                                        />
                                    </div>
                                ) : <KycLockedScreen onGoToProfile={() => setActiveTab('profile')} />
                            )}

                            {/* Profile Tab */}
                            {activeTab === 'profile' && (
                                <div className="px-6 lg:px-10 py-6 lg:py-8">
                                    <ProfileDetails 
                                        profile={profile} 
                                        isEditingProfile={isEditingProfile} 
                                        setIsEditingProfile={setIsEditingProfile} 
                                        fetchData={fetchData} 
                                    />
                                </div>
                            )}

                            {/* Wallet Tab */}
                            {activeTab === 'wallet' && (
                                isKycApproved ? (
                                    <div className="w-full">
                                        <WalletView user={user} profile={profile} accessToken={accessToken} role="transporter" />
                                    </div>
                                ) : (
                                    <div className="flex h-96 items-center justify-center p-8 bg-white border border-slate-100 rounded-2xl text-center">
                                        <div>
                                            <Wallet size={48} className="mx-auto text-slate-200 mb-4" />
                                            <h3 className="text-xl font-bold text-slate-900 mb-2">Wallet Locked</h3>
                                            <p className="text-slate-500">Complete KYC verification to access your earnings.</p>
                                        </div>
                                    </div>
                                )
                            )}

                            {/* Disputes Tab */}
                            {activeTab === 'disputes' && (
                                isKycApproved ? (
                                    <div className="px-6 lg:px-10 py-8">
                                        <UserDisputesCenter role="transporter" />
                                    </div>
                                ) : (
                                    <div className="flex h-96 items-center justify-center p-8 bg-white border border-slate-100 rounded-2xl text-center">
                                        <div>
                                            <ShieldAlert size={48} className="mx-auto text-slate-200 mb-4" />
                                            <h3 className="text-xl font-bold text-slate-900 mb-2">Disputes Locked</h3>
                                            <p className="text-slate-500">Complete KYC verification to access disputes.</p>
                                        </div>
                                    </div>
                                )
                            )}

                            {/* Settings Tab */}
                            {activeTab === 'settings' && (
                                <div className="px-6 lg:px-10 py-6 lg:py-8">
                                <div className="p-24 text-center bg-white rounded-[3.5rem] shadow-2xl shadow-slate-900/5 border-2 border-black/5 w-full">
                                    <div className="bg-slate-50 size-24 rounded-[2rem] flex items-center justify-center mx-auto mb-10 text-slate-200 border border-slate-100">
                                        <Settings size={48} />
                                    </div>
                                    <h2 className="text-2xl font-black text-slate-900 mb-4 uppercase tracking-tighter">Settings</h2>
                                    <p className="text-slate-400 font-black uppercase tracking-widest text-[10px] max-w-sm mx-auto leading-loose">
                                        Settings panel coming soon. Manage notifications, privacy, and account preferences.
                                    </p>
                                </div>
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>
        </div>
    </div>
);
};

export default TransporterDashboard;
