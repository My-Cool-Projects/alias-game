import { QueryFailedError } from 'typeorm';

/** PostgreSQL error code of a unique constraint violation. */
const UNIQUE_VIOLATION = '23505';

/**
 * The name of the unique index or constraint a failed query violated, or
 * undefined for any other error. Lets services map a violation to a 409
 * instead of checking first, which two concurrent requests could both pass.
 */
export function uniqueViolationConstraint(error: unknown): string | undefined {
  if (!(error instanceof QueryFailedError)) return undefined;
  const driverError = error.driverError as { code?: string; constraint?: string };
  return driverError.code === UNIQUE_VIOLATION ? driverError.constraint : undefined;
}
