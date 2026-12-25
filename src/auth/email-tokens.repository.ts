import { Injectable } from '@nestjs/common';

import { EntityManager, IsNull } from 'typeorm';

import { generateToken } from '../common/index.js';
import { EmailToken, type EmailTokenPurpose } from './email-token.entity.js';

export interface IssuedEmailToken {
  id: string;
  /** The token for the link. Not stored: only its hash is. */
  token: string;
  expiresAt: Date;
}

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
}
