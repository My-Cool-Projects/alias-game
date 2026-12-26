/**
 * Codes the API sends in `details[].code` of a VALIDATION_FAILED error, instead of
 * English text: the frontend translates them. Values equal their names.
 *
 * Length codes carry the limit. When a limit constant changes (for example
 * EMAIL_MAX_LENGTH), rename the code too and tell the frontend: a unit test
 * fails until the code and the constant agree.
 */
export enum ValidationErrorCode {
  /** Any value that fails a rule without its own code (fallback). */
  INVALID_VALUE = 'INVALID_VALUE',
  /** A field the endpoint does not accept, e.g. `role` at registration. */
  PROPERTY_NOT_ALLOWED = 'PROPERTY_NOT_ALLOWED',
  /** A PATCH body without any field to change (`field` is ''). */
  NOTHING_TO_UPDATE = 'NOTHING_TO_UPDATE',

  MUST_BE_STRING = 'MUST_BE_STRING',
  MUST_BE_BOOLEAN = 'MUST_BE_BOOLEAN',
  MUST_NOT_BE_EMPTY = 'MUST_NOT_BE_EMPTY',

  MIN_STRING_LENGTH_3 = 'MIN_STRING_LENGTH_3',
  MIN_STRING_LENGTH_8 = 'MIN_STRING_LENGTH_8',
  MAX_STRING_LENGTH_20 = 'MAX_STRING_LENGTH_20',
  MAX_STRING_LENGTH_100 = 'MAX_STRING_LENGTH_100',
  MAX_STRING_LENGTH_128 = 'MAX_STRING_LENGTH_128',
  MAX_STRING_LENGTH_255 = 'MAX_STRING_LENGTH_255',

  INVALID_EMAIL = 'INVALID_EMAIL',
  /** Allowed: Latin or Cyrillic (ru, uk) letters, digits, "_" and "-". */
  INVALID_NICKNAME_CHARACTERS = 'INVALID_NICKNAME_CHARACTERS',
  /** Not one of en, ru, uk. */
  INVALID_LOCALE = 'INVALID_LOCALE',
  /** The data collection consent checkbox is not checked. */
  DATA_CONSENT_REQUIRED = 'DATA_CONSENT_REQUIRED',
  /** passwordConfirmation differs from password. */
  PASSWORDS_DO_NOT_MATCH = 'PASSWORDS_DO_NOT_MATCH',
}
