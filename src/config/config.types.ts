import type { ConfigService } from '@nestjs/config';

import type { EnvironmentVariables, LOG_LEVELS } from './env.validation.js';

/** Pino log levels, from the most to the least severe; "silent" turns logging off. */
export type LogLevel = (typeof LOG_LEVELS)[number];

/** The validated configuration: `config.get('PORT', { infer: true })` is typed. */
export type AppConfig = ConfigService<EnvironmentVariables, true>;

/** The variables one part of the app reads, e.g. `EnvironmentSubset<'REDIS_HOST' | 'REDIS_PORT'>`. */
export type EnvironmentSubset<K extends keyof EnvironmentVariables> = Pick<EnvironmentVariables, K>;
