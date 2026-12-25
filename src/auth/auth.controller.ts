import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { RegisterDto } from './dto/register.dto.js';
import { RegistrationService } from './registration.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly registration: RegistrationService) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Register an account',
    description:
      'Creates an account without a password and emails an activation link (valid 24 hours, ' +
      'single use) to FRONTEND_URL/activate?token=... The account cannot sign in until it is ' +
      'activated. Registering again with the email of an account that is not activated yet ' +
      'sends a new link, replaces the nickname and invalidates the previous link.',
  })
  @ApiAcceptedResponse({
    description: 'Account created or updated; the activation email is queued.',
  })
  @ApiBadRequestResponse({ description: 'Invalid body, or dataConsent is not true.' })
  @ApiConflictResponse({
    description:
      'errorCode "email_taken": an activated account has this email. ' +
      'errorCode "nickname_taken": another account has this nickname (regardless of case).',
  })
  async register(@Body() body: RegisterDto): Promise<void> {
    await this.registration.register({
      email: body.email,
      nickname: body.nickname,
      uiLocale: body.uiLocale,
    });
  }
}
