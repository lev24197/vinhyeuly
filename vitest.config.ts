import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: [
      {
        find: '@mandarin-studio/shared/deck60/summaries',
        replacement: path.resolve(__dirname, 'packages/shared/src/deck60/summaries.ts'),
      },
      {
        find: '@mandarin-studio/shared/deck60/month1',
        replacement: path.resolve(__dirname, 'packages/shared/src/deck60/loadMonth1.ts'),
      },
      {
        find: '@mandarin-studio/shared/deck60/month2',
        replacement: path.resolve(__dirname, 'packages/shared/src/deck60/loadMonth2.ts'),
      },
      {
        find: '@mandarin-studio/shared/deck60/extra',
        replacement: path.resolve(__dirname, 'packages/shared/src/deck60/loadExtra.ts'),
      },
      {
        find: /^@mandarin-studio\/shared\/(.+)$/,
        replacement: path.resolve(__dirname, 'packages/shared/src/$1/index.ts'),
      },
      {
        find: '@mandarin-studio/shared',
        replacement: path.resolve(__dirname, 'packages/shared/src/index.ts'),
      },
    ],
  },
  test: {
    environment: 'node',
    include: [
      'packages/**/*.test.ts',
      'apps/**/*.test.ts',
    ],
  },
});
