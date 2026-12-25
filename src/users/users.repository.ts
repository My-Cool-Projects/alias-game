import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { Repository } from 'typeorm';

import { normalizeEmail } from '../common/index.js';
import { User } from './user.entity.js';

/** Queries on the users table. Other modules use this instead of the TypeORM repository. */
@Injectable()
export class UsersRepository {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  async findById(id: string): Promise<User | null> {
    return await this.users.findOneBy({ id });
  }

  /** Emails are stored lower-cased, so the lookup ignores case and surrounding spaces. */
  async findByEmail(email: string): Promise<User | null> {
    return await this.users.findOneBy({ email: normalizeEmail(email) });
  }
}
