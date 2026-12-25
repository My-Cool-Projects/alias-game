/** Account roles. Room roles (host, explainer) are separate and not stored here. */
export const USER_ROLES = ['player', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

/** Column sizes; request validation uses the same limits. */
export const EMAIL_MAX_LENGTH = 255;
export const NICKNAME_MAX_LENGTH = 20;
