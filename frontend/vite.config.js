import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Plugin to remove modulepreload link tags (kills browser preload warnings)
const noModulePreload = () => ({
  name: 'no-module-preload',
  transformIndexHtml(html) {
    return html.replace(/<link rel="modulepreload"[^>]*>\n?/g, '');
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), noModulePreload()],
  build: {
    modulePreload: false,
  },
  server: {
    watch: {
      ignored: [
        '**/node_modules/**',
        '**/dist/**',
        '**/.git/**',
        '**/backend/**', // Ensure frontend watcher completely ignores backend files
      ],
    },
  },
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-router-dom',
      'axios',
      'framer-motion',
      'lucide-react',
      'mapbox-gl',
      '@react-google-maps/api',
      'country-state-city',
      'react-helmet-async',
      'react-hot-toast'
    ],
  },
})
