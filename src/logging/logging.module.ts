import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { LoggerModule } from 'nestjs-pino';

import type { AppConfig } from '../config/config.types.js';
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
      useFactory: (config: AppConfig) => ({
        pinoHttp: pinoHttpOptionsFromConfig(config),
      }),
    }),
  ],
})
export class LoggingModule {}
