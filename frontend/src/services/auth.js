import axios from 'axios';

const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1').replace(/\/$/, '');

/**
 * Main axios instance.
 */
const api = axios.create({
    baseURL: API_BASE_URL,
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true // Important for sending/receiving HttpOnly cookies
});

/* ───────────────────────────────────────────────────────────────
   DEDUPLICATE ONGOING GET REQUESTS
   Prevents redundant simultaneous on-mount network calls
───────────────────────────────────────────────────────────────── */
const originalGet = api.get;
const ongoingGetRequests = new Map();

api.get = function (url, config) {
    const key = url + (config ? JSON.stringify(config) : '');
    
    if (ongoingGetRequests.has(key)) {
        return ongoingGetRequests.get(key);
    }
    
    const promise = originalGet.apply(this, arguments);
    ongoingGetRequests.set(key, promise);
    
    // Attach cleanup handlers transparently
    promise.then(
        () => ongoingGetRequests.delete(key),
        () => ongoingGetRequests.delete(key)
    );
    
    return promise;
};

/* ───────────────────────────────────────────────────────────────
   We hold a reference to the AuthContext setter so the interceptor
   can update the in-memory token after a silent refresh.
   This is wired up in AuthContext.jsx after the context is created.
───────────────────────────────────────────────────────────────── */
let _setAccessToken = null;
export const wireAuthSetter = (setter) => { _setAccessToken = setter; };

/* ─────────────────────────────────────────────────────────────────
   REQUEST INTERCEPTOR
   Attach the current in-memory access token to every request.
───────────────────────────────────────────────────────────────── */
let _getAccessToken = () => null;
export const wireTokenGetter = (getter) => { _getAccessToken = getter; };

function isTokenExpiringSoon(token) {
    if (!token) return true;
    try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const exp = payload.exp * 1000;
        // True if token expires in less than 30 seconds
        return Date.now() >= (exp - 30000);
    } catch (e) {
        return true;
    }
}

