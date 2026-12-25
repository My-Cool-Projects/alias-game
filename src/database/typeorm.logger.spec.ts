import { Logger } from '@nestjs/common';

import { SafeTypeOrmLogger } from './typeorm.logger.js';

describe('SafeTypeOrmLogger', () => {
  const logger = new SafeTypeOrmLogger();
  const error = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  const warn = vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);

  afterEach(() => {
    error.mockClear();
    warn.mockClear();
  });

  afterAll(() => {
    vi.restoreAllMocks();
  });

  it('logs a failed query without its parameters', () => {
    logger.logQueryError(
      new Error('duplicate key value violates unique constraint "usersEmailUq"'),
      'INSERT INTO "users"("email") VALUES ($1)',
      ['player@example.com'],
    );

    expect(error).toHaveBeenCalledOnce();
    const [message] = error.mock.calls[0] as [string];
    expect(message).toContain('usersEmailUq');
    expect(message).toContain('INSERT INTO "users"');
    expect(message).not.toContain('player@example.com');
  });

  it('logs a slow query without its parameters', () => {
    logger.logQuerySlow(1500, 'SELECT * FROM "users" WHERE "email" = $1', ['player@example.com']);

    expect(warn).toHaveBeenCalledWith(
      'Slow query (1500 ms): SELECT * FROM "users" WHERE "email" = $1',
    );
  });
});
