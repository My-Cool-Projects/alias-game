import type { EnvironmentSubset } from '../config/config.types.js';

/** The variables the PostgreSQL connection reads. */
export type DatabaseEnvironment = EnvironmentSubset<
  | 'DATABASE_HOST'
  | 'DATABASE_PORT'
  | 'DATABASE_USER'
  | 'DATABASE_PASSWORD'
  | 'DATABASE_NAME'
  | 'DATABASE_SSL'
  | 'DATABASE_POOL_SIZE'
>;
