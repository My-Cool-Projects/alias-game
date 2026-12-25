import type { EnvironmentSubset } from '../config/config.types.js';

/**
 * Plain connection options, structurally compatible with both ioredis'
 * RedisOptions and BullMQ's connection options (their types differ).
 */
export interface RedisConnectionOptions {
  host: string;
  port: number;
  password?: string;
  connectionName: string;
  connectTimeout: number;
}

/** The variables the Redis connection reads. */
export type RedisEnvironment = EnvironmentSubset<'REDIS_HOST' | 'REDIS_PORT' | 'REDIS_PASSWORD'>;
