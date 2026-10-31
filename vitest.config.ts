import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    globals: true,
  },
  resolve: {
    alias: {
      '@astrivo/contracts': path.resolve(__dirname, 'packages/contracts/src'),
      '@astrivo/permissions': path.resolve(__dirname, 'packages/permissions/src'),
      '@astrivo/database': path.resolve(__dirname, 'packages/database/src'),
      '@astrivo/security': path.resolve(__dirname, 'packages/security/src'),
      '@astrivo/core': path.resolve(__dirname, 'packages/core/src'),
    },
  },
});
