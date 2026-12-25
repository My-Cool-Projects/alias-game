import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
  validateSync,
  ValidationError,
} from 'class-validator';

import type { ValueTransform } from '../common/index.js';
import type { LogLevel } from './config.types.js';

// A serialized browser origin: scheme://host[:port], without path, query, fragment or wildcard.
const ORIGIN_PATTERN = /^https?:\/\/[a-z0-9.-]+(:\d{1,5})?$/i;

const SMTP_URL_PATTERN = /^smtps?:\/\/\S+$/i;

// HS256 needs a key of at least 32 bytes; @nestjs/authentication refuses a shorter one.
const ACCESS_TOKEN_SECRET_MIN_LENGTH = 32;

const toList: ValueTransform = ({ value }) =>
  typeof value === 'string'
    ? value
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
    : value;

// Only the literal strings "true" and "false" are accepted; anything else fails validation.
const toBoolean: ValueTransform = ({ value }) => {
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

// An empty value (VAR=) means "not set".
const emptyToUndefined: ValueTransform = ({ value }) => (value === '' ? undefined : value);

export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

/** Pino log levels, from the most to the least severe; "silent" turns logging off. */
export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;

/**
 * Environment variables the application needs at startup.
 * Defaults are set with property initializers; values are converted explicitly
 * with @Type() rather than implicit conversion, which turns "false" into true.
 */
export class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(65535)
  PORT: number = 3000;

  /** Minimum level written to the log. Not set: debug in development, info elsewhere. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsIn(LOG_LEVELS)
  LOG_LEVEL?: LogLevel;

  /**
   * Comma-separated browser origins of the frontend. Used both for CORS and as
   * trusted origins for CSRF protection. Empty means no cross-origin access.
   */
  @Transform(toList)
  @IsArray()
  @Matches(ORIGIN_PATTERN, {
    each: true,
    message: 'each value in CORS_ORIGINS must be an origin like https://example.com[:port]',
  })
  CORS_ORIGINS: string[] = [];

  /** Origin of the web app: links in emails (account activation, password reset) point there. */
  @Matches(ORIGIN_PATTERN, {
    message: 'FRONTEND_URL must be an origin like https://example.com[:port]',
  })
  FRONTEND_URL: string = 'http://localhost:5173';

  /** Serves Swagger UI at /api/docs and the OpenAPI document at /api/docs-json. Keep false in production. */
  @Transform(toBoolean)
  @IsBoolean()
  SWAGGER_ENABLED: boolean = false;

  @IsString()
  @IsNotEmpty()
  DATABASE_HOST: string = 'localhost';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  DATABASE_PORT: number = 5432;

  @IsString()
  @IsNotEmpty()
  DATABASE_USER: string;

  @IsString()
  @IsNotEmpty()
  DATABASE_PASSWORD: string;

  @IsString()
  @IsNotEmpty()
  DATABASE_NAME: string;

  /** TLS to PostgreSQL; enable for managed databases outside the local network. */
  @Transform(toBoolean)
  @IsBoolean()
  DATABASE_SSL: boolean = false;

  /** Maximum connections in the pool of one application instance. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  DATABASE_POOL_SIZE: number = 10;

  @IsString()
  @IsNotEmpty()
  REDIS_HOST: string = 'localhost';

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  REDIS_PORT: number = 6379;

  /** Optional: the local Redis runs without a password. Set it everywhere else. */
  @Transform(emptyToUndefined)
  @IsOptional()
  @IsString()
  REDIS_PASSWORD?: string;

  /**
   * SMTP server: smtp://user:pass@host:587 (STARTTLS) or smtps://user:pass@host:465.
   * The default is the local Mailpit from docker-compose. May hold credentials: never log it.
   */
  @Matches(SMTP_URL_PATTERN, { message: 'SMTP_URL must be an smtp:// or smtps:// URL' })
  SMTP_URL: string = 'smtp://localhost:1025';

  /** Sender of every email: an address, optionally with a display name. */
  @IsString()
  @IsNotEmpty()
  MAIL_FROM: string = 'Alias Online <no-reply@alias.local>';

  /**
   * HS256 key of the access tokens: at least 32 characters (so at least 32
   * bytes), e.g. `openssl rand -base64 32`. Changing it signs every user out.
   * A secret: never log it.
   */
  @IsString()
  @MinLength(ACCESS_TOKEN_SECRET_MIN_LENGTH, {
    message: `ACCESS_TOKEN_SECRET must be at least ${ACCESS_TOKEN_SECRET_MIN_LENGTH} characters`,
  })
  ACCESS_TOKEN_SECRET: string;
}

function formatErrors(errors: ValidationError[]): string {
  // Only property names and constraint messages: never print values, they may be secrets.
  return errors
    .map((error) => `${error.property}: ${Object.values(error.constraints ?? {}).join(', ')}`)
    .join('\n');
}

export function validate(config: Record<string, unknown>): EnvironmentVariables {
  const validatedConfig = plainToInstance(EnvironmentVariables, config);
  const errors = validateSync(validatedConfig, { skipMissingProperties: false });

  if (errors.length > 0) {
    throw new Error(`Invalid environment variables:\n${formatErrors(errors)}`);
  }

  return validatedConfig;
}
