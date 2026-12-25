import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';

import { UsersRepository } from '../users/users.repository.js';
import { ActiveSessionService } from './active-session.service.js';
import { accountBlocked, accountNotActivated, invalidCredentials } from './auth.errors.js';
import type { SignedIn } from './auth.types.js';

/**
 * Sign-in with email and password: an access token, and a refresh token
 * that starts a new refresh-token family (the session). One session per
 * account: signing in ends the previous one, on whatever device it was.
 */
@Injectable()
export class LoginService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
    private readonly sessions: ActiveSessionService,
  ) {}

  async login(email: string, password: string): Promise<SignedIn> {
    const user = await this.users.findByEmail(email);
    // Always one hash check, against a dummy hash when there is no account or
    // no password yet: every answer below takes the same time, so the response
    // time does not tell which emails are registered.
    const valid = await this.passwords.verify(password, user?.passwordHash);

    // Before the password: an account that is not activated has none. Telling
    // that it exists was accepted (registration answers EMAIL_TAKEN anyway),
    // so the user learns to open the activation email.
    if (user && !user.activatedAt) {
      throw accountNotActivated();
    }
    if (!user || !valid) {
      throw invalidCredentials();
    }
    // After the password: only the owner learns that the account is blocked.
    if (user.blockedAt) {
      throw accountBlocked();
    }

    // The new sid alone already refuses the old session's tokens (see
    // ActiveSessionService); revoking its refresh tokens also clears them out.
    await this.tokens.revokeAll(user.id);
    const sid = await this.sessions.start(user.id);
    const { accessToken, expiresIn, refreshToken } = await this.tokens.issue(user.id, {
      method: 'password',
      claims: { amr: ['pwd'], sid },
    });
    return { accessToken, expiresIn, refreshToken };
  }
}
