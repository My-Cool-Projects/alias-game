import { BadRequestException } from '@nestjs/common';

import type { ValidationError } from 'class-validator';

import { ValidationErrorCode } from '../enums/validation-error-code.enum.js';
import { validationExceptionFactory } from './validation-exception.factory.js';

const error = (
  property: string,
  constraints: Record<string, string>,
  children: ValidationError[] = [],
): ValidationError => ({ property, constraints, children });

const messageOf = (errors: ValidationError[]) =>
  (validationExceptionFactory(errors).getResponse() as { message: unknown }).message;

describe('validationExceptionFactory', () => {
  it('answers 400 with { field, code } items in message, in Nest default shape', () => {
    const exception = validationExceptionFactory([
      error('email', { isEmail: ValidationErrorCode.INVALID_EMAIL }),
      error('nickname', {
        minLength: ValidationErrorCode.MIN_STRING_LENGTH_3,
        matches: ValidationErrorCode.INVALID_NICKNAME_CHARACTERS,
      }),
    ]);

    expect(exception).toBeInstanceOf(BadRequestException);
    expect(exception.getResponse()).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: [
        { field: 'email', code: ValidationErrorCode.INVALID_EMAIL },
        { field: 'nickname', code: ValidationErrorCode.MIN_STRING_LENGTH_3 },
        { field: 'nickname', code: ValidationErrorCode.INVALID_NICKNAME_CHARACTERS },
      ],
    });
  });

  it('maps a field the DTO does not declare to PROPERTY_NOT_ALLOWED', () => {
    expect(
      messageOf([error('role', { whitelistValidation: 'property role should not exist' })]),
    ).toEqual([{ field: 'role', code: ValidationErrorCode.PROPERTY_NOT_ALLOWED }]);
  });

  it('maps a message that is not a code to INVALID_VALUE, never sending text', () => {
    expect(messageOf([error('age', { isInt: 'age must be an integer number' })])).toEqual([
      { field: 'age', code: ValidationErrorCode.INVALID_VALUE },
    ]);
  });

  it('names nested fields by their path', () => {
    const nested = error('address', {}, [
      error('city', { isString: ValidationErrorCode.MUST_BE_STRING }),
    ]);

    expect(
      messageOf([error('name', { isString: ValidationErrorCode.MUST_BE_STRING }), nested]),
    ).toEqual([
      { field: 'name', code: ValidationErrorCode.MUST_BE_STRING },
      { field: 'address.city', code: ValidationErrorCode.MUST_BE_STRING },
    ]);
  });

  it('sends a code once per field', () => {
    expect(
      messageOf([
        error('name', {
          isInt: 'name must be an integer number',
          isPositive: 'name must be a positive number',
        }),
      ]),
    ).toEqual([{ field: 'name', code: ValidationErrorCode.INVALID_VALUE }]);
  });
});
