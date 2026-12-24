import { INestApplication, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { EnvironmentVariables } from './config/env.validation.js';
import { buildRedisOptions } from './redis/redis.options.js';
import { RedisIoAdapter } from './websockets/redis-io.adapter.js';

/**
 * HTTP setup shared by main.ts and e2e tests, so tests hit the same routes
 * as the running application. Must run before app.init() / app.listen().
 */
export function configureApp(app: INestApplication): void {
  const config = app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  const allowedOrigins = config.get('CORS_ORIGINS', { infer: true });

  // Security headers (same set and defaults as helmet 8), on every response
  // including 404s, errors and CSRF rejections.
  app.useSecurityHeaders();

  // Rejects cross-origin state-changing requests using Fetch Metadata
  // (Sec-Fetch-Site) with an Origin fallback. CORS origins are not trusted
  // implicitly, so the frontend origins are listed here too.
  app.enableCsrfProtection({ trustedOrigins: allowedOrigins });

  app.enableCors({
    origin: allowedOrigins,
    // The refresh token is sent as an httpOnly cookie.
    credentials: true,
    maxAge: 600,
  });

  // REST routes are served as /api/v1/...
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
}

/**
 * Socket.IO setup shared by main.ts and e2e tests: connects the Redis adapter
 * before the gateways start. Must be awaited before app.init() / app.listen().
 */
export async function configureWebSockets(app: INestApplication): Promise<void> {
  const config = app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);

  const adapter = new RedisIoAdapter(app, {
    redis: buildRedisOptions({
      REDIS_HOST: config.get('REDIS_HOST', { infer: true }),
      REDIS_PORT: config.get('REDIS_PORT', { infer: true }),
      REDIS_PASSWORD: config.get('REDIS_PASSWORD', { infer: true }),
    }),
    allowedOrigins: config.get('CORS_ORIGINS', { infer: true }),
  });

  await adapter.connectToRedis();
  app.useWebSocketAdapter(adapter);
}
