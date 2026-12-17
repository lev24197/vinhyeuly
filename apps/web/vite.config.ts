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
          if (normalized.includes('/packages/shared/src/games/hangman/dictionary')) {
            return 'shared-hangman-dict';
          }
          if (normalized.includes('/packages/shared/src/games/')) {
            if (
              /\/packages\/shared\/src\/games\/(tienlen|tienlenmb|lieng|phom|xidach|uno|samloc|maubinh|poker|baicao|catte|xito|baitan|blackjack|crazy8|cardwar|ginrummy|hearts|spades|solitaireduel|cribbage)\//.test(
                normalized
              )
            ) {
              return 'shared-cards';
            }
            if (
              /\/packages\/shared\/src\/games\/(monopoly|caro|ludo|battleship|connect4|chess|xiangqi|othello|checkers|oanquan|sudokuduel|slidingpuzzle|jungleshowdown|mancala|hexconnect|minigo|mastermind|pikachuconnect|nonogram|backgammon|ninemenmorris|mahjongsol)\//.test(
                normalized
              )
            ) {
              return 'shared-boards';
            }
            if (
              /\/packages\/shared\/src\/games\/(baucua|taixiu|snakesladders|yahtzee|rpsls|domino|farkle|xocdia|liarsdice|vietriddles)\//.test(
                normalized
              )
            ) {
              return 'shared-folk';
            }
            if (
              /\/packages\/shared\/src\/games\/(airhockey|billiards|pong|minesweeper|dotsboxes|minisoccer|tetrisduel|bubbleshooter|snakebattle|suikaduel|darts|whackamole|flappyduel|simonsays|reactionduel|brickbreaker|archeryduel|heartcatcher|spaceinvaders|stacktower|minigolf|bowling2d|tanks2d|plinko|miniracer|fruitninja|pinball|basketball|doodlejump|crossyroad)\//.test(
                normalized
              )
            ) {
              return 'shared-arcade';
            }
            if (
              /\/packages\/shared\/src\/games\/(couplequiz|truthordare|lovematch|lovestory|thisorthat|lanternsky)\//.test(
                normalized
              )
            ) {
              return 'shared-couple-romance';
            }
            if (
              /\/packages\/shared\/src\/games\/(drawguess|memory|hangman|noitu|game2048|rhythmtap|wordle|mathduel|wordscramble|colormatch|typinglove)\//.test(
                normalized
              )
            ) {
              return 'shared-couple-word';
            }
          }
          if (normalized.includes('/packages/shared/src/')) {
            return 'shared-core';
          }
          if (normalized.includes('/apps/web/src/components/shared/GameCoverArt')) {
            return 'hub-covers';
          }
          if (normalized.includes('/apps/web/src/utils/scoreboard')) {
            return 'couple-scoreboard';
          }
          if (normalized.includes('/apps/web/src/utils/sound')) {
            return 'couple-audio';
          }
          if (normalized.includes('/apps/web/src/utils/fortuneStore')) {
            return 'couple-fortune';
          }
          if (normalized.includes('/apps/web/src/utils/themes')) {
            return 'couple-themes';
          }
          if (
            normalized.includes('/apps/web/src/utils/uiLayoutStore') ||
            normalized.includes('/apps/web/src/utils/githubLayoutSync')
          ) {
            return 'hud-layout-store';
          }
          if (normalized.includes('/apps/web/src/components/editor/UiLayoutEditorOverlay')) {
            return 'hud-editor';
          }
          if (normalized.includes('/apps/web/src/three/quality')) {
            return 'three-quality';
          }
          if (
            normalized.includes('/apps/web/src/three/ThreeStageManager') ||
            normalized.includes('/apps/web/src/three/ProceduralTextures')
          ) {
            return 'three-stage';
          }
          if (
            normalized.includes('/apps/web/src/data/gameRules') ||
            normalized.includes('/apps/web/src/data/rules') ||
            normalized.includes('/apps/web/src/components/shared/GameRulesVisuals') ||
            normalized.includes('/apps/web/src/components/GameRulesGuideModal')
          ) {
            return 'game-rules-guide';
          }
          if (!normalized.includes('/node_modules/')) return undefined;
          if (normalized.includes('/node_modules/three/build/three.core')) {
            return 'vendor-three-core';
          }
          if (normalized.includes('/node_modules/three/')) {
            return 'vendor-three-render';
          }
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
