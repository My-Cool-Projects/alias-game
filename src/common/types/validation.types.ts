import type { ValidationErrorCode } from '../enums/validation-error-code.enum.js';

/** A class-transformer @Transform() function; non-strings usually pass through to validation. */
export type ValueTransform = (params: { value: unknown }) => unknown;

/** One item of `message` in a 400 validation error. */
export interface FieldValidationError {
  /** Property path in the request, e.g. `email` or `address.city`. */
  field: string;
  code: ValidationErrorCode;
}
