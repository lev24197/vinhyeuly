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
        find: '@mandarin-studio/shared/deck60/summaries',
        replacement: path.resolve(__dirname, '../../packages/shared/src/deck60/summaries.ts'),
      },
      {
        find: '@mandarin-studio/shared/deck60/month1',
        replacement: path.resolve(__dirname, '../../packages/shared/src/deck60/loadMonth1.ts'),
      },
      {
        find: '@mandarin-studio/shared/deck60/month2',
        replacement: path.resolve(__dirname, '../../packages/shared/src/deck60/loadMonth2.ts'),
      },
      {
        find: '@mandarin-studio/shared/deck60/extra',
        replacement: path.resolve(__dirname, '../../packages/shared/src/deck60/loadExtra.ts'),
      },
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

          // Heavy bundled Hanzi core stroke medians/paths JSON (split < 500 kB raw each, lazy-loaded only on write)
          if (normalized.includes('/apps/web/src/data/hanziCoreA')) {
            return 'data-hanzi-core';
          }
          if (normalized.includes('/apps/web/src/data/hanziCoreB')) {
            return 'data-hanzi-core-ext';
          }
          if (normalized.includes('/apps/web/src/data/hanziCore')) {
            return 'data-hanzi-core';
          }

          // Ultra-lightweight cold-boot summaries & progress reducers (ZERO card bodies!)
          if (normalized.includes('/packages/shared/src/deck60/summaries')) {
            return 'shared-deck60-summaries';
          }

          // 60-Day Tap-Card Curriculum split cleanly by month (granular lazy-load on tap — NEVER bundled together!)
          if (
            normalized.includes('/packages/shared/src/deck60/month1') ||
            normalized.includes('/packages/shared/src/deck60/loadMonth1')
          ) {
            return 'data-deck60-m1';
          }
          if (
            normalized.includes('/packages/shared/src/deck60/month2') ||
            normalized.includes('/packages/shared/src/deck60/loadMonth2')
          ) {
            return 'data-deck60-m2';
          }
          if (
            normalized.includes('/packages/shared/src/deck60/situations') ||
            normalized.includes('/packages/shared/src/deck60/weeklyCheckpoints') ||
            normalized.includes('/packages/shared/src/deck60/loadExtra')
          ) {
            return 'data-deck60-extra';
          }
          if (normalized.includes('/packages/shared/src/deck60/')) {
            return 'shared-deck60';
          }

          // Home path screen split cleanly from index.js bootstrap so cold-boot index.js stays ultra-lean (< 20 kB raw!)
          if (normalized.includes('/apps/web/src/components/deck/HomePathView')) {
            return 'feature-home-path';
          }

          // Lazy tap-card player + bespoke SVG illustrations + real-life situations
          if (
            normalized.includes('/apps/web/src/components/deck/LessonDeckPlayer') ||
            normalized.includes('/apps/web/src/components/deck/CardIllustrationSvg') ||
            normalized.includes('/apps/web/src/components/deck/SituationsListView')
          ) {
            return 'feature-deck-player';
          }

          // Quick Audio Recap modal isolated into its own lazy chunk so Day 1 tap never loads shared-deck60
          if (normalized.includes('/apps/web/src/components/deck/QuickAudioRecapModal')) {
            return 'feature-quick-recap';
          }

          // Pure Pinyin data/rules + MouthDiagramSvg leaf chunk (eliminates circular chunk with feature-tones-dsp)
          if (
            normalized.includes('/packages/shared/src/pinyin/') ||
            normalized.includes('/apps/web/src/components/pinyin/MouthDiagramSvg')
          ) {
            return 'shared-pinyin';
          }

          // Pure audio/tone math & tiny Web Speech TTS service (isolated from heavy ToneLab/PitchCanvas/Mic DSP!)
          if (normalized.includes('/packages/shared/src/audio/')) {
            return 'shared-audio';
          }
          if (normalized.includes('/apps/web/src/services/ttsService')) {
            return 'feature-tts';
          }

          // Feature chunks (lazy-loaded per practice tool & tab)
          if (normalized.includes('/apps/web/src/components/pinyin/')) {
            return 'feature-pinyin';
          }
          if (
            normalized.includes('/apps/web/src/components/tones/') ||
            normalized.includes('/apps/web/src/services/audioCaptureService') ||
            normalized.includes('/apps/web/src/services/speechRecognitionService') ||
            normalized.includes('/apps/web/src/utils/micPitch')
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
          if (normalized.includes('/apps/web/src/components/listening/')) {
            return 'feature-listening';
          }
          if (
            normalized.includes('/apps/web/src/components/resources/') ||
            normalized.includes('/packages/shared/src/resources/')
          ) {
            return 'feature-resources';
          }
          if (
            normalized.includes('/apps/web/src/components/shell/ProfileAccountView') ||
            normalized.includes('/apps/web/src/services/authService')
          ) {
            return 'feature-auth';
          }
          if (normalized.includes('/apps/web/src/components/shell/PracticeHubView')) {
            return 'feature-practice-hub';
          }

          // Lightweight shared core & study infra
          if (normalized.includes('/packages/shared/src/')) {
            return 'shared-core';
          }
          if (
            normalized.includes('/apps/web/src/utils/perfProfile') ||
            normalized.includes('/apps/web/src/utils/themes') ||
            normalized.includes('/apps/web/src/utils/sound') ||
            normalized.includes('/apps/web/src/utils/audioSpeed') ||
            normalized.includes('/apps/web/src/utils/studyStorage') ||
            normalized.includes('/apps/web/src/utils/studyBackup') ||
            normalized.includes('/apps/web/src/utils/progressStore') ||
            normalized.includes('/apps/web/src/utils/deck60Store') ||
            normalized.includes('/apps/web/src/utils/registerSw')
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
