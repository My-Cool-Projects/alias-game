import { Injectable } from '@nestjs/common';
import type { Mailable, MailRenderContext } from '@nestjs/mail';

import { DEFAULT_LOCALE, type Locale } from '../../common/index.js';
import { QueuedMail } from '../../email/email.registry.js';
import type { PasswordResetMailData } from '../auth.types.js';

const SUBJECTS: Record<Locale, string> = {
  en: 'Reset your Alias Online password',
  ru: 'Сброс пароля Alias Online',
  uk: 'Скидання пароля Alias Online',
};

/** Sent on "forgot password": the link to the page where the user sets a new password. */
@QueuedMail('password-reset')
@Injectable()
export class PasswordResetMail implements Mailable<PasswordResetMailData> {
  render(data: PasswordResetMailData, { locale }: MailRenderContext) {
    return {
      subject: SUBJECTS[(locale as Locale | undefined) ?? DEFAULT_LOCALE] ?? SUBJECTS.en,
      template: 'password-reset',
      context: data,
    };
  }
}
