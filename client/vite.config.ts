import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (normalized.includes('/node_modules/three/')) {
            return 'vendor-three';
          }
          if (normalized.includes('/node_modules/@pixiv/three-vrm')) {
            return 'vendor-vrm';
          }
          if (normalized.includes('/node_modules/@react-three/')) {
            return 'vendor-r3f';
          }
          if (normalized.includes('/node_modules/framer-motion/')) {
            return 'vendor-motion';
          }
          if (
            normalized.includes('/node_modules/socket.io-client/') ||
            normalized.includes('/node_modules/engine.io-client/') ||
            normalized.includes('/node_modules/socket.io-parser/')
          ) {
            return 'vendor-socket';
          }
          if (normalized.includes('/node_modules/lucide-react/')) {
            return 'vendor-ui';
          }
          return undefined;
        },
      },
    },
  },
});
