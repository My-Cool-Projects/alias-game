import { Inject, Injectable } from '@nestjs/common';
import { HealthIndicatorService } from '@nestjs/terminus';

import { Redis } from 'ioredis';

import { REDIS_CLIENT } from '../redis/redis.module.js';

/** Terminus has no Redis indicator; this one sends PING over the shared client. */
@Injectable()
export class RedisHealthIndicator {
  constructor(
    private readonly indicators: HealthIndicatorService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  isHealthy<Key extends string>(key: Key) {
    return this.indicators
      .check(key)
      .attempt(async () => {
        // Return nothing: the attempt's result is copied into the response body.
        await this.redis.ping();
      })
      .withTimeout('1s');
  }
}
