import api from './auth';

export const logisticsService = {
    // ===== Profile =====
    register: async (data) => {
        try { await api.patch('/users/me', data); } catch (e) { console.warn("Could not sync user data", e); }
        return api.post('/logistics/register', data);
    },
    getProfile: () => api.get('/logistics/profile'),
    updateProfile: async (data) => {
        try { await api.patch('/users/me', data); } catch (e) { console.warn("Could not sync user data", e); }
        return api.patch('/logistics/profile', data);
    },
    updateKyc: (data) => api.patch('/logistics/kyc', data),
    verifyFace: (photoDataUrl, selfieDataUrl) => {
        const form = new FormData();
        const dataURLtoBlob = (dataurl) => {
            const arr = dataurl.split(',');
            const mime = arr[0].match(/:(.*?);/)[1];
            const bstr = atob(arr[1]);
            let n = bstr.length;
            const u8arr = new Uint8Array(n);
            while (n--) u8arr[n] = bstr.charCodeAt(n);
            return new Blob([u8arr], { type: mime });
        };
        form.append('photo', dataURLtoBlob(photoDataUrl), 'photo.jpg');
        form.append('selfie', dataURLtoBlob(selfieDataUrl), 'selfie.jpg');
        return api.post('/logistics/verify-face', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    uploadDocument: (file) => {
        const form = new FormData();
        form.append('file', file);
        return api.post('/logistics/upload-document', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },

    // ===== My Jobs =====
    getJobs: (status) => api.get('/logistics/jobs', { params: { status } }),
    getMyShipments: () => api.get('/logistics/my-shipments'),
    updateDeliveryStatus: (deliveryId, data) => api.patch(`/logistics/delivery/${deliveryId}`, data),

    // ===== Dispatch =====
    dispatchOrder: (orderId) => api.post(`/logistics/order/${orderId}/dispatch`),
    acceptDelivery: (deliveryId) => api.post(`/logistics/delivery/${deliveryId}/accept`),
    rejectDelivery: (deliveryId) => api.post(`/logistics/delivery/${deliveryId}/reject`),
    getAvailableJobs: (lat, lng) => api.get('/logistics/available-jobs', { params: { lat, lng } }),

    // ===== Stage 3: Bidding =====
    submitBid: (deliveryId, amount, message) => 
        api.post(`/logistics/delivery/${deliveryId}/bid`, { amount, message }),
    getBids: (deliveryId) => 
        api.get(`/logistics/delivery/${deliveryId}/bids`),
    acceptBid: (deliveryId, bidId) => 
        api.post(`/logistics/delivery/${deliveryId}/bid/${bidId}/accept`),
    verifyAdditionalPayment: (deliveryId, bidId, paymentData) =>
        api.post(`/logistics/delivery/${deliveryId}/bid/${bidId}/verify-additional-payment`, paymentData),
    rejectBid: (deliveryId, bidId) => 
        api.post(`/logistics/delivery/${deliveryId}/bid/${bidId}/reject`),

    // ===== GPS Tracking =====
    updateDeliveryLocation: (deliveryId, lat, lng, heading) => 
        api.post(`/logistics/delivery/${deliveryId}/location`, { lat, lng, heading }),
    getDeliveryTracking: (deliveryId) => 
        api.get(`/logistics/delivery/${deliveryId}/tracking`),
    getMapsConfig: () => api.get('/logistics/maps-config'),
    getMapboxConfig: () => api.get('/logistics/mapbox-config'),

    // ===== Capacity & Intelligence =====
    getCapacityUtilization: () => api.get('/logistics/transporter/capacity-utilization'),
    getSuggestedPooling: () => api.get('/logistics/transporter/suggested-pooling'),
};
