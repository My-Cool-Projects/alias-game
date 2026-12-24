import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Decorators (class-transformer, Nest DI) need the Reflect metadata API.
    setupFiles: ['reflect-metadata'],
    // Read by ConfigModule when AppModule is imported, before any test code runs.
    env: { CORS_ORIGINS: 'http://localhost:5173' },
    include: ['**/*.e2e-spec.ts'],
  },
});