api.interceptors.request.use(
    async (config) => {
        // If authorization is already set (e.g., by the retry logic with a new token), don't overwrite it
        if (config.headers.Authorization) {
            return config;
        }
        
        let token = _getAccessToken() || localStorage.getItem('access_token');
        const isAuthRoute = config.url?.includes('/auth/');

        // Preemptively refresh token if it is expiring soon to avoid 401 network errors
        if (token && !isAuthRoute && isTokenExpiringSoon(token)) {
            if (!isRefreshing) {
                isRefreshing = true;
                try {
                    const res = await axios.post(`${API_BASE_URL}/auth/refresh`, {}, {
                        withCredentials: true
                    });
                    token = res.data.access_token;
                    localStorage.setItem('access_token', token);
                    if (_setAccessToken) _setAccessToken(token);
                    refreshSubscribers.forEach(cb => cb(token, null));
                    refreshSubscribers = [];
                } catch (refreshError) {
                    localStorage.removeItem('has_session');
                    localStorage.removeItem('access_token');
                    localStorage.removeItem('user_data');
                    localStorage.removeItem('user_role');
                    if (_setAccessToken) _setAccessToken(null);
                    refreshSubscribers = [];
                    window.location.href = '/login';
                    return Promise.reject(refreshError);
                } finally {
                    isRefreshing = false;
                }
            } else {
                // If already refreshing, wait for it to finish and get the new token
                token = await new Promise(resolve => {
                    subscribeTokenRefresh(newToken => resolve(newToken));
                });
            }
        }

        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

/* ─────────────────────────────────────────────────────────────────
   RESPONSE INTERCEPTOR (Refresh Logic)
───────────────────────────────────────────────────────────────── */
let isRefreshing = false;
let refreshSubscribers = [];

function subscribeTokenRefresh(cb) {
    refreshSubscribers.push(cb);
}

    api.interceptors.response.use(
        (response) => response,
        async (error) => {
            const originalRequest = error.config;
            const is401 = error.response?.status === 401;
            const is403 = error.response?.status === 403;
            const isAuthRoute = originalRequest.url?.includes('/auth/');

            // Handle 403 Suspension
            if (is403 && !isAuthRoute && error.response?.data?.detail?.toLowerCase().includes('suspended')) {
                localStorage.removeItem('has_session');
                localStorage.removeItem('access_token');
                localStorage.removeItem('user_data');
                localStorage.removeItem('user_role');
                if (_setAccessToken) _setAccessToken(null);
                window.location.href = '/login?error=suspended';
                return Promise.reject(error);
            }

            // If we get a 401 on a non-auth route, try to refresh
        if (is401 && !isAuthRoute && !originalRequest._retry) {
            if (isRefreshing) {
                // Wait for the ongoing refresh to complete
                return new Promise((resolve, reject) => {
                    subscribeTokenRefresh((token, err) => {
                        if (err) {
                            reject(err);
                        } else {
                            originalRequest.headers.Authorization = `Bearer ${token}`;
                            resolve(api(originalRequest));
                        }
                    });
                });
            }

            originalRequest._retry = true;
            isRefreshing = true;

            try {
                // Attempt to refresh the token using the HttpOnly cookie
                const res = await axios.post(`${API_BASE_URL}/auth/refresh`, {}, {
                    withCredentials: true
                });

                const newToken = res.data.access_token;
                
                // Update local storage and context
                localStorage.setItem('access_token', newToken);
                if (_setAccessToken) _setAccessToken(newToken);
                
                // Retry the original request
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
                
                // Notify subscribers BEFORE retrying original request to prevent race conditions
                refreshSubscribers.forEach(cb => cb(newToken, null));
                refreshSubscribers = [];
                
                return api(originalRequest);
            } catch (refreshError) {
                // Refresh failed, user is actually unauthorized/logged out
                localStorage.removeItem('has_session');
                localStorage.removeItem('access_token');
                localStorage.removeItem('user_data');
                localStorage.removeItem('user_role');
                if (_setAccessToken) _setAccessToken(null);
                
                // Reject all queued requests
                refreshSubscribers.forEach(cb => cb(null, refreshError));
                refreshSubscribers = [];
                
                window.location.href = '/login';
                return Promise.reject(refreshError);
            } finally {
                isRefreshing = false;
            }
        }

        return Promise.reject(error);
    }
);

/* ─────────────────────────────────────────────────────────────────
   AUTH SERVICE
───────────────────────────────────────────────────────────────── */
export const authService = {
    sendOtp: (mobileNumber, role = null) =>
        api.post('/auth/login', { mobile_number: mobileNumber, otp: null, role }),

    signup: (data) =>
        api.post('/auth/signup', data),

    registerSendOtp: (mobile) =>
        api.post('/auth/register-otp', null, { params: { mobile } }),

    registerVerifyOtp: (mobile, otp) =>
        api.post('/auth/register-verify', null, { params: { mobile, otp } }),

    login: (data) =>
        api.post('/auth/login', data),

    switchRole: (userId, role) =>
        api.post('/auth/switch-role', { user_id: userId, role }),

    adminLogin: (email, password) =>
        api.post('/auth/admin/login', { email, password }),

    adminVerify2FA: (email, otp) =>
        api.post('/auth/admin/2fa', { email, otp }),

    logout: () => 
        api.post('/auth/logout'),

    getCurrentUser: () =>
        api.get('/users/me'),

    uploadFile: async (file, folder = 'documents') => {
        const contentType = file.type || 'application/octet-stream';
        const filename = file.name || 'upload.jpg';

        // 1. Request a presigned PUT URL from the backend
        const presignedRes = await api.post(`/storage/presigned-urls?folder=${folder}`, {
            files: [{ filename, content_type: contentType }]
        });

        const { uploadUrl, publicUrl } = presignedRes.data.urls[0];

        // 2. PUT the file directly to S3 (no auth headers — S3 validates via the signed URL)
        await axios.put(uploadUrl, file, {
            headers: { 'Content-Type': contentType }
        });

        return { data: { url: publicUrl } };
    },

    getTerms: (role) => 
        api.get(`/auth/terms/${role}`)
};

export default api;
