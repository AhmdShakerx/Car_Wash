import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    // Dev-only: lets localhost call the production API without CORS issues
    // (run with VITE_API_URL=/api). Has no effect on production builds.
    proxy: {
      '/api': {
        target: 'https://wash.danadp.com',
        changeOrigin: true,
        secure: true,
      },
    },
  },
});
