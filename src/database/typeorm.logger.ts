import { Logger as NestLogger } from '@nestjs/common';

import type { Logger } from 'typeorm';

/**
 * TypeORM logger that never writes query parameters: they carry emails,
 * password and token hashes. Logs failed and slow queries (SQL text only),
 * warnings and migrations through Nest's logger, so they reach pino.
 */
export class SafeTypeOrmLogger implements Logger {
  private readonly logger = new NestLogger('TypeORM');

  /** Successful queries are not logged. */
  logQuery(): void {}

  // `_parameters` is TypeORM's argument, declared to show it is dropped on purpose.
  logQueryError(error: string | Error, query: string, _parameters?: unknown): void {
    const message = typeof error === 'string' ? error : error.message;
    this.logger.error(`Query failed: ${message}. Query: ${query}`);
  }

  logQuerySlow(time: number, query: string, _parameters?: unknown): void {
    this.logger.warn(`Slow query (${time} ms): ${query}`);
  }

  /** Schema messages, such as the list printed by `npm run migration:show`. */
  logSchemaBuild(message: string): void {
    this.logger.log(message);
  }

  logMigration(message: string): void {
    this.logger.log(message);
  }

  log(level: 'log' | 'info' | 'warn', message: unknown): void {
    const text = String(message);
    if (level === 'warn') {
      this.logger.warn(text);
    } else {
      this.logger.log(text);
    }
  }
}
