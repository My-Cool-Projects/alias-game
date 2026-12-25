import { createHash, randomBytes } from 'node:crypto';

import type { GeneratedToken } from '../types/token.types.js';

/** 32 random bytes, base64url: safe in a URL without encoding. */
export function generateToken(): GeneratedToken {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
