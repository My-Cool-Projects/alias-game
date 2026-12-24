import { join } from 'node:path';

import { PostgreSqlContainer, StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { RedisContainer, StartedRedisContainer } from '@testcontainers/redis';
import { DataSource } from 'typeorm';
import type { TestProject } from 'vitest/node';

import { buildDataSourceOptions } from '../../src/database/typeorm.options.js';

// Same major versions as docker/local/docker-compose.yml.
const POSTGRES_IMAGE = 'postgres:18-alpine';
const REDIS_IMAGE = 'redis:8-alpine';

declare module 'vitest' {
  export interface ProvidedContext {
    /** Environment variables pointing the app at the test containers. */
    testEnv: Record<string, string>;
  }
}

/**
 * Starts throwaway PostgreSQL and Redis containers once per e2e run, applies
 * the migrations, and hands the connection settings to the test workers
 * (test/setup/containers.env.ts). Needs a running Docker daemon only; the
 * local docker-compose services are not used.
 */
export default async function setup({ provide }: TestProject): Promise<() => Promise<void>> {
  const [postgres, redis]: [StartedPostgreSqlContainer, StartedRedisContainer] = await Promise.all([
    new PostgreSqlContainer(POSTGRES_IMAGE)
      .withDatabase('alias_test')
      .withUsername('alias')
      .withPassword('alias')
      .start(),
    new RedisContainer(REDIS_IMAGE).start(),
  ]);

  const database = {
    DATABASE_HOST: postgres.getHost(),
    DATABASE_PORT: postgres.getPort(),
    DATABASE_USER: postgres.getUsername(),
    DATABASE_PASSWORD: postgres.getPassword(),
    DATABASE_NAME: postgres.getDatabase(),
    DATABASE_SSL: false,
    DATABASE_POOL_SIZE: 5,
  };

  // Tests run against the schema the migrations produce, as in production.
  const dataSource = new DataSource({
    ...buildDataSourceOptions(database),
    logging: ['error'],
    entities: [join(import.meta.dirname, '..', '..', 'src', '**', '*.entity.ts')],
    migrations: [join(import.meta.dirname, '..', '..', 'src', 'database', 'migrations', '*.ts')],
    migrationsTableName: 'migrations',
  });
  await dataSource.initialize();
  await dataSource.runMigrations();
  await dataSource.destroy();

  provide('testEnv', {
    ...Object.fromEntries(Object.entries(database).map(([key, value]) => [key, String(value)])),
    REDIS_HOST: redis.getHost(),
    REDIS_PORT: String(redis.getPort()),
    REDIS_PASSWORD: '',
  });

  return async () => {
    await Promise.all([postgres.stop(), redis.stop()]);
  };
}
