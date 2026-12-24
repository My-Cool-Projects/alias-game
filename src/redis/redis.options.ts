import { ConfigService } from '@nestjs/config';

import { EnvironmentVariables } from '../config/env.validation.js';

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

type RedisEnvironment = Pick<EnvironmentVariables, 'REDIS_HOST' | 'REDIS_PORT' | 'REDIS_PASSWORD'>;

/**
 * Connection options shared by every Redis client of the application
 * (Socket.IO adapter, BullMQ, rate limiting, game state). Each consumer
 * creates its own client from them and may add options of its own.
 */
export function buildRedisOptions(env: RedisEnvironment): RedisConnectionOptions {
  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD,
    connectionName: 'alias-game-backend',
    connectTimeout: 5_000,
  };
}

/** The same options, read from the validated configuration. */
export function redisOptionsFromConfig(
  config: ConfigService<EnvironmentVariables, true>,
): RedisConnectionOptions {
  return buildRedisOptions({
    REDIS_HOST: config.get('REDIS_HOST', { infer: true }),
    REDIS_PORT: config.get('REDIS_PORT', { infer: true }),
    REDIS_PASSWORD: config.get('REDIS_PASSWORD', { infer: true }),
  });
}
