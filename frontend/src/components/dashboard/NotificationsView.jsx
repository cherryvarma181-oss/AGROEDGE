import React, { useState, useEffect } from 'react';
import { Bell, CheckCircle2, Info, AlertCircle, RefreshCw, ArrowLeft, Trash2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import marketService from '../../services/market';
import { useAuth } from '../../context/AuthContext';

const NotificationsView = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [notifications, setNotifications] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchNotifications = async () => {
        setLoading(true);
        try {
            const data = await marketService.getNotifications();
            setNotifications(data.notifications || []);
        } catch (err) {
            console.error("Failed to fetch notifications:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchNotifications();
    }, []);

    const handleMarkAsRead = async (id, e) => {
        if (e) e.stopPropagation();
        try {
            await marketService.markNotificationAsRead(id);
            setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
        } catch (err) {
            console.error("Failed to mark as read:", err);
        }
    };

    const handleMarkAllAsRead = async () => {
        const unread = notifications.filter(n => !n.is_read);
        if (unread.length === 0) return;
        try {
            await Promise.all(unread.map(n => marketService.markNotificationAsRead(n.id)));
            setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
        } catch (err) {
            console.error("Failed to mark all as read:", err);
        }
    };

    const handleDeleteNotification = async (id, e) => {
        if (e) e.stopPropagation();
        if (!window.confirm("Are you sure you want to delete this notification?")) return;
        try {
            await marketService.deleteNotification(id);
            setNotifications(prev => prev.filter(n => n.id !== id));
        } catch (err) {
            console.error("Failed to delete notification:", err);
            alert("Failed to delete notification. Please try again.");
        }
    };

    const handleNotificationClick = (notification) => {
        handleMarkAsRead(notification.id);
        if (notification.link) {
            navigate(notification.link);
        }
    };

    const getIcon = (type) => {
        switch (type) {
            case 'WINNER_NOTIFICATION': return <CheckCircle2 size={20} className="text-green-500" />;
            case 'STATUS_UPDATE': return <Info size={20} className="text-blue-500" />;
            default: return <Bell size={20} className="text-slate-400" />;
        }
    };

    return (
        <div className="max-w-4xl mx-auto p-0 sm:p-4 md:p-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6 sm:mb-8">
                <div className="flex items-center flex-wrap gap-2.5 sm:gap-6">
                    <button 
                        onClick={() => {
                            const path = user?.role === 'buyer' ? '/buyer-dashboard?tab=browse' : 
                                         user?.role === 'seller' ? '/seller-dashboard?tab=dashboard' : '/farmer-dashboard?tab=dashboard';
                            navigate(path);
                        }}
                        className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-xl shadow-sm border border-slate-100 hover:bg-slate-50 transition-all text-slate-500 hover:text-primary group text-[10px] font-black uppercase tracking-widest shrink-0"
                    >
                        <ArrowLeft size={16} className="group-hover:-translate-x-1 transition-transform" />
                        Back
                    </button>
                    <div className="min-w-0">
                        <h2 className="text-lg xs:text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-tight break-words">Notifications Center</h2>
                        <p className="text-[10px] sm:text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">Your recent alerts and updates</p>
                    </div>
                </div>
                <div className="flex items-center gap-2 self-end sm:self-auto">
                    {notifications.some(n => !n.is_read) && (
                        <button
                            onClick={handleMarkAllAsRead}
                            className="px-3 py-1.5 bg-white rounded-xl shadow-sm border border-slate-100 hover:bg-slate-50 transition-colors text-[10px] font-bold text-slate-600 uppercase tracking-wider"
                        >
                            Mark all as read
                        </button>
                    )}
                    <button 
                        onClick={fetchNotifications}
                        className="p-2 bg-white rounded-xl shadow-sm border border-slate-100 hover:bg-slate-50 transition-colors text-slate-500"
                    >
                        <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="flex items-center justify-center py-20">
                    <div className="animate-spin size-8 border-4 border-blue-500 border-t-transparent rounded-full" />
                </div>
            ) : notifications.length === 0 ? (
                <div className="bg-white rounded-[2.5rem] border border-slate-100 p-20 text-center shadow-xl shadow-slate-900/5">
                    <div className="size-20 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-6">
                        <Bell size={32} className="text-slate-300" />
                    </div>
                    <h3 className="text-xl font-black text-slate-900 mb-2">You're all caught up!</h3>
                    <p className="text-slate-500 font-medium">There are no new notifications at the moment.</p>
                </div>
            ) : (
                <div className="space-y-4">
                    <AnimatePresence>
                        {notifications.map((notif, idx) => (
                            <motion.div
                                key={notif.id}
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: idx * 0.05 }}
                                onClick={() => handleNotificationClick(notif)}
                                className={`group p-4 sm:p-6 rounded-3xl border transition-all cursor-pointer flex gap-3.5 sm:gap-5 items-start sm:items-center flex-col sm:flex-row shadow-sm hover:shadow-md ${
                                    !notif.is_read 
                                        ? 'bg-white border-blue-100 shadow-blue-900/5' 
                                        : 'bg-slate-50/50 border-slate-100 opacity-75 hover:opacity-100'
                                }`}
                            >
                                <div className={`size-12 rounded-2xl flex items-center justify-center shrink-0 shadow-inner ${
                                    !notif.is_read ? 'bg-blue-50' : 'bg-white border border-slate-100'
                                }`}>
                                    {getIcon(notif.type)}
                                </div>
                                
                                <div className="flex-1 min-w-0 space-y-1.5 w-full">
                                    <div className="flex items-start justify-between gap-4">
                                        <h4 className={`text-sm md:text-base font-bold leading-tight break-words ${
                                            !notif.is_read ? 'text-slate-900' : 'text-slate-600'
                                        }`}>
                                            {notif.message}
                                        </h4>
                                        {!notif.is_read && (
                                            <div className="size-2.5 bg-blue-500 rounded-full shrink-0 shadow-[0_0_8px_rgba(59,130,246,0.6)]" />
                                        )}
                                    </div>
                                    <p className="text-[10px] sm:text-xs font-black text-slate-400 uppercase tracking-widest">
                                        {new Date(notif.timestamp).toLocaleString('en-IN', {
                                            day: 'numeric', month: 'short', year: 'numeric',
                                            hour: '2-digit', minute: '2-digit'
                                        })}
                                    </p>
                                </div>
                                
                                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                                    {!notif.is_read && (
                                        <button
                                            onClick={(e) => handleMarkAsRead(notif.id, e)}
                                            className="p-2 bg-blue-50 hover:bg-blue-100 text-blue-600 rounded-xl transition-all"
                                            title="Mark as read"
                                        >
                                            <CheckCircle2 size={16} />
                                        </button>
                                    )}
                                    <button
                                        onClick={(e) => handleDeleteNotification(notif.id, e)}
                                        className="p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded-xl transition-all"
                                        title="Delete notification"
                                    >
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </motion.div>
                        ))}
                    </AnimatePresence>
                </div>
            )}
        </div>
    );
};

export default NotificationsView;
