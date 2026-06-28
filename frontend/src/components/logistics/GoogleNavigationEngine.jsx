import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { GoogleMap, useJsApiLoader, DirectionsRenderer, Marker, TrafficLayer, Polyline, Circle } from '@react-google-maps/api';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Target } from 'lucide-react';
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

// Transporter: Dark blue directional arrow for high visibility on light map
const TRUCK_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <defs>
    <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#000000" flood-opacity="0.3"/>
    </filter>
  </defs>
  <circle cx="32" cy="32" r="28" fill="#2563eb" opacity="0.1"/>
  <circle cx="32" cy="32" r="20" fill="#2563eb" stroke="#ffffff" stroke-width="3" filter="url(#shadow)"/>
  <path d="M32 16 L42 38 L32 33 L22 38 Z" fill="#ffffff"/>
</svg>`)}`;

// Pickup: Green warehouse marker with pulsing glow
const PICKUP_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="56" height="72" viewBox="0 0 56 72">
  <defs>
    <filter id="shadow" x="-30%" y="-20%" width="160%" height="160%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#10b981" flood-opacity="0.4"/>
    </filter>
  </defs>
  <path d="M28 68 L28 44" stroke="#10b981" stroke-width="3" stroke-dasharray="4 3"/>
  <circle cx="28" cy="28" r="24" fill="#10b981" stroke="#ffffff" stroke-width="4" filter="url(#shadow)"/>
  <circle cx="28" cy="28" r="16" fill="#ffffff" opacity="0.2"/>
  <text x="28" y="36" font-size="22" text-anchor="middle" fill="#ffffff">🌾</text>
</svg>`)}`;

// Dropoff: Red/orange destination pin with package icon
const DROPOFF_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="56" height="72" viewBox="0 0 56 72">
  <defs>
    <filter id="shadow" x="-30%" y="-20%" width="160%" height="160%">
      <feDropShadow dx="0" dy="4" stdDeviation="4" flood-color="#ef4444" flood-opacity="0.4"/>
    </filter>
  </defs>
  <path d="M28 68 L28 44" stroke="#ef4444" stroke-width="3" stroke-dasharray="4 3"/>
  <circle cx="28" cy="28" r="24" fill="#ef4444" stroke="#ffffff" stroke-width="4" filter="url(#shadow)"/>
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

// Route direction arrows (repeating chevron symbols)
const ROUTE_ARROW_SYMBOL = {
    path: 'M 0,-1 L 2,0 L 0,1',
    strokeColor: '#ffffff',
    strokeOpacity: 0.6,
    strokeWeight: 2,
    fillColor: '#ffffff',
    fillOpacity: 0.3,
    scale: 4,
};

