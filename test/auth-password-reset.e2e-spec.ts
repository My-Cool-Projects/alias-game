import { PasswordHasher } from '@nestjs/authentication';
import { getQueueToken } from '@nestjs/bullmq';
import { INestApplication } from '@nestjs/common';
import { InMemoryMailTransport, MailTransport } from '@nestjs/mail';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';

import { Queue } from 'bullmq';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';

import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { MAIL_QUEUE } from './../src/email/email.constants.js';

const EMAIL = 'player@example.com';
const OLD_PASSWORD = 'correct horse battery';
const NEW_PASSWORD = 'new staple battery';

// PostgreSQL and Redis come from Testcontainers; SMTP is an in-memory mailbox.
describe('Password reset (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let mailbox: InMemoryMailTransport;
  // Cheap parameters: the default cost (~0.3 s a hash) would slow the suite down.
  const hasher = new PasswordHasher({ logN: 10 });

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(`/api/v1/auth/${path}`).send(body);

  const forgot = (email = EMAIL) => post('password/forgot', { email });

  const reset = (token: string, password = NEW_PASSWORD, overrides: object = {}) =>
    post('password/reset', { token, password, passwordConfirmation: password, ...overrides });

  const login = (password: string) => post('login', { email: EMAIL, password });

  /** An activated account, unless overridden. */
  const insertUser = async (
    overrides: { activated?: boolean; blocked?: boolean; uiLocale?: string } = {},
  ): Promise<string> => {
    const activated = overrides.activated ?? true;
    const [{ id }] = (await dataSource.query(
      `INSERT INTO "users"
         ("email", "nickname", "nicknameNorm", "dataConsentAt", "passwordHash", "activatedAt",
          "blockedAt", "uiLocale")
       VALUES ($1, 'Player_1', 'player_1', now(), $2, $3, $4, $5)
       RETURNING "id"`,
      [
        EMAIL,
        activated ? await hasher.hash(OLD_PASSWORD) : null,
        activated ? new Date() : null,
        overrides.blocked ? new Date() : null,
        overrides.uiLocale ?? 'en',
      ],
    )) as [{ id: string }];
    return id;
  };

  /** The token of the latest email to EMAIL whose link opens `path`. */
  const tokenFrom = async (path: string): Promise<string> => {
    const mail = await vi.waitFor(() => mailbox.assertSent({ to: EMAIL }));
    const token = mail.link(path).searchParams.get('token');
    if (!token) throw new Error(`No token in the ${path} link`);
    return token;
  };

  const requestResetToken = async (): Promise<string> => {
    mailbox.clear();
    await forgot().expect(202);
    return await tokenFrom('/reset');
  };

  beforeAll(async () => {
    mailbox = new InMemoryMailTransport();
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(MailTransport)
      .useValue(mailbox)
      .overrideProvider(PasswordHasher)
      .useValue(hasher)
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

  describe('POST /api/v1/auth/password/forgot', () => {
    it('emails a reset link valid for 1 hour', async () => {
      const userId = await insertUser();

      await forgot(' Player@Example.com ').expect(202);

      const mail = await vi.waitFor(() => mailbox.assertSent({ to: EMAIL }));
      expect(mail.subject).toBe('Reset your Alias Online password');
      expect(mail.text).toContain('60 minutes');
      expect(mail.link('/reset').origin).toBe('http://localhost:5173');
      // In minutes: expiresAt comes from the app's clock, createdAt from the database's.
      const [row] = (await dataSource.query(
        `SELECT round(extract(epoch FROM "expiresAt" - "createdAt") / 60)::int AS "minutes"
           FROM "email_tokens" WHERE "userId" = $1 AND "purpose" = 'passwordReset'`,
        [userId],
      )) as [{ minutes: number }];
      expect(row.minutes).toBe(60);
    });

    it("writes in the account's language", async () => {
      await insertUser({ uiLocale: 'uk' });

      await forgot().expect(202);

      const mail = await vi.waitFor(() => mailbox.assertSent({ to: EMAIL }));
      expect(mail.subject).toBe('Скидання пароля Alias Online');
    });

    it('sends the activation link to an account that is not activated', async () => {
      await insertUser({ activated: false });

      await forgot().expect(202);

      const mail = await vi.waitFor(() => mailbox.assertSent({ to: EMAIL }));
      expect(mail.subject).toBe('Activate your Alias Online account');
      expect(mail.link('/activate').searchParams.get('token')).toEqual(expect.any(String));
    });

    it('answers 404 ACCOUNT_NOT_FOUND for an unknown email', async () => {
      const { body } = await forgot('nobody@example.com').expect(404);

      expect(body).toMatchObject({ code: 'ACCOUNT_NOT_FOUND' });
    });

    it('answers 403 ACCOUNT_BLOCKED and sends nothing to a blocked account', async () => {
      await insertUser({ blocked: true });

      const { body } = await forgot().expect(403);

      expect(body).toMatchObject({ code: 'ACCOUNT_BLOCKED' });
      const [{ count }] = (await dataSource.query(
        `SELECT count(*)::int AS "count" FROM "email_tokens"`,
      )) as [{ count: number }];
      expect(count).toBe(0);
    });
  });

  describe('POST /api/v1/auth/password/reset', () => {
    it('sets the new password: the old one stops working', async () => {
      await insertUser();
      const token = await requestResetToken();

      await reset(token).expect(204);

      await login(NEW_PASSWORD).expect(200);
      const { body } = await login(OLD_PASSWORD).expect(401);
      expect(body).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    });

    it('signs the account out everywhere', async () => {
      await insertUser();
      const signedIn = await login(OLD_PASSWORD).expect(200);
      const accessToken = (signedIn.body as { accessToken: string }).accessToken;
      const [cookie] = signedIn.get('Set-Cookie') ?? [];
      const refreshToken = /^refreshToken=([^;]*);/.exec(cookie ?? '')?.[1];

      await reset(await requestResetToken()).expect(204);

      const { body } = await request(app.getHttpServer())
        .get('/api/v1/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);
      expect(body).toMatchObject({ code: 'SESSION_ENDED' });
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', `refreshToken=${refreshToken}`)
        .expect(401);
    });

    it('accepts a link once', async () => {
      await insertUser();
      const token = await requestResetToken();
      await reset(token).expect(204);

      const { body } = await reset(token, 'another password').expect(400);

      expect(body).toMatchObject({ code: 'TOKEN_INVALID' });
    });

    it('accepts only the latest link', async () => {
      await insertUser();
      const first = await requestResetToken();
      const second = await requestResetToken();

      await reset(first).expect(400);
      await reset(second).expect(204);
    });

    it('answers 400 TOKEN_EXPIRED after 1 hour', async () => {
      await insertUser();
      const token = await requestResetToken();
      await dataSource.query(`UPDATE "email_tokens" SET "expiresAt" = now() - interval '1 second'`);

      const { body } = await reset(token).expect(400);

      expect(body).toMatchObject({ code: 'TOKEN_EXPIRED' });
    });

    it('does not take an activation link', async () => {
      await insertUser({ activated: false });
      await forgot().expect(202);
      const activationToken = await tokenFrom('/activate');

      const { body } = await reset(activationToken).expect(400);

      expect(body).toMatchObject({ code: 'TOKEN_INVALID' });
    });

    it('answers 403 ACCOUNT_BLOCKED when the account was blocked after the link was sent', async () => {
      const userId = await insertUser();
      const token = await requestResetToken();
      await dataSource.query(`UPDATE "users" SET "blockedAt" = now() WHERE "id" = $1`, [userId]);

      const { body } = await reset(token).expect(403);

      expect(body).toMatchObject({ code: 'ACCOUNT_BLOCKED' });
    });

    it('checks the new password like activation does', async () => {
      await insertUser();
      const token = await requestResetToken();

      const { body } = await reset(token, 'short', {
        passwordConfirmation: 'different',
      }).expect(400);

      expect(body).toMatchObject({
        code: 'VALIDATION_FAILED',
        details: expect.arrayContaining([
          { field: 'password', code: 'MIN_STRING_LENGTH_8' },
          { field: 'passwordConfirmation', code: 'PASSWORDS_DO_NOT_MATCH' },
        ]),
      });
    });
  });
});
