import type { Locale } from '../common/index.js';
import type { USER_ROLES } from './user.constants.js';

/** Account role. Room roles (host, explainer) are separate and not stored on the user. */
export type UserRole = (typeof USER_ROLES)[number];

/** A user created at registration: no password until activation. */
export interface NewUser {
  email: string;
  nickname: string;
  uiLocale: Locale;
  dataConsentAt: Date;
}

/** What a repeated registration of a not yet activated account changes. */
export interface RegistrationChanges {
  nickname: string;
  uiLocale: Locale;
  dataConsentAt: Date;
}

/** Who an account email goes to, and in which language. */
export interface UserMailRecipient {
  email: string;
  nickname: string;
  uiLocale: Locale;
}

/** What a profile update changes; a field left out stays as it is. */
export interface ProfileChanges {
  nickname?: string;
  uiLocale?: Locale;
}
