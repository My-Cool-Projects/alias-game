import { BadRequestException } from '@nestjs/common';

import type { ValidationError } from 'class-validator';

import { ErrorCode } from '../enums/error-code.enum.js';
import { ValidationErrorCode } from '../enums/validation-error-code.enum.js';
import type { FieldValidationError } from '../types/validation.types.js';

const CODES = new Set<string>(Object.values(ValidationErrorCode));

/** ValidationPipe's own constraint for a field that the DTO does not declare. */
const WHITELIST_CONSTRAINT = 'whitelistValidation';

const VALIDATION_FAILED_MESSAGE = 'Validation failed';

/**
 * Builds the 400 of the global ValidationPipe: code VALIDATION_FAILED with one
 * `{ field, code }` per failed rule in `details`, without duplicates. `field` is
 * the property path (`address.city` for a nested object). A rule without a code
 * (a message that is not a ValidationErrorCode) becomes INVALID_VALUE, so the
 * frontend never receives English text. ApiExceptionFilter writes the body.
 */
export function validationExceptionFactory(errors: ValidationError[]): BadRequestException {
  const items = new Map<string, FieldValidationError>();
  for (const { field, error } of flatten(errors)) {
    for (const [constraint, message] of Object.entries(error.constraints ?? {})) {
      const code = toCode(constraint, message);
      items.set(`${field}\n${code}`, { field, code });
    }
  }
  return validationFailed([...items.values()]);
}

/**
 * A VALIDATION_FAILED 400 for a rule that a DTO cannot express, in the same
 * shape as ValidationPipe's, e.g. "at least one field" on a PATCH body
 * (`field` is '' for the body as a whole).
 */
export function validationFailed(details: FieldValidationError[]): BadRequestException {
  return new BadRequestException(
    { message: VALIDATION_FAILED_MESSAGE, details },
    { errorCode: ErrorCode.VALIDATION_FAILED },
  );
}

function toCode(constraint: string, message: string): ValidationErrorCode {
  if (constraint === WHITELIST_CONSTRAINT) {
    return ValidationErrorCode.PROPERTY_NOT_ALLOWED;
  }
  return CODES.has(message) ? (message as ValidationErrorCode) : ValidationErrorCode.INVALID_VALUE;
}

/** Nested objects report their errors in `children`; the path joins the properties. */
function flatten(
  errors: ValidationError[],
  parent?: string,
): { field: string; error: ValidationError }[] {
  return errors.flatMap((error) => {
    const field = parent === undefined ? error.property : `${parent}.${error.property}`;
    return [{ field, error }, ...flatten(error.children ?? [], field)];
  });
}
