import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      {
        find: /^@mandarin-studio\/shared\/(.+)$/,
        replacement: path.resolve(__dirname, '../../packages/shared/src/$1/index.ts'),
      },
      {
        find: '@mandarin-studio/shared',
        replacement: path.resolve(__dirname, '../../packages/shared/src/index.ts'),
      },
    ],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');

          // Pin Vite's tiny preload helper in eager study-infra so Rollup never hoists it into a lazy feature chunk
          if (normalized.includes('vite/preload-helper')) {
            return 'study-infra';
          }

          // Heavy bundled Hanzi core stroke medians/paths JSON (split < 500 kB raw each, lazy-loaded only in Writing Studio)
          if (normalized.includes('/apps/web/src/data/hanziCoreA')) {
            return 'data-hanzi-core';
          }
          if (normalized.includes('/apps/web/src/data/hanziCoreB')) {
            return 'data-hanzi-core-ext';
          }
          if (normalized.includes('/apps/web/src/data/hanziCore')) {
            return 'data-hanzi-core';
          }

          // Pure Pinyin data/rules + MouthDiagramSvg leaf chunk (eliminates circular chunk with feature-tones-dsp)
          if (
            normalized.includes('/packages/shared/src/pinyin/') ||
            normalized.includes('/apps/web/src/components/pinyin/MouthDiagramSvg')
          ) {
            return 'shared-pinyin';
          }

          // Feature chunks (lazy-loaded per studio tab)
          if (normalized.includes('/apps/web/src/components/pinyin/')) {
            return 'feature-pinyin';
          }
          if (
            normalized.includes('/apps/web/src/components/tones/') ||
            normalized.includes('/apps/web/src/services/ttsService') ||
            normalized.includes('/apps/web/src/services/audioCaptureService') ||
            normalized.includes('/apps/web/src/services/speechRecognitionService') ||
            normalized.includes('/apps/web/src/utils/micPitch') ||
            normalized.includes('/packages/shared/src/audio/')
          ) {
            return 'feature-tones-dsp';
          }
          if (
            normalized.includes('/apps/web/src/components/writing/') ||
            normalized.includes('/apps/web/src/services/hanziDataService') ||
            normalized.includes('/apps/web/src/utils/hanziDataLoader') ||
            normalized.includes('/packages/shared/src/hanzi/')
          ) {
            return 'feature-writing';
          }
          if (
            normalized.includes('/apps/web/src/components/grammar/') ||
            normalized.includes('/packages/shared/src/grammar/')
          ) {
            return 'feature-grammar';
          }
          if (normalized.includes('/apps/web/src/components/listening/')) {
            return 'feature-listening';
          }
          if (
            normalized.includes('/apps/web/src/components/practice/') ||
            normalized.includes('/packages/shared/src/dialogue/')
          ) {
            return 'feature-practice';
          }
          // Pure shared analytics leaf chunk (eliminates circular chunk between feature-auth & feature-analytics)
          if (normalized.includes('/packages/shared/src/analytics/')) {
            return 'shared-analytics';
          }
          if (
            normalized.includes('/apps/web/src/components/analytics/') ||
            normalized.includes('/apps/web/src/utils/analyticsStore')
          ) {
            return 'feature-analytics';
          }
          if (normalized.includes('/packages/shared/src/roadmap30/')) {
            return 'data-plan30';
          }
          if (
            normalized.includes('/apps/web/src/components/roadmap/') ||
            normalized.includes('/apps/web/src/utils/roadmap30Store')
          ) {
            return 'feature-plan30';
          }
          if (
            normalized.includes('/apps/web/src/components/resources/') ||
            normalized.includes('/packages/shared/src/resources/')
          ) {
            return 'feature-resources';
          }
          if (
            normalized.includes('/apps/web/src/components/auth/') ||
            normalized.includes('/apps/web/src/services/authService')
          ) {
            return 'feature-auth';
          }

          // Lightweight shared core & study infra
          if (normalized.includes('/packages/shared/src/')) {
            return 'shared-core';
          }
          if (
            normalized.includes('/apps/web/src/utils/perfProfile') ||
            normalized.includes('/apps/web/src/utils/themes') ||
            normalized.includes('/apps/web/src/utils/sound') ||
            normalized.includes('/apps/web/src/utils/studyStorage') ||
            normalized.includes('/apps/web/src/utils/studyBackup') ||
            normalized.includes('/apps/web/src/utils/progressStore')
          ) {
            return 'study-infra';
          }

          // Vendor chunks
          if (!normalized.includes('/node_modules/')) return undefined;
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor-react';
          }
          if (normalized.includes('/node_modules/pinyin-pro/')) {
            return 'vendor-pinyin-pro';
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
  },
});
