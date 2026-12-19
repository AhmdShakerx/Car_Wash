/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#0A0D10',
        carbon: '#11161C',
        graphite: '#171E26',
        slateSurface: '#1D2630',
        ivory: '#F4F3EF',
        silver: '#9CA6B2',
        pewter: '#68737F',
        hairline: 'rgba(255, 255, 255, 0.08)',
        hairlineStrong: 'rgba(255, 255, 255, 0.15)',
        petrol: {
          DEFAULT: '#1A4B5C',
          deep: '#12333F',
          hover: '#225E73',
          accent: '#63B8D1',
          soft: 'rgba(46, 125, 152, 0.16)',
        },
        champagne: {
          DEFAULT: '#D4AF70',
          light: '#EAD0A1',
          deep: '#B68E4D',
          soft: 'rgba(212, 175, 112, 0.13)',
          border: 'rgba(212, 175, 112, 0.34)',
        },
        emeraldLux: {
          DEFAULT: '#38B88E',
          hover: '#2B9974',
          soft: 'rgba(56, 184, 142, 0.13)',
          border: 'rgba(56, 184, 142, 0.28)',
        },
        crimsonLux: {
          DEFAULT: '#E25C5C',
          hover: '#C84646',
          soft: 'rgba(226, 92, 92, 0.13)',
          border: 'rgba(226, 92, 92, 0.3)',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '16px',
        panel: '20px',
        control: '10px',
      },
      boxShadow: {
        specular: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.06)',
        cardLux:
          'inset 0 1px 0 0 rgba(255, 255, 255, 0.07), 0 18px 40px -18px rgba(0, 0, 0, 0.65)',
        champagneGlow:
          'inset 0 1px 0 0 rgba(234, 208, 161, 0.3), 0 0 28px -6px rgba(212, 175, 112, 0.38)',
      },
      transitionTimingFunction: {
        snappy: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
