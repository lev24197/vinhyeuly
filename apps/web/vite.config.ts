import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@couple-games/shared': path.resolve(__dirname, '../../packages/shared/src/index.ts'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (normalized.includes('/packages/shared/src/games/noitu/dictionary')) {
            return 'shared-noitu-dict';
          }
          if (normalized.includes('/packages/shared/src/')) {
            return 'shared-engines';
          }
          if (!normalized.includes('/node_modules/')) return undefined;
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (
            normalized.includes('/node_modules/peerjs/') ||
            normalized.includes('/node_modules/socket.io-client/') ||
            normalized.includes('/node_modules/engine.io-client/') ||
            normalized.includes('/node_modules/socket.io-parser/') ||
            normalized.includes('/node_modules/engine.io-parser/') ||
            normalized.includes('/node_modules/webrtc-adapter/')
          ) {
            return 'vendor-realtime';
          }
          if (
            normalized.includes('/node_modules/lucide-react/') ||
            normalized.includes('/node_modules/canvas-confetti/')
          ) {
            return 'vendor-ui';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/socket.io': {
        target: 'http://localhost:3001',
        ws: true,
      },
      '/api': {
        target: 'http://localhost:3001',
      },
    },
  },
});
