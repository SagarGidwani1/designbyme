/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          dark: '#F5F2EB',       // Soft Cream (Warm Alabaster) Primary Canvas
          card: '#FFFFFF',       // Pure White Containers
          cardLight: '#FAF9F6',  // Light Bone Secondary Surface
          gold: '#D4AF37',       // Antique Matte Gold Accents
          goldHover: '#B48F17',
          border: '#E6E1D5',     // Soft Beige Border Lines
          charcoal: '#1A1A1A',   // Dark Charcoal Ink Type
          textMuted: '#6E6E66'   // Muted Warm Charcoal
        }
      },
      fontFamily: {
        playfair: ['"Playfair Display"', 'serif'],
        inter: ['Inter', 'sans-serif']
      },
      animation: {
        'fade-in': 'fadeIn 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'slide-up': 'slideUp 0.8s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'pulse-gold': 'pulseGold 2s infinite',
        'spin-slow': 'spin 12s linear infinite',
        'morph-slow': 'morph 8s ease-in-out infinite'
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' }
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' }
        },
        pulseGold: {
          '0%': { boxShadow: '0 0 0 0 rgba(212, 175, 55, 0.4)' },
          '70%': { boxShadow: '0 0 0 20px rgba(212, 175, 55, 0)' },
          '100%': { boxShadow: '0 0 0 0 rgba(212, 175, 55, 0)' }
        },
        morph: {
          '0%, 100%': { borderRadius: '42% 58% 70% 30% / 45% 45% 55% 55%' },
          '50%': { borderRadius: '70% 30% 52% 48% / 60% 40% 60% 40%' }
        }
      }
    },
  },
  plugins: [],
}
