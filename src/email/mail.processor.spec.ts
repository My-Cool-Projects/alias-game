import { Injectable } from '@nestjs/common';
import { Mailer, MailError, type Mailable } from '@nestjs/mail';

import { Job, UnrecoverableError } from 'bullmq';

import type { MailJobData } from './email.constants.js';
import { QueuedMail } from './email.registry.js';
import { MailProcessor } from './mail.processor.js';

@QueuedMail('processor-spec')
@Injectable()
class SpecMail implements Mailable<{ code: string }> {
  render({ code }: { code: string }) {
    return { subject: code, html: code };
  }
}

describe('MailProcessor', () => {
  const send = vi.fn();
  const processor = new MailProcessor({ send } as unknown as Mailer);

  const job = (name: string) =>
    ({
      id: '42',
      name,
      data: { to: 'player@example.com', locale: 'ru', data: { code: 'abc' } },
    }) as Job<MailJobData>;

  beforeEach(() => {
    send.mockReset();
  });

  it('sends the registered mail with the job data and an idempotency key from the job id', async () => {
    send.mockResolvedValue({ messageId: '<1@alias>' });

    await processor.process(job('processor-spec'));

    expect(send).toHaveBeenCalledWith(SpecMail, {
      to: 'player@example.com',
      locale: 'ru',
      data: { code: 'abc' },
      idempotencyKey: 'mail:42',
    });
  });

  it('fails without retries when the mail is unknown', async () => {
    await expect(processor.process(job('missing'))).rejects.toBeInstanceOf(UnrecoverableError);
    expect(send).not.toHaveBeenCalled();
  });

  it('fails without retries on a permanent error, without the address in the reason', async () => {
    send.mockRejectedValue(
      new MailError('550 player@example.com: no such user', { permanent: true, code: 550 }),
    );

    const error = await processor.process(job('processor-spec')).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(UnrecoverableError);
    expect((error as Error).message).toBe('MailError (code 550)');
  });

  it('lets the queue retry a transient error, without the address in the reason', async () => {
    send.mockRejectedValue(
      new MailError('421 try again later for player@example.com', { permanent: false, code: 421 }),
    );

    const error = await processor.process(job('processor-spec')).catch((caught: unknown) => caught);

    expect(error).not.toBeInstanceOf(UnrecoverableError);
    expect((error as Error).message).toBe('MailError (code 421)');
  });

  it('passes other errors through unchanged', async () => {
    const failure = new Error('boom');
    send.mockRejectedValue(failure);

    await expect(processor.process(job('processor-spec'))).rejects.toBe(failure);
  });
});
