/** Account roles. Room roles (host, explainer) are separate and not stored here. */
export const USER_ROLES = ['player', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Interface languages. English is the default everywhere. */
export const UI_LOCALES = ['en', 'ru', 'uk'] as const;
export type UiLocale = (typeof UI_LOCALES)[number];
export const DEFAULT_UI_LOCALE: UiLocale = 'en';

/** Column sizes; request validation uses the same limits. */
export const EMAIL_MAX_LENGTH = 255;
export const NICKNAME_MAX_LENGTH = 20;
