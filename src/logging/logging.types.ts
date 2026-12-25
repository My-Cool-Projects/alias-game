import type { EnvironmentSubset } from '../config/config.types.js';

/** The variables the logger reads. */
export type LoggingEnvironment = EnvironmentSubset<'NODE_ENV' | 'LOG_LEVEL'>;
