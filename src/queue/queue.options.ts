import { DefaultJobOptions } from 'bullmq';

/** Prefix of every BullMQ key in Redis, so queue data is easy to tell apart. */
export const QUEUE_PREFIX = 'alias:queue';

const HOUR_SECONDS = 60 * 60;

/**
 * Defaults for every job; a queue or a single job may override them.
 * - BullMQ runs a job once by default: retry with exponential backoff instead.
 *   A retried job can run twice, so processors must be idempotent and jobs
 *   should get a jobId derived from the work (e.g. `round-end-${roundId}`; BullMQ refuses ":" in ids).
 * - Finished jobs stay in Redis forever unless removed: keep a bounded history.
 */
export const DEFAULT_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 1_000 },
  removeOnComplete: { age: 24 * HOUR_SECONDS, count: 1_000 },
  removeOnFail: { age: 7 * 24 * HOUR_SECONDS, count: 5_000 },
};
