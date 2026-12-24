import { join } from 'node:path';

import { DataSource } from 'typeorm';

import { validate } from '../config/env.validation.js';
import { buildDataSourceOptions } from './typeorm.options.js';

/**
 * Data source for the TypeORM CLI only (migration:generate/run/revert/show);
 * the application connects through DatabaseModule with the same options.
 *
 * The CLI loads the compiled file from dist/, so decorator metadata is there
 * and the project stays ESM: build first (the npm migration scripts do it).
 * Environment variables come from .env (node --env-file-if-exists) or the
 * process environment, and are validated the same way as at app startup.
 */
const env = validate(process.env);

export default new DataSource({
  ...buildDataSourceOptions(env),
  entities: [join(import.meta.dirname, '..', '**', '*.entity.js')],
  migrations: [join(import.meta.dirname, 'migrations', '*.js')],
  migrationsTableName: 'migrations',
});
