import { DataSourceOptions } from 'typeorm';

import { EnvironmentVariables } from '../config/env.validation.js';
import { SafeTypeOrmLogger } from './typeorm.logger.js';

type DatabaseEnvironment = Pick<
  EnvironmentVariables,
  | 'DATABASE_HOST'
  | 'DATABASE_PORT'
  | 'DATABASE_USER'
  | 'DATABASE_PASSWORD'
  | 'DATABASE_NAME'
  | 'DATABASE_SSL'
  | 'DATABASE_POOL_SIZE'
>;

/**
 * PostgreSQL connection options shared by the Nest application and, later,
 * the TypeORM CLI data source used for migrations.
 *
 * Naming: TypeORM's default naming strategy keeps column and index names as
 * the camelCase property names, as the approved schema requires. Table names
 * are snake_case and are always set explicitly: @Entity('round_words').
 */
export function buildDataSourceOptions(env: DatabaseEnvironment): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DATABASE_HOST,
    port: env.DATABASE_PORT,
    username: env.DATABASE_USER,
    password: env.DATABASE_PASSWORD,
    database: env.DATABASE_NAME,
    ssl: env.DATABASE_SSL,
    poolSize: env.DATABASE_POOL_SIZE,
    applicationName: 'alias-game-backend',
    connectTimeoutMS: 5_000,
    // Never let TypeORM change the schema: every change goes through a migration.
    synchronize: false,
    migrationsRun: false,
    // Extensions are created by migrations, never on connect (that needs superuser rights).
    // UUID defaults use gen_random_uuid(), built into PostgreSQL 13+, so no extension is needed.
    installExtensions: false,
    uuidExtension: 'pgcrypto',
    logging: ['error', 'warn', 'migration'],
    // Writes failed queries without their parameters (emails, hashes).
    logger: new SafeTypeOrmLogger(),
  };
}
