/**
 * Supported languages, for both the interface and the game.
 * The interface language and the game language are chosen independently.
 */
export const LOCALES = ['en', 'ru', 'uk'] as const;
export type Locale = (typeof LOCALES)[number];

/** English is the default language everywhere. */
export const DEFAULT_LOCALE: Locale = 'en';
