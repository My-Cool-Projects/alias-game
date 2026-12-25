import { Public } from '@nestjs/authentication';
import { Controller, Get, UseFilters, VERSION_NEUTRAL } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { HealthCheck, HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';

import { HealthExceptionFilter } from './health-exception.filter.js';
import { RedisHealthIndicator } from './redis.health.js';

/**
 * Probes for the orchestrator, served outside /api/v1 (see configureApp()):
 * - GET /health (liveness): the process is up; checks no dependencies, since
 *   restarting the container does not fix a database outage.
 * - GET /ready (readiness): PostgreSQL and Redis answer; 503 otherwise, so
 *   traffic stops until they are back.
 * Both answer 503 with status "shutting_down" while the app drains on SIGTERM.
 * Errors keep Terminus' body (see HealthExceptionFilter). No sign-in.
 */
@ApiTags('health')
@Public()
@UseFilters(HealthExceptionFilter)
@Controller({ version: VERSION_NEUTRAL })
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly database: TypeOrmHealthIndicator,
    private readonly redis: RedisHealthIndicator,
  ) {}

  @Get('health')
  @HealthCheck()
  live() {
    return this.health.check([]);
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.database.pingCheck('database').withTimeout('1s'),
      () => this.redis.isHealthy('redis'),
    ]);
  }
}
