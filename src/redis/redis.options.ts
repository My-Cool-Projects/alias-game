import { RedisOptions } from 'ioredis';

import { EnvironmentVariables } from '../config/env.validation.js';

type RedisEnvironment = Pick<EnvironmentVariables, 'REDIS_HOST' | 'REDIS_PORT' | 'REDIS_PASSWORD'>;

/**
 * Connection options shared by every Redis client of the application
 * (Socket.IO adapter, BullMQ, rate limiting, game state). Each consumer
 * creates its own client from them and may add options of its own.
 */
export function buildRedisOptions(env: RedisEnvironment): RedisOptions {
  return {
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD,
    connectionName: 'alias-game-backend',
    connectTimeout: 5_000,
  };
}
