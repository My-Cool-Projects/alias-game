import {
  AuthenticationStorage,
  type RefreshTokenRecord,
  type RefreshTokenStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';

import { DataSource, IsNull, LessThanOrEqual, Not } from 'typeorm';

import { RefreshTokenFamily } from './refresh-token-family.entity.js';
import { RefreshToken } from './refresh-token.entity.js';

/**
 * Refresh tokens of @nestjs/authentication's TokenService, in PostgreSQL:
 * refresh_token_families (one per sign-in, the session) and refresh_tokens
 * (one per rotation). The rules are those of RefreshTokenStore; the
 * package's authenticationStoreContract() checks them in
 * test/refresh-tokens-store.e2e-spec.ts. Registers itself as TokenService's
 * store: without one, the package keeps refresh tokens in memory (and refuses
 * to start in production).
 */
@Injectable()
export class RefreshTokensStore implements RefreshTokenStore {
  constructor(
    private readonly dataSource: DataSource,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ refreshTokens: this });
  }

  async getRefreshToken(id: string): Promise<RefreshTokenRecord | undefined> {
    const token = await this.dataSource.getRepository(RefreshToken).findOne({
      where: { id },
      relations: { family: true },
    });
    if (!token?.family) {
      return undefined;
    }
    return {
      id: token.id,
      familyId: token.familyId,
      userId: token.family.userId,
      createdAt: token.createdAt,
      expiresAt: token.expiresAt,
      familyExpiresAt: token.family.expiresAt,
      // Optional fields come back absent, never null.
      ...(token.usedAt && { usedAt: token.usedAt }),
      ...(token.claims && { claims: token.claims as Record<string, unknown> }),
    };
  }

  /**
   * Inserts the token, and its family on the first token. A family that
   * exists keeps its revocation. Families past their absolute expiry are
   * deleted with their tokens, so the tables stay bounded.
   */
  async saveRefreshToken(record: RefreshTokenRecord): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const families = manager.getRepository(RefreshTokenFamily);
      // TokenService's clock, so tests with a fake one agree.
      await families.delete({ expiresAt: LessThanOrEqual(record.createdAt) });
      await families
        .createQueryBuilder()
        .insert()
        .values({
          id: record.familyId,
          userId: record.userId,
          createdAt: record.createdAt,
          expiresAt: record.familyExpiresAt,
          revokedAt: null,
        })
        .orIgnore()
        .execute();
      await manager.getRepository(RefreshToken).insert({
        id: record.id,
        familyId: record.familyId,
        createdAt: record.createdAt,
        expiresAt: record.expiresAt,
        usedAt: record.usedAt ?? null,
        claims: record.claims ?? null,
      });
    });
  }

  /** One conditional write: of concurrent calls, exactly one sets `usedAt`. */
  async markRefreshTokenUsed(id: string, at: Date): Promise<boolean> {
    const result = await this.dataSource
      .getRepository(RefreshToken)
      .update({ id, usedAt: IsNull() }, { usedAt: at });
    return result.affected === 1;
  }

  async revokeRefreshTokenFamily(familyId: string): Promise<void> {
    await this.dataSource
      .getRepository(RefreshTokenFamily)
      .update({ id: familyId, revokedAt: IsNull() }, { revokedAt: () => 'now()' });
  }

  async isRefreshTokenFamilyRevoked(familyId: string): Promise<boolean> {
    return await this.dataSource.getRepository(RefreshTokenFamily).exists({
      where: { id: familyId, revokedAt: Not(IsNull()) },
    });
  }

  /** Revokes the user's families of now; families started later are not affected. */
  async revokeUserRefreshTokens(userId: string): Promise<void> {
    await this.dataSource
      .getRepository(RefreshTokenFamily)
      .update({ userId, revokedAt: IsNull() }, { revokedAt: () => 'now()' });
  }
}
