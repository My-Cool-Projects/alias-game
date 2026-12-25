import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';

import { DataSource, QueryFailedError, Repository } from 'typeorm';

import { AppModule } from './../src/app.module.js';
import { User } from './../src/users/user.entity.js';
import { UsersRepository } from './../src/users/users.repository.js';

// The users table as the migrations create it (test/setup/containers.global-setup.ts).
describe('Users table (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let rows: Repository<User>;
  let repository: UsersRepository;

  const newUser = (overrides: Partial<User> = {}): Partial<User> => ({
    email: 'player@example.com',
    nickname: 'Player',
    nicknameNorm: 'player',
    dataConsentAt: new Date(),
    ...overrides,
  });

  /** The PostgreSQL error code and constraint of a failed insert. */
  const violation = async (promise: Promise<unknown>) => {
    const error = await promise.then(
      () => null,
      (caught: unknown) => caught,
    );
    expect(error).toBeInstanceOf(QueryFailedError);
    const { code, constraint } = (
      error as QueryFailedError & { driverError: { code: string; constraint: string } }
    ).driverError;
    return { code, constraint };
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    dataSource = app.get<DataSource>(getDataSourceToken());
    rows = dataSource.getRepository(User);
    repository = app.get(UsersRepository);
  });

  beforeEach(async () => {
    await dataSource.query('TRUNCATE "users" CASCADE');
  });

  afterAll(async () => {
    await app.close();
  });

  it('fills the defaults: uuid id, player role, en interface, timestamps', async () => {
    const user = await rows.save(newUser());

    expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
    const stored = await rows.findOneByOrFail({ id: user.id });
    expect(stored).toMatchObject({
      role: 'player',
      uiLocale: 'en',
      passwordHash: null,
      activatedAt: null,
      blockedAt: null,
    });
    expect(stored.createdAt).toBeInstanceOf(Date);
    expect(stored.updatedAt).toBeInstanceOf(Date);
  });

  it('moves updatedAt forward on update and keeps createdAt', async () => {
    const user = await rows.save(newUser());
    const before = await rows.findOneByOrFail({ id: user.id });

    await new Promise((resolve) => setTimeout(resolve, 10));
    await rows.update({ id: user.id }, { uiLocale: 'ru' });
    const after = await rows.findOneByOrFail({ id: user.id });

    expect(after.createdAt).toEqual(before.createdAt);
    expect(after.updatedAt.getTime()).toBeGreaterThan(before.updatedAt.getTime());
  });

  it('requires the data consent time', async () => {
    await expect(
      violation(rows.insert(newUser({ dataConsentAt: undefined }))),
    ).resolves.toMatchObject({
      code: '23502',
    });
  });

  it('rejects a second account with the same email', async () => {
    await rows.insert(newUser());

    await expect(
      violation(rows.insert(newUser({ nickname: 'Other', nicknameNorm: 'other' }))),
    ).resolves.toEqual({ code: '23505', constraint: 'usersEmailUq' });
  });

  it('rejects an email that is not lower-cased', async () => {
    await expect(violation(rows.insert(newUser({ email: 'Player@Example.com' })))).resolves.toEqual(
      {
        code: '23514',
        constraint: 'usersEmailLowerCheck',
      },
    );
  });

  it('treats nicknames that differ only in case as the same', async () => {
    await rows.insert(newUser());

    await expect(
      violation(
        rows.insert(
          newUser({ email: 'other@example.com', nickname: 'PLAYER', nicknameNorm: 'player' }),
        ),
      ),
    ).resolves.toEqual({ code: '23505', constraint: 'usersNicknameNormUq' });
  });

  it('keeps nicknameNorm in step with nickname', async () => {
    await expect(violation(rows.insert(newUser({ nicknameNorm: 'someone' })))).resolves.toEqual({
      code: '23514',
      constraint: 'usersNicknameNormCheck',
    });
  });

  it.each([
    ['role', { role: 'owner' }, 'usersRoleCheck'],
    ['interface language', { uiLocale: 'de' }, 'usersUiLocaleCheck'],
  ])('rejects an unknown %s', async (_name, overrides, constraint) => {
    await expect(violation(rows.insert(newUser(overrides as Partial<User>)))).resolves.toEqual({
      code: '23514',
      constraint,
    });
  });

  it('finds a user by id and by email regardless of case and spaces', async () => {
    const user = await rows.save(newUser());

    await expect(repository.findById(user.id)).resolves.toMatchObject({
      email: 'player@example.com',
    });
    await expect(repository.findByEmail('  Player@EXAMPLE.com ')).resolves.toMatchObject({
      id: user.id,
    });
    await expect(repository.findByEmail('nobody@example.com')).resolves.toBeNull();
  });
});
