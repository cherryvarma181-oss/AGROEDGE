
export const getMediaUrl = (url) => {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    if (url.startsWith('data:')) return url;
    if (url.startsWith('/mock-images') || url.startsWith('mock-images')) return url;
    
    // Base URL should be the server root, not the API root
    const baseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api/v1').replace('/api/v1', '');
    
    // Ensure only one leading slash if any
    const cleanUrl = url.startsWith('/') ? url : `/${url}`;
    const cleanBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    
    return `${cleanBase}${cleanUrl}`;
};
