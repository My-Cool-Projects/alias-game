import { getQueueToken } from '@nestjs/bullmq';
import { INestApplication, Injectable } from '@nestjs/common';
import {
  InMemoryMailTransport,
  MailError,
  MailTransport,
  type Mailable,
  type MailRenderContext,
} from '@nestjs/mail';
import { Test } from '@nestjs/testing';

import { Queue } from 'bullmq';

import { AppModule } from './../src/app.module.js';
import { MAIL_QUEUE } from './../src/email/email.constants.js';
import { QueuedMail } from './../src/email/email.registry.js';
import { MailQueue } from './../src/email/mail.queue.js';

interface ProbeData {
  code: string;
}

@QueuedMail('e2e-probe')
@Injectable()
class ProbeMail implements Mailable<ProbeData> {
  render({ code }: ProbeData, { locale }: MailRenderContext) {
    return { subject: `Probe ${code}`, html: `<p>${code} ${locale}</p>` };
  }
}

// Redis comes from Testcontainers; SMTP is replaced by an in-memory mailbox.
describe('Email (e2e)', () => {
  let app: INestApplication;
  let mailbox: InMemoryMailTransport;
  let mailQueue: MailQueue;
  let queue: Queue;

  beforeAll(async () => {
    mailbox = new InMemoryMailTransport();
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    mailQueue = app.get(MailQueue);
    queue = app.get<Queue>(getQueueToken(MAIL_QUEUE));
  });

  beforeEach(() => {
    mailbox.clear();
  });

  afterAll(async () => {
    await queue.obliterate({ force: true });
    await app.close();
  });

  it('sends a queued mail from the configured sender, in the given language', async () => {
    await mailQueue.enqueue(ProbeMail, {
      to: 'player@example.com',
      locale: 'uk',
      data: { code: 'A1' },
    });

    const mail = await vi.waitFor(() => mailbox.assertSent({ to: 'player@example.com' }));
    expect(mail.subject).toBe('Probe A1');
    expect(mail.html).toContain('A1 uk');
    expect(mail.from.address).toBe('no-reply@alias.local');
  });

  it('uses English when no language is given', async () => {
    await mailQueue.enqueue(ProbeMail, { to: 'en@example.com', data: { code: 'B2' } });

    const mail = await vi.waitFor(() => mailbox.assertSent({ to: 'en@example.com' }));
    expect(mail.html).toContain('B2 en');
  });

  it('removes a sent job from Redis', async () => {
    await mailQueue.enqueue(ProbeMail, {
      to: 'sent@example.com',
      data: { code: 'C3' },
      jobId: 'e2e-sent',
    });

    await vi.waitFor(() => mailbox.assertSent({ to: 'sent@example.com' }));
    await vi.waitFor(async () => expect(await queue.getJob('e2e-sent')).toBeUndefined());
  });

  it('gives up at once on a permanent failure', async () => {
    mailbox.failNext(new MailError('550 rejected', { permanent: true, code: 550 }));

    await mailQueue.enqueue(ProbeMail, {
      to: 'rejected@example.com',
      data: { code: 'D4' },
      jobId: 'e2e-permanent',
    });

    await vi.waitFor(async () => expect(await queue.getJobState('e2e-permanent')).toBe('failed'));
    const job = await queue.getJob('e2e-permanent');
    expect(job?.attemptsMade).toBe(1);
    expect(job?.failedReason).toBe('MailError (code 550)');
    mailbox.assertNotSent({ to: 'rejected@example.com' });
  });

  it('retries a transient failure and then sends the mail', async () => {
    mailbox.failNext(new MailError('421 busy', { permanent: false, code: 421 }));

    await mailQueue.enqueue(ProbeMail, { to: 'retry@example.com', data: { code: 'E5' } });

    const mail = await vi.waitFor(() => mailbox.assertSent({ to: 'retry@example.com' }), {
      timeout: 10_000,
    });
    expect(mail.subject).toBe('Probe E5');
  });
});
