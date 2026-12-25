import type { AppConfig } from '../config/config.types.js';
import type { RedisConnectionOptions, RedisEnvironment } from './redis.types.js';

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
export function redisOptionsFromConfig(config: AppConfig): RedisConnectionOptions {
  return buildRedisOptions({
    REDIS_HOST: config.get('REDIS_HOST', { infer: true }),
    REDIS_PORT: config.get('REDIS_PORT', { infer: true }),
    REDIS_PASSWORD: config.get('REDIS_PASSWORD', { infer: true }),
  });
}
