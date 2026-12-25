import { Injectable } from '@nestjs/common';

import { DataSource } from 'typeorm';

import { DEFAULT_LOCALE, uniqueViolationConstraint, type Locale } from '../common/index.js';
import { UsersRepository } from '../users/users.repository.js';
import { ActivationLinksService, type ActivationRecipient } from './activation-links.service.js';
import { emailTaken, nicknameTaken } from './auth.errors.js';
import type { IssuedEmailToken } from './email-tokens.repository.js';

export interface Registration {
  email: string;
  nickname: string;
  uiLocale?: Locale;
}

/**
 * Registration: creates an account without a password and emails an activation
 * link. Registering again with the email of an account that is not activated yet
 * sends a new link (the old one stops working) and takes the new nickname.
 */
@Injectable()
export class RegistrationService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly users: UsersRepository,
    private readonly activationLinks: ActivationLinksService,
  ) {}

  async register(registration: Registration): Promise<void> {
    const { recipient, token } = await this.saveRegistration(registration);
    // After the commit. If queueing fails, registering again sends a new link.
    await this.activationLinks.send(recipient, token);
  }

  private async saveRegistration(
    registration: Registration,
  ): Promise<{ recipient: ActivationRecipient; token: IssuedEmailToken }> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const now = new Date();
        const existing = await this.users.findByEmailForUpdate(manager, registration.email);

        if (existing && existing.activatedAt) {
          throw emailTaken();
        }

        let user: ActivationRecipient & { id: string };
        if (existing) {
          const uiLocale = registration.uiLocale ?? existing.uiLocale;
          await this.users.updateRegistration(manager, existing.id, {
            nickname: registration.nickname,
            uiLocale,
            dataConsentAt: now,
          });
          user = {
            id: existing.id,
            email: existing.email,
            nickname: registration.nickname,
            uiLocale,
          };
        } else {
          user = await this.users.insert(manager, {
            email: registration.email,
            nickname: registration.nickname,
            uiLocale: registration.uiLocale ?? DEFAULT_LOCALE,
            dataConsentAt: now,
          });
        }

        const token = await this.activationLinks.issue(manager, user.id);
        return {
          recipient: { email: user.email, nickname: user.nickname, uiLocale: user.uiLocale },
          token,
        };
      });
    } catch (error) {
      // Checked by the unique indexes, not before inserting: two concurrent
      // registrations would both pass a check.
      switch (uniqueViolationConstraint(error)) {
        case 'usersEmailUq':
          throw emailTaken();
        case 'usersNicknameNormUq':
          throw nicknameTaken();
        default:
          throw error;
      }
    }
  }
}
