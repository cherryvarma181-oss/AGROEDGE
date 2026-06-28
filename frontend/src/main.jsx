import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

import { HelmetProvider } from 'react-helmet-async';
import { AuthProvider } from './context/AuthContext';
import { PlatformSettingsProvider } from './context/PlatformSettingsContext';
// Mute non-actionable warnings from external SDKs (Razorpay/Google/Vite)
// This cleans up the console for active development.
const originalWarn = console.warn;
const originalError = console.error;

console.warn = (...args) => {
  if (typeof args[0] === 'string' && (
    args[0].includes('google.maps.Marker is deprecated') ||
    args[0].includes('google.maps.DirectionsService is deprecated') ||
    args[0].includes('google.maps.DirectionsRenderer is deprecated') ||
    args[0].includes('preloaded using link preload') ||
    args[0].includes('local-network-access') ||
    args[0].includes('loopback-network')
  )) return;
  originalWarn(...args);
};

// Also silence Razorpay's specific unrecognized feature errors which are harmless
console.error = (...args) => {
  if (typeof args[0] === 'string' && (
    args[0].includes('local-network-access') ||
    args[0].includes('loopback-network')
  )) return;
  originalError(...args);
};

createRoot(document.getElementById('root')).render(
  <HelmetProvider>
    <AuthProvider>
      <PlatformSettingsProvider>
        <App />
      </PlatformSettingsProvider>
    </AuthProvider>
  </HelmetProvider>,
)
