import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import {
  DEFAULT_UI_LOCALE,
  EMAIL_MAX_LENGTH,
  NICKNAME_MAX_LENGTH,
  UI_LOCALES,
  USER_ROLES,
  type UiLocale,
  type UserRole,
} from './user.constants.js';

const sqlList = (values: readonly string[]): string =>
  values.map((value) => `'${value}'`).join(', ');

/**
 * A player or administrator account.
 *
 * The account is created at registration without a password; activation sets
 * `passwordHash` and `activatedAt`. Never return this entity from an endpoint:
 * map it to a response type, so `passwordHash` cannot leak.
 */
@Entity('users')
@Index('usersEmailUq', ['email'], { unique: true })
@Index('usersNicknameNormUq', ['nicknameNorm'], { unique: true })
// The application stores email lower-cased, so a plain unique index is case-insensitive.
@Check('usersEmailLowerCheck', `"email" = lower("email")`)
@Check('usersNicknameNormCheck', `"nicknameNorm" = lower("nickname")`)
@Check('usersRoleCheck', `"role" IN (${sqlList(USER_ROLES)})`)
@Check('usersUiLocaleCheck', `"uiLocale" IN (${sqlList(UI_LOCALES)})`)
export class User {
  @PrimaryGeneratedColumn('uuid', { primaryKeyConstraintName: 'usersPk' })
  id!: string;

  @Column({ type: 'varchar', length: EMAIL_MAX_LENGTH })
  email!: string;

  /** As the user typed it; shown to other players. */
  @Column({ type: 'varchar', length: NICKNAME_MAX_LENGTH })
  nickname!: string;

  /**
   * Lower-cased nickname: makes nicknames unique regardless of case. Set it
   * together with `nickname` (see normalizeNickname); a CHECK keeps them in step.
   */
  @Column({ type: 'varchar', length: NICKNAME_MAX_LENGTH })
  nicknameNorm!: string;

  /** NULL until the account is activated. */
  @Column({ type: 'text', nullable: true })
  passwordHash!: string | null;

  @Column({ type: 'varchar', length: 10, default: 'player' })
  role!: UserRole;

  @Column({ type: 'varchar', length: 2, default: DEFAULT_UI_LOCALE })
  uiLocale!: UiLocale;

  /** When the user agreed to the collection of personal data (registration checkbox). */
  @Column({ type: 'timestamptz' })
  dataConsentAt!: Date;

  @Column({ type: 'timestamptz', nullable: true })
  activatedAt!: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  blockedAt!: Date | null;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt!: Date;
}
