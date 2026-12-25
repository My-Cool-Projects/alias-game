import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { EntityManager } from 'typeorm';

import type { Locale } from '../common/index.js';
import { EnvironmentVariables } from '../config/env.validation.js';
import { MailQueue } from '../email/mail.queue.js';
import { EmailTokensRepository, type IssuedEmailToken } from './email-tokens.repository.js';
import { ActivationMail } from './mails/activation.mail.js';

/** How long an activation link works. */
export const ACTIVATION_TTL_HOURS = 24;
const ACTIVATION_TTL_MS = ACTIVATION_TTL_HOURS * 60 * 60 * 1000;

/** Frontend page that activates an account: FRONTEND_URL/activate?token=... */
export const ACTIVATION_PATH = '/activate';

/** Who gets the activation email. */
export interface ActivationRecipient {
  email: string;
  nickname: string;
  uiLocale: Locale;
}

/**
 * Activation links, used by registration, by "send the link again" and by a
 * password reset request for an account that is not activated yet. Issue the
 * token inside the transaction, send it after the commit: never wait for Redis
 * inside a transaction.
 */
@Injectable()
export class ActivationLinksService {
  constructor(
    private readonly emailTokens: EmailTokensRepository,
    private readonly mailQueue: MailQueue,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /** A new activation token; the user's previous unused ones stop working. */
  async issue(manager: EntityManager, userId: string): Promise<IssuedEmailToken> {
    return await this.emailTokens.issue(manager, userId, 'activation', ACTIVATION_TTL_MS);
  }

  /** Queues the activation email with the token's link. */
  async send(recipient: ActivationRecipient, token: IssuedEmailToken): Promise<void> {
    await this.mailQueue.enqueue(ActivationMail, {
      to: recipient.email,
      locale: recipient.uiLocale,
      data: {
        link: this.link(token.token),
        nickname: recipient.nickname,
        validHours: ACTIVATION_TTL_HOURS,
      },
      jobId: `activation-${token.id}`,
    });
  }

  private link(token: string): string {
    const url = new URL(ACTIVATION_PATH, this.config.get('FRONTEND_URL', { infer: true }));
    url.searchParams.set('token', token);
    return url.toString();
  }
}
