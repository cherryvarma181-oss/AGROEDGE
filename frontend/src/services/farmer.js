import api from './auth';

// Convert a base64 data URL to a File-like Blob for multipart upload
const dataURLtoBlob = (dataurl) => {
    const arr = dataurl.split(',');
    const mime = arr[0].match(/:(.*?);/)[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) u8arr[n] = bstr.charCodeAt(n);
    return new Blob([u8arr], { type: mime });
};

export const farmerService = {
    getMyProfile: () => {
        return api.get('/farmers/me');
    },

    createProfile: async (farmerData) => {
        try { await api.patch('/users/me', farmerData); } catch (e) { console.warn("Could not sync user data", e); }
        return api.post('/farmers/', farmerData);
    },

    updateProfile: async (farmerData) => {
        try { await api.patch('/users/me', farmerData); } catch (e) { console.warn("Could not sync user data", e); }
        return api.put('/farmers/me', farmerData);
    },

    /**
     * Sends two face images to the backend for secure server-side comparison.
     * @param {string} photoDataUrl  - base64 data-url of the uploaded reference photo
     * @param {string} selfieDataUrl - base64 data-url of the live camera selfie
     */
    verifyFace: (photoDataUrl, selfieDataUrl) => {
        const form = new FormData();
        form.append('photo', dataURLtoBlob(photoDataUrl), 'photo.jpg');
        form.append('selfie', dataURLtoBlob(selfieDataUrl), 'selfie.jpg');
        return api.post('/farmers/verify-face', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },

    deleteProfile: () => {
        return api.delete('/farmers/me');
    }
};

export default farmerService;
