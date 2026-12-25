import { AuthenticationRegistry, JwtBearerProvider, type JwtClaims } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';

import type { User } from '../users/user.entity.js';
import { UsersRepository } from '../users/users.repository.js';

/**
 * `Authorization: Bearer <access token>`: verifies the tokens TokenService
 * signs (AuthenticationModule's `accessToken` options), then loads the user.
 *
 * The user is read on every request, never taken from the token's claims:
 * a blocked or deleted account is refused at once (401), not when its
 * access token expires, and a role change applies to the next request.
 */
@Injectable()
export class AccessTokenAuth extends JwtBearerProvider<User> {
  constructor(
    private readonly users: UsersRepository,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  protected async validate({ sub }: JwtClaims): Promise<User | null> {
    if (!sub) {
      return null;
    }
    const user = await this.users.findById(sub);
    return user && canSignIn(user) ? user : null;
  }
}

/** Activated and not blocked. */
function canSignIn(user: User): boolean {
  return user.activatedAt !== null && user.blockedAt === null;
}
