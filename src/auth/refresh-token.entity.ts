import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';

import { RefreshTokenFamily } from './refresh-token-family.entity.js';

/**
 * A refresh token of a family. Only the SHA-256 of the token is stored: the
 * token itself lives in the client's cookie alone. A token is spent by setting
 * `usedAt`; presenting it again revokes the family.
 */
@Entity('refresh_tokens')
@Index('refreshTokensFamilyIdx', ['familyId'])
export class RefreshToken {
  /** SHA-256 of the token, base64url. */
  @PrimaryColumn({
    name: 'id',
    type: 'varchar',
    length: 64,
    primaryKeyConstraintName: 'refreshTokensPk',
  })
  id!: string;

  @Column({ name: 'familyId', type: 'varchar', length: 64 })
  familyId!: string;

  @ManyToOne(() => RefreshTokenFamily, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'familyId',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'refreshTokensFamilyFk',
  })
  family?: RefreshTokenFamily;

  /** Times come from TokenService's clock, not the database's. */
  @Column({ name: 'createdAt', type: 'timestamptz' })
  createdAt!: Date;

  @Column({ name: 'expiresAt', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'usedAt', type: 'timestamptz', nullable: true })
  usedAt!: Date | null;

  /**
   * Claims set at sign-in that every token of the family carries (`amr`,
   * `auth_time`, ...): a JSON object. Typed `object`, since TypeORM's insert
   * types cannot take `Record<string, unknown>`.
   */
  @Column({ name: 'claims', type: 'jsonb', nullable: true })
  claims!: object | null;
}
