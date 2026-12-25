import { BadRequestException } from '@nestjs/common';

import type { ValidationError } from 'class-validator';

import { ValidationErrorCode } from '../enums/validation-error-code.enum.js';

const CODES = new Set<string>(Object.values(ValidationErrorCode));

/** ValidationPipe's own constraint for a field that the DTO does not declare. */
const WHITELIST_CONSTRAINT = 'whitelistValidation';

/**
 * Builds the 400 of the global ValidationPipe: Nest's default body with
 * ValidationErrorCode values in `message`, one per failed rule, without
 * duplicates. A rule without a code (a message that is not a ValidationErrorCode)
 * becomes INVALID_VALUE, so the frontend never receives English text.
 */
export function validationExceptionFactory(errors: ValidationError[]): BadRequestException {
  const codes = new Set<ValidationErrorCode>();
  for (const error of flatten(errors)) {
    for (const [constraint, message] of Object.entries(error.constraints ?? {})) {
      codes.add(toCode(constraint, message));
    }
  }
  return new BadRequestException([...codes]);
}

function toCode(constraint: string, message: string): ValidationErrorCode {
  if (constraint === WHITELIST_CONSTRAINT) {
    return ValidationErrorCode.PROPERTY_NOT_ALLOWED;
  }
  return CODES.has(message) ? (message as ValidationErrorCode) : ValidationErrorCode.INVALID_VALUE;
}

/** Nested objects report their errors in `children`. */
function flatten(errors: ValidationError[]): ValidationError[] {
  return errors.flatMap((error) => [error, ...flatten(error.children ?? [])]);
}
