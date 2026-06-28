import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

const ProtectedRoute = ({ children, requiredRole }) => {
    const { user, accessToken, isLoading } = useAuth();
    const location = useLocation();

    // While silent-refresh is in progress, show a spinner
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-slate-50">
                <div className="size-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            </div>
        );
    }

    if (!accessToken) {
        return <Navigate to="/login" state={{ from: location }} replace />;
    }

    // Role-based authorization
    if (requiredRole && user?.role?.toLowerCase() !== requiredRole.toLowerCase()) {
        console.warn(`Access denied: Required role ${requiredRole}, User role ${user?.role}`);
        
        // Redirect to appropriate dashboard based on their actual role
        const role = user?.role?.toLowerCase().trim();
        if (role === 'admin') return <Navigate to="/admin/dashboard" replace />;
        if (role === 'seller') return <Navigate to="/seller-dashboard" replace />;
        if (role === 'buyer') return <Navigate to="/buyer-dashboard" replace />;
        if (role === 'transporter') return <Navigate to="/transporter-dashboard" replace />;
        return <Navigate to="/farmer-dashboard" replace />;
    }

    return children;
};

export default ProtectedRoute;
