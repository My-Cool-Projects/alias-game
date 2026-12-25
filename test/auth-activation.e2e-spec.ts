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
const PASSWORD = 'correct horse battery';

// PostgreSQL and Redis come from Testcontainers; SMTP is an in-memory mailbox.
describe('Account activation (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let mailbox: InMemoryMailTransport;
  // Cheap parameters: the default cost (~0.3 s a hash) would slow the suite down.
  const hasher = new PasswordHasher({ logN: 10 });

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(`/api/v1/auth/${path}`).send(body);

  /** Registers EMAIL and returns the token from the activation email. */
  const registerAndGetToken = async (): Promise<string> => {
    mailbox.clear();
    await post('register', { email: EMAIL, nickname: 'Player_1', dataConsent: true }).expect(202);
    return await latestToken();
  };

  const latestToken = async (): Promise<string> => {
    const mail = await vi.waitFor(() => mailbox.assertSent({ to: EMAIL }));
    const token = mail.link('/activate').searchParams.get('token');
    if (!token) throw new Error('No token in the activation link');
    return token;
  };

  const activate = (token: string, overrides: object = {}) =>
    post('activate', { token, password: PASSWORD, passwordConfirmation: PASSWORD, ...overrides });

  const user = async () => {
    const [row] = await dataSource.query(`SELECT * FROM "users" WHERE "email" = $1`, [EMAIL]);
    return row as { passwordHash: string | null; activatedAt: Date | null };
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

  describe('POST /api/v1/auth/activate', () => {
    it('sets the password and activates the account without signing in', async () => {
      const token = await registerAndGetToken();

      const response = await activate(token);

      expect(response.status).toBe(204);
      expect(response.headers['set-cookie']).toBeUndefined();
      const activated = await user();
      expect(activated.activatedAt).toBeInstanceOf(Date);
      expect(activated.passwordHash).toMatch(/^\$scrypt\$/);
      await expect(hasher.verify(PASSWORD, activated.passwordHash)).resolves.toBe(true);

      const [stored] = await dataSource.query(`SELECT "usedAt" FROM "email_tokens"`);
      expect(stored.usedAt).toBeInstanceOf(Date);
    });

    it('works only once', async () => {
      const token = await registerAndGetToken();
      await activate(token).expect(204);

      const response = await activate(token, {
        password: 'another password',
        passwordConfirmation: 'another password',
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        statusCode: 400,
        code: 'TOKEN_INVALID',
        message: 'The link is invalid or has already been used',
      });
      await expect(hasher.verify(PASSWORD, (await user()).passwordHash)).resolves.toBe(true);
    });

    it('refuses an expired link and leaves the account inactive', async () => {
      const token = await registerAndGetToken();
      await dataSource.query(`UPDATE "email_tokens" SET "expiresAt" = now() - interval '1 second'`);

      const response = await activate(token);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'TOKEN_EXPIRED' });
      await expect(user()).resolves.toMatchObject({ activatedAt: null, passwordHash: null });
    });

    it('refuses a link that a newer one replaced', async () => {
      const first = await registerAndGetToken();
      await registerAndGetToken();

      const response = await activate(first);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'TOKEN_INVALID' });
    });

    it('refuses an unknown link', async () => {
      const response = await activate('not-a-real-token');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'TOKEN_INVALID' });
    });

    it('activates once when the same link is sent twice at once', async () => {
      const token = await registerAndGetToken();

      const statuses = (await Promise.all([activate(token), activate(token)])).map(
        (response) => response.status,
      );

      expect(statuses.sort((a, b) => a - b)).toEqual([204, 400]);
    });

    it.each([
      [
        'passwords that do not match',
        { passwordConfirmation: 'something else' },
        { field: 'passwordConfirmation', code: 'PASSWORDS_DO_NOT_MATCH' },
      ],
      [
        'a short password',
        { password: 'short', passwordConfirmation: 'short' },
        { field: 'password', code: 'MIN_STRING_LENGTH_8' },
      ],
      [
        'a password over 128 characters',
        { password: 'x'.repeat(129), passwordConfirmation: 'x'.repeat(129) },
        { field: 'password', code: 'MAX_STRING_LENGTH_128' },
      ],
    ])('answers 400 for %s and keeps the link usable', async (_case, overrides, item) => {
      const token = await registerAndGetToken();

      const response = await activate(token, overrides);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'VALIDATION_FAILED' });
      expect(response.body.details).toContainEqual(item);
      await activate(token).expect(204);
    });

    it('keeps spaces in a password', async () => {
      const token = await registerAndGetToken();

      await activate(token, { password: '  spaced  ', passwordConfirmation: '  spaced  ' }).expect(
        204,
      );

      await expect(hasher.verify('  spaced  ', (await user()).passwordHash)).resolves.toBe(true);
    });
  });

  describe('POST /api/v1/auth/activation/resend', () => {
    it('emails a new link and the previous one stops working', async () => {
      const first = await registerAndGetToken();
      mailbox.clear();

      await post('activation/resend', { email: ' Player@Example.com ' }).expect(202);

      const second = await latestToken();
      expect(second).not.toBe(first);
      await activate(first).expect(400);
      await activate(second).expect(204);
    });

    it('answers 404 for an email without an account', async () => {
      const response = await post('activation/resend', { email: 'nobody@example.com' });

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ code: 'ACCOUNT_NOT_FOUND' });
    });

    it('answers 409 for an active account and sends nothing', async () => {
      await activate(await registerAndGetToken()).expect(204);
      mailbox.clear();

      const response = await post('activation/resend', { email: EMAIL });

      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ code: 'ALREADY_ACTIVATED' });
      mailbox.assertNotSent();
    });
  });
});
