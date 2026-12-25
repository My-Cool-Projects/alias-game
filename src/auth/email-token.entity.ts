import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';

import { sqlStringList } from '../common/index.js';
import { User } from '../users/user.entity.js';

/** What a link sent by email does. */
export const EMAIL_TOKEN_PURPOSES = ['activation', 'passwordReset'] as const;
export type EmailTokenPurpose = (typeof EMAIL_TOKEN_PURPOSES)[number];

/**
 * A one-time link sent by email. Only the SHA-256 of the token is stored: the
 * token itself exists in the email alone. A token is spent by setting `usedAt`.
 */
@Entity('email_tokens')
@Index('emailTokensUserIdx', ['userId'])
@Check('emailTokensPurposeCheck', `"purpose" IN (${sqlStringList(EMAIL_TOKEN_PURPOSES)})`)
export class EmailToken {
  @PrimaryGeneratedColumn('uuid', { name: 'id', primaryKeyConstraintName: 'emailTokensPk' })
  id!: string;

  @Column({ name: 'userId', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({
    name: 'userId',
    referencedColumnName: 'id',
    foreignKeyConstraintName: 'emailTokensUserFk',
  })
  user?: User;

  @Column({ name: 'purpose', type: 'varchar', length: 20 })
  purpose!: EmailTokenPurpose;

  /** SHA-256 of the token, hex. */
  @Index('emailTokensTokenHashUq', { unique: true })
  @Column({ name: 'tokenHash', type: 'char', length: 64 })
  tokenHash!: string;

  @Column({ name: 'expiresAt', type: 'timestamptz' })
  expiresAt!: Date;

  @Column({ name: 'usedAt', type: 'timestamptz', nullable: true })
  usedAt!: Date | null;

  @CreateDateColumn({ name: 'createdAt', type: 'timestamptz' })
  createdAt!: Date;
}
