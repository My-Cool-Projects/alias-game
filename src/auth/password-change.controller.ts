import { CurrentUser } from '@nestjs/authentication';
import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import { ErrorResponseDto } from '../common/index.js';
import type { User } from '../users/user.entity.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { PasswordChangeService } from './password-change.service.js';

/**
 * /me/password: here, not in the users module's MeController, because the
 * auth module imports users (the other way round would be a cycle).
 */
@ApiTags('me')
@ApiBearerAuth()
@Controller('me')
export class PasswordChangeController {
  constructor(private readonly passwordChange: PasswordChangeService) {}

  @Post('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Change the password',
    description:
      'Sets a new password after checking the current one. The session stays signed in: ' +
      'its access and refresh tokens keep working.',
  })
  @ApiNoContentResponse({ description: 'Password changed.' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'code INVALID_CURRENT_PASSWORD: the current password is wrong. code VALIDATION_FAILED; ' +
      '`details` lists `{ field, code }`, with codes such as MUST_NOT_BE_EMPTY, ' +
      'MIN_STRING_LENGTH_8, PASSWORDS_DO_NOT_MATCH.',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description:
      'code MISSING_CREDENTIALS, UNAUTHORIZED, SESSION_REPLACED or SESSION_ENDED: no valid ' +
      'session. The client refreshes the token or signs in again.',
  })
  async change(@CurrentUser() user: User, @Body() body: ChangePasswordDto): Promise<void> {
    await this.passwordChange.change(user, body.currentPassword, body.password);
  }
}
