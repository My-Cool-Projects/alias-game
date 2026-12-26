import { tokenExpired, tokenInvalid } from './auth.errors.js';
import type { EmailToken } from './email-token.entity.js';

/** A link works once, until it expires: TOKEN_INVALID, then TOKEN_EXPIRED. */
export function assertUsable(token: EmailToken | null, now: Date): asserts token is EmailToken {
  if (!token || token.usedAt) {
    throw tokenInvalid();
  }
  if (token.expiresAt <= now) {
    throw tokenExpired();
  }
}
