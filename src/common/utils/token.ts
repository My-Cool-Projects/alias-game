import { createHash, randomBytes } from 'node:crypto';

/** A random one-time token for links, and the hash to store in its place. */
export interface GeneratedToken {
  /** Goes into the link only; never stored or logged. */
  token: string;
  /** SHA-256 of the token, hex: what the database keeps. */
  hash: string;
}

/** 32 random bytes, base64url: safe in a URL without encoding. */
export function generateToken(): GeneratedToken {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
