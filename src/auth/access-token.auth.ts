import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';

import type { User } from '../users/user.entity.js';
import { UsersRepository } from '../users/users.repository.js';
import { canSignIn } from './account-status.js';
import { ActiveSessionService } from './active-session.service.js';

/**
 * `Authorization: Bearer <access token>`: verifies the tokens TokenService
 * signs (AuthenticationModule's `accessToken` options), checks that their
 * session is the account's active one, then loads the user.
 *
 * Both are read on every request, never taken from the token's claims:
 * - a session replaced by a new sign-in (401 SESSION_REPLACED) or signed
 *   out (401 SESSION_ENDED) is refused at once, not when its token expires;
 * - so is a blocked or deleted account (401), and a role change applies to
 *   the next request.
 */
@Injectable()
export class AccessTokenAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    private readonly sessions: ActiveSessionService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected async validate({ sub, sid }: JwtClaims): Promise<User | null> {
    if (!sub) {
      return null;
    }
    await this.sessions.assertCurrent(sub, sid);
    const user = await this.users.findById(sub);
    return user && canSignIn(user) ? user : null;
  }
}
