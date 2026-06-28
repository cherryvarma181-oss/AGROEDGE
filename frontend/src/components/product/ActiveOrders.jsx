import React from 'react';
import { motion } from 'framer-motion';
import { Package, Users, PhoneCall, Phone } from 'lucide-react';
import OrderTracking from './OrderTracking';

const ActiveOrders = ({ listing, isOwner, getMediaUrl, orderId }) => {
    if (listing.price_type !== 'FIXED' || !listing.listing_orders || listing.listing_orders.length === 0) {
        return null;
    }

    const ordersToDisplay = orderId 
        ? listing.listing_orders.filter(order => String(order.id) === String(orderId))
        : listing.listing_orders;

    if (ordersToDisplay.length === 0) return null;

    return (
        <div className="space-y-6">
            <div className="flex items-center gap-3 px-2">
                <div className="p-2 bg-primary/10 rounded-xl text-primary">
                    <Package size={24} />
                </div>
                <div>
                    <h2 className="text-2xl font-black text-slate-900 tracking-tight">
                        {orderId ? 'Order Details' : `Active Orders (${ordersToDisplay.length})`}
                    </h2>
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">
                        {orderId ? 'Track Purchase' : 'Partial & Full Purchases'}
                    </p>
                </div>
            </div>
            <div className="grid grid-cols-1 gap-6">
                {ordersToDisplay.map((order, idx) => (
                    <motion.div
                        key={order.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.1 }}
                        className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-8 flex flex-col xl:flex-row gap-10"
                    >
                        <div className="flex-1 space-y-8">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Order ID</p>
                                    <p className="text-xs font-bold text-slate-900">#{order.id.split('-')[0].toUpperCase()}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Purchased On</p>
                                    <p className="text-xs font-bold text-slate-900">{new Date(order.created_at).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true })}</p>
                                </div>
                            </div>
                            <OrderTracking listing={listing} order={order} isOwner={isOwner} getMediaUrl={getMediaUrl} />
                        </div>

                        <div className="w-px bg-slate-100 hidden xl:block" />

                        <div className="xl:w-[350px] space-y-6">
                            <div className="bg-slate-50 rounded-3xl p-6 space-y-4">
                                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Buyer Details</p>
                                <div className="flex items-center gap-4">
                                    <div className="size-12 rounded-2xl bg-white border border-slate-100 flex items-center justify-center text-slate-400">
                                        <Users size={20} />
                                    </div>
                                    <div>
                                        <p className="text-sm font-black text-slate-900">{order.buyer_full_name || order.buyer_username}</p>
                                        <p className="text-[10px] font-bold text-slate-400">@{order.buyer_username}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="size-12 rounded-2xl bg-primary flex items-center justify-center text-white shadow-lg shadow-primary/20">
                                        <PhoneCall size={20} />
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-black text-slate-400 uppercase">Mobile Number</p>
                                        <p className="text-sm font-black text-slate-900">{order.buyer_mobile || 'N/A'}</p>
                                    </div>
                                    <a
                                        href={`tel:${order.buyer_mobile}`}
                                        className="ml-auto p-3 bg-slate-900 text-white rounded-xl hover:bg-primary transition-colors"
                                    >
                                        <Phone size={16} />
                                    </a>
                                </div>
                            </div>

                            <div className="bg-primary/5 rounded-3xl p-6 border border-primary/10">
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <p className="text-[10px] font-black text-primary uppercase">Quantity Sold</p>
                                        <p className="text-xl font-black text-slate-900">{order.quantity} {listing.unit}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-[10px] font-black text-slate-400 uppercase">Item Total</p>
                                        <p className="text-lg font-black text-slate-900">₹{Number(order.settled_price || order.total_price || 0).toLocaleString()}</p>
                                    </div>
                                </div>
                                <div className="space-y-2 mb-4 border-t border-primary/10 pt-4">
                                    <div className="flex justify-between items-center text-xs font-bold text-slate-500">
                                        <span>Platform Fee</span>
                                        <span className="text-rose-500">-₹{Number(order.platform_fee || 0).toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-xs font-bold text-slate-500">
                                        <span>GST (18% on Fee)</span>
                                        <span className="text-rose-500">-₹{Number(order.platform_gst || 0).toLocaleString()}</span>
                                    </div>
                                </div>
                                <div className="flex justify-between items-center border-t border-primary/20 pt-4 mt-2">
                                    <p className="text-[10px] font-black text-primary uppercase">Net Settled</p>
                                    <p className="text-2xl font-black text-emerald-600">
                                        ₹{(Number(order.settled_price || order.total_price || 0) - Number(order.platform_fee || 0) - Number(order.platform_gst || 0)).toLocaleString()}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                ))}
            </div>
        </div>
    );
};

export default ActiveOrders;
