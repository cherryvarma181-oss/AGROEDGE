import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import marketService from '../services/market';
import { useAuth } from './AuthContext';

const PlatformSettingsContext = createContext({});

/**
 * Provides all admin-configurable platform settings to the entire app.
 * Automatically refreshes every 30 seconds so buyer/seller dashboards
 * reflect admin changes in near-real-time.
 */
export const PlatformSettingsProvider = ({ children }) => {
    const { accessToken } = useAuth();
    const [config, setConfig] = useState({});
    const [isLoaded, setIsLoaded] = useState(false);

    const fetchConfig = useCallback(async () => {
        try {
            const data = await marketService.getPlatformConfig();
            setConfig(data);
            setIsLoaded(true);
        } catch (err) {
            if (err.code === 'ERR_NETWORK') {
                console.warn('Backend server is unreachable. Using default platform config fallback.');
            } else {
                console.error('Failed to fetch platform config:', err);
            }
        }
    }, [accessToken]);

    useEffect(() => {
        fetchConfig();
    }, [fetchConfig]);

    // Listen for real-time global WebSocket updates
    useEffect(() => {
        const handleSystemRefresh = () => {
            console.log("Real-time system refresh triggered by admin");
            fetchConfig();
        };
        window.addEventListener('systemRefresh', handleSystemRefresh);
        return () => window.removeEventListener('systemRefresh', handleSystemRefresh);
    }, [fetchConfig]);

    /**
     * Helper to get a setting value with a fallback default.
     * @param {string} key - The setting key (e.g. "auction_min_bid_percentage")
     * @param {string|number} defaultVal - Fallback if key is not set
     * @returns {string} The setting value
     */
    const getSetting = useCallback((key, defaultVal = '0') => {
        return config[key] ?? String(defaultVal);
    }, [config]);

    /**
     * Helper to get a setting as a float.
     */
    const getSettingNumber = useCallback((key, defaultVal = 0) => {
        const val = config[key];
        if (val === undefined || val === null) return defaultVal;
        const parsed = parseFloat(val);
        return isNaN(parsed) ? defaultVal : parsed;
    }, [config]);

    return (
        <PlatformSettingsContext.Provider value={{ config, isLoaded, getSetting, getSettingNumber, refetch: fetchConfig }}>
            {children}
        </PlatformSettingsContext.Provider>
    );
};

export function usePlatformSettings() {
    return useContext(PlatformSettingsContext);
}
