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

/** What a sign-in or a refresh gives the client. */
interface Session {
  accessToken: string;
  refreshToken: string;
}

// Refresh, sign-out and one session per account. PostgreSQL and Redis come
// from Testcontainers.
describe('Sessions (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let userId: string;
  // Cheap parameters: the default cost (~0.3 s a hash) would slow the suite down.
  const hasher = new PasswordHasher({ logN: 10 });

  const server = () => request(app.getHttpServer());

  /** The refresh token from the Set-Cookie header. */
  const cookieOf = (response: request.Response): string => {
    const [cookie] = response.get('Set-Cookie') ?? [];
    const match = /^refreshToken=([^;]*);/.exec(cookie ?? '');
    if (!match) throw new Error('No refresh token cookie in the response');
    return match[1];
  };

  const login = async (): Promise<Session> => {
    const response = await server()
      .post('/api/v1/auth/login')
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
    return { accessToken: response.body.accessToken, refreshToken: cookieOf(response) };
  };

  const refresh = (refreshToken?: string) => {
    const call = server().post('/api/v1/auth/refresh');
    return refreshToken === undefined ? call : call.set('Cookie', `refreshToken=${refreshToken}`);
  };

  const refreshed = async (refreshToken: string): Promise<Session> => {
    const response = await refresh(refreshToken).expect(200);
    return { accessToken: response.body.accessToken, refreshToken: cookieOf(response) };
  };

  const me = (accessToken: string) =>
    server().get('/api/v1/me').set('Authorization', `Bearer ${accessToken}`);

  const logout = (accessToken: string) =>
    server().post('/api/v1/auth/logout').set('Authorization', `Bearer ${accessToken}`);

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
    // A new user id each time: the session keys in Redis never carry over.
    await dataSource.query('TRUNCATE "users" CASCADE');
    const [row] = (await dataSource.query(
      `INSERT INTO "users"
         ("email", "nickname", "nicknameNorm", "dataConsentAt", "passwordHash", "activatedAt")
       VALUES ($1, 'Player_1', 'player_1', now(), $2, now())
       RETURNING "id"`,
      [EMAIL, await hasher.hash(PASSWORD)],
    )) as [{ id: string }];
    userId = row.id;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('returns a new access token and replaces the refresh token cookie', async () => {
      const session = await login();

      const response = await refresh(session.refreshToken).expect(200);

      expect(response.body).toEqual({ accessToken: expect.any(String), expiresIn: 900 });
      const [cookie] = response.get('Set-Cookie') ?? [];
      expect(cookie).toContain('Path=/api/v1/auth');
      expect(cookie).toContain('HttpOnly');
      expect(cookie).toContain('SameSite=Strict');
      expect(cookieOf(response)).not.toBe(session.refreshToken);
      await me(response.body.accessToken).expect(200);
    });

    it.each([
      ['without the cookie', undefined],
      ['for an unknown token', 'not-a-refresh-token'],
    ])('answers 401 REFRESH_TOKEN_INVALID %s', async (_, token) => {
      const { body } = await refresh(token).expect(401);

      expect(body).toEqual({
        statusCode: 401,
        code: 'REFRESH_TOKEN_INVALID',
        message: 'The refresh token is invalid or expired',
      });
    });

    it('ends the session when a refresh token is used twice', async () => {
      const first = await login();
      const second = await refreshed(first.refreshToken);

      // The old token again: someone copied it. Its successor stops working too.
      await refresh(first.refreshToken).expect(401);
      const { body } = await refresh(second.refreshToken).expect(401);

      expect(body).toMatchObject({ code: 'REFRESH_TOKEN_INVALID' });
    });

    it('answers 403 ACCOUNT_BLOCKED once the account is blocked', async () => {
      const session = await login();
      await dataSource.query(`UPDATE "users" SET "blockedAt" = now() WHERE "id" = $1`, [userId]);

      const { body } = await refresh(session.refreshToken).expect(403);

      expect(body).toMatchObject({ code: 'ACCOUNT_BLOCKED' });
    });
  });

  describe('one session per account', () => {
    it('ends the previous session at once when the account signs in again', async () => {
      const old = await login();
      const current = await login();

      const { body } = await me(old.accessToken).expect(401);
      expect(body).toMatchObject({ statusCode: 401, code: 'SESSION_REPLACED' });
      await refresh(old.refreshToken).expect(401);

      await me(current.accessToken).expect(200);
      await refreshed(current.refreshToken);
    });

    it('keeps the session across refreshes', async () => {
      const session = await login();
      const next = await refreshed(session.refreshToken);

      // Tokens of the same session, issued before the refresh, still work.
      await me(session.accessToken).expect(200);
      await me(next.accessToken).expect(200);
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('ends the session and removes the cookie', async () => {
      const session = await login();

      const response = await logout(session.accessToken).expect(204);

      const [cookie] = response.get('Set-Cookie') ?? [];
      expect(cookie).toMatch(/^refreshToken=;/);
      expect(cookie).toContain('Path=/api/v1/auth');
      expect(cookie).toContain('Expires=Thu, 01 Jan 1970');

      const { body } = await me(session.accessToken).expect(401);
      expect(body).toMatchObject({ code: 'SESSION_ENDED' });
      await refresh(session.refreshToken).expect(401);
    });

    it('answers 401 without an access token', async () => {
      const { body } = await server().post('/api/v1/auth/logout').expect(401);

      expect(body).toMatchObject({ code: 'MISSING_CREDENTIALS' });
    });

    it('does not end a newer session with an old token', async () => {
      const old = await login();
      const current = await login();

      await logout(old.accessToken).expect(401);

      await me(current.accessToken).expect(200);
    });

    it('lets the account sign in again', async () => {
      await logout((await login()).accessToken).expect(204);

      await me((await login()).accessToken).expect(200);
    });
  });
});
