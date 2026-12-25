import type { HttpException } from '@nestjs/common';

import type { HttpExceptionClass } from '../types/http.types.js';

/**
 * Nest's default error body for `new Exception(message)` (`statusCode`, `error`,
 * `message`), plus a machine-readable `errorCode`, so the frontend can tell
 * errors apart without parsing `message`.
 */
export function errorWithCode(
  Exception: HttpExceptionClass,
  errorCode: string,
  message: string,
): HttpException {
  const body = new Exception(message).getResponse() as object;
  return new Exception({ ...body, errorCode });
}
