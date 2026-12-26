/** Account roles. Room roles (host, explainer) are separate and not stored here. */
export const USER_ROLES = ['player', 'admin'] as const;

/** Column sizes; request validation uses the same limits. */
export const EMAIL_MAX_LENGTH = 255;
export const NICKNAME_MAX_LENGTH = 20;
export const NICKNAME_MIN_LENGTH = 3;

/**
 * Letters of the supported languages (Latin, Russian and Ukrainian Cyrillic),
 * digits, "_" and "-". Other scripts are refused: they make look-alike nicknames.
 */
export const NICKNAME_PATTERN = /^[A-Za-zА-Яа-яЁёІіЇїЄєҐґ0-9_-]+$/;

/** Long enough for passphrases and password managers; the hash size does not depend on it. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** Values of `code` in user error bodies (see user.errors.ts). */
export const USER_ERROR_CODES = {
  nicknameTaken: 'NICKNAME_TAKEN',
} as const;
