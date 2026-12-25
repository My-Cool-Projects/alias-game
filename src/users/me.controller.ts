import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ErrorResponseDto } from '../common/index.js';
import { UserProfileDto } from './dto/user-profile.dto.js';
import type { User } from './user.entity.js';

/** The signed-in user's own account. */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  @Get()
  @ApiOperation({ summary: "The signed-in user's account" })
  @ApiOkResponse({ type: UserProfileDto })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description:
      'code MISSING_CREDENTIALS: no `Authorization: Bearer` header. code UNAUTHORIZED: the ' +
      'token is invalid or expired, or the account is blocked or deleted. Either way the ' +
      'client refreshes the token or signs in again.',
  })
  me(@CurrentUser() user: User): UserProfileDto {
    return UserProfileDto.of(user);
  }
}
