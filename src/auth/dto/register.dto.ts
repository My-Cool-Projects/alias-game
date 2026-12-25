import { Equals, IsBoolean, IsIn, ValidateIf } from 'class-validator';

import { LOCALES, ValidationErrorCode, type Locale } from '../../common/index.js';
import { IsNickname, IsUserEmail } from '../../users/user.validation.js';

export class RegisterDto {
  /** Stored lower-cased; surrounding spaces are ignored. */
  @IsUserEmail()
  email!: string;

  /**
   * 3-20 characters: Latin or Cyrillic (ru, uk) letters, digits, "_" and "-".
   * Unique regardless of case; shown as typed.
   */
  @IsNickname()
  nickname!: string;

  /**
   * Consent to the collection of personal data: must be true.
   * @example true
   */
  @IsBoolean({ message: ValidationErrorCode.MUST_BE_BOOLEAN })
  @Equals(true, { message: ValidationErrorCode.DATA_CONSENT_REQUIRED })
  dataConsent!: boolean;

  /**
   * Interface language; also the language of the emails. Default: en.
   * @example en
   */
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(LOCALES, { message: ValidationErrorCode.INVALID_LOCALE })
  uiLocale?: Locale;
}
