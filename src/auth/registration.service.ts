import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { DataSource } from 'typeorm';

import { DEFAULT_LOCALE, uniqueViolationConstraint, type Locale } from '../common/index.js';
import { EnvironmentVariables } from '../config/env.validation.js';
import { MailQueue } from '../email/mail.queue.js';
import { UsersRepository } from '../users/users.repository.js';
import { emailTaken, nicknameTaken } from './auth.errors.js';
import { EmailTokensRepository, type IssuedEmailToken } from './email-tokens.repository.js';
import { ActivationMail } from './mails/activation.mail.js';

/** How long an activation link works. */
export const ACTIVATION_TTL_HOURS = 24;
const ACTIVATION_TTL_MS = ACTIVATION_TTL_HOURS * 60 * 60 * 1000;

/** Frontend page that activates an account: FRONTEND_URL/activate?token=... */
export const ACTIVATION_PATH = '/activate';

export interface Registration {
  email: string;
  nickname: string;
  uiLocale?: Locale;
}

interface RegisteredUser {
  email: string;
  nickname: string;
  uiLocale: Locale;
  token: IssuedEmailToken;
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
    private readonly emailTokens: EmailTokensRepository,
    private readonly mailQueue: MailQueue,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async register(registration: Registration): Promise<void> {
    const registered = await this.saveRegistration(registration);

    // Queued after the commit: never wait for Redis inside a transaction. If this
    // fails, registering again sends a new link.
    await this.mailQueue.enqueue(ActivationMail, {
      to: registered.email,
      locale: registered.uiLocale,
      data: {
        link: this.activationLink(registered.token.token),
        nickname: registered.nickname,
        validHours: ACTIVATION_TTL_HOURS,
      },
      jobId: `activation-${registered.token.id}`,
    });
  }

  private async saveRegistration(registration: Registration): Promise<RegisteredUser> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        const now = new Date();
        const existing = await this.users.findByEmailForUpdate(manager, registration.email);

        if (existing && existing.activatedAt) {
          throw emailTaken();
        }

        let user: Pick<RegisteredUser, 'email' | 'nickname' | 'uiLocale'> & { id: string };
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

        const token = await this.emailTokens.issue(
          manager,
          user.id,
          'activation',
          ACTIVATION_TTL_MS,
        );
        return { email: user.email, nickname: user.nickname, uiLocale: user.uiLocale, token };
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

  private activationLink(token: string): string {
    const url = new URL(ACTIVATION_PATH, this.config.get('FRONTEND_URL', { infer: true }));
    url.searchParams.set('token', token);
    return url.toString();
  }
}
