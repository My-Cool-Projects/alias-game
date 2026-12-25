import { ApiProperty } from '@nestjs/swagger';

import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

import { MatchesProperty } from '../../common/index.js';
import { IsPassword } from '../../users/user.validation.js';

export class ActivateDto {
  /** The `token` query parameter of the activation link. */
  @ApiProperty({ maxLength: 100, example: 'q3J0b2tlbi1mcm9tLXRoZS1lbWFpbC1saW5rLTQzY2g' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  token!: string;

  /** 8-128 characters, any; not trimmed. */
  @IsPassword()
  password!: string;

  /** Must equal `password`. */
  @ApiProperty({ format: 'password' })
  @IsString()
  @MatchesProperty('password')
  passwordConfirmation!: string;
}
