import React, { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';

// Default Mapbox Style (Dark)
const MAPBOX_STYLE = 'mapbox://styles/mapbox/dark-v11';

const MapboxNavigation = ({ 
    accessToken, 
    pickup, 
    dropoff, 
    transporter, 
    status,
    onRouteUpdate 
}) => {
    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const markerRef = useRef(null);
    const routeRef = useRef(null);

    useEffect(() => {
        if (!accessToken || !mapContainerRef.current) return;

        mapboxgl.accessToken = accessToken;
        
        const map = new mapboxgl.Map({
            container: mapContainerRef.current,
            style: MAPBOX_STYLE,
            center: transporter ? [transporter.lng, transporter.lat] : [83.3, 17.7],
            zoom: 15,
            pitch: 45,
            bearing: 0,
            antialias: true
        });

        mapRef.current = map;

        map.on('load', () => {
            // Add custom truck icon
            const el = document.createElement('div');
            el.className = 'truck-marker';
            el.innerHTML = `
                <div class="relative">
                    <div class="absolute -inset-4 bg-emerald-500/20 rounded-full animate-ping"></div>
                    <div class="relative size-10 bg-emerald-500 rounded-2xl flex items-center justify-center border-2 border-white shadow-lg shadow-emerald-500/50">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/></svg>
                    </div>
                </div>
            `;

            markerRef.current = new mapboxgl.Marker(el)
                .setLngLat(transporter ? [transporter.lng, transporter.lat] : [83.3, 17.7])
                .addTo(map);

            // Add pickup/dropoff markers
            if (pickup) {
                new mapboxgl.Marker({ color: '#f97316' })
                    .setLngLat([pickup.lng, pickup.lat])
                    .addTo(map);
            }
            if (dropoff) {
                new mapboxgl.Marker({ color: '#3b82f6' })
                    .setLngLat([dropoff.lng, dropoff.lat])
                    .addTo(map);
            }

            fetchRoute();
        });

        return () => map.remove();
    }, [accessToken]);

    // Update truck position with interpolation
    useEffect(() => {
        if (!mapRef.current || !markerRef.current || !transporter) return;

        markerRef.current.setLngLat([transporter.lng, transporter.lat]);
        
        if (transporter.heading !== undefined) {
            markerRef.current.setRotation(transporter.heading);
        }

        mapRef.current.easeTo({
            center: [transporter.lng, transporter.lat],
            duration: 2000,
            essential: true
        });
    }, [transporter]);

    const fetchRoute = async () => {
        if (!mapRef.current || !pickup || !dropoff) return;

        const isToPickup = ['TRANSPORTER_ASSIGNED', 'GOING_TO_PICKUP', 'ARRIVED_AT_PICKUP'].includes(status);
        const start = transporter ? [transporter.lng, transporter.lat] : [pickup.lng, pickup.lat];
        const end = isToPickup ? [pickup.lng, pickup.lat] : [dropoff.lng, dropoff.lat];

        try {
            const query = await fetch(
                `https://api.mapbox.com/directions/v5/mapbox/driving/${start[0]},${start[1]};${end[0]},${end[1]}?steps=true&geometries=geojson&access_token=${accessToken}`
            );
            const json = await query.json();
            const data = json.routes[0];
            const route = data.geometry.coordinates;

            if (onRouteUpdate) {
                onRouteUpdate({
                    distance: (data.distance / 1000).toFixed(1),
                    duration: Math.floor(data.duration / 60),
                    instruction: data.legs[0].steps[0].maneuver.instruction
                });
            }

            const geojson = {
                type: 'Feature',
                properties: {},
                geometry: {
                    type: 'LineString',
                    coordinates: route
                }
            };

            if (mapRef.current.getSource('route')) {
                mapRef.current.getSource('route').setData(geojson);
            } else {
                mapRef.current.addLayer({
                    id: 'route',
                    type: 'line',
                    source: {
                        type: 'geojson',
                        data: geojson
                    },
                    layout: {
                        'line-join': 'round',
                        'line-cap': 'round'
                    },
                    paint: {
                        'line-color': isToPickup ? '#f97316' : '#10b981',
                        'line-width': 8,
                        'line-opacity': 0.75,
                        'line-blur': 2
                    }
                });
                
                // Add glowing effect
                mapRef.current.addLayer({
                    id: 'route-glow',
                    type: 'line',
                    source: {
                        type: 'geojson',
                        data: geojson
                    },
                    layout: {
                        'line-join': 'round',
                        'line-cap': 'round'
                    },
                    paint: {
                        'line-color': isToPickup ? '#f97316' : '#10b981',
                        'line-width': 12,
                        'line-opacity': 0.2,
                        'line-blur': 8
                    }
                });
            }
        } catch (err) {
            console.error('Route fetch failed:', err);
        }
    };

    return (
        <div className="w-full h-full relative">
            <div ref={mapContainerRef} className="absolute inset-0" />
            <style>{`
                .truck-marker {
                    cursor: pointer;
                    transition: transform 0.2s ease-out;
                }
            `}</style>
        </div>
    );
};

export default MapboxNavigation;
