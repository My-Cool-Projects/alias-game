import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';

import { Queue } from 'bullmq';

import { DEFAULT_LOCALE } from '../common/index.js';
import { MAIL_QUEUE } from './email.constants.js';
import { mailNameOf } from './email.registry.js';
import type { EnqueueMailOptions, MailClass, MailDataOf, MailJobData } from './email.types.js';

/**
 * Sends email in the background: the mail is queued, and MailProcessor renders and
 * sends it, retrying when the SMTP server is unavailable. Callers never wait for SMTP.
 */
@Injectable()
export class MailQueue {
  constructor(@InjectQueue(MAIL_QUEUE) private readonly queue: Queue<MailJobData>) {}

  async enqueue<M extends MailClass>(
    mail: M,
    options: EnqueueMailOptions<MailDataOf<M>>,
  ): Promise<void> {
    await this.queue.add(
      mailNameOf(mail),
      { to: options.to, locale: options.locale ?? DEFAULT_LOCALE, data: options.data },
      { jobId: options.jobId },
    );
  }
}
