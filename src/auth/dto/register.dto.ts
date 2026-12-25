import { Transform } from 'class-transformer';
import {
  Equals,
  IsBoolean,
  IsEmail,
  IsIn,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';

import { LOCALES, normalizeEmail, type Locale } from '../../common/index.js';
import {
  EMAIL_MAX_LENGTH,
  NICKNAME_MAX_LENGTH,
  NICKNAME_MIN_LENGTH,
  NICKNAME_PATTERN,
} from '../../users/user.constants.js';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const toEmail = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? normalizeEmail(value) : value;

export class RegisterDto {
  /**
   * Stored lower-cased; surrounding spaces are ignored.
   * @example player@example.com
   */
  @Transform(toEmail)
  @IsString()
  @MaxLength(EMAIL_MAX_LENGTH)
  @IsEmail()
  email!: string;

  /**
   * 3-20 characters: Latin or Cyrillic (ru, uk) letters, digits, "_" and "-".
   * Unique regardless of case; shown as typed.
   * @example Player_1
   */
  @Transform(trim)
  @IsString()
  @Length(NICKNAME_MIN_LENGTH, NICKNAME_MAX_LENGTH)
  @Matches(NICKNAME_PATTERN, {
    message: 'nickname may contain only letters, digits, "_" and "-"',
  })
  nickname!: string;

  /**
   * Consent to the collection of personal data: must be true.
   * @example true
   */
  @IsBoolean()
  @Equals(true, { message: 'dataConsent must be accepted' })
  dataConsent!: boolean;

  /**
   * Interface language; also the language of the emails. Default: en.
   * @example en
   */
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(LOCALES)
  uiLocale?: Locale;
}
