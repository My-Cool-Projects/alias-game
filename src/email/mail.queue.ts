import { InjectQueue } from '@nestjs/bullmq';
import { Injectable } from '@nestjs/common';

import { Queue } from 'bullmq';

import { DEFAULT_LOCALE, type Locale } from '../common/index.js';
import { MAIL_QUEUE, type MailJobData } from './email.constants.js';
import { mailNameOf, type MailClass, type MailDataOf } from './email.registry.js';

export interface EnqueueMailOptions<TData> {
  to: string;
  /** The recipient's interface language. Default: English. */
  locale?: Locale;
  data: TData;
  /**
   * Identifies the mail, e.g. `activation-<tokenId>` (BullMQ refuses ":" in ids): a job with the same id is not
   * added twice, and the SMTP Message-ID is derived from it.
   */
  jobId?: string;
}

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
