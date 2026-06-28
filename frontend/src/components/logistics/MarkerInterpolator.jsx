import React, { useState, useEffect, useRef } from 'react';
import { Marker } from '@react-google-maps/api';

// Helper: Distance between two coordinates in meters
const getDistanceMeters = (p1, p2) => {
    if (!p1 || !p2) return 0;
    const R = 6371e3;
    const f1 = p1.lat * Math.PI / 180;
    const f2 = p2.lat * Math.PI / 180;
    const df = (p2.lat - p1.lat) * Math.PI / 180;
    const dl = (p2.lng - p1.lng) * Math.PI / 180;
    const a = Math.sin(df / 2) * Math.sin(df / 2) +
              Math.cos(f1) * Math.cos(f2) *
              Math.sin(dl / 2) * Math.sin(dl / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

/**
 * MarkerInterpolator
 * Smoothly animates a Google Maps marker between GPS pings.
 * - Cubic bezier easing for natural acceleration/deceleration
 * - Shortest-path heading rotation (handles 350° → 10° wrap)
 * - Minimum distance threshold to skip micro-jitter
 */
const MarkerInterpolator = ({ position, heading = 0, icon, duration = 4000, ...props }) => {
    const markerRef = useRef(null);
    const [lastPos, setLastPos] = useState(position);
    const [lastHeading, setLastHeading] = useState(heading);
    
    const requestRef = useRef();
    const startTimeRef = useRef();
    const startPosRef = useRef(position);
    const endPosRef = useRef(position);
    const startHeadingRef = useRef(heading);
    const endHeadingRef = useRef(heading);

    useEffect(() => {
        // Skip micro-movements (< 3 meters) to avoid jitter
        const dist = getDistanceMeters(lastPos, position);
        if (dist < 3 && Math.abs(heading - lastHeading) < 5) return;

        startPosRef.current = lastPos;
        endPosRef.current = position;
        startHeadingRef.current = lastHeading;
        
        // Shortest-path heading rotation (handles degree wrap-around)
        let targetHeading = heading;
        let diff = heading - startHeadingRef.current;
        if (diff > 180) targetHeading -= 360;
        if (diff < -180) targetHeading += 360;
        endHeadingRef.current = targetHeading;

        startTimeRef.current = performance.now();

        // Scale duration based on distance — longer distance = longer animation
        const animDuration = Math.min(Math.max(dist * 10, 1500), duration);

        const animate = (time) => {
            if (!startTimeRef.current) return;
            
            const elapsed = time - startTimeRef.current;
            const progress = Math.min(elapsed / animDuration, 1);
            
            // Cubic bezier easing — smooth acceleration and deceleration
            const ease = progress < 0.5 
                ? 4 * progress * progress * progress 
                : 1 - Math.pow(-2 * progress + 2, 3) / 2;
            
            const currentLat = startPosRef.current.lat + (endPosRef.current.lat - startPosRef.current.lat) * ease;
            const currentLng = startPosRef.current.lng + (endPosRef.current.lng - startPosRef.current.lng) * ease;
            const currentHeading = startHeadingRef.current + (endHeadingRef.current - startHeadingRef.current) * ease;
            
            const newPos = { lat: currentLat, lng: currentLng };
            
            if (markerRef.current) {
                markerRef.current.setPosition(newPos);
                const currentIcon = markerRef.current.getIcon();
                if (currentIcon && typeof currentIcon === 'object') {
                    markerRef.current.setIcon({ ...currentIcon, rotation: currentHeading });
                }
            }

            if (progress < 1) {
                requestRef.current = requestAnimationFrame(animate);
            } else {
                setLastPos(position);
                setLastHeading(heading);
            }
        };

        requestRef.current = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(requestRef.current);
    }, [position.lat, position.lng, heading, duration]);

    const onLoad = (marker) => {
        markerRef.current = marker;
        if (props.onLoad) props.onLoad(marker);
    };

    const initialIcon = typeof icon === 'function' ? icon(heading) : { ...icon, rotation: heading };

    return (
        <Marker 
            onLoad={onLoad}
            position={position} 
            icon={initialIcon}
            {...props}
        />
    );
};

export default MarkerInterpolator;
