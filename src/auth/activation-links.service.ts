import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { EntityManager } from 'typeorm';

import type { AppConfig } from '../config/config.types.js';
import { MailQueue } from '../email/mail.queue.js';
import type { UserMailRecipient } from '../users/user.types.js';
import { ACTIVATION_PATH, ACTIVATION_TTL_HOURS, ACTIVATION_TTL_MS } from './auth.constants.js';
import type { IssuedEmailToken } from './auth.types.js';
import { EmailTokensRepository } from './email-tokens.repository.js';
import { ActivationMail } from './mails/activation.mail.js';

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
    // Explicit token: decorator metadata cannot name a type alias.
    @Inject(ConfigService) private readonly config: AppConfig,
  ) {}

  /** A new activation token; the user's previous unused ones stop working. */
  async issue(manager: EntityManager, userId: string): Promise<IssuedEmailToken> {
    return await this.emailTokens.issue(manager, userId, 'activation', ACTIVATION_TTL_MS);
  }

  /** Queues the activation email with the token's link. */
  async send(recipient: UserMailRecipient, token: IssuedEmailToken): Promise<void> {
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
