import { plainToInstance, Type } from 'class-transformer';
import { IsEnum, IsInt, Max, Min, validateSync, ValidationError } from 'class-validator';

export enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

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
