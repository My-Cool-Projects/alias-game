import { ApiProperty } from '@nestjs/swagger';

import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

import { MatchesProperty, ValidationErrorCode } from '../../common/index.js';
import { IsPassword } from '../../users/user.validation.js';

export class ActivateDto {
  /** The `token` query parameter of the link from the email. */
  @ApiProperty({ maxLength: 100, example: 'q3J0b2tlbi1mcm9tLXRoZS1lbWFpbC1saW5rLTQzY2g' })
  @IsString({ message: ValidationErrorCode.MUST_BE_STRING })
  @IsNotEmpty({ message: ValidationErrorCode.MUST_NOT_BE_EMPTY })
  @MaxLength(100, { message: ValidationErrorCode.MAX_STRING_LENGTH_100 })
  token!: string;

  /** 8-128 characters, any; not trimmed. */
  @IsPassword()
  password!: string;

  /** Must equal `password`. */
  @ApiProperty({ format: 'password' })
  @IsString({ message: ValidationErrorCode.MUST_BE_STRING })
  @MatchesProperty('password')
  passwordConfirmation!: string;
}
