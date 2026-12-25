/** What a link sent by email does. */
export const EMAIL_TOKEN_PURPOSES = ['activation', 'passwordReset'] as const;

/** Values of `code` in auth error bodies (see auth.errors.ts). */
export const AUTH_ERROR_CODES = {
  emailTaken: 'EMAIL_TAKEN',
  nicknameTaken: 'NICKNAME_TAKEN',
  tokenInvalid: 'TOKEN_INVALID',
  tokenExpired: 'TOKEN_EXPIRED',
  accountNotFound: 'ACCOUNT_NOT_FOUND',
  alreadyActivated: 'ALREADY_ACTIVATED',
  invalidCredentials: 'INVALID_CREDENTIALS',
  accountNotActivated: 'ACCOUNT_NOT_ACTIVATED',
  accountBlocked: 'ACCOUNT_BLOCKED',
} as const;

/** How long an activation link works. */
export const ACTIVATION_TTL_HOURS = 24;
export const ACTIVATION_TTL_MS = ACTIVATION_TTL_HOURS * 60 * 60 * 1000;

/** Frontend page that activates an account: FRONTEND_URL/activate?token=... */
export const ACTIVATION_PATH = '/activate';

/** Lifetime of an access token: a blocked user or a revoked session keeps it until then. */
export const ACCESS_TOKEN_TTL = '15m';
/** Lifetime of one refresh token; each refresh issues a new one. */
export const REFRESH_TOKEN_TTL = '14d';
export const REFRESH_TOKEN_TTL_MS = 14 * 24 * 60 * 60 * 1000;
/** A sign-in lasts at most this long, however often it is refreshed. */
export const REFRESH_FAMILY_TTL = '30d';

/**
 * The cookie that carries the refresh token. Path limits it to the auth
 * routes, so no other request sends it; SameSite=Strict keeps other sites'
 * requests from sending it.
 */
export const REFRESH_TOKEN_COOKIE = 'refreshToken';
export const REFRESH_TOKEN_COOKIE_PATH = '/api/v1/auth';
