import { ApiProperty } from '@nestjs/swagger';

import { LOCALES, type Locale } from '../../common/index.js';
import { USER_ROLES } from '../user.constants.js';
import type { User } from '../user.entity.js';
import type { UserRole } from '../user.types.js';

/** The signed-in user's own account, as GET /me returns it. */
export class UserProfileDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'email', example: 'player@example.com' })
  email!: string;

  @ApiProperty({ example: 'Player_1' })
  nickname!: string;

  @ApiProperty({ enum: USER_ROLES, example: 'player' })
  role!: UserRole;

  @ApiProperty({ enum: LOCALES, description: 'Interface language.', example: 'en' })
  uiLocale!: Locale;

  /** Only the fields the owner may see: never the password hash. */
  static of(user: User): UserProfileDto {
    return {
      id: user.id,
      email: user.email,
      nickname: user.nickname,
      role: user.role,
      uiLocale: user.uiLocale,
    };
  }
}
