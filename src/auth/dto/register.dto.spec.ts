import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

import { RegisterDto } from './register.dto.js';

const valid = { email: 'player@example.com', nickname: 'Player_1', dataConsent: true };

/** The DTO as the global ValidationPipe sees it, and the properties that failed. */
function check(body: Record<string, unknown>) {
  const dto = plainToInstance(RegisterDto, body);
  const failed = validateSync(dto, { whitelist: true, forbidNonWhitelisted: true }).map(
    (error) => error.property,
  );
  return { dto, failed };
}

describe('RegisterDto', () => {
  it('accepts a valid body', () => {
    expect(check(valid).failed).toEqual([]);
  });

  it('lower-cases and trims the email and trims the nickname', () => {
    const { dto } = check({ ...valid, email: '  Player@Example.COM ', nickname: ' Player_1 ' });

    expect(dto.email).toBe('player@example.com');
    expect(dto.nickname).toBe('Player_1');
  });

  it.each(['Вася-Pro', 'Їжак_2', 'ёжик', 'abc', 'A'.repeat(20)])(
    'accepts the nickname %j',
    (nickname) => {
      expect(check({ ...valid, nickname }).failed).toEqual([]);
    },
  );

  it.each(['ab', 'A'.repeat(21), 'with space', 'emoji😀', 'dot.name', '名字abc', ''])(
    'rejects the nickname %j',
    (nickname) => {
      expect(check({ ...valid, nickname }).failed).toEqual(['nickname']);
    },
  );

  it.each(['not-an-email', '', `${'a'.repeat(250)}@example.com`])(
    'rejects the email %j',
    (email) => {
      expect(check({ ...valid, email }).failed).toEqual(['email']);
    },
  );

  it.each([false, 'true', undefined])('rejects dataConsent %j', (dataConsent) => {
    expect(check({ ...valid, dataConsent }).failed).toEqual(['dataConsent']);
  });

  it.each(['en', 'ru', 'uk'])('accepts the interface language %s', (uiLocale) => {
    expect(check({ ...valid, uiLocale }).failed).toEqual([]);
  });

  it.each(['de', null, ''])('rejects the interface language %j', (uiLocale) => {
    expect(check({ ...valid, uiLocale }).failed).toEqual(['uiLocale']);
  });

  it('rejects fields it does not know, such as role', () => {
    expect(check({ ...valid, role: 'admin' }).failed).toEqual(['role']);
  });
});
