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
const OLD_PASSWORD = 'correct horse battery';
const NEW_PASSWORD = 'new staple battery';

// PostgreSQL and Redis come from Testcontainers.
describe('Password change (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let accessToken: string;
  let refreshToken: string;
  // Cheap parameters: the default cost (~0.3 s a hash) would slow the suite down.
  const hasher = new PasswordHasher({ logN: 10 });

  const change = (body: object) =>
    request(app.getHttpServer())
      .post('/api/v1/me/password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body);

  const valid = {
    currentPassword: OLD_PASSWORD,
    password: NEW_PASSWORD,
    passwordConfirmation: NEW_PASSWORD,
  };

  const login = (password: string) =>
    request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: EMAIL, password });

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
    await dataSource.query(
      `INSERT INTO "users"
         ("email", "nickname", "nicknameNorm", "dataConsentAt", "passwordHash", "activatedAt")
       VALUES ($1, 'Player_1', 'player_1', now(), $2, now())`,
      [EMAIL, await hasher.hash(OLD_PASSWORD)],
    );
    const response = await login(OLD_PASSWORD).expect(200);
    accessToken = (response.body as { accessToken: string }).accessToken;
    const [cookie] = response.get('Set-Cookie') ?? [];
    refreshToken = /^refreshToken=([^;]*);/.exec(cookie ?? '')?.[1] ?? '';
  });

  afterAll(async () => {
    await app.close();
  });

  it('changes the password: the new one signs in, the old one does not', async () => {
    await change(valid).expect(204);

    const { body } = await login(OLD_PASSWORD).expect(401);
    expect(body).toMatchObject({ code: 'INVALID_CREDENTIALS' });
    await login(NEW_PASSWORD).expect(200);
  });

  it('keeps the session signed in', async () => {
    await change(valid).expect(204);

    await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', `refreshToken=${refreshToken}`)
      .expect(200);
  });

  it('answers 400 INVALID_CURRENT_PASSWORD and keeps the password for a wrong current one', async () => {
    const { body } = await change({ ...valid, currentPassword: 'wrong password' }).expect(400);

    expect(body).toEqual({
      statusCode: 400,
      code: 'INVALID_CURRENT_PASSWORD',
      message: 'The current password is wrong',
    });
    await login(OLD_PASSWORD).expect(200);
  });

  it.each([
    [{ ...valid, currentPassword: '' }, 'currentPassword', 'MUST_NOT_BE_EMPTY'],
    [
      { ...valid, password: 'short', passwordConfirmation: 'short' },
      'password',
      'MIN_STRING_LENGTH_8',
    ],
    [
      { ...valid, passwordConfirmation: 'different' },
      'passwordConfirmation',
      'PASSWORDS_DO_NOT_MATCH',
    ],
  ])('answers 400 VALIDATION_FAILED for %j', async (payload, field, code) => {
    const { body } = await change(payload).expect(400);

    expect(body).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: expect.arrayContaining([{ field, code }]),
    });
  });

  it('answers 401 without an access token', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/api/v1/me/password')
      .send(valid)
      .expect(401);

    expect(body).toMatchObject({ code: 'MISSING_CREDENTIALS' });
  });
});
