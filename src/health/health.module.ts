import { Module } from '@nestjs/common';
import { TerminusModule } from '@nestjs/terminus';

import { HealthController } from './health.controller.js';
import { RedisHealthIndicator } from './redis.health.js';

@Module({
  imports: [
    TerminusModule.forRoot({
      // On SIGTERM the probes answer 503 for this long before Nest closes,
      // so the load balancer stops sending traffic first. Needs shutdown hooks.
      gracefulShutdownTimeoutMs: 2_000,
    }),
  ],
  controllers: [HealthController],
  providers: [RedisHealthIndicator],
})
export class HealthModule {}
