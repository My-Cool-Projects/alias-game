import { randomUUID } from 'node:crypto';

import type { RefreshTokenRecord, RefreshTokenStore } from '@nestjs/authentication';
import { authenticationStoreContract } from '@nestjs/authentication/testing';
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';

import { DataSource } from 'typeorm';

import { AppModule } from './../src/app.module.js';
import { RefreshTokensStore } from './../src/auth/refresh-tokens.store.js';

/** The contract's user ids: `user-<uuid>`. */
const CONTRACT_USER_PREFIX = 'user-';

// PostgreSQL comes from Testcontainers, with the tables the migrations create.
describe('RefreshTokensStore (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let store: RefreshTokensStore;

  /** Inserts a user with the given id (once) and returns the id. */
  const ensureUser = async (id: string): Promise<string> => {
    const nickname = `u${id.replaceAll('-', '').slice(0, 19)}`;
    await dataSource.query(
      `INSERT INTO "users" ("id", "email", "nickname", "nicknameNorm", "dataConsentAt")
       VALUES ($1, $2, $3, $3, now()) ON CONFLICT ("id") DO NOTHING`,
      [id, `${id}@example.com`, nickname],
    );
    return id;
  };

  /**
   * The store as the contract sees it. The contract's user ids are
   * `user-<uuid>` and it never creates users, while families reference
   * users(id): each id becomes a real user with that uuid.
   */
  const withContractUsers = (target: RefreshTokenStore): RefreshTokenStore => {
    const toUuid = (userId: string) => userId.slice(CONTRACT_USER_PREFIX.length);
    return {
      getRefreshToken: async (id) => {
        const record = await target.getRefreshToken(id);
        return record && { ...record, userId: `${CONTRACT_USER_PREFIX}${record.userId}` };
      },
      saveRefreshToken: async (record) => {
        const userId = await ensureUser(toUuid(record.userId));
        await target.saveRefreshToken({ ...record, userId });
      },
      markRefreshTokenUsed: (id, at) => target.markRefreshTokenUsed(id, at),
      revokeRefreshTokenFamily: (familyId) => target.revokeRefreshTokenFamily(familyId),
      isRefreshTokenFamilyRevoked: (familyId) => target.isRefreshTokenFamilyRevoked(familyId),
      revokeUserRefreshTokens: (userId) => target.revokeUserRefreshTokens(toUuid(userId)),
    };
  };

  const record = (overrides: Partial<RefreshTokenRecord>): RefreshTokenRecord => ({
    id: randomUUID(),
    familyId: randomUUID(),
    userId: randomUUID(),
    createdAt: new Date('2026-12-01T00:00:00Z'),
    expiresAt: new Date('2026-12-15T00:00:00Z'),
    familyExpiresAt: new Date('2026-12-31T00:00:00Z'),
    ...overrides,
  });

  const count = async (table: string, familyId: string) => {
    const column = table === 'refresh_tokens' ? 'familyId' : 'id';
    const [{ total }] = await dataSource.query(
      `SELECT count(*)::int AS "total" FROM "${table}" WHERE "${column}" = $1`,
      [familyId],
    );
    return total as number;
  };

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    await app.init();
    dataSource = app.get<DataSource>(getDataSourceToken());
    store = app.get(RefreshTokensStore);
  });

  afterAll(async () => {
    await app.close();
  });

  // The package's own rules for a RefreshTokenStore, races included (a pooled
  // connection, so the parallel calls really run at once).
  describe('authenticationStoreContract', () => {
    const cases = authenticationStoreContract(() => ({ refreshTokens: withContractUsers(store) }), {
      contracts: ['refreshTokens'],
      concurrent: true,
    });

    it.each(cases.map((contractCase) => [contractCase.name, contractCase] as const))(
      '%s',
      async (_name, contractCase) => {
        await contractCase.run();
      },
    );
  });

  it("deletes the user's families and tokens with the user", async () => {
    const userId = await ensureUser(randomUUID());
    const token = record({ userId });
    await store.saveRefreshToken(token);

    await dataSource.query(`DELETE FROM "users" WHERE "id" = $1`, [userId]);

    await expect(count('refresh_token_families', token.familyId)).resolves.toBe(0);
    await expect(count('refresh_tokens', token.familyId)).resolves.toBe(0);
  });

  it('deletes families past their absolute expiry when a token is saved', async () => {
    const userId = await ensureUser(randomUUID());
    const expired = record({ userId });
    await store.saveRefreshToken(expired);

    // A token issued after the first family's absolute expiry.
    const after = new Date(expired.familyExpiresAt.getTime() + 1);
    await store.saveRefreshToken(
      record({
        userId,
        createdAt: after,
        expiresAt: new Date(after.getTime() + 60_000),
        familyExpiresAt: new Date(after.getTime() + 120_000),
      }),
    );

    await expect(count('refresh_token_families', expired.familyId)).resolves.toBe(0);
    await expect(count('refresh_tokens', expired.familyId)).resolves.toBe(0);
    await expect(store.getRefreshToken(expired.id)).resolves.toBeUndefined();
  });
});
