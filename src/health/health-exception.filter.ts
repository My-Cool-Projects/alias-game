import { Catch } from '@nestjs/common';
import { BaseExceptionFilter, HttpAdapterHost } from '@nestjs/core';

/**
 * Nest's own exception handling for the probes: keeps Terminus' 503 body
 * ({ status, info, error, details }) instead of ApiExceptionFilter's. The
 * probes are read by the orchestrator, not the frontend.
 */
@Catch()
export class HealthExceptionFilter extends BaseExceptionFilter {
  constructor(adapterHost: HttpAdapterHost) {
    super(adapterHost.httpAdapter);
  }
}
