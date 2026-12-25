import { generateToken, hashToken } from './token.js';

describe('generateToken', () => {
  it('returns a URL-safe token of 32 random bytes and its SHA-256', () => {
    const { token, hash } = generateToken();

    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).toBe(hash);
  });

  it('never returns the same token twice', () => {
    expect(generateToken().token).not.toBe(generateToken().token);
  });
});
