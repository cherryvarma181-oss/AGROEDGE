/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#059669', // Modern Emerald
          50: '#ecfdf5',
          100: '#d1fae5',
          200: '#a7f3d0',
          300: '#6ee7b7',
          400: '#34d399',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
          800: '#064e3b',
          900: '#022c22',
        },
        secondary: {
          DEFAULT: '#0ea5e9', // Sky Blue for "Cool" accents
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
        },
        clay: { // Professional Earthy tone
          50: '#faf9f6',
          100: '#f3f1e9',
          200: '#e7e2d3',
          500: '#bcae91',
          900: '#453e34',
        },
        agri: {
          green: {
            50: '#f0fdf4',
            100: '#dcfce7',
            600: '#16a34a',
            700: '#15803d',
            900: '#14532d',
          }
        }
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
        outfit: ['Outfit', 'sans-serif'],
        inter: ['Inter', 'sans-serif'],
        display: ['Outfit', 'sans-serif'],
      },
      boxShadow: {
        'premium': '0 20px 50px -12px rgba(0, 0, 0, 0.05)',
        'glass': '0 8px 32px 0 rgba(31, 38, 135, 0.07)',
      },
      backgroundImage: {
        'gradient-agro': 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)',
        'gradient-cool': 'linear-gradient(135deg, #f0f9ff 0%, #ecfdf5 100%)',
      },
      keyframes: {
        wave: {
          '0%': { transform: 'rotate(0.0deg)' },
          '10%': { transform: 'rotate(14.0deg)' },
          '20%': { transform: 'rotate(-8.0deg)' },
          '30%': { transform: 'rotate(14.0deg)' },
          '40%': { transform: 'rotate(-4.0deg)' },
          '50%': { transform: 'rotate(10.0deg)' },
          '60%': { transform: 'rotate(0.0deg)' },
          '100%': { transform: 'rotate(0.0deg)' },
        },
      },
      animation: {
        'wave': 'wave 2s linear infinite',
      }
    },
  },
  plugins: [],
}

