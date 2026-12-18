import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: {
          DEFAULT: '#0B0D14',
          secondary: '#131725',
          card: '#191F30',
          elevated: '#212940',
        },
        brand: {
          violet: '#8B5CF6',
          indigo: '#6366F1',
          glow: '#A78BFA',
        },
        ink: {
          primary: '#FFFFFF',
          secondary: '#A1A1AA',
          muted: '#71717A',
        },
        status: {
          success: '#22C55E',
          danger: '#EF4444',
          warning: '#F59E0B',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        card: '1.125rem',
        pill: '9999px',
      },
      boxShadow: {
        card: '0 8px 30px rgba(4, 6, 14, 0.45)',
        glow: '0 0 28px rgba(139, 92, 246, 0.28)',
      },
    },
  },
  plugins: [],
};

export default config;
