import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { GoogleMap, useJsApiLoader, DirectionsRenderer, Marker, TrafficLayer, Polyline, Circle, InfoWindow } from '@react-google-maps/api';
import { motion, AnimatePresence } from 'framer-motion';
import { Target } from 'lucide-react';
import MarkerInterpolator from './MarkerInterpolator';

/* ═══════════════════════════════════════════════════════════════
   STANDARD DAYLIGHT MAP STYLE (Clean/Minimal)
   ═══════════════════════════════════════════════════════════════ */
const DAYLIGHT_STYLE = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] }
];

/* ═══════════════════════════════════════════════════════════════
   PREMIUM SVG MARKERS
   ═══════════════════════════════════════════════════════════════ */

// Transporter: Bright Blue live truck with shadow
const TRUCK_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72">
  <defs>
    <filter id="truckShadow" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000000" flood-opacity="0.3"/>
    </filter>
  </defs>
  <circle cx="36" cy="36" r="30" fill="#2563eb" opacity="0.1"/>
  <circle cx="36" cy="36" r="22" fill="#2563eb" stroke="#ffffff" stroke-width="4" filter="url(#truckShadow)"/>
  <path d="M36 16 L48 42 L36 36 L24 42 Z" fill="#ffffff"/>
</svg>`)}`;

// Pickup: Green warehouse marker with pulsing glow
const PICKUP_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="56" height="72" viewBox="0 0 56 72">
  <defs>
    <filter id="pickupShadow" x="-30%" y="-20%" width="160%" height="160%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#10b981" flood-opacity="0.5"/>
    </filter>
  </defs>
  <path d="M28 68 L28 44" stroke="#10b981" stroke-width="3" stroke-dasharray="4 3"/>
  <circle cx="28" cy="28" r="24" fill="#10b981" stroke="#ffffff" stroke-width="4" filter="url(#pickupShadow)"/>
  <circle cx="28" cy="28" r="16" fill="#ffffff" opacity="0.2"/>
  <text x="28" y="36" font-size="22" text-anchor="middle" fill="#ffffff">🌾</text>
</svg>`)}`;

// Dropoff: Red destination pin with package icon
const DROPOFF_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="56" height="72" viewBox="0 0 56 72">
  <defs>
    <filter id="dropoffShadow" x="-30%" y="-20%" width="160%" height="160%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#ef4444" flood-opacity="0.5"/>
    </filter>
  </defs>
  <path d="M28 68 L28 44" stroke="#ef4444" stroke-width="3" stroke-dasharray="4 3"/>
  <circle cx="28" cy="28" r="24" fill="#ef4444" stroke="#ffffff" stroke-width="4" filter="url(#dropoffShadow)"/>
  <circle cx="28" cy="28" r="16" fill="#ffffff" opacity="0.15"/>
  <text x="28" y="36" font-size="22" text-anchor="middle" fill="#ffffff">📦</text>
</svg>`)}`;

/* ═══════════════════════════════════════════════════════════════
   HELPERS
   ═══════════════════════════════════════════════════════════════ */
