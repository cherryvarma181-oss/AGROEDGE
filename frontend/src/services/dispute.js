import axios from 'axios';
import api from './auth';

const disputeService = {
    // ── User endpoints ──────────────────────────────
    raiseDispute: async ({ order_id, against_user_id, issue_type, claimant_summary }) => {
        const res = await api.post('/disputes/', { order_id, against_user_id, issue_type, claimant_summary });
        return res.data;
    },

    getMyDisputes: async () => {
        const res = await api.get('/disputes/my');
        return res.data;
    },

    getDispute: async (id) => {
        const res = await api.get(`/disputes/${id}/`);
        return res.data;
    },

    uploadEvidence: async (disputeId, file, role, fileType) => {
        // 1. Get presigned URL
        const presignedRes = await api.post('/storage/presigned-urls?folder=disputes', {
            files: [{ filename: file.name || 'evidence.jpg', content_type: file.type || 'image/jpeg' }]
        });
        const { uploadUrl, publicUrl } = presignedRes.data.urls[0];
        
        // 2. Upload directly to S3
        await axios.put(uploadUrl, file, { headers: { 'Content-Type': file.type || 'image/jpeg' } });
        
        // 3. Post URL back to dispute evidence endpoint
        const res = await api.post(`/disputes/${disputeId}/evidence/`, {
            file_url: publicUrl,
            role: role,
            file_type: fileType
        });
        return res.data;
    },

    sendMessage: async (disputeId, message) => {
        const res = await api.post(`/disputes/${disputeId}/messages/`, { message });
        return res.data;
    },

    fileAppeal: async (disputeId, reason) => {
        const res = await api.post(`/disputes/${disputeId}/appeal/`, { reason });
        return res.data;
    },

    // ── Admin endpoints ──────────────────────────────
    adminGetStats: async () => {
        const res = await api.get('/disputes/admin/stats/');
        return res.data;
    },

    adminGetAll: async (params = {}) => {
        // Clean empty string params to prevent FastAPI 422 validation errors on integer fields like tier
        const cleanParams = Object.fromEntries(
            Object.entries(params).filter(([_, v]) => v !== '' && v !== null && v !== undefined)
        );
        const res = await api.get('/disputes/admin/all/', { params: cleanParams });
        return res.data;
    },

    adminGetDispute: async (id) => {
        const res = await api.get(`/disputes/admin/${id}/`);
        return res.data;
    },

    adminResolve: async (id, { resolution, admin_notes, refund_amount }) => {
        const res = await api.patch(`/disputes/admin/${id}/resolve/`, { resolution, admin_notes, refund_amount });
        return res.data;
    },

    adminEscalate: async (id, reason) => {
        const res = await api.post(`/disputes/admin/${id}/escalate/`, { reason });
        return res.data;
    },

    adminSendMessage: async (id, message) => {
        const res = await api.post(`/disputes/admin/${id}/message/`, { message });
        return res.data;
    },
};

export default disputeService;
