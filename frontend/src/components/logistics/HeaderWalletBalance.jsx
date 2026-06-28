import React, { useState, useEffect } from 'react';
import { Wallet } from 'lucide-react';
import walletService from '../../services/wallet';

const HeaderWalletBalance = ({ setActiveTab, isMobile = false }) => {
    const [balance, setBalance] = useState(0);

    useEffect(() => {
        const fetchWallet = async () => {
            try {
                const data = await walletService.getWallet('transporter');
                setBalance(data.balance || 0);
            } catch (err) {
                console.error("Failed to fetch wallet", err);
            }
        };
        fetchWallet();
        
        // Listen for wallet updates if withdrawal happens (optional, could implement event)
        const handleUpdate = () => fetchWallet();
        window.addEventListener('wallet-updated', handleUpdate);
        return () => window.removeEventListener('wallet-updated', handleUpdate);
    }, []);

    if (isMobile) {
        return (
            <button 
                onClick={() => setActiveTab('wallet')} 
                className="flex items-center gap-1.5 bg-slate-50 hover:bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200 transition-colors"
            >
                <Wallet size={14} className="text-[#E05C1A]" />
                <span className="text-[10px] font-black text-slate-800 tracking-tighter">
                    ₹{Number(balance).toLocaleString('en-IN')}
                </span>
            </button>
        );
    }

    return (
        <button 
            onClick={() => setActiveTab('wallet')}
            className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 px-4 py-2 rounded-full border border-slate-200 transition-colors shadow-sm"
        >
            <Wallet size={16} className="text-[#E05C1A]" />
            <span className="text-xs font-black text-slate-800 tracking-tighter">
                ₹{Number(balance).toLocaleString('en-IN')}
            </span>
        </button>
    );
};

export default HeaderWalletBalance;
