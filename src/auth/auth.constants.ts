/** What a link sent by email does. */
export const EMAIL_TOKEN_PURPOSES = ['activation', 'passwordReset'] as const;

/** Values of `errorCode` in auth error bodies (see errorWithCode). */
export const AUTH_ERROR_CODES = {
  emailTaken: 'email_taken',
  nicknameTaken: 'nickname_taken',
  tokenInvalid: 'token_invalid',
  tokenExpired: 'token_expired',
  accountNotFound: 'account_not_found',
  alreadyActivated: 'already_activated',
} as const;

/** How long an activation link works. */
export const ACTIVATION_TTL_HOURS = 24;
export const ACTIVATION_TTL_MS = ACTIVATION_TTL_HOURS * 60 * 60 * 1000;

/** Frontend page that activates an account: FRONTEND_URL/activate?token=... */
export const ACTIVATION_PATH = '/activate';
