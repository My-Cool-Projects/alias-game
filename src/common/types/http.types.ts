/** The body of every HTTP error response (see ApiExceptionFilter). */
export interface ErrorResponseBody {
  statusCode: number;
  /** Stable machine-readable code (UPPER_SNAKE): the frontend translates it. */
  code: string;
  /** English text for developers; not meant to be shown to users. */
  message: string;
  /** Extra data of some codes, e.g. the field errors of VALIDATION_FAILED. */
  details?: unknown;
}
