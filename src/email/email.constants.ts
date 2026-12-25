import type { DefaultJobOptions } from 'bullmq';

import { DEFAULT_JOB_OPTIONS } from '../queue/queue.options.js';

/** The BullMQ queue every email goes through. */
export const MAIL_QUEUE = 'mail';

const HOUR_SECONDS = 60 * 60;

/**
 * Job options of the mail queue. Queue options replace the shared defaults rather
 * than merge with them, so they start from DEFAULT_JOB_OPTIONS (3 attempts with
 * exponential backoff). Mail jobs hold email addresses and links with one-time
 * tokens, so they leave Redis as soon as they are sent, and failed ones after a day.
 */
export const MAIL_JOB_OPTIONS: DefaultJobOptions = {
  ...DEFAULT_JOB_OPTIONS,
  removeOnComplete: true,
  removeOnFail: { age: 24 * HOUR_SECONDS },
};
