import { normalizeEmail, normalizeNickname } from './users.repository.js';

describe('normalizeEmail', () => {
  it('lower-cases and trims the address', () => {
    expect(normalizeEmail('  Player@Example.COM ')).toBe('player@example.com');
  });
});

describe('normalizeNickname', () => {
  it('lower-cases the nickname and keeps everything else', () => {
    expect(normalizeNickname('Vasya_Pro-1')).toBe('vasya_pro-1');
  });

  it('keeps е and ё different', () => {
    expect(normalizeNickname('Ёжик')).toBe('ёжик');
    expect(normalizeNickname('Ежик')).not.toBe(normalizeNickname('Ёжик'));
  });
});
