import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { DEFAULT_LOCALE, LOCALES, sqlStringList, type Locale } from '../common/index.js';
import { EMAIL_MAX_LENGTH, NICKNAME_MAX_LENGTH, USER_ROLES } from './user.constants.js';
import type { UserRole } from './user.types.js';

/**
 * A player or administrator account.
 *
 * The account is created at registration without a password; activation sets
 * `passwordHash` and `activatedAt`. Never return this entity from an endpoint:
 * map it to a response type, so `passwordHash` cannot leak.
 *
 * Column names are set explicitly, so renaming a property never renames a column.
 */
@Entity('users')
@Index('usersEmailUq', ['email'], { unique: true })
@Index('usersNicknameNormUq', ['nicknameNorm'], { unique: true })
// The application stores email lower-cased, so a plain unique index is case-insensitive.
@Check('usersEmailLowerCheck', `"email" = lower("email")`)
@Check('usersNicknameNormCheck', `"nicknameNorm" = lower("nickname")`)
@Check('usersRoleCheck', `"role" IN (${sqlStringList(USER_ROLES)})`)
@Check('usersUiLocaleCheck', `"uiLocale" IN (${sqlStringList(LOCALES)})`)
export class User {
  @PrimaryGeneratedColumn('uuid', { name: 'id', primaryKeyConstraintName: 'usersPk' })
  id!: string;

  @Column({ name: 'email', type: 'varchar', length: EMAIL_MAX_LENGTH })
  email!: string;

  /** As the user typed it; shown to other players. */
  @Column({ name: 'nickname', type: 'varchar', length: NICKNAME_MAX_LENGTH })
  nickname!: string;

  /**
   * Lower-cased nickname: makes nicknames unique regardless of case. Set it
   * together with `nickname` (see normalizeNickname); a CHECK keeps them in step.
   */
  @Column({ name: 'nicknameNorm', type: 'varchar', length: NICKNAME_MAX_LENGTH })
  nicknameNorm!: string;

  /** NULL until the account is activated. */
  @Column({ name: 'passwordHash', type: 'text', nullable: true })
  passwordHash!: string | null;

  @Column({ name: 'role', type: 'varchar', length: 10, default: 'player' })
  role!: UserRole;

  @Column({ name: 'uiLocale', type: 'varchar', length: 2, default: DEFAULT_LOCALE })
  uiLocale!: Locale;

  /** When the user agreed to the collection of personal data (registration checkbox). */
  @Column({ name: 'dataConsentAt', type: 'timestamptz' })
  dataConsentAt!: Date;

  @Column({ name: 'activatedAt', type: 'timestamptz', nullable: true })
  activatedAt!: Date | null;

  @Column({ name: 'blockedAt', type: 'timestamptz', nullable: true })
  blockedAt!: Date | null;

  @CreateDateColumn({ name: 'createdAt', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updatedAt', type: 'timestamptz' })
  updatedAt!: Date;
}
