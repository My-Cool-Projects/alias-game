import type { User } from '../users/user.entity.js';

/** Whether the account may hold a session: activated and not blocked. */
export function canSignIn(user: User): boolean {
  return user.activatedAt !== null && user.blockedAt === null;
}