const LIBRARIES = ['places', 'geometry'];

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
const GoogleNavigationEngine = ({ 
    apiKey, 
    stops: providedStops = [],
    pickup,
    dropoff,
    transporter, 
    status,
    onArrival,
    onDirectionsLoad,
    onRouteUpdate
}) => {
    // Construct effective stops
    const stops = useMemo(() => {
        if (providedStops.length > 0) return providedStops;
        return [
            ...(pickup ? [{ ...pickup, type: 'PICKUP', label: 'Pickup' }] : []),
            ...(dropoff ? [{ ...dropoff, type: 'DROPOFF', label: 'Dropoff' }] : [])
        ].filter(s => s && s.lat && s.lng);
    }, [providedStops, pickup, dropoff]);

    const { isLoaded } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: apiKey,
        libraries: LIBRARIES
    });

    const [map, setMap] = useState(null);
    const [directions, setDirections] = useState(null);
    const [routeSegments, setRouteSegments] = useState({ completed: [], remaining: [] });
    const [autoFollow, setAutoFollow] = useState(true);

    const lastCameraPos = useRef(null);
    const lastRouteUpdateRef = useRef(0);
    const hasNotifiedArrival = useRef(false);
    const hasFittedBounds = useRef(false);
    const lastInstructionRef = useRef("");

    const onLoad = useCallback((m) => setMap(m), []);
    const onUnmount = useCallback(() => setMap(null), []);

    /* ── CAMERA: Disable auto-follow on manual drag ── */
    const handleDrag = useCallback(() => {
        if (autoFollow) setAutoFollow(false);
    }, [autoFollow]);

    /* ── CAMERA: Recenter button handler ── */
    const handleRecenter = useCallback(() => {
        setAutoFollow(true);
        hasFittedBounds.current = false; // Force re-fit
    }, []);

    /* ═══════════════════════════════════════════════════════════
       CAMERA SYSTEM — Uber/Swiggy style (NO SHAKING)
       
       Rules:
       1. On first load → fitBounds to show all 3 points
       2. During tracking → ONLY recenter if truck leaves visible bounds
       3. NO continuous panning, NO zoom changes during tracking
       4. NavigationMode → smooth heading follow with tilt
       ═══════════════════════════════════════════════════════════ */
    useEffect(() => {
        if (!map || !transporter || !stops.length) return;
        
        const tLat = Number(transporter.lat);
        const tLng = Number(transporter.lng);
        if (isNaN(tLat) || isNaN(tLng)) return;

        const truckPos = { lat: tLat, lng: tLng };

        // FIRST LOAD: Fit bounds to show everything
        if (!hasFittedBounds.current) {
            try {
                const bounds = new window.google.maps.LatLngBounds();
                bounds.extend(truckPos);
                stops.forEach(stop => {
                    if (!isNaN(Number(stop.lat)) && !isNaN(Number(stop.lng))) {
                        bounds.extend({ lat: Number(stop.lat), lng: Number(stop.lng) });
                    }
                });
                map.fitBounds(bounds, { top: 120, bottom: 280, left: 60, right: 60 });
                hasFittedBounds.current = true;
                lastCameraPos.current = truckPos;
            } catch (e) {
                console.error("Map bounds error:", e);
            }
            return;
        }

        if (!autoFollow) return;

        // TRACKING MODE: Only recenter if truck exits visible bounds
        try {
            const currentBounds = map.getBounds();
            if (currentBounds && !currentBounds.contains(truckPos)) {
                // Truck is outside visible area → smooth pan, keep zoom
                map.panTo(truckPos);
                lastCameraPos.current = truckPos;
            }
        } catch(e) {
            // getBounds can fail if map not ready
        }

    }, [map, transporter?.lat, transporter?.lng, transporter?.heading, stops, autoFollow]);

    /* ═══════════════════════════════════════════════════════════
       ROUTE CALCULATION — Rate-limited, not on every GPS tick
       Recalculate only every 30 seconds
       ═══════════════════════════════════════════════════════════ */
    useEffect(() => {
        if (!isLoaded || !window.google?.maps?.DirectionsService || !stops.length) return;

        const tLat = Number(transporter?.lat);
        const tLng = Number(transporter?.lng);
        const start = (!isNaN(tLat) && !isNaN(tLng)) 
            ? { lat: tLat, lng: tLng } 
            : { lat: Number(stops[0].lat), lng: Number(stops[0].lng) };
        const end = { lat: Number(stops[stops.length - 1].lat), lng: Number(stops[stops.length - 1].lng) };
        
        const waypoints = stops.length > 2 
            ? stops.slice(1, -1).map(s => ({
                location: { lat: Number(s.lat), lng: Number(s.lng) },
                stopover: true
              }))
            : stops.length === 2 
                ? [{ location: { lat: Number(stops[0].lat), lng: Number(stops[0].lng) }, stopover: true }]
                : [];

        // Rate limit: 30 seconds between route recalculations
        const now = Date.now();
        if (now - lastRouteUpdateRef.current < 30000 && directions) return;
        lastRouteUpdateRef.current = now;

        try {
            const service = new window.google.maps.DirectionsService();
            service.route(
                {
                    origin: start,
                    destination: end,
                    waypoints: waypoints,
                    optimizeWaypoints: false,
                    travelMode: 'DRIVING',
                },
                (result, reqStatus) => {
                    if (reqStatus === 'OK' && result.routes[0]) {
                        setDirections(result);
                        const path = result.routes[0].overview_path;
                        
                        // Find closest point on route to transporter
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
                        
                        setRouteSegments({
                            completed: path.slice(0, closestIdx + 1).map(p => ({ lat: p.lat(), lng: p.lng() })),
                            remaining: path.slice(closestIdx).map(p => ({ lat: p.lat(), lng: p.lng() }))
                        });

                        // Geofencing: arrival notification
                        const nextStop = stops[0]; 
                        const distToNext = getDistance(start, { lat: Number(nextStop.lat), lng: Number(nextStop.lng) });
                        if (distToNext < 200 && !hasNotifiedArrival.current) {
                            if (onArrival) onArrival(nextStop.type, nextStop);
                            hasNotifiedArrival.current = true;
                        } else if (distToNext > 400) {
                            hasNotifiedArrival.current = false;
                        }

                        if (typeof onDirectionsLoad === 'function') onDirectionsLoad(result);
                        if (typeof onRouteUpdate === 'function') {
                            const leg = result.routes[0].legs[0];
                            const stepIndex = Math.min(
                                Math.floor((closestIdx / path.length) * leg.steps.length), 
                                leg.steps.length - 1
                            );
                            const currentStep = leg.steps[stepIndex] || leg.steps[0];
                            const instruction = currentStep.instructions.replace(/<[^>]*>?/gm, '');
                            
                            onRouteUpdate({
                                distance: leg.distance.text,
                                duration: leg.duration.text,
                                instruction: instruction || "Follow the highlighted route",
                                maneuver: currentStep.maneuver || 'straight',
                                steps: leg.steps,
                                progress: !isNaN(tLat) ? Math.min((closestIdx / Math.max(path.length, 1)) * 100, 100) : 0
                            });
                        }
                    }
                }
            );
        } catch (err) {
            console.error("❌ MapEngine Error:", err);
        }
    }, [isLoaded, stops, transporter?.lat, transporter?.lng]);

    /* ═══════════════════════════════════════════════════════════
       RENDER
       ═══════════════════════════════════════════════════════════ */
    if (!isLoaded) {
        return (
            <div className="h-full w-full bg-[#0a0e17] flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="size-12 border-3 border-cyan-500/20 border-t-cyan-500 rounded-full animate-spin" />
                    <p className="text-[10px] font-black text-cyan-500/60 uppercase tracking-[0.3em]">Loading Map</p>
                </div>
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
                    tilt: 0,
                    gestureHandling: 'greedy',
                    maxZoom: 20,
                    minZoom: 8,
                }}
            >
                <TrafficLayer />

                {/* Hidden DirectionsRenderer for snapping route to roads */}
                {directions && (
                    <DirectionsRenderer
                        directions={directions}
                        options={{ 
                            suppressMarkers: true, 
                            polylineOptions: { strokeColor: "transparent", strokeWeight: 0 } 
                        }}
                    />
                )}
                
                {/* ── ROUTE: 3-Section Visualization ── */}
                {directions && (
                    <>
                        {/* A. COMPLETED ROUTE — Light gray, faded */}
                        {routeSegments.completed.length > 1 && (
                            <Polyline 
                                path={routeSegments.completed} 
                                options={{ 
                                    strokeColor: "#cbd5e1", 
                                    strokeOpacity: 0.8, 
                                    strokeWeight: 6, 
                                    zIndex: 80 
                                }} 
                            />
                        )}

                        {/* B. ACTIVE ROUTE — Blue (standard map style) */}
                        {routeSegments.remaining.length > 1 && (
                            <>
                                {/* Inner core */}
                                <Polyline 
                                    path={routeSegments.remaining} 
                                    options={{ 
                                        strokeColor: "#3b82f6", 
                                        strokeOpacity: 0.9, 
                                        strokeWeight: 7, 
                                        zIndex: 100
                                    }} 
                                />
                            </>
                        )}
                    </>
                )}

                {/* ── TRANSPORTER MARKER — Animated, interpolated ── */}
                {transporter && !isNaN(Number(transporter.lat)) && (
                    <MarkerInterpolator
                        position={{ lat: Number(transporter.lat), lng: Number(transporter.lng) }}
                        heading={transporter.heading || 0}
                        icon={(heading) => ({ 
                            url: TRUCK_SVG, 
                            scaledSize: new window.google.maps.Size(64, 64), 
                            anchor: new window.google.maps.Point(32, 32), 
                            rotation: heading 
                        })}
                        zIndex={3000}
                    />
                )}

                {/* ── PICKUP MARKER — Green with pulsing glow ── */}
                {stops.filter(s => s.type === 'PICKUP').map((stop, idx) => (
                    <React.Fragment key={`pickup-${idx}`}>
                        <Marker 
                            position={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                            icon={{
                                url: PICKUP_SVG,
                                scaledSize: new window.google.maps.Size(44, 56),
                                anchor: new window.google.maps.Point(22, 56),
                            }}
                            zIndex={2000}
                        />
                        {/* Pulsing ground ring */}
                        <Circle 
                            center={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                            radius={80}
                            options={{ 
                                fillColor: '#10b981', fillOpacity: 0.08, 
                                strokeColor: '#10b981', strokeOpacity: 0.3, strokeWeight: 1.5, 
                                zIndex: 1000 
                            }}
                        />
                    </React.Fragment>
                ))}

                {/* ── DROPOFF MARKER — Red with pulsing glow ── */}
                {stops.filter(s => s.type === 'DROPOFF').map((stop, idx) => (
                    <React.Fragment key={`dropoff-${idx}`}>
                        <Marker 
                            position={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                            icon={{
                                url: DROPOFF_SVG,
                                scaledSize: new window.google.maps.Size(44, 56),
                                anchor: new window.google.maps.Point(22, 56),
                            }}
                            zIndex={2000}
                        />
                        {/* Pulsing ground ring */}
                        <Circle 
                            center={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                            radius={80}
                            options={{ 
                                fillColor: '#ef4444', fillOpacity: 0.08, 
                                strokeColor: '#ef4444', strokeOpacity: 0.3, strokeWeight: 1.5, 
                                zIndex: 1000 
                            }}
                        />
                    </React.Fragment>
                ))}

                {/* ── Fallback: Generic multi-stop markers (non-typed) ── */}
                {stops.filter(s => !s.type).map((stop, idx) => (
                    <Marker 
                        key={`generic-${idx}`}
                        position={{ lat: Number(stop.lat), lng: Number(stop.lng) }}
                        label={{
                            text: `${idx + 1}`,
                            color: "#ffffff",
                            fontSize: "11px",
                            fontWeight: "900"
                        }}
                        zIndex={2000}
                    />
                ))}
            </GoogleMap>

            {/* ── RECENTER BUTTON (appears when auto-follow is off) ── */}
            <AnimatePresence>
                {!autoFollow && (
                    <motion.button
                        initial={{ opacity: 0, y: 20, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 20, scale: 0.9 }}
                        onClick={handleRecenter}
                        className="absolute bottom-64 right-6 bg-white text-slate-900 px-5 py-3 rounded-full flex items-center gap-2.5 shadow-2xl font-black text-[10px] uppercase tracking-widest z-[60] border border-slate-200 hover:bg-slate-50 active:scale-95 transition-all"
                    >
                        <Target size={16} className="text-cyan-500" />
                        Recenter
                    </motion.button>
                )}
            </AnimatePresence>
        </div>
    );
};

export default GoogleNavigationEngine;
