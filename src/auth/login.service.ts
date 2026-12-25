import { PasswordHasher, TokenService } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';

import { UsersRepository } from '../users/users.repository.js';
import { accountBlocked, accountNotActivated, invalidCredentials } from './auth.errors.js';
import type { SignedIn } from './auth.types.js';

/**
 * Sign-in with email and password: an access token, and a refresh token
 * that starts a new refresh-token family (the session).
 */
@Injectable()
export class LoginService {
  constructor(
    private readonly users: UsersRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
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

    const { accessToken, expiresIn, refreshToken } = await this.tokens.issue(user.id, {
      method: 'password',
      claims: { amr: ['pwd'] },
    });
    return { accessToken, expiresIn, refreshToken };
  }
}
