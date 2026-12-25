import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { User } from './user.entity.js';

/** Queries on the users table. Other modules use this instead of the TypeORM repository. */
@Injectable()
export class UsersRepository {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  findById(id: string): Promise<User | null> {
    return this.users.findOneBy({ id });
  }

  /** Emails are stored lower-cased, so the lookup ignores case and surrounding spaces. */
  findByEmail(email: string): Promise<User | null> {
    return this.users.findOneBy({ email: normalizeEmail(email) });
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Value of users.nicknameNorm for a nickname. */
export function normalizeNickname(nickname: string): string {
  return nickname.toLowerCase();
}
