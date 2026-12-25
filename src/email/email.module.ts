import { join } from 'node:path';

import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileTemplateEngine, MailModule, SmtpTransport } from '@nestjs/mail';

import type { AppConfig } from '../config/config.types.js';
import { Environment } from '../config/env.validation.js';
import { MAIL_JOB_OPTIONS, MAIL_QUEUE } from './email.constants.js';
import { MailProcessor } from './mail.processor.js';
import { MailQueue } from './mail.queue.js';

/** HTML templates; nest-cli.json copies them to dist/email/templates. */
export const MAIL_TEMPLATES_DIR = join(import.meta.dirname, 'templates');

/**
 * Email: features inject MailQueue and send their mail classes through the `mail`
 * queue. Templates are `<name>.html` (English) and `<name>.<locale>.html`, wrapped
 * in `layout.html`. Locally every email lands in Mailpit (http://localhost:8025).
 */
@Module({
  imports: [
    MailModule.forRootAsync({
      isGlobal: false,
      inject: [ConfigService],
      useFactory: (config: AppConfig) => ({
        transport: new SmtpTransport({
          url: config.get('SMTP_URL', { infer: true }),
          pool: true,
        }),
        templates: new FileTemplateEngine({
          dir: MAIL_TEMPLATES_DIR,
          layout: 'layout',
          // Template edits show up without a restart in development.
          cache: config.get('NODE_ENV', { infer: true }) !== Environment.Development,
        }),
        from: config.get('MAIL_FROM', { infer: true }),
        // The mail queue retries failed jobs; retrying inside a job as well would multiply attempts.
        retry: false,
      }),
    }),
    BullModule.registerQueue({ name: MAIL_QUEUE, defaultJobOptions: MAIL_JOB_OPTIONS }),
  ],
  providers: [MailQueue, MailProcessor],
  exports: [MailQueue],
})
export class EmailModule {}
