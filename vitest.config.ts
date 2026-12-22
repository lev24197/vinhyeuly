import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: [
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
