import { createHash } from 'node:crypto';

import { getQueueToken } from '@nestjs/bullmq';
import { INestApplication } from '@nestjs/common';
import { InMemoryMailTransport, MailTransport, type SentMail } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';

import { Queue } from 'bullmq';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';

import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { MAIL_QUEUE } from './../src/email/email.constants.js';

const REGISTER = '/api/v1/auth/register';

// PostgreSQL and Redis come from Testcontainers; SMTP is an in-memory mailbox.
describe('Registration (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let mailbox: InMemoryMailTransport;

  const register = (body: Record<string, unknown>) =>
    request(app.getHttpServer()).post(REGISTER).send(body);

  const valid = (overrides: Record<string, unknown> = {}) => ({
    email: 'player@example.com',
    nickname: 'Player_1',
    dataConsent: true,
    ...overrides,
  });

  const userByEmail = async (email: string) => {
    const [user] = await dataSource.query(`SELECT * FROM "users" WHERE "email" = $1`, [email]);
    return user as Record<string, unknown> | undefined;
  };

  const tokensOf = async (userId: unknown) =>
    (await dataSource.query(
      `SELECT * FROM "email_tokens" WHERE "userId" = $1 ORDER BY "createdAt"`,
      [userId],
    )) as Record<string, unknown>[];

  const activationMail = (to: string): Promise<SentMail> =>
    vi.waitFor(() => mailbox.assertSent({ to }));

  const tokenFrom = (mail: SentMail): string => {
    const token = mail.link('/activate').searchParams.get('token');
    if (!token) throw new Error('No token in the activation link');
    return token;
  };

  const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

  beforeAll(async () => {
    mailbox = new InMemoryMailTransport();
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get<DataSource>(getDataSourceToken());
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE "users" CASCADE');
    mailbox.clear();
  });

  afterAll(async () => {
    await app.get<Queue>(getQueueToken(MAIL_QUEUE)).obliterate({ force: true });
    await app.close();
  });

  it('creates an account without a password and emails a 24-hour activation link', async () => {
    const response = await register(valid({ email: ' Player@Example.com ' }));

    expect(response.status).toBe(202);
    expect(response.body).toEqual({});

    const user = await userByEmail('player@example.com');
    expect(user).toMatchObject({
      nickname: 'Player_1',
      nicknameNorm: 'player_1',
      passwordHash: null,
      activatedAt: null,
      role: 'player',
      uiLocale: 'en',
    });
    expect(user?.dataConsentAt).toBeInstanceOf(Date);

    const mail = await activationMail('player@example.com');
    expect(mail.subject).toBe('Activate your Alias Online account');
    const link = mail.link('/activate');
    expect(link.origin).toBe('http://localhost:5173');

    const [token] = await tokensOf(user?.id);
    expect(token).toMatchObject({ purpose: 'activation', usedAt: null });
    // Only the hash is stored.
    expect(token.tokenHash).toBe(sha256(tokenFrom(mail)));
    const ttlHours = ((token.expiresAt as Date).getTime() - Date.now()) / 3_600_000;
    expect(ttlHours).toBeGreaterThan(23.9);
    expect(ttlHours).toBeLessThanOrEqual(24);
  });

  it('writes the email in the interface language', async () => {
    await register(valid({ uiLocale: 'ru' })).expect(202);

    const mail = await activationMail('player@example.com');
    expect(mail.subject).toBe('Активируйте аккаунт Alias Online');
    expect(mail.text).toContain('Активировать аккаунт');
    await expect(userByEmail('player@example.com')).resolves.toMatchObject({ uiLocale: 'ru' });
  });

  it('refuses an email that belongs to an activated account', async () => {
    await register(valid()).expect(202);
    await dataSource.query(`UPDATE "users" SET "activatedAt" = now(), "passwordHash" = 'x'`);

    const response = await register(valid({ email: 'PLAYER@example.com', nickname: 'Other' }));

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      statusCode: 409,
      code: 'EMAIL_TAKEN',
      message: 'Email is already registered',
    });
  });

  it('refuses a nickname taken by another account, regardless of case', async () => {
    await register(valid()).expect(202);

    const response = await register(valid({ email: 'other@example.com', nickname: 'PLAYER_1' }));

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: 'NICKNAME_TAKEN' });
    await expect(userByEmail('other@example.com')).resolves.toBeUndefined();
  });

  it('sends a new link to an account that is not activated, and the old link stops working', async () => {
    await register(valid()).expect(202);
    const first = tokenFrom(await activationMail('player@example.com'));
    mailbox.clear();

    await register(valid({ nickname: 'NewName', uiLocale: 'uk' })).expect(202);

    const mail = await activationMail('player@example.com');
    expect(mail.subject).toBe('Активуйте акаунт Alias Online');
    const second = tokenFrom(mail);
    expect(second).not.toBe(first);

    const user = await userByEmail('player@example.com');
    expect(user).toMatchObject({ nickname: 'NewName', nicknameNorm: 'newname', uiLocale: 'uk' });
    const tokens = await tokensOf(user?.id);
    expect(tokens.map((token) => token.tokenHash)).toEqual([sha256(second)]);
  });

  it('keeps the account unchanged when the new nickname is taken', async () => {
    await register(valid()).expect(202);
    await register(valid({ email: 'other@example.com', nickname: 'Taken' })).expect(202);

    const response = await register(valid({ nickname: 'taken' }));

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({ code: 'NICKNAME_TAKEN' });
    await expect(userByEmail('player@example.com')).resolves.toMatchObject({
      nickname: 'Player_1',
    });
  });

  it('creates one account when the same email registers twice at once', async () => {
    const responses = await Promise.all([
      register(valid({ nickname: 'First' })),
      register(valid({ nickname: 'Second' })),
    ]);

    // Both may succeed (the second one updates the first account), or the
    // second one may lose the race on the unique email index.
    for (const response of responses) {
      expect([202, 409]).toContain(response.status);
    }
    const [{ count }] = await dataSource.query(`SELECT count(*)::int AS "count" FROM "users"`);
    expect(count).toBe(1);
  });

  it.each([
    [
      'without data consent',
      { dataConsent: false },
      { field: 'dataConsent', code: 'DATA_CONSENT_REQUIRED' },
    ],
    ['with an invalid email', { email: 'nope' }, { field: 'email', code: 'INVALID_EMAIL' }],
    [
      'with a short nickname',
      { nickname: 'ab' },
      { field: 'nickname', code: 'MIN_STRING_LENGTH_3' },
    ],
    ['with an unknown language', { uiLocale: 'de' }, { field: 'uiLocale', code: 'INVALID_LOCALE' }],
    ['with an extra field', { role: 'admin' }, { field: 'role', code: 'PROPERTY_NOT_ALLOWED' }],
  ])('answers 400 %s', async (_case, overrides, item) => {
    const response = await register(valid(overrides));

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'VALIDATION_FAILED' });
    expect(response.body.details).toContainEqual(item);
    await expect(userByEmail('player@example.com')).resolves.toBeUndefined();
  });
});
