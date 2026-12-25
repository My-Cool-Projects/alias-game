import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    // Starts PostgreSQL and Redis in Docker (Testcontainers) once per run.
    globalSetup: ['./test/setup/containers.global-setup.ts'],
    // Decorators (class-transformer, Nest DI) need the Reflect metadata API;
    // containers.env.ts points the app at the containers.
    setupFiles: ['reflect-metadata', './test/setup/containers.env.ts'],
    // Read by ConfigModule when AppModule is imported, before any test code runs.
    // LOG_LEVEL: request logs would bury the test report.
    env: { CORS_ORIGINS: 'http://localhost:5173', LOG_LEVEL: 'silent' },
    include: ['**/*.e2e-spec.ts'],
    // One file at a time: every file starts the whole app, and the apps share the
    // containers. In parallel, one app's queue workers take another file's jobs.
    fileParallelism: false,
    // Starting the containers and pulling images the first time takes a while.
    hookTimeout: 120_000,
  },
});
