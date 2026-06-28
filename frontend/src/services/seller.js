import api from './auth';

// Convert a base64 data URL to a File-like Blob for multipart upload
const dataURLtoBlob = (dataurl) => {
    const arr = dataurl.split(',');
    if (arr.length < 2) return null;
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new Blob([u8arr], { type: mime });
};

export const sellerService = {
    getMyProfile: () => {
        return api.get('/sellers-profile/me');
    },

    createProfile: async (sellerData) => {
        try { await api.patch('/users/me', sellerData); } catch (e) { console.warn("Could not sync user data", e); }
        return api.post('/sellers-profile/', sellerData);
    },

    updateProfile: async (sellerData) => {
        try { await api.patch('/users/me', sellerData); } catch (e) { console.warn("Could not sync user data", e); }
        return api.put('/sellers-profile/me', sellerData);
    },

    /**
     * Sends two face images to the backend for secure server-side comparison.
     * Note: Uses the same logic as farmer but hits the seller verification endpoint if exists
     * For now, keeping it here for consistency in SellerProfileForm
     */
    verifyFace: (photoDataUrl, selfieDataUrl) => {
        const form = new FormData();
        const photoBlob = dataURLtoBlob(photoDataUrl);
        const selfieBlob = dataURLtoBlob(selfieDataUrl);
        if (!photoBlob || !selfieBlob) throw new Error("Invalid image data");
        
        form.append('photo', photoBlob, 'photo.jpg');
        form.append('selfie', selfieBlob, 'selfie.jpg');
        
        // Check if there's a dedicated seller verify endpoint, else fallback to farmer for logic only
        return api.post('/sellers-profile/verify-face', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },

    deleteProfile: () => {
        return api.delete('/sellers-profile/me');
    }
};

export default sellerService;
