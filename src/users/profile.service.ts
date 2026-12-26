import { Injectable, NotFoundException } from '@nestjs/common';

import {
  uniqueViolationConstraint,
  ValidationErrorCode,
  validationFailed,
} from '../common/index.js';
import type { User } from './user.entity.js';
import { nicknameTaken } from './user.errors.js';
import type { ProfileChanges } from './user.types.js';
import { UsersRepository } from './users.repository.js';

/** The signed-in user's own account: nickname and interface language. */
@Injectable()
export class ProfileService {
  constructor(private readonly users: UsersRepository) {}

  /** Applies the changes and returns the account as stored afterwards. */
  async update(userId: string, changes: ProfileChanges): Promise<User> {
    if (changes.nickname === undefined && changes.uiLocale === undefined) {
      throw validationFailed([{ field: '', code: ValidationErrorCode.NOTHING_TO_UPDATE }]);
    }

    try {
      await this.users.updateProfile(userId, changes);
    } catch (error) {
      // Checked by the unique index, not before updating: two concurrent
      // requests for the same nickname would both pass a check.
      if (uniqueViolationConstraint(error) === 'usersNicknameNormUq') {
        throw nicknameTaken();
      }
      throw error;
    }

    // Read back: the guard's User was loaded before the change.
    const user = await this.users.findById(userId);
    if (!user) {
      // Deleted during the request.
      throw new NotFoundException('The account no longer exists');
    }
    return user;
  }
}
