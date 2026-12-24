/**
 * PostgreSQL error codes that a retry cannot fix: the configuration is wrong.
 * https://www.postgresql.org/docs/current/errcodes-appendix.html
 */
const NON_RETRYABLE_POSTGRES_CODES = new Set([
  '28000', // invalid_authorization_specification (e.g. no pg_hba.conf entry)
  '28P01', // invalid_password
  '3D000', // invalid_catalog_name: the database does not exist
]);

/**
 * Decides whether TypeOrmModule should retry a failed connection attempt.
 * Network errors (database still starting, unreachable host) are retried;
 * authentication and missing-database errors stop the application at once.
 */
export function shouldRetryConnection(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;

  return !(typeof code === 'string' && NON_RETRYABLE_POSTGRES_CODES.has(code));
}
