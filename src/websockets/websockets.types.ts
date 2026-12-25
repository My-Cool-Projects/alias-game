import type { RedisConnectionOptions } from '../redis/redis.types.js';

export interface RedisIoAdapterOptions {
  redis: RedisConnectionOptions;
  /** Browser origins allowed to open a socket; the same list as CORS_ORIGINS. */
  allowedOrigins: string[];
}
