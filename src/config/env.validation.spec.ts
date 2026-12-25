import { Environment, validate } from './env.validation.js';

// Variables without defaults; every case starts from them.
const required = {
  DATABASE_USER: 'alias',
  DATABASE_PASSWORD: 'secret',
  DATABASE_NAME: 'alias',
  ACCESS_TOKEN_SECRET: 'x'.repeat(32),
};

describe('validate', () => {
  it('applies defaults when variables are missing', () => {
    const config = validate(required);

    expect(config.NODE_ENV).toBe(Environment.Development);
    expect(config.PORT).toBe(3000);
    expect(config.CORS_ORIGINS).toEqual([]);
    expect(config.SWAGGER_ENABLED).toBe(false);
    expect(config.DATABASE_HOST).toBe('localhost');
    expect(config.DATABASE_PORT).toBe(5432);
    expect(config.DATABASE_SSL).toBe(false);
    expect(config.DATABASE_POOL_SIZE).toBe(10);
    expect(config.REDIS_HOST).toBe('localhost');
    expect(config.REDIS_PORT).toBe(6379);
    expect(config.REDIS_PASSWORD).toBeUndefined();
    expect(config.FRONTEND_URL).toBe('http://localhost:5173');
    expect(config.SMTP_URL).toBe('smtp://localhost:1025');
    expect(config.MAIL_FROM).toBe('Alias Online <no-reply@alias.local>');
  });

  it.each(['smtp://localhost:1025', 'smtps://user:pass@smtp.example.com:465'])(
    'accepts %s as SMTP_URL',
    (url) => {
      expect(validate({ ...required, SMTP_URL: url }).SMTP_URL).toBe(url);
    },
  );

  it.each(['http://smtp.example.com', 'smtp.example.com:587', ''])(
    'rejects %j as SMTP_URL',
    (url) => {
      expect(() => validate({ ...required, SMTP_URL: url })).toThrow(/SMTP_URL/);
    },
  );

  it.each(['https://alias.example.com/app', 'alias.example.com', ''])(
    'rejects %j as FRONTEND_URL',
    (url) => {
      expect(() => validate({ ...required, FRONTEND_URL: url })).toThrow(/FRONTEND_URL/);
    },
  );

  it('rejects an empty MAIL_FROM', () => {
    expect(() => validate({ ...required, MAIL_FROM: '' })).toThrow(/MAIL_FROM/);
  });

  it('converts numeric strings to numbers', () => {
    expect(validate({ ...required, PORT: '8080' }).PORT).toBe(8080);
  });

  it('rejects a port outside the valid range', () => {
    expect(() => validate({ ...required, PORT: '70000' })).toThrow(/PORT/);
  });

  it('rejects a non-numeric port', () => {
    expect(() => validate({ ...required, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => validate({ ...required, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });

  it('does not include values in the error message', () => {
    expect(() => validate({ ...required, PORT: 'secret-value' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('secret-value') }),
    );
  });

  it('parses a comma-separated list of origins', () => {
    expect(
      validate({ ...required, CORS_ORIGINS: 'http://localhost:5173, https://alias.example.com' })
        .CORS_ORIGINS,
    ).toEqual(['http://localhost:5173', 'https://alias.example.com']);
  });

  it.each(['https://example.com/path', 'https://*.example.com', 'example.com', '*'])(
    'rejects %s as a CORS origin',
    (origin) => {
      expect(() => validate({ ...required, CORS_ORIGINS: origin })).toThrow(/CORS_ORIGINS/);
    },
  );

  it.each([
    ['true', true],
    ['false', false],
  ])('parses SWAGGER_ENABLED=%s', (value, expected) => {
    expect(validate({ ...required, SWAGGER_ENABLED: value }).SWAGGER_ENABLED).toBe(expected);
  });

  it.each(['1', 'yes', 'TRUE'])('rejects SWAGGER_ENABLED=%s', (value) => {
    expect(() => validate({ ...required, SWAGGER_ENABLED: value })).toThrow(/SWAGGER_ENABLED/);
  });

  it.each(['DATABASE_USER', 'DATABASE_PASSWORD', 'DATABASE_NAME', 'ACCESS_TOKEN_SECRET'])(
    'requires %s',
    (name) => {
      const config: Record<string, unknown> = { ...required };
      delete config[name];

      expect(() => validate(config)).toThrow(new RegExp(name));
    },
  );

  it('rejects an ACCESS_TOKEN_SECRET shorter than 32 characters', () => {
    expect(() => validate({ ...required, ACCESS_TOKEN_SECRET: 'x'.repeat(31) })).toThrow(
      /ACCESS_TOKEN_SECRET must be at least 32 characters/,
    );
  });

  it('rejects an empty database password', () => {
    expect(() => validate({ ...required, DATABASE_PASSWORD: '' })).toThrow(/DATABASE_PASSWORD/);
  });

  it('rejects a pool size of zero', () => {
    expect(() => validate({ ...required, DATABASE_POOL_SIZE: '0' })).toThrow(/DATABASE_POOL_SIZE/);
  });

  it('treats an empty REDIS_PASSWORD as not set', () => {
    expect(validate({ ...required, REDIS_PASSWORD: '' }).REDIS_PASSWORD).toBeUndefined();
  });

  it('leaves LOG_LEVEL unset by default', () => {
    expect(validate(required).LOG_LEVEL).toBeUndefined();
  });

  it('treats an empty LOG_LEVEL as not set', () => {
    expect(validate({ ...required, LOG_LEVEL: '' }).LOG_LEVEL).toBeUndefined();
  });

  it.each(['warn', 'silent'])('accepts LOG_LEVEL=%s', (level) => {
    expect(validate({ ...required, LOG_LEVEL: level }).LOG_LEVEL).toBe(level);
  });

  it.each(['verbose', 'WARN'])('rejects LOG_LEVEL=%s', (level) => {
    expect(() => validate({ ...required, LOG_LEVEL: level })).toThrow(/LOG_LEVEL/);
  });

  it('rejects an invalid REDIS_PORT', () => {
    expect(() => validate({ ...required, REDIS_PORT: '0' })).toThrow(/REDIS_PORT/);
  });
});
