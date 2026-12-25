import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';

import { User } from '../users/user.entity.js';

/**
 * One sign-in: every refresh token rotated from it belongs to its family, and
 * the family is the session (`sid`). Revoking the family ends the session,
 * including for tokens saved after the revocation.
 */
@Entity('refresh_token_families')
@Index('refreshTokenFamiliesUserIdx', ['userId'])
@Index('refreshTokenFamiliesExpiresAtIdx', ['expiresAt'])
export class RefreshTokenFamily {
  /** Random id from TokenService (base64url). */
  @PrimaryColumn({
    name: 'id',
    type: 'varchar',
    length: 64,
    primaryKeyConstraintName: 'refreshTokenFamiliesPk',
  })
  id!: string;

  @Column({ name: 'userId', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'userId',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'refreshTokenFamiliesUserFk',
  })
  user?: User;

  /** When the first token was issued (TokenService's clock). */
  @Column({ name: 'createdAt', type: 'timestamptz' })
  createdAt!: Date;

  /** The family cannot be extended past this, however often it rotates. */
  @Column({ name: 'expiresAt', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'revokedAt', type: 'timestamptz', nullable: true })
  revokedAt!: Date | null;
}
