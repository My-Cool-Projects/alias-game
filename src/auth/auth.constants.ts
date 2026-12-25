/** What a link sent by email does. */
export const EMAIL_TOKEN_PURPOSES = ['activation', 'passwordReset'] as const;

/** Values of `errorCode` in auth error bodies (see auth.errors.ts). */
export const AUTH_ERROR_CODES = {
  emailTaken: 'EMAIL_TAKEN',
  nicknameTaken: 'NICKNAME_TAKEN',
  tokenInvalid: 'TOKEN_INVALID',
  tokenExpired: 'TOKEN_EXPIRED',
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  alreadyActivated: 'ALREADY_ACTIVATED',
} as const;

/** How long an activation link works. */
export const ACTIVATION_TTL_HOURS = 24;
export const ACTIVATION_TTL_MS = ACTIVATION_TTL_HOURS * 60 * 60 * 1000;

/** Frontend page that activates an account: FRONTEND_URL/activate?token=... */
export const ACTIVATION_PATH = '/activate';
