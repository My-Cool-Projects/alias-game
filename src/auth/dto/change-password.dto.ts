import { ApiProperty } from '@nestjs/swagger';

import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

import { MatchesProperty, ValidationErrorCode } from '../../common/index.js';
import { PASSWORD_MAX_LENGTH } from '../../users/user.constants.js';
import { IsPassword } from '../../users/user.validation.js';

export class ChangePasswordDto {
  /**
   * The password the account has now. Not checked against the password rules,
   * as at sign-in: one set under older rules must still be accepted.
   */
  @ApiProperty({ maxLength: PASSWORD_MAX_LENGTH, format: 'password' })
  @IsString({ message: ValidationErrorCode.MUST_BE_STRING })
  @IsNotEmpty({ message: ValidationErrorCode.MUST_NOT_BE_EMPTY })
  @MaxLength(PASSWORD_MAX_LENGTH, { message: ValidationErrorCode.MAX_STRING_LENGTH_128 })
  currentPassword!: string;

  /** The new password: 8-128 characters, any; not trimmed. */
  @IsPassword()
  password!: string;

  /** Must equal `password`. */
  @ApiProperty({ format: 'password' })
  @IsString({ message: ValidationErrorCode.MUST_BE_STRING })
  @MatchesProperty('password')
  passwordConfirmation!: string;
}
