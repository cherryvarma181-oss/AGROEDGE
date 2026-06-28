import api from './auth';

const buyerService = {
    createProfile: async (profileData) => {
        try { await api.patch('/users/me', profileData); } catch (e) { console.warn("Could not sync user data", e); }
        const response = await api.post('/buyers/profile', profileData);
        return response.data;
    },

    getProfile: async () => {
        const response = await api.get('/buyers/profile');
        return response.data;
    },

    updateProfile: async (profileData) => {
        try { await api.patch('/users/me', profileData); } catch (e) { console.warn("Could not sync user data", e); }
        const response = await api.put('/buyers/profile', profileData);
        return response.data;
    },

    uploadId: async (formData) => {
        const response = await api.post('/buyers/upload-id', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return response.data;
    },

    // Convert a base64 data URL to a File-like Blob for multipart upload
    dataURLtoBlob: (dataurl) => {
        const arr = dataurl.split(',');
        if (arr.length < 2) return null;
        const mime = arr[0].match(/:(.*?);/)[1];
        const bstr = atob(arr[1]);
        let n = bstr.length;
        const u8arr = new Uint8Array(n);
        while (n--) u8arr[n] = bstr.charCodeAt(n);
        return new Blob([u8arr], { type: mime });
    },

    verifyFace: async (photoDataUrl, selfieDataUrl) => {
        const formData = new FormData();
        const photoBlob = buyerService.dataURLtoBlob(photoDataUrl);
        const selfieBlob = buyerService.dataURLtoBlob(selfieDataUrl);
        formData.append('photo', photoBlob, 'photo.jpg');
        formData.append('selfie', selfieBlob, 'selfie.jpg');

        const response = await api.post('/buyers/verify-face', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
        return response.data;
    }
};

export default buyerService;
