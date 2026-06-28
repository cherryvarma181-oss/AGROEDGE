import api from './auth';

const intelligenceService = {
    verifyListingPrice: async (productName, proposedPriceKg, state = '', district = '') => {
        let url = `/market-intelligence/verify-listing-price?product_name=${encodeURIComponent(productName)}&proposed_price_kg=${proposedPriceKg}`;
        if (state) url += `&state=${encodeURIComponent(state)}`;
        if (district) url += `&district=${encodeURIComponent(district)}`;
        const res = await api.post(url);
        return res.data;
    },

    getTopCrops: async () => {
        const res = await api.get('/market-intelligence/top-crops');
        return res.data;
    },

    predictFuture: async (productName, location = '') => {
        const queryParams = location ? `?district=${encodeURIComponent(location)}` : '';
        const res = await api.get(`/market-intelligence/predict-future/${encodeURIComponent(productName)}${queryParams}`);
        return res.data;
    },

    getGlobalTrends: async (state = null, district = null) => {
        let params = '';
        if (state) params += `state=${encodeURIComponent(state)}&`;
        if (district) params += `district=${encodeURIComponent(district)}&`;
        const res = await api.get(`/market-intelligence/global-trends?${params}`);
        return res.data;
    },

    getRecentPrices: async () => {
        const res = await api.get('/market-intelligence/recent-prices');
        return res.data;
    },

    getMarketDecision: async (productName) => {
        const res = await api.get(`/market-intelligence/market-decision/${encodeURIComponent(productName)}`);
        return res.data;
    },

    reportPrice: async (productName, priceKg) => {
        const res = await api.post(
            `/market-intelligence/report-price?product_name=${encodeURIComponent(productName)}&price_kg=${priceKg}`
        );
        return res.data;
    },

    getComprehensiveAnalysis: async (payload) => {
        const res = await api.post('/market-intelligence/comprehensive-analysis', payload);
        return res.data;
    },

    getHistory: async () => {
        const res = await api.get('/market-intelligence/history');
        return res.data;
    },

    submitFeedback: async (payload) => {
        const res = await api.patch('/market-intelligence/feedback', payload);
        return res.data;
    }
};

export default intelligenceService;
