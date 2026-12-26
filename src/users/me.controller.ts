import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, Get, Patch } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ErrorResponseDto } from '../common/index.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UserProfileDto } from './dto/user-profile.dto.js';
import { ProfileService } from './profile.service.js';
import type { User } from './user.entity.js';

const UNAUTHORIZED_DESCRIPTION =
  'code MISSING_CREDENTIALS: no `Authorization: Bearer` header. code UNAUTHORIZED: the ' +
  'token is invalid or expired, or the account is blocked or deleted. code ' +
  'SESSION_REPLACED or SESSION_ENDED: the session is over. The client refreshes the ' +
  'token or signs in again.';

/** The signed-in user's own account. */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class MeController {
  constructor(private readonly profile: ProfileService) {}

  @Get()
  @ApiOperation({ summary: "The signed-in user's account" })
  @ApiOkResponse({ type: UserProfileDto })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto, description: UNAUTHORIZED_DESCRIPTION })
  me(@CurrentUser() user: User): UserProfileDto {
    return UserProfileDto.of(user);
  }

  @Patch()
  @ApiOperation({
    summary: "Change the signed-in user's nickname or interface language",
    description:
      'Send at least one field; a field left out stays as it is. Returns the account as ' +
      'stored afterwards.',
  })
  @ApiOkResponse({ type: UserProfileDto })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'code VALIDATION_FAILED; `details` lists `{ field, code }`, with codes such as ' +
      'MIN_STRING_LENGTH_3, INVALID_NICKNAME_CHARACTERS, INVALID_LOCALE, PROPERTY_NOT_ALLOWED ' +
      '(e.g. `email`), or NOTHING_TO_UPDATE with `field` "" for a body without fields.',
  })
  @ApiUnauthorizedResponse({ type: ErrorResponseDto, description: UNAUTHORIZED_DESCRIPTION })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'code NICKNAME_TAKEN: another account has this nickname (regardless of case).',
  })
  async update(@CurrentUser() user: User, @Body() body: UpdateProfileDto): Promise<UserProfileDto> {
    const updated = await this.profile.update(user.id, {
      nickname: body.nickname,
      uiLocale: body.uiLocale,
    });
    return UserProfileDto.of(updated);
  }
}
