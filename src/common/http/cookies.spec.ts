import { readCookie } from './cookies.js';

describe('readCookie', () => {
  it('finds a cookie among others', () => {
    expect(readCookie('a=1; refreshToken=abc-_9; b=2', 'refreshToken')).toBe('abc-_9');
  });

  it('takes the first of two cookies with the name', () => {
    expect(readCookie('refreshToken=first; refreshToken=second', 'refreshToken')).toBe('first');
  });

  it('decodes a percent-encoded value', () => {
    expect(readCookie('name=a%20b', 'name')).toBe('a b');
  });

  it('does not match a name that only ends with it', () => {
    expect(readCookie('xrefreshToken=abc', 'refreshToken')).toBeUndefined();
  });

  it.each([undefined, '', 'other=1', 'broken', 'name=%E0%A4%A'])(
    'answers undefined for %s',
    (header) => {
      expect(readCookie(header, 'name')).toBeUndefined();
    },
  );
});
