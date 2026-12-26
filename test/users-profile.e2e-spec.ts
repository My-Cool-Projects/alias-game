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
describe('Profile update (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let accessToken: string;
  // Cheap parameters: the default cost (~0.3 s a hash) would slow the suite down.
  const hasher = new PasswordHasher({ logN: 10 });

  const patch = (body: object) =>
    request(app.getHttpServer())
      .patch('/api/v1/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .send(body);

  const insertUser = async (email: string, nickname: string): Promise<void> => {
    await dataSource.query(
      `INSERT INTO "users"
         ("email", "nickname", "nicknameNorm", "dataConsentAt", "passwordHash", "activatedAt")
       VALUES ($1, $2, $3, now(), $4, now())`,
      [email, nickname, nickname.toLowerCase(), await hasher.hash(PASSWORD)],
    );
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
    await insertUser(EMAIL, 'Player_1');
    const { body } = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: EMAIL, password: PASSWORD })
      .expect(200);
    accessToken = (body as { accessToken: string }).accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('changes the nickname and the interface language', async () => {
    const { body } = await patch({ nickname: 'New_Name', uiLocale: 'uk' }).expect(200);

    expect(body).toEqual({
      id: expect.any(String),
      email: EMAIL,
      nickname: 'New_Name',
      role: 'player',
      uiLocale: 'uk',
    });
    const [row] = (await dataSource.query(
      `SELECT "nickname", "nicknameNorm", "uiLocale" FROM "users" WHERE "email" = $1`,
      [EMAIL],
    )) as [Record<string, string>];
    expect(row).toEqual({ nickname: 'New_Name', nicknameNorm: 'new_name', uiLocale: 'uk' });
  });

  it('leaves out the fields it is not given', async () => {
    const { body } = await patch({ uiLocale: 'ru' }).expect(200);

    expect(body).toMatchObject({ nickname: 'Player_1', uiLocale: 'ru' });
    await request(app.getHttpServer())
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200)
      .expect(({ body: me }) => expect(me).toMatchObject({ uiLocale: 'ru' }));
  });

  it('lets the user change only the case of their own nickname', async () => {
    const { body } = await patch({ nickname: 'PLAYER_1' }).expect(200);

    expect(body).toMatchObject({ nickname: 'PLAYER_1' });
  });

  it('answers 409 NICKNAME_TAKEN for a nickname of another account, whatever its case', async () => {
    await insertUser('other@example.com', 'Taken');

    const { body } = await patch({ nickname: 'tAKEN' }).expect(409);

    expect(body).toEqual({
      statusCode: 409,
      code: 'NICKNAME_TAKEN',
      message: 'Nickname is already taken',
    });
  });

  it('answers 400 NOTHING_TO_UPDATE for a body without fields', async () => {
    const { body } = await patch({}).expect(400);

    expect(body).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [{ field: '', code: 'NOTHING_TO_UPDATE' }],
    });
  });

  it.each([
    [{ nickname: 'ab' }, 'nickname', 'MIN_STRING_LENGTH_3'],
    [{ nickname: 'bad name!' }, 'nickname', 'INVALID_NICKNAME_CHARACTERS'],
    [{ nickname: null }, 'nickname', 'MUST_BE_STRING'],
    [{ uiLocale: 'de' }, 'uiLocale', 'INVALID_LOCALE'],
    [{ email: 'new@example.com' }, 'email', 'PROPERTY_NOT_ALLOWED'],
    [{ role: 'admin' }, 'role', 'PROPERTY_NOT_ALLOWED'],
  ])('answers 400 for %j', async (payload, field, code) => {
    const { body } = await patch(payload).expect(400);

    expect(body).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: expect.arrayContaining([{ field, code }]),
    });
  });

  it('answers 401 without an access token', async () => {
    const { body } = await request(app.getHttpServer())
      .patch('/api/v1/me')
      .send({ uiLocale: 'ru' })
      .expect(401);

    expect(body).toMatchObject({ code: 'MISSING_CREDENTIALS' });
  });
});
