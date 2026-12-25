import { Injectable } from '@nestjs/common';
import type { Mailable, MailRenderContext } from '@nestjs/mail';

import { DEFAULT_LOCALE, type Locale } from '../../common/index.js';
import { QueuedMail } from '../../email/email.registry.js';

export interface ActivationMailData {
  /** Frontend page that activates the account; carries the one-time token. */
  link: string;
  nickname: string;
  /** How long the link works, in hours. */
  validHours: number;
}

const SUBJECTS: Record<Locale, string> = {
  en: 'Activate your Alias Online account',
  ru: 'Активируйте аккаунт Alias Online',
  uk: 'Активуйте акаунт Alias Online',
};

/** Sent at registration: the link to the page where the user sets a password. */
@QueuedMail('activation')
@Injectable()
export class ActivationMail implements Mailable<ActivationMailData> {
  render(data: ActivationMailData, { locale }: MailRenderContext) {
    return {
      subject: SUBJECTS[(locale as Locale | undefined) ?? DEFAULT_LOCALE] ?? SUBJECTS.en,
      template: 'activation',
      context: data,
    };
  }
}
