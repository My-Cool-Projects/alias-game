import { Environment, validate } from './env.validation.js';

describe('validate', () => {
  it('applies defaults when variables are missing', () => {
    const config = validate({});

    expect(config.NODE_ENV).toBe(Environment.Development);
    expect(config.PORT).toBe(3000);
    expect(config.CORS_ORIGINS).toEqual([]);
    expect(config.SWAGGER_ENABLED).toBe(false);
  });

  it('converts numeric strings to numbers', () => {
    expect(validate({ PORT: '8080' }).PORT).toBe(8080);
  });

  it('rejects a port outside the valid range', () => {
    expect(() => validate({ PORT: '70000' })).toThrow(/PORT/);
  });

  it('rejects a non-numeric port', () => {
    expect(() => validate({ PORT: 'abc' })).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => validate({ NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('does not include values in the error message', () => {
    expect(() => validate({ PORT: 'secret-value' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('secret-value') }),
    );
  });

  it('parses a comma-separated list of origins', () => {
    expect(
      validate({ CORS_ORIGINS: 'http://localhost:5173, https://alias.example.com' }).CORS_ORIGINS,
    ).toEqual(['http://localhost:5173', 'https://alias.example.com']);
  });

  it.each(['https://example.com/path', 'https://*.example.com', 'example.com', '*'])(
    'rejects %s as a CORS origin',
    (origin) => {
      expect(() => validate({ CORS_ORIGINS: origin })).toThrow(/CORS_ORIGINS/);
    },
  );

  it.each([
    ['true', true],
    ['false', false],
  ])('parses SWAGGER_ENABLED=%s', (value, expected) => {
    expect(validate({ SWAGGER_ENABLED: value }).SWAGGER_ENABLED).toBe(expected);
  });

  it.each(['1', 'yes', 'TRUE'])('rejects SWAGGER_ENABLED=%s', (value) => {
    expect(() => validate({ SWAGGER_ENABLED: value })).toThrow(/SWAGGER_ENABLED/);
  });
});
