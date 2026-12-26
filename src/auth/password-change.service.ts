import { PasswordHasher } from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';

import { DataSource } from 'typeorm';

import type { User } from '../users/user.entity.js';
import { UsersRepository } from '../users/users.repository.js';
import { invalidCurrentPassword } from './auth.errors.js';

/**
 * A signed-in user changes their password, confirming it with the current
 * one. The session stays: with one session per account it is the owner's
 * (a thief signing in would have replaced it). A stolen session is ended by
 * the password reset by email, which signs the account out everywhere.
 */
@Injectable()
export class PasswordChangeService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly users: UsersRepository,
    private readonly passwords: PasswordHasher,
  ) {}

  async change(user: User, currentPassword: string, newPassword: string): Promise<void> {
    // The hash the guard loaded with the user at the start of this request.
    if (!(await this.passwords.verify(currentPassword, user.passwordHash))) {
      throw invalidCurrentPassword();
    }
    const passwordHash = await this.passwords.hash(newPassword);
    await this.users.setPassword(this.dataSource.manager, user.id, passwordHash);
  }
}
