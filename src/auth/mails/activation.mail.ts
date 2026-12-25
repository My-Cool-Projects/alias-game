import { Injectable } from '@nestjs/common';
import type { Mailable, MailRenderContext } from '@nestjs/mail';

import { DEFAULT_LOCALE, type Locale } from '../../common/index.js';
import { QueuedMail } from '../../email/email.registry.js';
import type { ActivationMailData } from '../auth.types.js';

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
