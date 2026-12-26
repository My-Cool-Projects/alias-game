import { ApiPropertyOptional } from '@nestjs/swagger';

import { IsIn, ValidateIf } from 'class-validator';

import { LOCALES, ValidationErrorCode, type Locale } from '../../common/index.js';
import { IsNickname } from '../user.validation.js';

/**
 * PATCH /me: the fields to change, at least one. A field left out stays as
 * it is; `null` is refused (a nickname and a language are always set).
 */
export class UpdateProfileDto {
  /**
   * 3-20 characters: Latin or Cyrillic (ru, uk) letters, digits, "_" and "-".
   * Unique regardless of case; shown as typed.
   */
  // IsNickname() documents the field as required: here it is optional.
  @ApiPropertyOptional()
  @ValidateIf((_, value) => value !== undefined)
  @IsNickname()
  nickname?: string;

  /**
   * Interface language; also the language of the emails.
   * @example ru
   */
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(LOCALES, { message: ValidationErrorCode.INVALID_LOCALE })
  uiLocale?: Locale;
}
