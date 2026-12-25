import { Injectable } from '@nestjs/common';
import type { Mailable } from '@nestjs/mail';

import { findMailClass, mailNameOf, QueuedMail } from './email.registry.js';

@QueuedMail('registry-spec')
@Injectable()
class RegisteredMail implements Mailable<{ value: string }> {
  render({ value }: { value: string }) {
    return { subject: value, html: value };
  }
}

@Injectable()
class UnregisteredMail implements Mailable {
  render() {
    return { subject: 'x', html: 'x' };
  }
}

describe('mail registry', () => {
  it('finds a registered mail class by its name, and the name by the class', () => {
    expect(findMailClass('registry-spec')).toBe(RegisteredMail);
    expect(mailNameOf(RegisteredMail)).toBe('registry-spec');
  });

  it('knows nothing of names that were never registered', () => {
    expect(findMailClass('missing')).toBeUndefined();
  });

  it('refuses an unregistered class', () => {
    expect(() => mailNameOf(UnregisteredMail)).toThrow(/not registered/);
  });

  it('refuses a second class under a name that is taken', () => {
    expect(() => QueuedMail('registry-spec')(UnregisteredMail)).toThrow(
      /already used by RegisteredMail/,
    );
  });
});
