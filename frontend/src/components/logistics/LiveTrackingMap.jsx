import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleMap, useJsApiLoader, Marker, DirectionsRenderer, Polyline } from '@react-google-maps/api';
import { Phone, MessageSquare, MapPin, Truck, Loader2, RefreshCw, Clock, CheckCircle2, Navigation2, ChevronDown, X, Star, LocateFixed, Package } from 'lucide-react';
import { logisticsService } from '../../services/logistics';
import NavigationOverlay from './NavigationOverlay';
import GoogleNavigationEngine from './GoogleNavigationEngine';

// v1.0.2 - Fixed navigation state sync
const MAP_MODULE_VERSION = "1.0.2";

/* ─── Swiggy-style dark map theme ─── */
const DARK_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#1d2c4d" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8ec3b9" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#1a3646" }] },
  { featureType: "administrative.country", elementType: "geometry.stroke", stylers: [{ color: "#4b6878" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#304a7d" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#98a5be" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#2c6675" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#255763" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#0e1626" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4e6d70" }] },
];

const mapOptions = {
  disableDefaultUI: true,
  zoomControl: false,
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: false,
  styles: DARK_MAP_STYLE,
  gestureHandling: 'greedy',
};

const LIBRARIES = ['places', 'geometry'];

/* ─── Status pipeline (Swiggy-style) ─── */
const STATUS_STEPS = [
  { key: 'PENDING', label: 'Order Placed', icon: Clock },
  { key: 'TRANSPORTER_ASSIGNED', label: 'Assigned', icon: Truck },
  { key: 'GOING_TO_PICKUP', label: 'To Pickup', icon: MapPin },
  { key: 'PICKUP_COMPLETED', label: 'Picked Up', icon: Package },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery', icon: Navigation2 },
  { key: 'DELIVERED', label: 'Delivered', icon: CheckCircle2 },
];

const getStepIndex = (status) => {
  const idx = STATUS_STEPS.findIndex(s => s.key === status);
  return idx >= 0 ? idx : 0;
};

/* ─── Custom SVG Marker Icons ─── */
const TRANSPORTER_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56">
  <circle cx="28" cy="28" r="26" fill="#10b981" stroke="#fff" stroke-width="3"/>
  <circle cx="28" cy="28" r="18" fill="#fff" opacity="0.2"/>
  <path d="M20 32V24a2 2 0 012-2h8l4 4v6a2 2 0 01-2 2h-1m-9 0h-1a2 2 0 01-2-2zm0 0a2 2 0 104 0m6 0a2 2 0 104 0m-4 0h-6" stroke="#fff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
  <text x="28" y="52" font-size="8" font-weight="900" text-anchor="middle" fill="#fff" style="text-shadow: 0 2px 4px rgba(0,0,0,0.5)">YOU</text>
</svg>`)}`;

const PICKUP_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
  <circle cx="22" cy="22" r="20" fill="#f97316" stroke="#fff" stroke-width="3"/>
  <rect x="14" y="16" width="16" height="14" rx="2" fill="none" stroke="#fff" stroke-width="2"/>
  <path d="M18 16v-2a4 4 0 018 0v2" stroke="#fff" stroke-width="2" fill="none"/>
  <text x="22" y="40" font-size="7" font-weight="900" text-anchor="middle" fill="#fff" style="text-shadow: 0 2px 4px rgba(0,0,0,0.5)">PICKUP</text>
</svg>`)}`;

const DROPOFF_SVG = `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
  <circle cx="22" cy="22" r="20" fill="#3b82f6" stroke="#fff" stroke-width="3"/>
  <path d="M22 12c-4.4 0-8 3.36-8 7.5C14 25 22 32 22 32s8-7 8-12.5c0-4.14-3.6-7.5-8-7.5z" fill="none" stroke="#fff" stroke-width="2"/>
  <circle cx="22" cy="19.5" r="2.5" fill="#fff"/>
  <text x="22" y="40" font-size="7" font-weight="900" text-anchor="middle" fill="#fff" style="text-shadow: 0 2px 4px rgba(0,0,0,0.5)">DELIVERY</text>
</svg>`)}`;

const LiveTrackingMap = ({ deliveryId, deliveryData, onClose, isTransporter = false, externalNavMode, onNavModeChange }) => {
  const [mapsApiKey, setMapsApiKey] = useState(null);
  const [loadingKey, setLoadingKey] = useState(true);

  useEffect(() => {
    const fetchKey = async () => {
      try {
        const res = await logisticsService.getMapsConfig();
        if (res.data && res.data.key) {
          setMapsApiKey(res.data.key);
        }
      } catch (err) {
        console.error('Failed to fetch maps config:', err);
      } finally {
        setLoadingKey(false);
      }
    };
    fetchKey();
  }, []);

  if (loadingKey) {
    return (
      <div style={{ background: '#0f172a', borderRadius: 24, padding: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400 }}>
        <Loader2 size={36} color="#10b981" style={{ animation: 'spin 1s linear infinite' }} />
        <p style={{ color: '#64748b', fontSize: 11, fontWeight: 800, letterSpacing: 3, textTransform: 'uppercase', marginTop: 20 }}>Initialising Maps...</p>
      </div>
    );
  }

  if (!mapsApiKey) {
    return (
      <div style={{ background: '#0f172a', borderRadius: 24, padding: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400 }}>
        <MapPin size={36} color="#ef4444" />
        <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 700, marginTop: 16 }}>Map configuration missing</p>
      </div>
    );
  }

  return (
    <LiveTrackingMapContent 
      deliveryId={deliveryId} 
      deliveryData={deliveryData} 
      onClose={onClose} 
      mapsApiKey={mapsApiKey} 
      isTransporter={isTransporter}
      externalNavMode={externalNavMode}
      onNavModeChange={onNavModeChange}
    />
  );
};

const LiveTrackingMapContent = ({ 
  deliveryId, 
  deliveryData, 
  onClose, 
  mapsApiKey, 
  isTransporter, 
  externalNavMode, 
  onNavModeChange: onNavModeChangeProp = () => {} 
}) => {
  // Defensive: Ensure callback is actually a function
  const onNavModeChange = typeof onNavModeChangeProp === 'function' ? onNavModeChangeProp : () => {};
  const [tracking, setTracking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [directions, setDirections] = useState(null);
  const [map, setMap] = useState(null);
  const [isBottomSheetExpanded, setIsBottomSheetExpanded] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(null);
  const [isNavMode, setIsNavMode] = useState(externalNavMode || false);
  const directionsRequested = useRef(false);
  const prevStatus = useRef(null);

  // Sync with external nav mode
  useEffect(() => {
    if (externalNavMode !== undefined) {
      setIsNavMode(externalNavMode);
    }
  }, [externalNavMode]);

  // Notify external changes
  useEffect(() => {
    if (onNavModeChange) {
      onNavModeChange(isNavMode);
    }
  }, [isNavMode, onNavModeChange]);

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: mapsApiKey,
    libraries: LIBRARIES
  });

  const [routeInfo, setRouteInfo] = useState({ distance: null, duration: null });

  // Move hooks to the top, before any early returns
  const center = React.useMemo(() => {
    if (!tracking) return { lat: 17.7, lng: 83.3 };
    if (tracking.transporter_lat) return { lat: tracking.transporter_lat, lng: tracking.transporter_lng };
    if (tracking.pickup_lat) return { lat: tracking.pickup_lat, lng: tracking.pickup_lng };
    return { lat: 17.7, lng: 83.3 };
  }, [tracking]);

  const transporterIcon = React.useMemo(() => (isLoaded && window.google?.maps?.Size) ? {
    url: TRANSPORTER_SVG,
    scaledSize: new window.google.maps.Size(52, 52),
    anchor: new window.google.maps.Point(26, 26)
  } : null, [isLoaded]);

  const pickupIcon = React.useMemo(() => (isLoaded && window.google?.maps?.Size) ? {
    url: PICKUP_SVG,
    scaledSize: new window.google.maps.Size(40, 40),
    anchor: new window.google.maps.Point(20, 20)
  } : null, [isLoaded]);

  const dropoffIcon = React.useMemo(() => (isLoaded && window.google?.maps?.Size) ? {
    url: DROPOFF_SVG,
    scaledSize: new window.google.maps.Size(40, 40),
    anchor: new window.google.maps.Point(20, 20)
  } : null, [isLoaded]);

  const currentStep = React.useMemo(() => tracking ? getStepIndex(tracking.status) : 0, [tracking]);

  const fitBounds = useCallback(() => {
    if (!map || !tracking) return;
    const bounds = new window.google.maps.LatLngBounds();
    const t_lat = tracking.last_transporter_lat || tracking.transporter_lat;
    const t_lng = tracking.last_transporter_lng || tracking.transporter_lng;
    if (t_lat && t_lng) bounds.extend({ lat: t_lat, lng: t_lng });
    if (tracking.pickup_lat) bounds.extend({ lat: tracking.pickup_lat, lng: tracking.pickup_lng });
    if (tracking.dropoff_lat) bounds.extend({ lat: tracking.dropoff_lat, lng: tracking.dropoff_lng });
    map.fitBounds(bounds, { top: 100, right: 50, bottom: 200, left: 50 });
  }, [map, tracking]);

  const calculateHaversineDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371; // km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c);
  };

  const requestDirections = useCallback((data) => {
    if (!window.google || !data) return;
    
    // If we are a transporter, the GoogleNavigationEngine will handle its own directions
    // to provide the immersive HUD experience. We don't want to double-fetch here.
    if (isTransporter) return;

    // Determine logical origin and destination
    let origin, destination;
    
    const hasTransporter = (data.last_transporter_lat || data.transporter_lat) && (data.last_transporter_lng || data.transporter_lng);
    const hasPickup = data.pickup_lat && data.pickup_lng;
    const hasDropoff = data.dropoff_lat && data.dropoff_lng;

    const t_lat = data.last_transporter_lat || data.transporter_lat;
    const t_lng = data.last_transporter_lng || data.transporter_lng;

    if (['PENDING', 'PACKED', 'TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP'].includes(data.status)) {
      // Goal: Get to pickup
      origin = hasTransporter ? { lat: t_lat, lng: t_lng } : (hasPickup ? { lat: data.pickup_lat, lng: data.pickup_lng } : null);
      destination = hasPickup ? { lat: data.pickup_lat, lng: data.pickup_lng } : (hasDropoff ? { lat: data.dropoff_lat, lng: data.dropoff_lng } : null);
    } else {
      // Goal: Get to dropoff
      origin = hasTransporter ? { lat: t_lat, lng: t_lng } : (hasPickup ? { lat: data.pickup_lat, lng: data.pickup_lng } : null);
      destination = hasDropoff ? { lat: data.dropoff_lat, lng: data.dropoff_lng } : null;
    }

    if (!origin || !destination) {
      console.log('⏳ Directions: missing coords', { origin, destination });
      return;
    }

    // Always calculate a fallback distance immediately (Haversine)
    const hDist = calculateHaversineDistance(origin.lat, origin.lng, destination.lat, destination.lng);
    setRouteInfo(prev => ({ ...prev, distance: `${hDist} km (est.)` }));

    if (!window.google?.maps?.DirectionsService) {
      console.warn('⏳ Directions: maps API not fully ready');
      return;
    }

    const directionsService = new window.google.maps.DirectionsService();
    directionsService.route(
      { 
        origin, 
        destination, 
        travelMode: window.google.maps.TravelMode.DRIVING 
      },
      (result, status) => {
        if (status === window.google.maps.DirectionsStatus.OK) {
          setDirections(result);
          const leg = result.routes?.[0]?.legs?.[0];
          if (leg) {
            setRouteInfo({
              distance: leg.distance?.text || `${hDist} km`,
              duration: leg.duration?.text || null
            });
          }
        } else {
          console.warn('❌ Directions failed:', status, '. Using Haversine fallback.');
          // If directions fail (likely due to billing), we don't clear the Haversine distance
          // The map will just show markers without the polyline
        }
      }
    );
  }, []);

  const fetchTracking = useCallback(async () => {
    if (!deliveryId) return;
    try {
      const res = await logisticsService.getDeliveryTracking(deliveryId);
      const data = res.data;
      setTracking(data);
      setError(null);
      setLastRefresh(new Date());

      // Request directions on first load or status change
      if (!directionsRequested.current || prevStatus.current !== data.status) {
        directionsRequested.current = true;
        prevStatus.current = data.status;
        // Small delay to ensure google maps is fully ready
        setTimeout(() => requestDirections(data), 500);
      }
    } catch (err) {
      console.error('Tracking fetch failed:', err);
      setError('Unable to load tracking data');
    } finally {
      setLoading(false);
    }
  }, [deliveryId, requestDirections]);

  useEffect(() => {
    if (deliveryData) {
      setTracking(deliveryData);
      setLoading(false);
      
      // Request directions if status changed
      if (prevStatus.current !== deliveryData.status) {
        prevStatus.current = deliveryData.status;
        if (window.google) requestDirections(deliveryData);
      }
    }
  }, [deliveryData, requestDirections]);

  useEffect(() => {
    if (isLoaded && !deliveryData) {
      fetchTracking();
      const interval = setInterval(() => {
        if (!document.hidden) fetchTracking();
      }, 15000);
      return () => clearInterval(interval);
    }
  }, [deliveryId, isLoaded, fetchTracking, deliveryData]);

  const onMapLoad = useCallback((mapInstance) => {
    setMap(mapInstance);
  }, []);

  const lastCameraPos = useRef(null);

  // Helper: Distance between two coordinates in meters
  const getDistance = (p1, p2) => {
    if (!p1 || !p2) return 0;
    const R = 6371e3;
    const f1 = p1.lat * Math.PI / 180;
    const f2 = p2.lat * Math.PI / 180;
    const df = (p2.lat - p1.lat) * Math.PI / 180;
    const dl = (p2.lng - p1.lng) * Math.PI / 180;
    const a = Math.sin(df/2) * Math.sin(df/2) + Math.cos(f1) * Math.cos(f2) * Math.sin(dl/2) * Math.sin(dl/2);
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  };

  // Navigation Camera Logic
  useEffect(() => {
    const t_lat = tracking?.last_transporter_lat || tracking?.transporter_lat;
    const t_lng = tracking?.last_transporter_lng || tracking?.transporter_lng;

    if (!map || !externalNavMode || !t_lat) return;

    const currentPos = { lat: t_lat, lng: t_lng };
    const dist = lastCameraPos.current ? getDistance(lastCameraPos.current, currentPos) : 999;

    if (dist > 15) {
      lastCameraPos.current = currentPos;
      map.panTo(currentPos);
      if (map.getZoom() !== 18) map.setZoom(18);
      if (map.getTilt() !== 45) map.setTilt(45);
    }
  }, [map, externalNavMode, tracking?.last_transporter_lat, tracking?.last_transporter_lng]);

  const handleRecenter = useCallback(() => {
    if (!map || !tracking) return;
    const t_lat = tracking.last_transporter_lat || tracking.transporter_lat;
    const t_lng = tracking.last_transporter_lng || tracking.transporter_lng;
    if (t_lat && t_lng) {
      map.panTo({ lat: t_lat, lng: t_lng });
      if (externalNavMode) {
        map.setZoom(18);
        map.setTilt(45);
      } else {
        fitBounds();
      }
    }
  }, [map, tracking, externalNavMode, fitBounds]);

  useEffect(() => {
    if (map && tracking && !externalNavMode) {
      fitBounds();
    }
  }, [map, tracking, fitBounds, externalNavMode]);


  /* ─── Loading state ─── */
  if (!isLoaded || loading) {
    return (
      <div style={{ background: '#0f172a', borderRadius: 24, padding: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400 }}>
        <Loader2 size={36} color="#10b981" style={{ animation: 'spin 1s linear infinite' }} />
        <p style={{ color: '#64748b', fontSize: 11, fontWeight: 800, letterSpacing: 3, textTransform: 'uppercase', marginTop: 20 }}>Connecting to GPS...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ background: '#0f172a', borderRadius: 24, padding: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400 }}>
        <MapPin size={36} color="#ef4444" />
        <p style={{ color: '#94a3b8', fontSize: 13, fontWeight: 700, marginTop: 16 }}>{error}</p>
        <button onClick={fetchTracking} style={{ marginTop: 16, padding: '10px 24px', background: '#10b981', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Retry</button>
      </div>
    );
  }

  if (!tracking) {
    return (
      <div style={{ background: '#0f172a', borderRadius: 24, padding: 48, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 400 }}>
        <MapPin size={36} color="#64748b" />
        <p style={{ color: '#64748b', fontSize: 11, fontWeight: 800, letterSpacing: 3, textTransform: 'uppercase', marginTop: 20 }}>No tracking data available</p>
        <button onClick={fetchTracking} style={{ marginTop: 16, padding: '10px 24px', background: '#10b981', color: '#fff', border: 'none', borderRadius: 12, fontWeight: 800, fontSize: 12, cursor: 'pointer' }}>Retry</button>
      </div>
    );
  }

  const handleExternalMaps = () => {
    if (!tracking) return;
    const isToPickup = ['PENDING', 'PACKED', 'TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP'].includes(tracking.status);
    const lat = isToPickup ? tracking.pickup_lat : tracking.dropoff_lat;
    const lng = isToPickup ? tracking.pickup_lng : tracking.dropoff_lng;
    
    if (lat && lng) {
      window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`, '_blank');
    }
  };

  return (
    <div style={{ 
        position: 'relative', 
        width: '100%', 
        height: externalNavMode ? '100%' : 500, 
        borderRadius: 24, 
        overflow: 'hidden', 
        background: '#0f172a', 
        boxShadow: '0 25px 60px rgba(0,0,0,0.3)' 
    }}>

      {/* Navigation Mode Overlay */}
      {onClose && (
        <button 
          onClick={onClose}
          style={{
            position: 'absolute', top: 20, right: 20, zIndex: 100,
            width: 44, height: 44, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(10px)',
            borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '1px solid rgba(255,255,255,0.2)', color: '#fff', cursor: 'pointer'
          }}
        >
          <X size={20} />
        </button>
      )}

      {externalNavMode && directions && (
        <NavigationOverlay 
          directions={directions}
          transporterPos={{ 
            lat: tracking.last_transporter_lat || tracking.transporter_lat, 
            lng: tracking.last_transporter_lng || tracking.transporter_lng 
          }}
          onClose={() => {
            onNavModeChange(false);
            if (map) {
                map.setTilt(0);
            }
          }}
          onOpenGoogleMaps={handleExternalMaps}
        />
      )}

      {/* ── Top ETA Bar (Swiggy-style) ── Hide in Nav Mode or Transporter Mode */}
      {!externalNavMode && !isTransporter && (
        <div style={{ position: 'absolute', top: 16, left: 16, right: 16, zIndex: 10, pointerEvents: 'none' }}>
          <div style={{ background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', borderRadius: 20, padding: '16px 20px', display: 'flex', alignItems: 'center', justifyBetween: 'space-between', pointerEvents: 'auto', boxShadow: '0 8px 32px rgba(16,185,129,0.4)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 44, height: 44, background: 'rgba(255,255,255,0.2)', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {tracking.status === 'DELIVERED' ? <CheckCircle2 size={24} color="#fff" /> : <Truck size={24} color="#fff" />}
              </div>
              <div>
                <div style={{ color: '#fff', fontSize: 18, fontWeight: 900, lineHeight: 1.1 }}>
                  {tracking.status === 'DELIVERED' ? 'Delivered!' : (routeInfo.duration || tracking.estimated_duration || 'Tracking...')}
                </div>
                <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: 700, marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {tracking.status !== 'DELIVERED' && <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#fff', display: 'inline-block', animation: 'pulse-dot 1.5s ease-in-out infinite' }} />}
                  {(routeInfo.distance || tracking.estimated_distance) ? `${routeInfo.distance || tracking.estimated_distance} away` : tracking.status?.replace('_', ' ')}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
                <button 
                  onClick={() => onNavModeChange(true)} 
                  style={{ width: 40, height: 40, background: '#fff', border: 'none', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#10b981' }}
                >
                  <Navigation2 size={18} fill="currentColor" />
                </button>
                <button onClick={() => { fetchTracking(); requestDirections(tracking); }} style={{ width: 40, height: 40, background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                  <RefreshCw size={18} color="#fff" />
                </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Re-center Button ── */}
      {!externalNavMode && (
        <div style={{ position: 'absolute', right: 16, bottom: isBottomSheetExpanded ? 340 : 180, zIndex: 10, transition: 'bottom 0.4s ease' }}>
          <button 
              onClick={handleRecenter}
              style={{ 
                  width: 48, height: 48, background: '#fff', border: '1px solid #e2e8f0', 
                  borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', 
                  cursor: 'pointer', color: '#10b981', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' 
              }}
          >
            <LocateFixed size={24} />
          </button>
        </div>
      )}

      {/* ── Google Map ── */}
      {/* ── Driver Mission View (GoogleNavigationEngine) ── */}
      {isTransporter && (
        <GoogleNavigationEngine 
          apiKey={mapsApiKey}
          pickup={{ lat: tracking.pickup_lat, lng: tracking.pickup_lng }}
          dropoff={{ lat: tracking.dropoff_lat, lng: tracking.dropoff_lng }}
          transporter={{ 
            lat: tracking.last_transporter_lat || tracking.transporter_lat, 
            lng: tracking.last_transporter_lng || tracking.transporter_lng,
            heading: tracking.transporter_heading || tracking.heading || 0
          }}
          status={tracking.status}
          navigationMode={externalNavMode}
          onDirectionsLoad={(result) => {
            if (typeof setDirections === 'function') setDirections(result);
          }}
          onRouteUpdate={(info) => {
            if (typeof setRouteInfo === 'function') {
                setRouteInfo({ distance: info.distance, duration: info.duration });
            }
          }}
        />
      )}

      {/* ── Standard Map (For Customers/Buyers) ── */}
      {!isTransporter && (
        <GoogleMap
          mapContainerStyle={{ width: '100%', height: externalNavMode ? '100%' : 520 }}
          center={center}
          zoom={14}
          onLoad={onMapLoad}
          options={mapOptions}
        >
          {/* Legend for Customer Mode */}
          <div style={{ position: 'absolute', top: 80, left: 16, zIndex: 10, background: 'rgba(15,23,42,0.9)', backdropFilter: 'blur(10px)', padding: '12px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.1)', display: 'flex', flexDirection: 'column', gap: 8 }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#10b981', border: '2px solid #fff' }} />
                <span style={{ color: '#fff', fontSize: 9, fontWeight: 900, textTransform: 'uppercase' }}>Delivery Partner</span>
             </div>
             <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#f97316', border: '2px solid #fff' }} />
                <span style={{ color: '#fff', fontSize: 9, fontWeight: 900, textTransform: 'uppercase' }}>Pickup Point</span>
             </div>
             <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#3b82f6', border: '2px solid #fff' }} />
                <span style={{ color: '#fff', fontSize: 9, fontWeight: 900, textTransform: 'uppercase' }}>Delivery Point</span>
             </div>
          </div>

          {isLoaded && tracking.transporter_lat && (
            <Marker
              position={{ lat: tracking.transporter_lat, lng: tracking.transporter_lng }}
              icon={transporterIcon}
              zIndex={100}
              title="Delivery Partner"
            />
          )}
          {isLoaded && tracking.pickup_lat && (
            <Marker
              position={{ lat: tracking.pickup_lat, lng: tracking.pickup_lng }}
              icon={pickupIcon}
              zIndex={90}
              title="Pickup Point"
            />
          )}
          {isLoaded && tracking.dropoff_lat && (
            <Marker
              position={{ lat: tracking.dropoff_lat, lng: tracking.dropoff_lng }}
              icon={dropoffIcon}
              zIndex={90}
              title="Delivery Point"
            />
          )}
          {directions && !externalNavMode && (
             <DirectionsRenderer 
               directions={directions}
               options={{
                 suppressMarkers: true,
                 polylineOptions: {
                   strokeColor: '#10b981',
                   strokeWeight: 6,
                   strokeOpacity: 0.8
                 }
               }}
             />
          )}
        </GoogleMap>
      )}

      {/* ── Location Labels (floating pills) ── Hide in Nav Mode or Transporter Mode */}
      {!externalNavMode && !isTransporter && (
        <div style={{ position: 'absolute', left: 16, bottom: isBottomSheetExpanded ? 310 : 180, zIndex: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', borderRadius: 12, padding: '8px 14px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', maxWidth: 220 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#f97316', flexShrink: 0 }} />
            <span style={{ fontSize: 11, fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tracking.pickup_name || 'Pickup'}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#fff', borderRadius: 12, padding: '8px 14px', boxShadow: '0 4px 20px rgba(0,0,0,0.15)', maxWidth: 220 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6', flexShrink: 0 }} />
            <span style={{ fontSize: 11, fontWeight: 700, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tracking.dropoff_name || 'Delivery'}</span>
          </div>
        </div>
      )}

      {/* ── Bottom Sheet (Swiggy/Rapido style) ── Hide in Nav Mode or Transporter Mode */}
      {!externalNavMode && !isTransporter && (
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 20,
          background: '#fff', borderRadius: '24px 24px 0 0',
          boxShadow: '0 -8px 40px rgba(0,0,0,0.15)',
          transition: 'max-height 0.3s ease',
          maxHeight: isBottomSheetExpanded ? 300 : 160,
          overflow: 'hidden',
        }}>
        {/* Drag handle */}
        <div onClick={() => setIsBottomSheetExpanded(!isBottomSheetExpanded)} style={{ display: 'flex', justifyContent: 'center', padding: '10px 0 6px', cursor: 'pointer' }}>
          <div style={{ width: 36, height: 4, borderRadius: 2, background: '#e2e8f0' }} />
        </div>

        {/* Transporter info row */}
        <div style={{ padding: '4px 20px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ position: 'relative' }}>
              <img
                src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${tracking.transporter_name || 'driver'}`}
                alt="Driver"
                style={{ width: 48, height: 48, borderRadius: 16, background: '#f1f5f9', border: '2px solid #e2e8f0' }}
              />
              <div style={{ position: 'absolute', bottom: -2, right: -2, width: 18, height: 18, background: '#10b981', borderRadius: '50%', border: '2px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CheckCircle2 size={10} color="#fff" />
              </div>
            </div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: '#0f172a' }}>{tracking.transporter_name || 'Delivery Partner'}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <Star size={12} color="#f59e0b" fill="#f59e0b" />
                <span style={{ fontSize: 12, fontWeight: 700, color: '#64748b' }}>4.8</span>
                <span style={{ fontSize: 10, color: '#94a3b8', marginLeft: 4 }}>• Verified</span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={() => onNavModeChange(true)} style={{ width: 44, height: 44, background: '#fef3c7', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #fde68a', cursor: 'pointer' }}>
              <Navigation2 size={20} color="#d97706" />
            </button>
            <a href="tel:9100000000" style={{ width: 44, height: 44, background: '#f0fdf4', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #bbf7d0', textDecoration: 'none' }}>
              <Phone size={20} color="#16a34a" />
            </a>
            <button style={{ width: 44, height: 44, background: '#eff6ff', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #bfdbfe', cursor: 'pointer' }}>
              <MessageSquare size={20} color="#2563eb" />
            </button>
          </div>
        </div>

        {/* ── Status Timeline (horizontal Swiggy-style) ── */}
        {isBottomSheetExpanded && (
          <div style={{ padding: '0 20px 20px' }}>
            {/* Progress bar */}
            <div style={{ position: 'relative', height: 4, background: '#e2e8f0', borderRadius: 2, marginBottom: 16 }}>
              <div style={{
                position: 'absolute', top: 0, left: 0, height: '100%', borderRadius: 2,
                background: 'linear-gradient(90deg, #10b981, #059669)',
                width: `${Math.min(100, (currentStep / (STATUS_STEPS.length - 1)) * 100)}%`,
                transition: 'width 0.6s ease',
                boxShadow: '0 0 12px rgba(16,185,129,0.4)',
              }} />
            </div>

            {/* Step icons */}
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              {STATUS_STEPS.map((step, i) => {
                const Icon = step.icon;
                const done = i <= currentStep;
                const active = i === currentStep;
                return (
                  <div key={step.key} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 1 }}>
                    <div style={{
                      width: active ? 36 : 28, height: active ? 36 : 28, borderRadius: '50%',
                      background: done ? (active ? '#10b981' : '#d1fae5') : '#f1f5f9',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      transition: 'all 0.3s',
                      boxShadow: active ? '0 0 16px rgba(16,185,129,0.4)' : 'none',
                    }}>
                      <Icon size={active ? 18 : 14} color={done ? (active ? '#fff' : '#10b981') : '#94a3b8'} strokeWidth={2.5} />
                    </div>
                    <span style={{
                      fontSize: 9, fontWeight: 800, marginTop: 6,
                      color: done ? '#10b981' : '#94a3b8',
                      textTransform: 'uppercase', letterSpacing: 0.5,
                      textAlign: 'center',
                    }}>{step.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Route summary */}
            <div style={{ marginTop: 16, display: 'flex', gap: 12 }}>
              <div style={{ flex: 1, background: '#f8fafc', borderRadius: 14, padding: '12px 14px', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: 9, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1 }}>From</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tracking.pickup_name || '—'}</div>
              </div>
              <div style={{ flex: 1, background: '#f8fafc', borderRadius: 14, padding: '12px 14px', border: '1px solid #f1f5f9' }}>
                <div style={{ fontSize: 9, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: 1 }}>To</div>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#1e293b', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tracking.dropoff_name || '—'}</div>
              </div>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Pulse animation */}
      <style>{`
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
};

export default React.memo(LiveTrackingMap);
