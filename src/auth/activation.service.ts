import { PasswordHasher } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';

import { DataSource } from 'typeorm';

import { UsersRepository } from '../users/users.repository.js';
import { ActivationLinksService } from './activation-links.service.js';
import { accountNotFound, alreadyActivated, tokenExpired, tokenInvalid } from './auth.errors.js';
import type { EmailToken } from './email-token.entity.js';
import { EmailTokensRepository } from './email-tokens.repository.js';

/**
 * Account activation: the user opens the link from the email, sets a password,
 * and can sign in from then on. Activation does not sign the user in.
 */
@Injectable()
export class ActivationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly users: UsersRepository,
    private readonly emailTokens: EmailTokensRepository,
    private readonly activationLinks: ActivationLinksService,
    private readonly passwords: PasswordHasher,
  ) {}

  async activate(token: string, password: string): Promise<void> {
    // Fails fast on a bad link before the costly hash, which runs outside the
    // transaction so no row stays locked meanwhile.
    const found = await this.emailTokens.findByToken(this.dataSource.manager, token, 'activation');
    assertUsable(found, new Date());
    const passwordHash = await this.passwords.hash(password);

    await this.dataSource.transaction(async (manager) => {
      // User first, then the token: the order registration locks them in.
      const user = await this.users.findByIdForUpdate(manager, found.userId);
      const locked = await this.emailTokens.findByToken(manager, token, 'activation', {
        lock: true,
      });
      const now = new Date();
      assertUsable(locked, now);
      if (!user || user.activatedAt) {
        throw tokenInvalid();
      }

      await this.users.activate(manager, user.id, passwordHash, now);
      await this.emailTokens.markUsed(manager, locked.id, now);
    });
  }

  /** Sends a new activation link; the previous one stops working. */
  async resend(email: string): Promise<void> {
    const { recipient, token } = await this.dataSource.transaction(async (manager) => {
      const user = await this.users.findByEmailForUpdate(manager, email);
      if (!user) {
        throw accountNotFound();
      }
      if (user.activatedAt) {
        throw alreadyActivated();
      }
      return {
        recipient: { email: user.email, nickname: user.nickname, uiLocale: user.uiLocale },
        token: await this.activationLinks.issue(manager, user.id),
      };
    });
    await this.activationLinks.send(recipient, token);
  }
}

/** A link works once, until it expires. */
function assertUsable(token: EmailToken | null, now: Date): asserts token is EmailToken {
  if (!token || token.usedAt) {
    throw tokenInvalid();
  }
  if (token.expiresAt <= now) {
    throw tokenExpired();
  }
}
