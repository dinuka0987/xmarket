import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
export default defineConfig({
  envDir: '..',
  plugins: [react(), tailwind()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ['lightweight-charts'],
          forms: ['react-hook-form', '@hookform/resolvers/zod', 'zod'],
          react: ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
          state: ['@tanstack/react-query', 'zustand'],
        },
      },
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': process.env.DEV_API_TARGET || 'http://localhost:4000',
      '/ws': { target: process.env.DEV_API_TARGET || 'http://localhost:4000', ws: true },
    },
  },
});
