import { SafeTypeOrmLogger } from './typeorm.logger.js';
import { buildDataSourceOptions } from './typeorm.options.js';

describe('buildDataSourceOptions', () => {
  const env = {
    DATABASE_HOST: 'db.internal',
    DATABASE_PORT: 6543,
    DATABASE_USER: 'alias',
    DATABASE_PASSWORD: 'secret',
    DATABASE_NAME: 'alias_test',
    DATABASE_SSL: true,
    DATABASE_POOL_SIZE: 5,
  };

  it('maps environment variables to PostgreSQL options', () => {
    expect(buildDataSourceOptions(env)).toMatchObject({
      type: 'postgres',
      host: 'db.internal',
      port: 6543,
      username: 'alias',
      password: 'secret',
      database: 'alias_test',
      ssl: true,
      poolSize: 5,
    });
  });

  it('never synchronizes or runs migrations on its own', () => {
    expect(buildDataSourceOptions(env)).toMatchObject({ synchronize: false, migrationsRun: false });
  });

  it('installs no extensions and uses the built-in gen_random_uuid()', () => {
    expect(buildDataSourceOptions(env)).toMatchObject({
      installExtensions: false,
      uuidExtension: 'pgcrypto',
    });
  });

  it('logs through the logger that drops query parameters', () => {
    expect(buildDataSourceOptions(env).logger).toBeInstanceOf(SafeTypeOrmLogger);
  });

  it('keeps the default naming strategy so columns stay camelCase', () => {
    expect(buildDataSourceOptions(env)).not.toHaveProperty('namingStrategy');
  });
});
