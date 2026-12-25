import { PasswordHasher } from '@nestjs/authentication';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';

import request from 'supertest';
import { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';

import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

const EMAIL = 'player@example.com';
const PASSWORD = 'correct horse battery';

// PostgreSQL and Redis come from Testcontainers.
describe('Sign-in (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  // Cheap parameters: the default cost (~0.3 s a hash) would slow the suite down.
  const hasher = new PasswordHasher({ logN: 10 });

  const login = (body: object) =>
    request(app.getHttpServer()).post('/api/v1/auth/login').send(body);

  const me = (token?: string) => {
    const call = request(app.getHttpServer()).get('/api/v1/me');
    return token === undefined ? call : call.set('Authorization', `Bearer ${token}`);
  };

  /** An account as activation leaves it, unless overridden. */
  const insertUser = async (
    overrides: { passwordHash?: string | null; activatedAt?: Date | null; blockedAt?: Date } = {},
  ): Promise<string> => {
    const row = {
      passwordHash: await hasher.hash(PASSWORD),
      activatedAt: new Date(),
      blockedAt: null,
      ...overrides,
    };
    const [{ id }] = (await dataSource.query(
      `INSERT INTO "users"
         ("email", "nickname", "nicknameNorm", "dataConsentAt", "passwordHash", "activatedAt", "blockedAt")
       VALUES ($1, 'Player_1', 'player_1', now(), $2, $3, $4)
       RETURNING "id"`,
      [EMAIL, row.passwordHash, row.activatedAt, row.blockedAt],
    )) as [{ id: string }];
    return id;
  };

  const signIn = async (): Promise<string> => {
    const { body } = await login({ email: EMAIL, password: PASSWORD }).expect(200);
    return (body as { accessToken: string }).accessToken;
  };

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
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
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/v1/auth/login', () => {
    it('returns an access token and sets the refresh token cookie', async () => {
      const userId = await insertUser();

      const response = await login({ email: EMAIL, password: PASSWORD }).expect(200);

      expect(response.body).toEqual({ accessToken: expect.any(String), expiresIn: 900 });
      const [cookie] = response.get('Set-Cookie') ?? [];
      expect(cookie).toMatch(/^refreshToken=[\w-]+;/);
      expect(cookie).toContain('Max-Age=1209600');
      expect(cookie).toContain('Path=/api/v1/auth');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('Secure');
      expect(cookie).toContain('SameSite=Strict');

      // One sign-in starts one session (refresh-token family) with one token.
      const families = (await dataSource.query(
        `SELECT "f"."expiresAt" - "f"."createdAt" AS "lifetime",
                "t"."expiresAt" - "t"."createdAt" AS "tokenLifetime"
           FROM "refresh_token_families" "f" JOIN "refresh_tokens" "t" ON "t"."familyId" = "f"."id"
          WHERE "f"."userId" = $1`,
        [userId],
      )) as { lifetime: { days: number }; tokenLifetime: { days: number } }[];
      expect(families).toEqual([{ lifetime: { days: 30 }, tokenLifetime: { days: 14 } }]);
    });

    it('ignores the case of the email', async () => {
      await insertUser();

      await login({ email: ' Player@Example.COM ', password: PASSWORD }).expect(200);
    });

    it.each([
      ['a wrong password', { email: EMAIL, password: 'wrong password' }],
      ['an unknown email', { email: 'nobody@example.com', password: PASSWORD }],
    ])('answers 401 INVALID_CREDENTIALS for %s', async (_, body) => {
      await insertUser();

      const response = await login(body).expect(401);

      expect(response.body).toEqual({
        statusCode: 401,
        code: 'INVALID_CREDENTIALS',
        message: 'Wrong email or password',
      });
      expect(response.get('Set-Cookie')).toBeUndefined();
    });

    it('answers 403 ACCOUNT_NOT_ACTIVATED for an account that is not activated', async () => {
      await insertUser({ passwordHash: null, activatedAt: null });

      const { body } = await login({ email: EMAIL, password: PASSWORD }).expect(403);

      expect(body).toMatchObject({ code: 'ACCOUNT_NOT_ACTIVATED' });
    });

    it('answers 403 ACCOUNT_BLOCKED for a blocked account and the right password', async () => {
      await insertUser({ blockedAt: new Date() });

      const { body } = await login({ email: EMAIL, password: PASSWORD }).expect(403);

      expect(body).toMatchObject({ code: 'ACCOUNT_BLOCKED' });
    });

    it('does not tell a blocked account apart without the right password', async () => {
      await insertUser({ blockedAt: new Date() });

      const { body } = await login({ email: EMAIL, password: 'wrong password' }).expect(401);

      expect(body).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    });

    it('answers 400 VALIDATION_FAILED for an invalid body', async () => {
      const { body } = await login({ email: 'not-an-email', password: '' }).expect(400);

      expect(body).toMatchObject({
        code: 'VALIDATION_FAILED',
        details: expect.arrayContaining([
          { field: 'email', code: 'INVALID_EMAIL' },
          { field: 'password', code: 'MUST_NOT_BE_EMPTY' },
        ]),
      });
    });

    it('accepts a password shorter than the current minimum', async () => {
      await insertUser({ passwordHash: await hasher.hash('short') });

      await login({ email: EMAIL, password: 'short' }).expect(200);
    });
  });

  describe('GET /api/v1/me', () => {
    it("returns the signed-in user's account", async () => {
      const id = await insertUser();
      const token = await signIn();

      const { body } = await me(token).expect(200);

      expect(body).toEqual({
        id,
        email: EMAIL,
        nickname: 'Player_1',
        role: 'player',
        uiLocale: 'en',
      });
    });

    it('answers 401 MISSING_CREDENTIALS without a token', async () => {
      const { body } = await me().expect(401);

      expect(body).toEqual({
        statusCode: 401,
        code: 'MISSING_CREDENTIALS',
        message: 'Unauthorized',
      });
    });

    it('answers 401 UNAUTHORIZED for a token that is not ours', async () => {
      const { body } = await me('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl').expect(401);

      expect(body).toMatchObject({ statusCode: 401, code: 'UNAUTHORIZED' });
    });

    it('answers 401 once the account is blocked, before the token expires', async () => {
      const id = await insertUser();
      const token = await signIn();

      await dataSource.query(`UPDATE "users" SET "blockedAt" = now() WHERE "id" = $1`, [id]);

      await me(token).expect(401);
    });

    it('answers 401 once the account is deleted', async () => {
      await insertUser();
      const token = await signIn();

      await dataSource.query('TRUNCATE "users" CASCADE');

      await me(token).expect(401);
    });
  });
});
