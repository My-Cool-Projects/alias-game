import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Mailer, MailError } from '@nestjs/mail';

import { Job, UnrecoverableError } from 'bullmq';

import { MAIL_QUEUE } from './email.constants.js';
import { findMailClass } from './email.registry.js';
import type { MailClass, MailJobData } from './email.types.js';

/**
 * Renders and sends queued mail. BullMQ retries failed jobs (the mailer's own retries
 * are off); errors that cannot succeed on a retry (unknown mail, invalid message,
 * a 5xx SMTP reply) fail the job at once.
 *
 * Logs name the job and the mail, never the recipient or the data: they hold
 * addresses and one-time links.
 */
@Processor(MAIL_QUEUE)
export class MailProcessor extends WorkerHost {
  private readonly logger = new Logger(MailProcessor.name);

  constructor(private readonly mailer: Mailer) {
    super();
  }

  async process(job: Job<MailJobData>): Promise<void> {
    // The job's data was typed by MailQueue.enqueue() for this very class.
    const mail: MailClass<unknown> | undefined = findMailClass(job.name);
    if (!mail) {
      throw new UnrecoverableError(`Unknown mail "${job.name}"`);
    }

    try {
      await this.mailer.send(mail, {
        to: job.data.to,
        locale: job.data.locale,
        data: job.data.data,
        // A retried job carries the same Message-ID, so receivers can drop the duplicate.
        idempotencyKey: `${MAIL_QUEUE}:${job.id}`,
      });
    } catch (error) {
      if (error instanceof MailError) {
        // MailError messages may contain addresses: keep only the type and the reply code.
        const reason = describeMailError(error);
        throw error.permanent ? new UnrecoverableError(reason) : new Error(reason);
      }
      throw error;
    }
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<MailJobData> | undefined, error: Error): void {
    if (!job) return;
    const final =
      error instanceof UnrecoverableError || job.attemptsMade >= (job.opts.attempts ?? 1);
    const message = `Mail "${job.name}" (job ${job.id}) failed on attempt ${job.attemptsMade}: ${error.name}: ${error.message}`;
    if (final) {
      this.logger.error(`${message}; giving up`);
    } else {
      this.logger.warn(`${message}; will retry`);
    }
  }
}

function describeMailError(error: MailError): string {
  return error.code === undefined ? error.name : `${error.name} (code ${error.code})`;
}
