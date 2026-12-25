import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';

import { EntityManager, Repository } from 'typeorm';

import { normalizeEmail, normalizeNickname, type Locale } from '../common/index.js';
import { User } from './user.entity.js';

/** A user created at registration: no password until activation. */
export interface NewUser {
  email: string;
  nickname: string;
  uiLocale: Locale;
  dataConsentAt: Date;
}

/** What a repeated registration of a not yet activated account changes. */
export interface RegistrationChanges {
  nickname: string;
  uiLocale: Locale;
  dataConsentAt: Date;
}

/**
 * Queries on the users table. Other modules use this instead of the TypeORM
 * repository. Methods that take an EntityManager run in the caller's transaction.
 * Email and nicknameNorm are normalized here, so callers cannot forget it.
 */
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

  /** Like findByEmail, and locks the row until the transaction ends. */
  async findByEmailForUpdate(manager: EntityManager, email: string): Promise<User | null> {
    return await manager.getRepository(User).findOne({
      where: { email: normalizeEmail(email) },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** Inserts the user; a taken email or nickname fails with a unique violation. */
  async insert(manager: EntityManager, user: NewUser): Promise<User> {
    const users = manager.getRepository(User);
    return await users.save(
      users.create({
        email: normalizeEmail(user.email),
        nickname: user.nickname,
        nicknameNorm: normalizeNickname(user.nickname),
        uiLocale: user.uiLocale,
        dataConsentAt: user.dataConsentAt,
      }),
    );
  }

  /** A taken nickname fails with a unique violation. */
  async updateRegistration(
    manager: EntityManager,
    id: string,
    changes: RegistrationChanges,
  ): Promise<void> {
    await manager.getRepository(User).update(
      { id },
      {
        nickname: changes.nickname,
        nicknameNorm: normalizeNickname(changes.nickname),
        uiLocale: changes.uiLocale,
        dataConsentAt: changes.dataConsentAt,
      },
    );
  }

  /** Locks the row until the transaction ends. */
  async findByIdForUpdate(manager: EntityManager, id: string): Promise<User | null> {
    return await manager.getRepository(User).findOne({
      where: { id },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** Sets the first password: the account can sign in from now on. */
  async activate(
    manager: EntityManager,
    id: string,
    passwordHash: string,
    activatedAt: Date,
  ): Promise<void> {
    await manager.getRepository(User).update({ id }, { passwordHash, activatedAt });
  }
}
