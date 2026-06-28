import api from './auth';

const walletService = {
    getWallet: async (role) => {
        const url = role ? `/wallet/balance?role=${role}` : '/wallet/balance';
        const response = await api.get(url);
        return response.data;
    },

    getTransactions: async (role) => {
        const url = role ? `/wallet/transactions?role=${role}` : '/wallet/transactions';
        const response = await api.get(url);
        return response.data;
    },

    requestWithdrawal: async (amount, role) => {
        const url = role ? `/wallet/withdraw?role=${role}` : '/wallet/withdraw';
        const response = await api.post(url, amount ? { amount } : {});
        return response.data;
    },

    repairBalance: async () => {
        const response = await api.post('/wallet/repair-balance');
        return response.data;
    }
};


export default walletService;
