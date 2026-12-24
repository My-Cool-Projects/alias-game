import { randomUUID } from 'node:crypto';

import { BullModule, getQueueToken, Processor, WorkerHost } from '@nestjs/bullmq';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { Job, Queue, QueueEvents } from 'bullmq';

import { AppModule } from './../src/app.module.js';
import { QUEUE_PREFIX } from './../src/queue/queue.options.js';

// Needs a running Redis (npm run docker:local:up). A unique queue name keeps runs apart.
const QUEUE_NAME = `e2e-${randomUUID()}`;

interface EchoJob {
  value: string;
  /** Fail this many attempts before succeeding. */
  failTimes?: number;
}

@Processor(QUEUE_NAME)
class EchoProcessor extends WorkerHost {
  process(job: Job<EchoJob>): Promise<string> {
    if (job.attemptsMade < (job.data.failTimes ?? 0)) {
      return Promise.reject(new Error(`attempt ${job.attemptsMade + 1} failed`));
    }
    return Promise.resolve(`echo:${job.data.value}`);
  }
}

describe('Queues (e2e)', () => {
  let app: INestApplication;
  let queue: Queue<EchoJob>;
  let queueEvents: QueueEvents;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({
      imports: [AppModule, BullModule.registerQueue({ name: QUEUE_NAME })],
      providers: [EchoProcessor],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    queue = app.get<Queue<EchoJob>>(getQueueToken(QUEUE_NAME));
    queueEvents = new QueueEvents(QUEUE_NAME, {
      connection: queue.opts.connection,
      prefix: QUEUE_PREFIX,
    });
    await queueEvents.waitUntilReady();
  });

  afterAll(async () => {
    await queueEvents.close();
    await queue.obliterate({ force: true });
    await app.close();
  });

  it('applies the shared prefix and default job options', async () => {
    const job = await queue.add('defaults', { value: 'a' });

    expect(queue.opts.prefix).toBe(QUEUE_PREFIX);
    expect(job.opts).toMatchObject({
      attempts: 3,
      backoff: { type: 'exponential', delay: 1_000 },
    });
    await job.waitUntilFinished(queueEvents, 5_000);
  });

  it('processes a job', async () => {
    const job = await queue.add('echo', { value: 'hello' });

    await expect(job.waitUntilFinished(queueEvents, 5_000)).resolves.toBe('echo:hello');
  });

  it('retries a failed job with backoff', async () => {
    const job = await queue.add('retry', { value: 'again', failTimes: 1 }, { backoff: 10 });

    await expect(job.waitUntilFinished(queueEvents, 5_000)).resolves.toBe('echo:again');
    expect((await queue.getJob(job.id!))?.attemptsMade).toBe(2);
  });

  it('does not queue the same jobId twice', async () => {
    const jobId = `dedupe-${randomUUID()}`;
    const first = await queue.add('echo', { value: 'once' }, { jobId });
    const second = await queue.add('echo', { value: 'twice' }, { jobId });

    expect(second.id).toBe(first.id);
    await expect(first.waitUntilFinished(queueEvents, 5_000)).resolves.toBe('echo:once');
  });
});
