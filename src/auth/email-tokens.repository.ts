import { Injectable } from '@nestjs/common';

import { EntityManager, IsNull } from 'typeorm';

import { generateToken, hashToken } from '../common/index.js';
import type { EmailTokenPurpose, IssuedEmailToken } from './auth.types.js';
import { EmailToken } from './email-token.entity.js';

/** Queries on email_tokens. Methods take the transaction's EntityManager. */
@Injectable()
export class EmailTokensRepository {
  /**
   * Issues a new token for `purpose` and deletes the user's unused ones for the
   * same purpose, so only the latest link works.
   */
  async issue(
    manager: EntityManager,
    userId: string,
    purpose: EmailTokenPurpose,
    ttlMs: number,
  ): Promise<IssuedEmailToken> {
    const tokens = manager.getRepository(EmailToken);
    await tokens.delete({ userId, purpose, usedAt: IsNull() });

    const { token, hash } = generateToken();
    const expiresAt = new Date(Date.now() + ttlMs);
    const { id } = await tokens.save(
      tokens.create({ userId, purpose, tokenHash: hash, expiresAt, usedAt: null }),
    );
    return { id, token, expiresAt };
  }

  /**
   * The token row for a token from a link, whatever its state (used, expired):
   * the caller decides. With `lock`, the row stays locked until the transaction ends.
   */
  async findByToken(
    manager: EntityManager,
    token: string,
    purpose: EmailTokenPurpose,
    options: { lock?: boolean } = {},
  ): Promise<EmailToken | null> {
    return await manager.getRepository(EmailToken).findOne({
      where: { tokenHash: hashToken(token), purpose },
      lock: options.lock ? { mode: 'pessimistic_write' } : undefined,
    });
  }

  /** Spends the token: it cannot be used again. */
  async markUsed(manager: EntityManager, id: string, usedAt: Date): Promise<void> {
    await manager.getRepository(EmailToken).update({ id }, { usedAt });
  }
}
