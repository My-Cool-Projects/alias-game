import { BadRequestException } from '@nestjs/common';

import type { ValidationError } from 'class-validator';

import { ValidationErrorCode } from '../enums/validation-error-code.enum.js';
import { validationExceptionFactory } from './validation-exception.factory.js';

const error = (
  property: string,
  constraints: Record<string, string>,
  children: ValidationError[] = [],
): ValidationError => ({ property, constraints, children });

const bodyOf = (errors: ValidationError[]) => validationExceptionFactory(errors).getResponse();

describe('validationExceptionFactory', () => {
  it('answers 400 with the codes in message, in Nest default shape', () => {
    const exception = validationExceptionFactory([
      error('email', { isEmail: ValidationErrorCode.INVALID_EMAIL }),
      error('nickname', { minLength: ValidationErrorCode.MIN_STRING_LENGTH_3 }),
    ]);

    expect(exception).toBeInstanceOf(BadRequestException);
    expect(exception.getResponse()).toEqual({
      statusCode: 400,
      error: 'Bad Request',
      message: [ValidationErrorCode.INVALID_EMAIL, ValidationErrorCode.MIN_STRING_LENGTH_3],
    });
  });

  it('maps a field the DTO does not declare to PROPERTY_NOT_ALLOWED', () => {
    expect(
      bodyOf([error('role', { whitelistValidation: 'property role should not exist' })]),
    ).toMatchObject({ message: [ValidationErrorCode.PROPERTY_NOT_ALLOWED] });
  });

  it('maps a message that is not a code to INVALID_VALUE, never sending text', () => {
    expect(bodyOf([error('age', { isInt: 'age must be an integer number' })])).toMatchObject({
      message: [ValidationErrorCode.INVALID_VALUE],
    });
  });

  it('includes errors of nested objects and sends each code once', () => {
    const nested = error('address', {}, [
      error('city', { isString: ValidationErrorCode.MUST_BE_STRING }),
    ]);

    expect(
      bodyOf([error('name', { isString: ValidationErrorCode.MUST_BE_STRING }), nested]),
    ).toMatchObject({ message: [ValidationErrorCode.MUST_BE_STRING] });
  });
});
