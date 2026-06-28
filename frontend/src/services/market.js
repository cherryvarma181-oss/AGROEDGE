import axios from 'axios';
import api, { wireTokenGetter } from './auth';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1';

const marketService = {
    getPlatformConfig: async () => {
        const response = await api.get('/market/platform-config');
        return response.data;
    },

    getCategories: async () => {
        const response = await api.get('/market/categories');
        return response.data;
    },

    getProductsByCategory: async (categoryId) => {
        const response = await api.get(`/market/categories/${categoryId}/products`);
        return response.data;
    },

    getListings: async (filters = {}) => {
        const params = new URLSearchParams(filters).toString();
        const response = await api.get(`/market/listings?${params}`);
        return response.data;
    },

    getMyListings: async (tab = '', skip = 0, limit = 50, searchQuery = '', sortBy = 'latest') => {
        let url = `/market/my-listings?skip=${skip}&limit=${limit}&sort_by=${sortBy}`;
        if (tab) url += `&tab=${tab}`;
        if (searchQuery) url += `&search_query=${encodeURIComponent(searchQuery)}`;
        const response = await api.get(url);
        return response.data;
    },

    getMyListingCounts: async () => {
        const response = await api.get('/market/my-listings/counts');
        return response.data;
    },

    getListing: async (listingId, orderId = null) => {
        const url = orderId ? `/market/listings/${listingId}?order_id=${orderId}` : `/market/listings/${listingId}`;
        const response = await api.get(url);
        return response.data;
    },

    createListing: async (listingData) => {
        const response = await api.post('/market/listings', listingData);
        return response.data;
    },

    updateListing: async (listingId, listingData) => {
        const response = await api.put(`/market/listings/${listingId}`, listingData);
        return response.data;
    },

    deleteListing: async (listingId) => {
        const response = await api.delete(`/market/listings/${listingId}`);
        return response.data;
    },

    uploadMedia: async (images, video) => {
        // Step 1: Prepare file metadata for presigned URL request
        const fileMetadata = [];
        images.forEach(img => {
            fileMetadata.push({ filename: img.name, content_type: img.type });
        });
        if (video) {
            fileMetadata.push({ filename: video.name, content_type: video.type });
        }

        if (fileMetadata.length === 0) return { images: [], video_url: null };

        // Step 2: Request presigned URLs from backend
        const presignedResponse = await api.post('/market/presigned-urls', { files: fileMetadata });
        const { urls } = presignedResponse.data;

        // Step 3: Upload files directly to S3
        const finalImageUrls = [];
        let finalVideoUrl = null;

        const uploadPromises = urls.map(async (urlData, index) => {
            let fileToUpload;
            let isVideo = false;

            if (index < images.length) {
                fileToUpload = images[index];
            } else {
                fileToUpload = video;
                isVideo = true;
            }

            // Perform direct PUT upload to S3 (bypass interceptor auth using raw axios)
            await axios.put(urlData.uploadUrl, fileToUpload, {
                headers: {
                    'Content-Type': fileToUpload.type
                }
            });

            if (isVideo) {
                finalVideoUrl = urlData.publicUrl;
            } else {
                finalImageUrls.push(urlData.publicUrl);
            }
        });

        await Promise.all(uploadPromises);

        return { images: finalImageUrls, video_url: finalVideoUrl };
    },

    placeBid: async (listingId, amount, autoAccept = false) => {
        const response = await api.post(`/market/listings/${listingId}/bids`, {
            amount,
            auto_accept: autoAccept
        });
        return response.data;
    },

    purchaseListing: async (listingId, quantity, addressId = null, deliveryMethod = 'DELIVERY') => {
        const response = await api.post(`/market/listings/${listingId}/purchase`, {
            listing_id: listingId,
            quantity,
            address_id: addressId,
            delivery_method: deliveryMethod
        });
        return response.data;
    },

    buyNowAuction: async (listingId, quantity, addressId = null) => {
        const response = await api.post(`/market/listings/${listingId}/buy-now-auction`, {
            listing_id: listingId,
            quantity: quantity,
            address_id: addressId
        });
        return response.data;
    },

    toggleListingStatus: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/toggle-status`, {});
        return response.data;
    },

    getMyBids: async () => {
        const response = await api.get('/market/my-bids');
        return response.data;
    },

    getMyPurchases: async () => {
        const response = await api.get('/market/my-purchases');
        return response.data;
    },

    getMySellerOrders: async () => {
        const response = await api.get('/market/my-seller-orders');
        return response.data;
    },

    getMySellerAuctionOrders: async () => {
        const response = await api.get('/market/my-seller-orders/auction');
        return response.data;
    },

    getMySellerFixedOrders: async () => {
        const response = await api.get('/market/my-seller-orders/fixed');
        return response.data;
    },

    getListingBids: async (listingId) => {
        const response = await api.get(`/market/listings/${listingId}/bids`);
        return response.data;
    },

    updateOrderStatus: async (orderId, status) => {
        const response = await api.patch(`/market/orders/${orderId}/status`, { status });
        return response.data;
    },

    toggleWishlist: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/wishlist`);
        return response.data;
    },

    getMyWishlist: async () => {
        const response = await api.get('/market/wishlist');
        return response.data;
    },

    getWebSocketUrl: (listingId) => {
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        let wsHost = import.meta.env.VITE_WS_URL || '127.0.0.1:8000';
        if (wsHost.startsWith('localhost:')) wsHost = wsHost.replace('localhost', '127.0.0.1');
        return `${wsProtocol}//${wsHost}/api/v1/market/ws/listings/${listingId}`;
    },

    confirmDelivery: async (orderId) => {
        const response = await api.post(`/market/orders/${orderId}/confirm-delivery`);
        return response.data;
    },

    payParticipationFee: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/participation-fee`);
        return response.data;
    },

    getCategorizedBids: async (listingId) => {
        const response = await api.get(`/market/listings/${listingId}/bids-categorized`);
        return response.data;
    },

    confirmAuctionWin: async (listingId, addressId = null, deliveryMethod = 'DELIVERY') => {
        let url = `/market/listings/${listingId}/confirm-win?delivery_method=${deliveryMethod}`;
        if (addressId) url += `&address_id=${addressId}`;
        const response = await api.post(url);
        return response.data;
    },

    verifyParticipationFeePayment: async (listingId, paymentData) => {
        const response = await api.post(`/market/listings/${listingId}/participation-fee/verify`, paymentData);
        return response.data;
    },

    verifyOrderPayment: async (orderId, paymentData) => {
        const response = await api.post(`/market/orders/${orderId}/verify-payment`, paymentData);
        return response.data;
    },

    requestWinnerConfirmation: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/request-winner-confirmation`);
        return response.data;
    },

    notifyWinner: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/notify-winner`);
        return response.data;
    },

    getNotifications: async () => {
        const response = await api.get('/market/notifications');
        return response.data;
    },

    markNotificationAsRead: async (notificationId) => {
        const response = await api.patch(`/market/notifications/${notificationId}/read`);
        return response.data;
    },

    deleteNotification: async (notificationId) => {
        const response = await api.delete(`/market/notifications/${notificationId}`);
        return response.data;
    },

    skipCurrentWinner: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/skip-current-winner`);
        return response.data;
    },

    declineAuctionWin: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/decline-win`);
        return response.data;
    },

    sellerAcceptBid: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/seller-accept-bid`);
        return response.data;
    },

    sellerRejectBid: async (listingId) => {
        const response = await api.post(`/market/listings/${listingId}/seller-reject-bid`);
        return response.data;
    },

    getPriceSuggestions: async (cropName, district, state) => {
        const response = await api.get(`/market/price-suggestions?crop_name=${cropName}&district=${district}&state=${state}`);
        return response.data;
    },

    getCategoryRules: async () => {
        const response = await api.get('/market/category-rules');
        return response.data;
    },

    calculateDelivery: async (listingId, quantity, addressDataOrId = null, orderValue = 0) => {
        let params = `quantity=${quantity}`;
        if (typeof addressDataOrId === 'string' && addressDataOrId !== 'profile') {
            params += `&address_id=${addressDataOrId}`;
        } else if (addressDataOrId && typeof addressDataOrId === 'object') {
            if (addressDataOrId.latitude) params += `&lat=${addressDataOrId.latitude}`;
            if (addressDataOrId.longitude) params += `&lng=${addressDataOrId.longitude}`;
            if (addressDataOrId.district) params += `&district=${addressDataOrId.district}`;
            if (addressDataOrId.pincode) params += `&pincode=${addressDataOrId.pincode}`;
        }
        if (orderValue) {
            params += `&order_value=${orderValue}`;
        }
        const response = await api.get(`/market/listings/${listingId}/calculate-delivery?${params}`);
        return response.data;
    },

    acceptOrder: async (orderId) => {
        const response = await api.post(`/market/orders/${orderId}/accept`);
        return response.data;
    },

    getNotificationWebSocketUrl: (userId, token = null) => {
        const wsProtocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        let wsHost = import.meta.env.VITE_WS_URL || '127.0.0.1:8000';
        if (wsHost.startsWith('localhost:')) wsHost = wsHost.replace('localhost', '127.0.0.1');
        const base = `${wsProtocol}//${wsHost}/api/v1/ws/notifications/${userId}`;
        return token ? `${base}?token=${encodeURIComponent(token)}` : base;
    },

    // Buyer Address Management
    getBuyerAddresses: async () => {
        const response = await api.get('/buyers/addresses');
        return response.data;
    },

    addBuyerAddress: async (addressData) => {
        const response = await api.post('/buyers/addresses', addressData);
        return response.data;
    },

    updateBuyerAddress: async (addressId, addressData) => {
        const response = await api.put(`/buyers/addresses/${addressId}`, addressData);
        return response.data;
    },

    deleteBuyerAddress: async (addressId) => {
        const response = await api.delete(`/buyers/addresses/${addressId}`);
        return response.data;
    },

    submitOrderReview: async (orderId, reviewData) => {
        const response = await api.post(`/orders/${orderId}/review`, reviewData);
        return response.data;
    },

    getMyReceivedReviews: async (skip = 0, limit = 50) => {
        const response = await api.get(`/reviews/me?skip=${skip}&limit=${limit}`);
        return response.data;
    },

    getMyGivenReviews: async (skip = 0, limit = 50) => {
        const response = await api.get(`/reviews/given/me?skip=${skip}&limit=${limit}`);
        return response.data;
    },

    getUserReviews: async (userId, skip = 0, limit = 50) => {
        const response = await api.get(`/reviews/user/${userId}?skip=${skip}&limit=${limit}`);
        return response.data;
    }
};

export default marketService;
