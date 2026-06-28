import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, LogOut, X, Menu, CheckCircle2, Clock, Lock } from 'lucide-react';
import RoleSwitcher from '../common/RoleSwitcher';

const TransporterSidebar = ({ activeTab, setActiveTab, navItems, handleLogout }) => {
    const navigate = useNavigate();

    return (
        <aside className="hidden lg:flex w-80 h-screen shrink-0 bg-white border-r border-slate-100 flex-col shadow-2xl z-30 sticky top-0 overflow-y-auto">
            <div className="p-10">
                <div 
                    onClick={() => navigate('/')} 
                    className="flex items-center gap-4 group cursor-pointer"
                >
                    <img 
                        src="/vaman-favicon1.png" 
                        alt="Vaman Logo" 
                        className="size-11 rounded-full object-contain border border-slate-100 shadow-sm group-hover:scale-105 transition-transform" 
                    />
                    <div>
                        <h1 className="text-xl font-black text-black tracking-tighter uppercase leading-none group-hover:text-[#E05C1A] transition-colors">VAMAN</h1>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Logistics Hub</span>
                    </div>
                </div>
            </div>

            <nav className="flex-1 px-6 space-y-2">
                {navItems.map((item) => (
                    <button
                        key={item.id}
                        onClick={() => !item.locked && setActiveTab(item.id)}
                        className={`w-full flex items-center gap-4 px-6 py-4 transition-all group ${
                            item.locked
                                ? 'text-slate-300 cursor-not-allowed opacity-60'
                                : activeTab === item.id 
                                ? 'bg-[#FFF1EE] text-[#E05C1A] rounded-[12px] font-extrabold' 
                                : 'text-black hover:text-[#E05C1A] hover:bg-slate-50 rounded-[12px] font-bold'
                        }`}
                    >
                        {item.locked 
                            ? <Lock size={20} className="text-slate-300" />
                            : <item.icon size={20} className={activeTab === item.id ? 'text-[#E05C1A]' : 'text-black group-hover:text-[#E05C1A]'} />
                        }
                        <span className="text-xs font-black uppercase tracking-widest flex-1 text-left">{item.label}</span>
                        {item.locked && (
                            <span className="text-[8px] font-black uppercase tracking-widest bg-amber-100 text-amber-500 px-2 py-0.5 rounded-full">KYC</span>
                        )}
                        {!item.locked && (item.badge !== null && item.badge !== undefined && item.badge !== '') && (
                            <span className={`flex items-center justify-center font-black rounded-full ${
                                item.badge === 'LIVE'
                                ? 'bg-[#E05C1A] text-white text-[8px] px-2.5 py-1 tracking-wider h-5 uppercase rounded-full'
                                : activeTab === item.id 
                                ? 'text-[#E05C1A] text-[10px]' 
                                : 'text-black text-[10px]'
                            }`}>
                                {item.badge}
                            </span>
                        )}
                    </button>
                ))}
            </nav>

            <div className="p-6 border-t border-slate-100 flex flex-col gap-4">
                {/* Role Switcher */}
                <div className="px-2">
                    <RoleSwitcher className="!px-0" />
                </div>

                {/* Divider */}
                <div className="h-px bg-slate-100 mx-2" />

                <button 
                    onClick={handleLogout}
                    className="flex items-center gap-4 px-2 py-1.5 text-[#858882] hover:text-red-600 hover:bg-red-50 rounded-2xl transition-all w-full group duration-300"
                >
                    <div className="size-11 bg-[#F5F6F3] rounded-[16px] flex items-center justify-center transition-all group-hover:bg-red-100 group-hover:scale-102 duration-300">
                        <LogOut size={20} className="text-[#858882] group-hover:text-red-600 transition-colors duration-300" />
                    </div>
                    <span className="text-sm font-bold tracking-tight">Sign Out</span>
                </button>

                {/* System Live Status */}
                <div className="flex items-center justify-center gap-2 pt-2 text-[9px] font-black text-[#858882] uppercase tracking-[0.2em]">
                    <span className="size-2 rounded-full bg-[#388E3C] animate-pulse" />
                    System Live
                </div>
            </div>
        </aside>
    );
};

export default TransporterSidebar;
