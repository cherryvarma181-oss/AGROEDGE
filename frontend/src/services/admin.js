import api from './auth';

const adminService = {
    getStats: async () => {
        const response = await api.get('/admin/stats');
        return response.data;
    },

    getFarmerDetail: async (farmerId) => {
        const response = await api.get(`/admin/farmers/${farmerId}`);
        return response.data;
    },

    getFarmers: async (filters = {}) => {
        const response = await api.get('/admin/farmers', {
            params: filters
        });
        return response.data;
    },

    approveKyc: async (farmerId) => {
        const response = await api.post(`/admin/farmers/${farmerId}/approve`);
        return response.data;
    },

    verifyFarmerBank: async (farmerId) => {
        const response = await api.post(`/admin/farmers/${farmerId}/verify-bank`);
        return response.data;
    },

    rejectKyc: async (farmerId, reason) => {
        const response = await api.post(`/admin/farmers/${farmerId}/reject`, { reason });
        return response.data;
    },

    suspendFarmer: async (farmerId, reason) => {
        const response = await api.post(`/admin/farmers/${farmerId}/suspend`, { reason });
        return response.data;
    },

    getAuditLogs: async () => {
        const response = await api.get('/admin/audit-logs');
        return response.data;
    },

    // User Management
    suspendUser: async (userId, reason) => {
        const response = await api.post(`/admin/users/${userId}/suspend`, { reason });
        return response.data;
    },

    activateUser: async (userId, reason) => {
        const response = await api.post(`/admin/users/${userId}/activate`, { reason });
        return response.data;
    },

    getUserFullHistory: async (userId) => {
        const response = await api.get(`/admin/users/${userId}/full-history`);
        return response.data;
    },


    // Buyer Management
    getBuyers: async (filters = {}) => {
        const response = await api.get('/admin/buyers', {
            params: filters
        });
        return response.data;
    },

    getBuyerDetail: async (buyerId) => {
        const response = await api.get(`/admin/buyers/${buyerId}`);
        return response.data;
    },

    approveBuyerKyc: async (buyerId) => {
        const response = await api.post(`/admin/buyers/${buyerId}/approve`);
        return response.data;
    },

    rejectBuyerKyc: async (buyerId, reason) => {
        const response = await api.post(`/admin/buyers/${buyerId}/reject`, { reason });
        return response.data;
    },

    // Seller Management
    getSellers: async (filters = {}) => {
        const response = await api.get('/admin/sellers', {
            params: filters
        });
        return response.data;
    },

    getSellerDetail: async (sellerId) => {
        const response = await api.get(`/admin/sellers/${sellerId}`);
        return response.data;
    },

    approveSellerKyc: async (sellerId) => {
        const response = await api.post(`/admin/sellers/${sellerId}/approve`);
        return response.data;
    },

    verifySellerBank: async (sellerId) => {
        const response = await api.post(`/admin/sellers/${sellerId}/verify-bank`);
        return response.data;
    },

    rejectSellerKyc: async (sellerId, reason) => {
        const response = await api.post(`/admin/sellers/${sellerId}/reject`, { reason });
        return response.data;
    },

    // System Settings
    getSettings: async () => {
        const response = await api.get('/admin/settings');
        return response.data;
    },

    updateSetting: async (key, value) => {
        const response = await api.patch(`/admin/settings/${key}`, { value });
        return response.data;
    },
    
    getRevenue: async () => {
        const response = await api.get('/admin/revenue');
        return response.data;
    },

    getListings: async (filters = {}) => {
        const response = await api.get('/admin/listings', { params: filters });
        return response.data;
    },

    updateListingFees: async (listingId, data) => {
        const response = await api.patch(`/admin/listings/${listingId}/fees`, data);
        return response.data;
    },

    approveListing: async (listingId) => {
        const response = await api.post(`/admin/listings/${listingId}/approve`);
        return response.data;
    },

    suspendUser: async (userId, reason) => {
        const response = await api.post(`/admin/users/${userId}/suspend`, { reason });
        return response.data;
    },

    activateUser: async (userId, reason) => {
        const response = await api.post(`/admin/users/${userId}/activate`, { reason });
        return response.data;
    },

    rejectListing: async (listingId, reason) => {
        const response = await api.post(`/admin/listings/${listingId}/reject`, { reason });
        return response.data;
    },

    // Transporter Management
    getTransporters: async (filters = {}) => {
        const response = await api.get('/admin/transporters', {
            params: filters
        });
        return response.data;
    },

    getTransporterDetail: async (transporterId) => {
        const response = await api.get(`/admin/transporters/${transporterId}`);
        return response.data;
    },

    approveTransporterKyc: async (transporterId) => {
        const response = await api.post(`/admin/transporters/${transporterId}/approve`);
        return response.data;
    },

    rejectTransporterKyc: async (transporterId, reason) => {
        const response = await api.post(`/admin/transporters/${transporterId}/reject`, { reason });
        return response.data;
    }
};

export default adminService;
