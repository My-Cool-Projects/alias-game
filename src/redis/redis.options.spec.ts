import { buildRedisOptions } from './redis.options.js';

describe('buildRedisOptions', () => {
  it('maps environment variables to ioredis options', () => {
    expect(
      buildRedisOptions({
        REDIS_HOST: 'redis.internal',
        REDIS_PORT: 6380,
        REDIS_PASSWORD: 'secret',
      }),
    ).toMatchObject({ host: 'redis.internal', port: 6380, password: 'secret' });
  });

  it('leaves the password out when it is not set', () => {
    expect(
      buildRedisOptions({ REDIS_HOST: 'localhost', REDIS_PORT: 6379 }).password,
    ).toBeUndefined();
  });
});
