import { BadRequestException } from '@nestjs/common';

import type { ValidationError } from 'class-validator';

import { ErrorCode } from '../enums/error-code.enum.js';
import { ValidationErrorCode } from '../enums/validation-error-code.enum.js';
import { validationExceptionFactory } from './validation-exception.factory.js';

const error = (
  property: string,
  constraints: Record<string, string>,
  children: ValidationError[] = [],
): ValidationError => ({ property, constraints, children });

const detailsOf = (errors: ValidationError[]) =>
  (validationExceptionFactory(errors).getResponse() as { details: unknown }).details;

describe('validationExceptionFactory', () => {
  it('answers 400 VALIDATION_FAILED with { field, code } items in details', () => {
    const exception = validationExceptionFactory([
      error('email', { isEmail: ValidationErrorCode.INVALID_EMAIL }),
      error('nickname', {
        minLength: ValidationErrorCode.MIN_STRING_LENGTH_3,
        matches: ValidationErrorCode.INVALID_NICKNAME_CHARACTERS,
      }),
    ]);

    expect(exception).toBeInstanceOf(BadRequestException);
    expect(exception.errorCode).toBe(ErrorCode.VALIDATION_FAILED);
    expect(exception.getResponse()).toEqual({
      message: 'Validation failed',
      details: [
        { field: 'email', code: ValidationErrorCode.INVALID_EMAIL },
        { field: 'nickname', code: ValidationErrorCode.MIN_STRING_LENGTH_3 },
        { field: 'nickname', code: ValidationErrorCode.INVALID_NICKNAME_CHARACTERS },
      ],
    });
  });

  it('maps a field the DTO does not declare to PROPERTY_NOT_ALLOWED', () => {
    expect(
      detailsOf([error('role', { whitelistValidation: 'property role should not exist' })]),
    ).toEqual([{ field: 'role', code: ValidationErrorCode.PROPERTY_NOT_ALLOWED }]);
  });

  it('maps a message that is not a code to INVALID_VALUE, never sending text', () => {
    expect(detailsOf([error('age', { isInt: 'age must be an integer number' })])).toEqual([
      { field: 'age', code: ValidationErrorCode.INVALID_VALUE },
    ]);
  });

  it('names nested fields by their path', () => {
    const nested = error('address', {}, [
      error('city', { isString: ValidationErrorCode.MUST_BE_STRING }),
    ]);

    expect(
      detailsOf([error('name', { isString: ValidationErrorCode.MUST_BE_STRING }), nested]),
    ).toEqual([
      { field: 'name', code: ValidationErrorCode.MUST_BE_STRING },
      { field: 'address.city', code: ValidationErrorCode.MUST_BE_STRING },
    ]);
  });

  it('sends a code once per field', () => {
    expect(
      detailsOf([
        error('name', {
          isInt: 'name must be an integer number',
          isPositive: 'name must be a positive number',
        }),
      ]),
    ).toEqual([{ field: 'name', code: ValidationErrorCode.INVALID_VALUE }]);
  });
});
