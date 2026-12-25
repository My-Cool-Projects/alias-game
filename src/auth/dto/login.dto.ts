import { ApiProperty } from '@nestjs/swagger';

import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

import { ValidationErrorCode } from '../../common/index.js';
import { PASSWORD_MAX_LENGTH } from '../../users/user.constants.js';
import { IsUserEmail } from '../../users/user.validation.js';

export class LoginDto {
  @IsUserEmail()
  email!: string;

  /**
   * Not checked against the password rules (minimum length): a password set
   * under older rules must still sign in. The maximum stops oversized input
   * before the costly hash.
   */
  @ApiProperty({ maxLength: PASSWORD_MAX_LENGTH, format: 'password' })
  @IsString({ message: ValidationErrorCode.MUST_BE_STRING })
  @IsNotEmpty({ message: ValidationErrorCode.MUST_NOT_BE_EMPTY })
  @MaxLength(PASSWORD_MAX_LENGTH, { message: ValidationErrorCode.MAX_STRING_LENGTH_128 })
  password!: string;
}
