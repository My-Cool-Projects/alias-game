import type { Type } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';

import type { Locale } from '../common/index.js';

/** A mail class: `@Injectable()`, implements `Mailable<TData>`. */
export type MailClass<TData = any> = Type<Mailable<TData>>;

/** The data a mail class renders: the first parameter of its render(). */
export type MailDataOf<M extends MailClass> = Parameters<InstanceType<M>['render']>[0];

/** What a mail job stores: everything the worker needs to render and send the mail. */
export interface MailJobData<TData = unknown> {
  to: string;
  locale: Locale;
  /** The mail class's data. Must survive JSON: dates arrive as strings. */
  data: TData;
}

/** Options of MailQueue.enqueue(). */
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
