import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

import { ConfigService } from '@nestjs/config';

import type { Options } from 'pino-http';

import { Environment, EnvironmentVariables } from '../config/env.validation.js';

/** Header that carries the request ID in both directions. */
export const REQUEST_ID_HEADER = 'x-request-id';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Values replaced with "[Redacted]" wherever they appear in a log entry:
 * credentials in request and response headers, and credential-like fields
 * one level deep in any logged object.
 */
export const REDACTED_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
];

type LoggingEnvironment = Pick<EnvironmentVariables, 'NODE_ENV' | 'LOG_LEVEL'>;

/**
 * Reuses an incoming X-Request-Id only when it is a UUID, so a client cannot
 * inject arbitrary text into the logs; otherwise generates a new one. The ID
 * is sent back in the response so a client can quote it in a bug report.
 */
export function resolveRequestId(req: IncomingMessage, res: ServerResponse): string {
  const incoming = req.headers[REQUEST_ID_HEADER];
  const id = typeof incoming === 'string' && UUID_PATTERN.test(incoming) ? incoming : randomUUID();
  res.setHeader(REQUEST_ID_HEADER, id);
  return id;
}

/** HTTP request logging: one JSON line per request, human-readable in development. */
export function buildPinoHttpOptions(env: LoggingEnvironment): Options {
  const isDevelopment = env.NODE_ENV === Environment.Development;

  return {
    level: env.LOG_LEVEL ?? (isDevelopment ? 'debug' : 'info'),
    genReqId: resolveRequestId,
    redact: { paths: REDACTED_PATHS, censor: '[Redacted]' },
    customLogLevel: (_req, res, error) => {
      if (error || res.statusCode >= 500) return 'error';
      if (res.statusCode >= 400) return 'warn';
      return 'info';
    },
    // pino-pretty is a dev dependency: it is used only in development.
    ...(isDevelopment && {
      transport: { target: 'pino-pretty', options: { singleLine: true } },
    }),
  };
}

/** The same options, read from the validated configuration. */
export function pinoHttpOptionsFromConfig(
  config: ConfigService<EnvironmentVariables, true>,
): Options {
  return buildPinoHttpOptions({
    NODE_ENV: config.get('NODE_ENV', { infer: true }),
    LOG_LEVEL: config.get('LOG_LEVEL', { infer: true }),
  });
}
