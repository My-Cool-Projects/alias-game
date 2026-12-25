import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';

import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

import { toNormalizedEmail, trimString, ValidationErrorCode } from '../common/index.js';
import {
  EMAIL_MAX_LENGTH,
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  NICKNAME_PATTERN,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from './user.constants.js';

/**
 * Validation of user fields in request bodies, the same in every DTO
 * (registration, password reset, profile). The OpenAPI schema is set here too,
 * since the Swagger plugin cannot see rules inside a composed decorator.
 *
 * Every rule answers with a ValidationErrorCode. A length code carries its
 * limit, so `lengthCode` checks that the code exists for the constant.
 */

const mustBeString = { message: ValidationErrorCode.MUST_BE_STRING };

function lengthCode(kind: 'MIN' | 'MAX', length: number): { message: ValidationErrorCode } {
  const code = `${kind}_STRING_LENGTH_${length}`;
  if (!(code in ValidationErrorCode)) {
    throw new Error(`ValidationErrorCode has no ${code}`);
  }
  return { message: code as ValidationErrorCode };
}

/** Trimmed and lower-cased, as it is stored. */
export const IsUserEmail = () =>
  applyDecorators(
    ApiProperty({ format: 'email', maxLength: EMAIL_MAX_LENGTH, example: 'player@example.com' }),
    Transform(toNormalizedEmail),
    IsString(mustBeString),
    MaxLength(EMAIL_MAX_LENGTH, lengthCode('MAX', EMAIL_MAX_LENGTH)),
    IsEmail({}, { message: ValidationErrorCode.INVALID_EMAIL }),
  );

/** Trimmed; Latin or Cyrillic (ru, uk) letters, digits, "_" and "-". */
export const IsNickname = () =>
  applyDecorators(
    ApiProperty({
      minLength: NICKNAME_MIN_LENGTH,
      maxLength: NICKNAME_MAX_LENGTH,
      pattern: NICKNAME_PATTERN.source,
      example: 'Player_1',
    }),
    Transform(trimString),
    IsString(mustBeString),
    MinLength(NICKNAME_MIN_LENGTH, lengthCode('MIN', NICKNAME_MIN_LENGTH)),
    MaxLength(NICKNAME_MAX_LENGTH, lengthCode('MAX', NICKNAME_MAX_LENGTH)),
    Matches(NICKNAME_PATTERN, { message: ValidationErrorCode.INVALID_NICKNAME_CHARACTERS }),
  );

/** Any characters; not trimmed: spaces are part of a password. */
export const IsPassword = () =>
  applyDecorators(
    ApiProperty({
      minLength: PASSWORD_MIN_LENGTH,
      maxLength: PASSWORD_MAX_LENGTH,
      format: 'password',
    }),
    IsString(mustBeString),
    MinLength(PASSWORD_MIN_LENGTH, lengthCode('MIN', PASSWORD_MIN_LENGTH)),
    MaxLength(PASSWORD_MAX_LENGTH, lengthCode('MAX', PASSWORD_MAX_LENGTH)),
  );
