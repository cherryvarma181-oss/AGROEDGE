import React from 'react';
import { Navigation2 } from 'lucide-react';

const RecentJobs = ({ jobs, setActiveTab, onManage }) => {
    return (
        <div className="w-full h-full flex flex-col justify-between bg-white border-2 border-slate-200 rounded-[12px] p-6 shadow-sm overflow-hidden relative group hover:shadow-md hover:border-[#E05C1A] transition-all duration-300">
            <div className="flex-1 flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between mb-6 pb-4 border-b border-slate-100">
                    <div className="text-left">
                        <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-0.5">Recent Activities</p>
                        <h4 className="text-lg font-black text-slate-900 uppercase tracking-tighter leading-none">Recent Log</h4>
                    </div>
                    <button 
                        onClick={() => setActiveTab('jobs')} 
                        className="text-[10px] font-black text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded-lg hover:bg-[#E05C1A] hover:text-white hover:border-[#E05C1A] transition-all duration-300 uppercase tracking-widest shadow-sm hover:shadow-md"
                    >
                        History
                    </button>
                </div>

                {/* Table or Empty State */}
                {jobs.length === 0 ? (
                    <div className="py-12 text-center flex-1 flex flex-col items-center justify-center">
                        <div className="bg-slate-50 size-16 rounded-[12px] flex items-center justify-center mx-auto mb-6 text-slate-300 border border-slate-200">
                            <Navigation2 size={32} />
                        </div>
                        <h3 className="text-lg font-black text-slate-900 mb-1 uppercase">No Jobs</h3>
                        <p className="text-slate-400 font-bold uppercase tracking-widest text-[10px]">No recent jobs.</p>
                    </div>
                ) : (
                    <div className="overflow-x-auto flex-1">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-slate-50/50 border-b border-slate-155">
                                    <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Job ID</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Product</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest">Status</th>
                                    <th className="px-4 py-3 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {jobs.slice(0, 5).map(job => (
                                    <tr key={job.id} className="hover:bg-slate-50 transition-colors group">
                                        <td className="px-4 py-3 text-xs font-black text-black flex items-center gap-2 uppercase tracking-tighter">
                                            <div className="size-1.5 bg-black rounded-full" /> #{job.order_id.substring(0, 6)}
                                        </td>
                                        <td className="px-4 py-3 text-xs font-bold text-slate-600 truncate max-w-[100px]">
                                            {job.order_details?.product_name || job.order_details?.listing_title || '—'}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="px-2 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-slate-200 bg-slate-50 text-slate-700 whitespace-nowrap">
                                                {job.status.replace('_', ' ')}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right">
                                            <button 
                                                onClick={() => onManage(job)}
                                                className="px-3 py-1.5 bg-[#E05C1A] hover:bg-[#C94D12] text-white rounded-[8px] text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 shadow-sm whitespace-nowrap"
                                            >
                                                Manage
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            <div className="mt-4 px-4 py-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between relative z-10">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Active Assignments</span>
                <span className="text-xs font-black text-[#E05C1A]">
                    {jobs.filter(j => !['DELIVERED', 'CONFIRMED'].includes(j.status)).length} Active
                </span>
            </div>
        </div>
    );
};

export default RecentJobs;
