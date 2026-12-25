import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { LoggerModule } from 'nestjs-pino';

import { EnvironmentVariables } from '../config/env.validation.js';
import { pinoHttpOptionsFromConfig } from './logging.options.js';

/**
 * Structured JSON logs with pino. Logs every HTTP request, the health probes
 * included, with its request ID. main.ts makes the pino logger the
 * application logger, so Nest's own messages go through it too.
 */
@Module({
  imports: [
    LoggerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        pinoHttp: pinoHttpOptionsFromConfig(config),
      }),
    }),
  ],
})
export class LoggingModule {}
