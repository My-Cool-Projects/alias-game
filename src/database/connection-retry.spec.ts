import { shouldRetryConnection } from './connection-retry.js';

describe('shouldRetryConnection', () => {
  it.each([
    ['invalid password', '28P01'],
    ['invalid authorization', '28000'],
    ['missing database', '3D000'],
  ])('does not retry on %s (%s)', (_, code) => {
    expect(shouldRetryConnection(Object.assign(new Error('failed'), { code }))).toBe(false);
  });

  it.each([
    ['connection refused', 'ECONNREFUSED'],
    ['unknown host', 'ENOTFOUND'],
    ['server starting up', '57P03'],
  ])('retries on %s (%s)', (_, code) => {
    expect(shouldRetryConnection(Object.assign(new Error('failed'), { code }))).toBe(true);
  });

  it('retries on errors without a code', () => {
    expect(shouldRetryConnection(new Error('timeout'))).toBe(true);
    expect(shouldRetryConnection(null)).toBe(true);
  });
});
