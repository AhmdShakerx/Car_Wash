/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        stoneBg: '#F4F2EE',
        alabaster: '#FCFBF9',
        hairline: '#DDD8CE',
        charcoal: '#181A1B',
        slateMuted: '#5C6266',
        asphalt: {
          DEFAULT: '#1F4E5F',
          hover: '#183E4C',
          soft: '#EBF2F4',
        },
        amberBrush: {
          DEFAULT: '#B87327',
          hover: '#9C601F',
          soft: '#F8EFE3',
        },
        sage: {
          DEFAULT: '#2E6F5E',
          hover: '#24594B',
          soft: '#EAF3F0',
        },
        terracotta: {
          DEFAULT: '#A63A3A',
          hover: '#8B2F2F',
          soft: '#F7EAEA',
        },
      },
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: '12px',
        control: '8px',
      },
    },
  },
  plugins: [],
};
