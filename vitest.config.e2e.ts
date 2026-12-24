import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Decorators (class-transformer, Nest DI) need the Reflect metadata API.
    setupFiles: ['reflect-metadata'],
    include: ['**/*.e2e-spec.ts'],
  },
});
