import React, { useState, useEffect, useRef } from 'react';
import { Bell, CheckCircle2, Info, AlertCircle, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import marketService from '../../services/market';
import { useAuth } from '../../context/AuthContext';
import { playNotificationSound } from '../../utils/notificationSound';

const NotificationBell = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const ws = useRef(null);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
        };
    }, [isOpen]);

    const fetchNotifications = async () => {
        try {
            const data = await marketService.getNotifications();
            setNotifications(data.notifications);
            setUnreadCount(data.unread_count);
        } catch (err) {
            console.error("Failed to fetch notifications:", err);
        }
    };

    useEffect(() => {
        const userId = user?.user_id || user?.id;
        if (!userId) return;

        fetchNotifications();

        let socket = null;
        let isCleanup = false;

        // Small delay to prevent rapid StrictMode mount/unmount cycle errors
        const timeoutId = setTimeout(() => {
            if (isCleanup) return;

            const token = localStorage.getItem('access_token');
            const wsUrl = marketService.getNotificationWebSocketUrl(userId, token);
            socket = new WebSocket(wsUrl);
            ws.current = socket;

            socket.onopen = () => {
                console.log("Notification WebSocket connected for user:", userId);
            };

            socket.onmessage = (event) => {
                const data = JSON.parse(event.data);
                if (data.type === 'NOTIFICATION' && data.payload) {
                    const newNotif = data.payload;
                    setNotifications(prev => [newNotif, ...prev.filter(n => n.id !== newNotif.id).slice(0, 49)]);
                    setUnreadCount(prev => prev + 1);
                    playNotificationSound();

                    if ("Notification" in window && Notification.permission === "granted") {
                        new Notification("Marketplace Update", { body: newNotif.message });
                    }
                } else if (data.type === 'CREDIT_SCORE_UPDATE' && data.payload) {
                    // Dispatch custom event so Dashboards can update their UI instantly
                    window.dispatchEvent(new CustomEvent('creditScoreUpdate', { detail: data.payload }));
                    playNotificationSound();
                    
                    if ("Notification" in window && Notification.permission === "granted") {
                        new Notification("Trust Score Updated", { body: `Your trust score has been updated. Reason: ${data.payload.reason}` });
                    }
                }
            };

            socket.onerror = () => {
                // WS errors are non-fatal: logged as warn to reduce console noise.
                // These typically occur when the backend is restarting or the token expired.
                console.warn("Notification WebSocket connection failed for user:", userId);
            };

            socket.onclose = (event) => {
                console.log("Notification WebSocket closed:", event.code, event.reason);
            };
        }, 100);

        return () => {
            isCleanup = true;
            clearTimeout(timeoutId);
            if (socket) {
                console.log("Cleaning up Notification WebSocket...");
                // Only close if it's actually in an articulable state
                if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
                    socket.close();
                }
            }
        };
    }, [user?.user_id]);

    const handleMarkAsRead = async (id, e) => {
        if (e) e.stopPropagation();
        try {
            await marketService.markNotificationAsRead(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
            setUnreadCount(prev => Math.max(0, prev - 1));
        } catch (err) {
            console.error("Failed to mark as read:", err);
        }
    };

    const handleMarkAllAsRead = async (e) => {
        if (e) e.stopPropagation();
        const unread = notifications.filter(n => !n.is_read);
        if (unread.length === 0) return;
        try {
            await Promise.all(unread.map(n => marketService.markNotificationAsRead(n.id)));
            setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
            setUnreadCount(0);
        } catch (err) {
            console.error("Failed to mark all as read:", err);
        }
    };

    const handleNotificationClick = (notification) => {
        handleMarkAsRead(notification.id);
        if (notification.link) {
            navigate(notification.link);
        }
        setIsOpen(false);
    };

    const getIcon = (type) => {
        switch (type) {
            case 'WINNER_NOTIFICATION': return <CheckCircle2 size={16} className="text-green-500" />;
            case 'STATUS_UPDATE': return <Info size={16} className="text-blue-500" />;
            default: return <Bell size={16} className="text-slate-400" />;
        }
    };

    if (!user) return null;

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                onClick={() => setIsOpen(!isOpen)}
                className={`p-3 rounded-2xl transition-all relative ${isOpen ? 'bg-primary text-slate-900 shadow-lg shadow-primary/20' : 'bg-slate-50 text-slate-400 hover:bg-slate-100 hover:text-slate-600'}`}
            >
                <Bell size={20} />
                {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 size-5 bg-red-500 text-white text-[10px] font-black rounded-full border-2 border-white flex items-center justify-center animate-bounce">
                        {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                )}
            </button>

            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="fixed sm:absolute top-16 sm:top-auto right-4 sm:right-0 left-4 sm:left-auto mt-2 sm:mt-4 w-auto sm:w-80 bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden z-50 origin-top-right"
                    >
                        <div className="p-4 border-b border-slate-50 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <h3 className="text-sm font-black text-slate-900 uppercase tracking-widest">Notifications</h3>
                                {unreadCount > 0 && (
                                    <span className="text-[10px] font-bold text-primary px-2 py-0.5 bg-primary/10 rounded-full">{unreadCount} New</span>
                                )}
                            </div>
                            {unreadCount > 0 && (
                                <button
                                    onClick={handleMarkAllAsRead}
                                    className="text-[9px] font-black uppercase tracking-wider text-primary hover:underline"
                                >
                                    Mark all as read
                                </button>
                            )}
                        </div>

                        <div className="max-h-96 overflow-y-auto">
                            {notifications.length === 0 ? (
                                <div className="p-10 text-center space-y-3">
                                    <div className="size-12 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto text-slate-300">
                                        <Bell size={24} />
                                    </div>
                                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">No notifications yet</p>
                                </div>
                            ) : (
                                notifications.map((notif) => (
                                    <div
                                        key={notif.id}
                                        onClick={() => handleNotificationClick(notif)}
                                        className={`p-3 sm:p-4 border-b border-slate-50 hover:bg-slate-50 transition-all cursor-pointer flex gap-3 sm:gap-4 ${!notif.is_read ? 'bg-primary/5' : ''}`}
                                    >
                                        <div className="size-9 sm:size-10 rounded-xl bg-white border border-slate-100 shadow-sm flex items-center justify-center shrink-0">
                                            {getIcon(notif.type)}
                                        </div>
                                        <div className="flex-1 min-w-0 space-y-1">
                                            <p className={`text-xs font-bold transition-colors break-words ${!notif.is_read ? 'text-slate-900' : 'text-slate-500'}`}>
                                                {notif.message}
                                            </p>
                                            <p className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                                                {new Date(notif.timestamp).toLocaleString()}
                                            </p>
                                        </div>
                                        {!notif.is_read ? (
                                            <button
                                                onClick={(e) => handleMarkAsRead(notif.id, e)}
                                                className="p-1 sm:p-1.5 rounded-lg text-slate-300 hover:text-primary hover:bg-slate-100 transition-colors shrink-0 self-center"
                                                title="Mark as read"
                                            >
                                                <CheckCircle2 size={16} />
                                            </button>
                                        ) : (
                                            <div className="size-2 bg-transparent shrink-0" />
                                        )}
                                    </div>
                                ))
                            )}
                        </div>

                        {notifications.length > 0 && (
                            <div className="p-3 bg-slate-50 text-center">
                                <button
                                    onClick={() => {
                                        const path = user?.role === 'buyer' ? '/buyer-dashboard' : 
                                                     user?.role === 'seller' ? '/seller-dashboard' : '/farmer-dashboard';
                                        navigate(`${path}?tab=notifications`);
                                        setIsOpen(false);
                                    }}
                                    className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-primary transition-colors flex items-center justify-center gap-2 mx-auto"
                                >
                                    View All Notifications <ExternalLink size={10} />
                                </button>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

export default NotificationBell;
