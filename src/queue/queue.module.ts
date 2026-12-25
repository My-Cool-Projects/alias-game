import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import type { AppConfig } from '../config/config.types.js';
import { redisOptionsFromConfig } from '../redis/redis.options.js';
import { DEFAULT_JOB_OPTIONS, QUEUE_PREFIX } from './queue.options.js';

/**
 * Shared BullMQ configuration. Feature modules register their own queues with
 * BullModule.registerQueue({ name }) and processors with @Processor(name).
 * On shutdown @nestjs/bullmq closes workers first, letting active jobs finish,
 * then the queues.
 */
@Module({
  imports: [
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: AppConfig) => ({
        connection: redisOptionsFromConfig(config),
        prefix: QUEUE_PREFIX,
        defaultJobOptions: DEFAULT_JOB_OPTIONS,
      }),
    }),
  ],
})
export class QueueModule {}
