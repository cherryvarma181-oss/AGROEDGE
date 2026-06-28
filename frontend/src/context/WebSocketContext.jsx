import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from './AuthContext';
import marketService from '../services/market';

const WebSocketContext = createContext(null);

export const WebSocketProvider = ({ children }) => {
    const { user } = useAuth();
    const [isConnected, setIsConnected] = useState(false);
    const wsRef = useRef(null);
    const subscribersRef = useRef({});

    const subscribe = useCallback((eventType, callback) => {
        if (!subscribersRef.current[eventType]) {
            subscribersRef.current[eventType] = [];
        }
        subscribersRef.current[eventType].push(callback);
        
        return () => {
            subscribersRef.current[eventType] = subscribersRef.current[eventType].filter(cb => cb !== callback);
        };
    }, []);

    useEffect(() => {
        const userId = user?.id || user?.user_id || user?.farmer_id || user?.seller_id;
        if (!userId) return;

        let reconnectTimeout = null;
        let pingInterval = null;
        let retryCount = 0;
        let isMounted = true;
        const MAX_RETRIES = 10;

        const connectWebSocket = () => {
            if (!isMounted || retryCount >= MAX_RETRIES) return;

            try {
                // Try to get URL from market service if available
                let wsUrl;
                if (marketService.getNotificationWebSocketUrl) {
                    wsUrl = marketService.getNotificationWebSocketUrl(userId);
                } else if (user?.id) {
                    const wsBase = (import.meta.env.VITE_API_URL || '').replace('http', 'ws');
                    wsUrl = `${wsBase}/ws/notifications/${user.id}`;
                }
                
                const ws = new WebSocket(wsUrl);
                wsRef.current = ws;

                ws.onopen = () => {
                    if (!isMounted) {
                        ws.close();
                        return;
                    }
                    setIsConnected(true);
                    retryCount = 0;
                    pingInterval = setInterval(() => {
                        if (ws.readyState === WebSocket.OPEN) {
                            ws.send(JSON.stringify({ type: 'PING' }));
                        }
                    }, 30000);
                };

                ws.onmessage = (event) => {
                    if (!isMounted) return;
                    try {
                        const data = JSON.parse(event.data);
                        if (data.type === 'PONG') return;

                        console.log("WebSocket Received:", data);

                        // Trigger subscribers for the main wrapper type
                        if (data.type && subscribersRef.current[data.type]) {
                            subscribersRef.current[data.type].forEach(cb => cb(data.payload || data));
                        }
                        
                        // Trigger subscribers for the generic 'MESSAGE'
                        if (subscribersRef.current['MESSAGE']) {
                            subscribersRef.current['MESSAGE'].forEach(cb => cb(data));
                        }

                        // Trigger subscribers for inner payload type if it's a NOTIFICATION
                        if (data.type === 'NOTIFICATION' && data.payload && data.payload.type) {
                            if (subscribersRef.current[data.payload.type]) {
                                subscribersRef.current[data.payload.type].forEach(cb => cb(data.payload));
                            }
                        }
                    } catch (e) {
                        console.error('WebSocket message parse error:', e);
                    }
                };

                ws.onclose = (event) => {
                    setIsConnected(false);
                    if (pingInterval) clearInterval(pingInterval);
                    if (isMounted && !event.wasClean) {
                        retryCount++;
                        const delay = Math.min(5000 * Math.pow(2, retryCount - 1), 30000);
                        reconnectTimeout = setTimeout(connectWebSocket, delay);
                    }
                };

                ws.onerror = () => {
                    ws.close();
                };
            } catch (e) {
                if (isMounted) {
                    retryCount++;
                    const delay = Math.min(5000 * Math.pow(2, retryCount - 1), 30000);
                    reconnectTimeout = setTimeout(connectWebSocket, delay);
                }
            }
        };

        const initialTimeout = setTimeout(connectWebSocket, 500);

        return () => {
            isMounted = false;
            clearTimeout(initialTimeout);
            if (reconnectTimeout) clearTimeout(reconnectTimeout);
            if (pingInterval) clearInterval(pingInterval);
            if (wsRef.current && wsRef.current.readyState < 2) {
                wsRef.current.close();
            }
        };
    }, [user?.id, user?.user_id, user?.farmer_id, user?.seller_id]);

    const send = useCallback((data) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(data));
        }
    }, []);

    return (
        <WebSocketContext.Provider value={{ isConnected, subscribe, send }}>
            {children}
        </WebSocketContext.Provider>
    );
};

export const useWebSocket = () => useContext(WebSocketContext);
