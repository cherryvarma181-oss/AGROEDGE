import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import api, { wireAuthSetter, wireTokenGetter, authService } from '../services/auth';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [accessToken, setAccessToken] = useState(() => localStorage.getItem('access_token'));
    const [user, setUser] = useState(() => {
        try {
            const storedUser = localStorage.getItem('user_data');
            return storedUser ? JSON.parse(storedUser) : null;
        } catch (e) {
            return null;
        }
    });
    const [role, setRole] = useState(() => localStorage.getItem('user_role'));
    const [isLoading, setIsLoading] = useState(false);

    // Keep a ref so the axios interceptor always reads the latest token.
    // CRITICAL: Initialize from localStorage immediately (not in useEffect)
    // so the interceptor has a token before the very first API call fires on mount.
    const accessTokenRef = useRef(localStorage.getItem('access_token'));

    const clearProfileCaches = useCallback(() => {
        const localKeys = [
            'farmer_profile_draft',
            'seller_profile_draft',
            'buyer_profile_draft',
            'transporter_profile_draft',
        ];

        localKeys.forEach((key) => localStorage.removeItem(key));

        Object.keys(localStorage).forEach((key) => {
            if (
                key.startsWith('farmer_profile_draft_') ||
                key.startsWith('seller_profile_draft_') ||
                key.startsWith('buyer_profile_draft_') ||
                key.startsWith('transporter_profile_draft_')
            ) {
                localStorage.removeItem(key);
            }
        });

        Object.keys(sessionStorage).forEach((key) => {
            if (
                key.startsWith('vaman_buyer_') ||
                key.startsWith('vaman_farmer_') ||
                key.startsWith('vaman_seller_') ||
                key.startsWith('vaman_transporter_')
            ) {
                sessionStorage.removeItem(key);
            }
        });
    }, []);

    const updateToken = useCallback((token) => {
        accessTokenRef.current = token;
        setAccessToken(token);
    }, []);

    // Wire axios interceptors once — use a ref flag so this runs synchronously
    // the first time (before any child renders and fires requests).
    const interceptorsWired = useRef(false);
    if (!interceptorsWired.current) {
        interceptorsWired.current = true;
        wireAuthSetter(updateToken);
        wireTokenGetter(() => accessTokenRef.current);
    }

    const login = useCallback((token, userData) => {
        clearProfileCaches();
        localStorage.setItem('has_session', 'true');
        localStorage.setItem('access_token', token);
        
        const cleanRole = (userData.role || 'farmer').toLowerCase().trim();
        const fullUserData = { 
            ...userData, 
            role: cleanRole,
            roles: userData.roles || [cleanRole] 
        };
        
        localStorage.setItem('user_data', JSON.stringify(fullUserData));
        localStorage.setItem('user_role', cleanRole);

        updateToken(token);
        setUser(fullUserData);
        setRole(cleanRole);
    }, [updateToken, clearProfileCaches]);

    const logout = useCallback(async () => {
        try {
            await authService.logout();
        } catch (e) {
            console.error('Logout API failed', e);
        } finally {
            clearProfileCaches();
            localStorage.removeItem('has_session');
            localStorage.removeItem('access_token');
            localStorage.removeItem('user_data');
            localStorage.removeItem('user_role');
            updateToken(null);
            setUser(null);
            setRole(null);
            window.location.href = '/login';
        }
    }, [updateToken, clearProfileCaches]);

    const handleSwitchRole = useCallback(async (newRole) => {
        try {
            const res = await authService.switchRole(user?.user_id || user?.id, newRole);
            const token = res.data.access_token;

            localStorage.setItem('access_token', token);
            localStorage.setItem('user_role', newRole);

            // Merge ALL cross-role KYC fields from the backend response
            // The backend now returns the full user identity + has_role_profile
            const updatedUser = {
                ...user,
                ...res.data,
                role: newRole,
                roles: res.data.roles || user.roles || [newRole]
            };
            localStorage.setItem('user_data', JSON.stringify(updatedUser));

            updateToken(token);
            setRole(newRole);
            setUser(updatedUser);

            return true;
        } catch (err) {
            console.error('Role switch failed:', err);
            return false;
        }
    }, [user, updateToken]);

    // Keep ref in sync whenever token changes via login/logout/refresh
    useEffect(() => {
        accessTokenRef.current = accessToken;
    }, [accessToken]);

    const refreshUser = useCallback(async () => {
        try {
            const res = await authService.getCurrentUser();
            const updatedUser = { 
                ...user, 
                ...res.data,
                role: role // Keep current role
            };
            localStorage.setItem('user_data', JSON.stringify(updatedUser));
            setUser(updatedUser);
            return true;
        } catch (err) {
            console.error('Failed to refresh user data:', err);
            return false;
        }
    }, [user, role]);

    const value = React.useMemo(() => ({
        accessToken,
        user,
        role,
        isLoading,
        login,
        logout,
        switchRole: handleSwitchRole,
        refreshUser,
        setUser,
        setRole
    }), [accessToken, user, role, isLoading, login, logout, handleSwitchRole, refreshUser, setUser, setRole]);

    return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
    const context = useContext(AuthContext);
    if (!context) {
        throw new Error('useAuth must be used inside <AuthProvider>');
    }
    return context;
};

export default AuthContext;
