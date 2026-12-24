import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import { EnvironmentVariables } from '../config/env.validation.js';
import { shouldRetryConnection } from './connection-retry.js';
import { buildDataSourceOptions } from './typeorm.options.js';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        ...buildDataSourceOptions({
          DATABASE_HOST: config.get('DATABASE_HOST', { infer: true }),
          DATABASE_PORT: config.get('DATABASE_PORT', { infer: true }),
          DATABASE_USER: config.get('DATABASE_USER', { infer: true }),
          DATABASE_PASSWORD: config.get('DATABASE_PASSWORD', { infer: true }),
          DATABASE_NAME: config.get('DATABASE_NAME', { infer: true }),
          DATABASE_SSL: config.get('DATABASE_SSL', { infer: true }),
          DATABASE_POOL_SIZE: config.get('DATABASE_POOL_SIZE', { infer: true }),
        }),
        // Entities registered with TypeOrmModule.forFeature() in feature modules.
        autoLoadEntities: true,
        // Fail fast instead of retrying for minutes when the database is unreachable,
        // and not at all when the configuration is wrong (credentials, database name).
        retryAttempts: 3,
        retryDelay: 2_000,
        toRetry: shouldRetryConnection,
      }),
    }),
  ],
})
export class DatabaseModule {}
