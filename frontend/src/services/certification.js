import axios from 'axios';
import api from './auth';

const certificationService = {
    // ── Farmer endpoints ──────────────────────────────────────────────────────
    uploadFile: async (file) => {
        const presignedRes = await api.post('/storage/presigned-urls?folder=certifications', {
            files: [{ filename: file.name || 'certification.pdf', content_type: file.type || 'application/pdf' }]
        });
        const { uploadUrl, publicUrl } = presignedRes.data.urls[0];
        
        await axios.put(uploadUrl, file, { headers: { 'Content-Type': file.type || 'application/pdf' } });
        
        return { url: publicUrl };
    },

    addCertification: async (data) => {
        const res = await api.post('/certifications/', data);
        return res.data;
    },

    getMyCertifications: async () => {
        const res = await api.get('/certifications/');
        return res.data;
    },

    deleteCertification: async (certId) => {
        const res = await api.delete(`/certifications/${certId}`);
        return res.data;
    },

    getCertTypes: async () => {
        const res = await api.get('/certifications/types');
        return res.data;
    },

    // ── Admin endpoints ───────────────────────────────────────────────────────
    adminGetAll: async (status = null) => {
        const params = status ? `?status=${status}` : '';
        const res = await api.get(`/admin/certifications${params}`);
        return res.data;
    },

    adminApprove: async (certId) => {
        const res = await api.post(`/admin/certifications/${certId}/approve`);
        return res.data;
    },

    adminReject: async (certId, reason) => {
        const res = await api.post(`/admin/certifications/${certId}/reject`, { reason });
        return res.data;
    },
};

export default certificationService;
