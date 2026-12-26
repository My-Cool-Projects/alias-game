import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';

import { DataSource } from 'typeorm';

import { UsersRepository } from '../users/users.repository.js';
import { ActivationLinksService } from './activation-links.service.js';
import { ActiveSessionService } from './active-session.service.js';
import { accountBlocked, accountNotFound, tokenInvalid } from './auth.errors.js';
import type { EmailLinkToSend } from './auth.types.js';
import { assertUsable } from './email-token.rules.js';
import { EmailTokensRepository } from './email-tokens.repository.js';
import { PasswordResetLinksService } from './password-reset-links.service.js';

/**
 * "Forgot password": the user gets a link (1 hour, single use) to a page
 * where they set a new password. Setting it signs the account out
 * everywhere and does not sign the user in: they sign in with the new one.
 */
@Injectable()
export class PasswordResetService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly users: UsersRepository,
    private readonly emailTokens: EmailTokensRepository,
    private readonly resetLinks: PasswordResetLinksService,
    private readonly activationLinks: ActivationLinksService,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly sessions: ActiveSessionService,
  ) {}

  /**
   * Emails a reset link; the previous one stops working. An account that is
   * not activated yet has no password to reset: it gets a new activation
   * link instead. A blocked account gets nothing (403 ACCOUNT_BLOCKED).
   */
  async requestReset(email: string): Promise<void> {
    const request = await this.dataSource.transaction(async (manager): Promise<EmailLinkToSend> => {
      const user = await this.users.findByEmailForUpdate(manager, email);
      if (!user) {
        throw accountNotFound();
      }
      if (user.blockedAt) {
        throw accountBlocked();
      }
      const recipient = { email: user.email, nickname: user.nickname, uiLocale: user.uiLocale };
      if (!user.activatedAt) {
        return {
          purpose: 'activation',
          recipient,
          token: await this.activationLinks.issue(manager, user.id),
        };
      }
      return {
        purpose: 'passwordReset',
        recipient,
        token: await this.resetLinks.issue(manager, user.id),
      };
    });

    // After the commit. If queueing fails, asking again sends a new link.
    if (request.purpose === 'activation') {
      await this.activationLinks.send(request.recipient, request.token);
    } else {
      await this.resetLinks.send(request.recipient, request.token);
    }
  }

  /** Sets the new password from the link, then ends the account's session. */
  async resetPassword(token: string, password: string): Promise<void> {
    // Fails fast on a bad link before the costly hash, which runs outside the
    // transaction so no row stays locked meanwhile.
    const found = await this.emailTokens.findByToken(
      this.dataSource.manager,
      token,
      'passwordReset',
    );
    assertUsable(found, new Date());
    const passwordHash = await this.passwords.hash(password);

    const userId = await this.dataSource.transaction(async (manager) => {
      // User first, then the token: the order registration and activation lock them in.
      const user = await this.users.findByIdForUpdate(manager, found.userId);
      const locked = await this.emailTokens.findByToken(manager, token, 'passwordReset', {
        lock: true,
      });
      assertUsable(locked, new Date());
      if (!user || !user.activatedAt) {
        throw tokenInvalid();
      }
      if (user.blockedAt) {
        throw accountBlocked();
      }

      await this.users.setPassword(manager, user.id, passwordHash);
      await this.emailTokens.markUsed(manager, locked.id, new Date());
      return user.id;
    });

    // After the commit (no Redis inside a transaction). Whoever held the
    // session, perhaps the one who stole the old password, is signed out:
    // its access tokens get 401 SESSION_ENDED, its refresh tokens are revoked.
    await this.sessions.endAll(userId);
    await this.tokens.revokeAll(userId);
  }
}