const getDistance = (p1, p2) => {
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

// Route direction arrows
const ROUTE_ARROW_SYMBOL = {
    path: 'M 0,-1 L 2,0 L 0,1',
    strokeColor: '#ffffff',
    strokeOpacity: 0.8,
    strokeWeight: 2,
    fillColor: '#ffffff',
    fillOpacity: 0.5,
    scale: 3,
};

const LIBRARIES = ['places', 'geometry'];

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
const BuyerTrackingMap = ({ 
    apiKey, 
    pickup,
    dropoff,
    transporter, 
    onRouteUpdate,
    navigationMode = false
}) => {
    const stops = useMemo(() => {
        return [
            ...(pickup ? [{ ...pickup, type: 'PICKUP', label: 'Pickup' }] : []),
            ...(dropoff ? [{ ...dropoff, type: 'DROPOFF', label: 'Dropoff' }] : [])
        ].filter(s => s && s.lat && s.lng);
    }, [pickup, dropoff]);

    const { isLoaded } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: apiKey,
        libraries: LIBRARIES
    });

    const [map, setMap] = useState(null);
    const [directions, setDirections] = useState(null);
    const [routeSegments, setRouteSegments] = useState({ completed: [], active: [], remaining: [] });
    const [autoFollow, setAutoFollow] = useState(true);
    const [selectedMarker, setSelectedMarker] = useState(null);

    const lastCameraPos = useRef(null);
    const lastRouteUpdateRef = useRef(0);
    const hasFittedBounds = useRef(false);

    const onLoad = useCallback((m) => setMap(m), []);
    const onUnmount = useCallback(() => setMap(null), []);

    const handleDrag = useCallback(() => {
        if (autoFollow) setAutoFollow(false);
    }, [autoFollow]);

    const handleRecenter = useCallback(() => {
        setAutoFollow(true);
        hasFittedBounds.current = false; // Force re-fit to include all points
    }, []);

    /* ── CAMERA SYSTEM ── */
    useEffect(() => {
        if (!map || !transporter || !stops.length) return;
        
        const tLat = Number(transporter.lat);
        const tLng = Number(transporter.lng);
        if (isNaN(tLat) || isNaN(tLng)) return;

        const truckPos = { lat: tLat, lng: tLng };

        if (!hasFittedBounds.current) {
            try {
                const bounds = new window.google.maps.LatLngBounds();
                bounds.extend(truckPos);
                stops.forEach(stop => {
                    if (!isNaN(Number(stop.lat)) && !isNaN(Number(stop.lng))) {
                        bounds.extend({ lat: Number(stop.lat), lng: Number(stop.lng) });
                    }
                });
                // Pad bounds for UI overlays
                map.fitBounds(bounds, { top: 180, bottom: 350, left: 60, right: 60 });
                hasFittedBounds.current = true;
                lastCameraPos.current = truckPos;
            } catch (e) {
                console.error("Map bounds error:", e);
            }
            return;
        }

        if (!autoFollow) return;

        if (navigationMode) {
            const distMoved = lastCameraPos.current ? getDistance(lastCameraPos.current, truckPos) : 999;
            if (distMoved > 10) { 
                lastCameraPos.current = truckPos;
                map.panTo(truckPos);
                try {
                    map.setOptions({
                        heading: transporter.heading || 0,
                        tilt: 55,
                        zoom: 17
                    });
                } catch(e) {}
            }
            return;
        }

        // Standard Tracking Mode: Only recenter if outside bounds
        try {
            const currentBounds = map.getBounds();
            if (currentBounds && !currentBounds.contains(truckPos)) {
                map.panTo(truckPos);
                lastCameraPos.current = truckPos;
            }
        } catch(e) {}

    }, [map, transporter?.lat, transporter?.lng, transporter?.heading, stops, autoFollow, navigationMode]);

    /* ── ROUTE CALCULATION ── */
    useEffect(() => {
        if (!isLoaded || !window.google?.maps?.DirectionsService || !stops.length) return;

        const tLat = Number(transporter?.lat);
        const tLng = Number(transporter?.lng);
        const start = (!isNaN(tLat) && !isNaN(tLng)) 
            ? { lat: tLat, lng: tLng } 
            : { lat: Number(stops[0].lat), lng: Number(stops[0].lng) };
        const end = { lat: Number(stops[stops.length - 1].lat), lng: Number(stops[stops.length - 1].lng) };
        
        // Only route every 30 seconds unless directions are missing
        const now = Date.now();
        if (now - lastRouteUpdateRef.current < 30000 && directions) return;
        lastRouteUpdateRef.current = now;

        // Extract waypoints (all stops between first and last)
        const waypoints = stops.length > 2 
            ? stops.slice(1, -1).map(s => ({
                location: { lat: Number(s.lat), lng: Number(s.lng) },
                stopover: true
              }))
            : [];

        try {
            const service = new window.google.maps.DirectionsService();
            service.route(
                {
                    origin: { lat: Number(stops[0].lat), lng: Number(stops[0].lng) }, // Full route origin
                    destination: end,
                    waypoints: waypoints,
                    optimizeWaypoints: false,
                    travelMode: 'DRIVING',
                },
                (result, reqStatus) => {
                    if (reqStatus === 'OK' && result.routes[0]) {
                        setDirections(result);
                        const path = result.routes[0].overview_path;
                        
                        let closestIdx = 0;
                        let minDist = Infinity;
                        if (!isNaN(tLat)) {
                            path.forEach((pt, i) => {
                                const d = getDistance(
                                    { lat: pt.lat(), lng: pt.lng() }, 
                                    { lat: tLat, lng: tLng }
                                );
                                if (d < minDist) {
                                    minDist = d;
                                    closestIdx = i;
                                }
                            });
                        }
                        
                        // Split route into 3 parts: Completed, Active (next few steps), Remaining
                        const completedSegment = path.slice(0, closestIdx + 1).map(p => ({ lat: p.lat(), lng: p.lng() }));
                        const remainingFull = path.slice(closestIdx);
                        
                        // Let's define the "Active" segment as the next 15 points on the polyline
                        const activeSegment = remainingFull.slice(0, 15).map(p => ({ lat: p.lat(), lng: p.lng() }));
                        const futureSegment = remainingFull.slice(14).map(p => ({ lat: p.lat(), lng: p.lng() }));

                        setRouteSegments({
                            completed: completedSegment,
                            active: activeSegment,
                            remaining: futureSegment
                        });

                        if (typeof onRouteUpdate === 'function') {
                            const leg = result.routes[0].legs[0];
                            
                            // Re-calculate ETA dynamically based on current distance from start vs end
                            const totalDist = leg.distance.value;
                            let completedDist = 0;
                            if (closestIdx > 0) {
                                for (let i = 0; i < closestIdx; i++) {
                                    completedDist += getDistance(
                                        {lat: path[i].lat(), lng: path[i].lng()},
                                        {lat: path[i+1].lat(), lng: path[i+1].lng()}
                                    );
                                }
                            }
                            const pct = Math.min((completedDist / totalDist) * 100, 100);
                            
                            // Extract instruction for current step
                            const stepIndex = Math.min(
                                Math.floor((closestIdx / path.length) * leg.steps.length), 
                                leg.steps.length - 1
                            );
                            const currentStep = leg.steps[stepIndex] || leg.steps[0];
                            const instruction = currentStep.instructions.replace(/<[^>]*>?/gm, '');

                            // Remaining dist/duration roughly
                            const remDistValue = Math.max(0, totalDist - completedDist);
                            const remDistText = (remDistValue / 1000).toFixed(1) + " km";
                            const remDurationMins = Math.max(1, Math.round((leg.duration.value * (1 - pct/100)) / 60));
                            
                            onRouteUpdate({
                                distance: remDistText,
                                duration: remDurationMins > 60 ? `${Math.floor(remDurationMins/60)} hr ${remDurationMins%60} min` : `${remDurationMins} min`,
                                progress: pct,
                                speed: transporter?.speed || 0,
                                instruction: instruction || "Follow the highlighted route",
                                maneuver: currentStep.maneuver || 'straight',
                            });
                        }
                    }
                }
            );
        } catch (err) {}
    }, [isLoaded, stops, transporter?.lat, transporter?.lng]);

    if (!isLoaded) {
        return (
            <div className="h-full w-full bg-slate-50 flex items-center justify-center">
                <div className="size-10 border-2 border-blue-500/20 border-t-blue-600 rounded-full animate-spin" />
            </div>
        );
    }

    const initialCenter = {
        lat: Number(transporter?.lat || stops[0]?.lat || 17.3850),
        lng: Number(transporter?.lng || stops[0]?.lng || 78.4867)
    };

    return (
        <div className="w-full h-full relative">
            <GoogleMap
                mapContainerStyle={{ width: '100%', height: '100%' }}
                center={initialCenter}
                zoom={14}
                onLoad={onLoad}
                onUnmount={onUnmount}
                onDrag={handleDrag}
                options={{
                    disableDefaultUI: true,
                    styles: DAYLIGHT_STYLE,
                    tilt: navigationMode ? 45 : 0,
                    gestureHandling: 'greedy',
                    maxZoom: 20,
                    minZoom: 8,
                }}
            >
                <TrafficLayer />

                {/* ── ROUTE VISUALIZATION ── */}
                {directions && (
                    <>
                        {/* A. COMPLETED ROUTE — Light gray, faded */}
                        {routeSegments.completed.length > 1 && (
                            <Polyline 
                                path={routeSegments.completed} 
                                options={{ strokeColor: "#cbd5e1", strokeOpacity: 0.8, strokeWeight: 5, zIndex: 80 }} 
                            />
                        )}

                        {/* C. REMAINING ROUTE — Light blue */}
                        {routeSegments.remaining.length > 1 && (
                            <Polyline 
                                path={routeSegments.remaining} 
                                options={{ strokeColor: "#93c5fd", strokeOpacity: 0.8, strokeWeight: 5, zIndex: 85 }} 
                            />
                        )}

                        {/* B. ACTIVE ROUTE — Solid blue */}
                        {routeSegments.active.length > 1 && (
                            <>
                                <Polyline 
                                    path={routeSegments.active} 
                                    options={{ 
                                        strokeColor: "#3b82f6", strokeOpacity: 1.0, strokeWeight: 6, zIndex: 100,
                                        icons: [{ icon: ROUTE_ARROW_SYMBOL, offset: '0', repeat: '60px' }]
                                    }} 
                                />
                            </>
                        )}
                    </>
                )}

                {/* ── TRANSPORTER MARKER ── */}
                {transporter && !isNaN(Number(transporter.lat)) && (
                    <MarkerInterpolator
                        position={{ lat: Number(transporter.lat), lng: Number(transporter.lng) }}
                        heading={transporter.heading || 0}
                        icon={(heading) => ({ 
                            url: TRUCK_SVG, 
                            scaledSize: new window.google.maps.Size(72, 72), 
                            anchor: new window.google.maps.Point(36, 36), 
                            rotation: heading 
                        })}
                        zIndex={3000}
                    />
                )}

                {/* ── PICKUP MARKER ── */}
                {stops.filter(s => s.type === 'PICKUP').map((stop, idx) => (
                    <React.Fragment key={`pickup-${idx}`}>
                        <Marker 
                            position={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                            icon={{ url: PICKUP_SVG, scaledSize: new window.google.maps.Size(44, 56), anchor: new window.google.maps.Point(22, 56) }}
                            zIndex={2000}
                            onClick={() => setSelectedMarker(`pickup-${idx}`)}
                        >
                            {selectedMarker === `pickup-${idx}` && (
                                <InfoWindow onCloseClick={() => setSelectedMarker(null)}>
                                    <div className="p-2 min-w-[150px] text-slate-800">
                                        <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest mb-1">Pickup Location</p>
                                        <p className="font-bold text-sm mb-1">{stop.label || 'Farmer/Seller'}</p>
                                        {stop.contact && <p className="text-xs text-slate-500">📞 {stop.contact}</p>}
                                    </div>
                                </InfoWindow>
                            )}
                        </Marker>
                        <Circle 
                            center={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                            radius={80}
                            options={{ fillColor: '#10b981', fillOpacity: 0.08, strokeColor: '#10b981', strokeOpacity: 0.3, strokeWeight: 1.5, zIndex: 1000 }}
                        />
                    </React.Fragment>
                ))}

                {/* ── DROPOFF MARKER ── */}
                {stops.filter(s => s.type === 'DROPOFF').map((stop, idx) => (
                    <React.Fragment key={`dropoff-${idx}`}>
                        <Marker 
                            position={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                            icon={{ url: DROPOFF_SVG, scaledSize: new window.google.maps.Size(44, 56), anchor: new window.google.maps.Point(22, 56) }}
                            zIndex={2000}
                            onClick={() => setSelectedMarker(`dropoff-${idx}`)}
                        >
                            {selectedMarker === `dropoff-${idx}` && (
                                <InfoWindow onCloseClick={() => setSelectedMarker(null)}>
                                    <div className="p-2 min-w-[150px] text-slate-800">
                                        <p className="text-[10px] font-black text-red-500 uppercase tracking-widest mb-1">Delivery Location</p>
                                        <p className="font-bold text-sm mb-1">{stop.label || 'Buyer'}</p>
                                        {stop.contact && <p className="text-xs text-slate-500">📞 {stop.contact}</p>}
                                    </div>
                                </InfoWindow>
                            )}
                        </Marker>
                        <Circle 
                            center={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                            radius={80}
                            options={{ fillColor: '#ef4444', fillOpacity: 0.08, strokeColor: '#ef4444', strokeOpacity: 0.3, strokeWeight: 1.5, zIndex: 1000 }}
                        />
                    </React.Fragment>
                ))}
            </GoogleMap>

            {/* ── RECENTER BUTTON ── */}
            <AnimatePresence>
                {!autoFollow && (
                    <motion.button
                        initial={{ opacity: 0, y: 20, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        onClick={handleRecenter}
                        className="absolute bottom-[350px] md:bottom-[280px] right-6 bg-white text-slate-900 px-5 py-3 rounded-full flex items-center gap-2.5 shadow-[0_10px_40px_rgba(0,0,0,0.3)] font-black text-[10px] uppercase tracking-widest z-[60] hover:bg-slate-50 active:scale-95 transition-all"
                    >
                        <Target size={16} className="text-cyan-500" />
                        Recenter
                    </motion.button>
                )}
            </AnimatePresence>
        </div>
    );
};

export default BuyerTrackingMap;
