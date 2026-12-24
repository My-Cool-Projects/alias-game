import { Global, Inject, Logger, Module, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { Redis } from 'ioredis';

import { EnvironmentVariables } from '../config/env.validation.js';
import { redisOptionsFromConfig } from './redis.options.js';

/** Injection token of the shared general-purpose Redis client. */
export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

/**
 * Provides one shared Redis client for regular commands (health checks, and
 * later rate limiting and game state). Socket.IO and BullMQ keep their own
 * connections because they need dedicated pub/sub and blocking clients.
 */
@Global()
@Module({
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>): Redis => {
        const logger = new Logger('RedisClient');
        const client = new Redis(redisOptionsFromConfig(config));
        // Without a listener ioredis reports errors as unhandled; it reconnects on its own.
        client.on('error', (error: Error) => logger.error(`Redis error: ${error.message}`));
        return client;
      },
    },
  ],
  exports: [REDIS_CLIENT],
})
export class RedisModule implements OnApplicationShutdown {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async onApplicationShutdown(): Promise<void> {
    await this.redis.quit().catch(() => this.redis.disconnect());
  }
}
