import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';

import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

import { toNormalizedEmail, trimString } from '../common/index.js';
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
 */

/** Trimmed and lower-cased, as it is stored. */
export const IsUserEmail = () =>
  applyDecorators(
    ApiProperty({ format: 'email', maxLength: EMAIL_MAX_LENGTH, example: 'player@example.com' }),
    Transform(toNormalizedEmail),
    IsString(),
    MaxLength(EMAIL_MAX_LENGTH),
    IsEmail(),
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
    IsString(),
    Length(NICKNAME_MIN_LENGTH, NICKNAME_MAX_LENGTH),
    Matches(NICKNAME_PATTERN, {
      message: 'nickname may contain only letters, digits, "_" and "-"',
    }),
  );

/** Any characters; not trimmed: spaces are part of a password. */
export const IsPassword = () =>
  applyDecorators(
    ApiProperty({
      minLength: PASSWORD_MIN_LENGTH,
      maxLength: PASSWORD_MAX_LENGTH,
      format: 'password',
    }),
    IsString(),
    Length(PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH),
  );
