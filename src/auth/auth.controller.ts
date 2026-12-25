import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';

import { ActivationService } from './activation.service.js';
import { ActivateDto } from './dto/activate.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendActivationDto } from './dto/resend-activation.dto.js';
import { RegistrationService } from './registration.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly activation: ActivationService,
  ) {}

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
  @ApiBadRequestResponse({
    description:
      'Invalid body: `message` lists `{ field, code }` items (code: ValidationErrorCode), e.g. INVALID_EMAIL, ' +
      'MIN_STRING_LENGTH_3, INVALID_NICKNAME_CHARACTERS, DATA_CONSENT_REQUIRED, INVALID_LOCALE.',
  })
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

  @Post('activate')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Activate an account',
    description:
      'Sets the password of the account the activation link belongs to. The link works once. ' +
      'The user is not signed in: they sign in with the new password.',
  })
  @ApiNoContentResponse({ description: 'Account activated.' })
  @ApiBadRequestResponse({
    description:
      'Invalid body: `message` lists `{ field, code }` items (code: ValidationErrorCode), e.g. MIN_STRING_LENGTH_8, ' +
      'PASSWORDS_DO_NOT_MATCH. errorCode "token_invalid": unknown or ' +
      'already used link. errorCode "token_expired": the link is older than 24 hours.',
  })
  async activate(@Body() body: ActivateDto): Promise<void> {
    await this.activation.activate(body.token, body.password);
  }

  @Post('activation/resend')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Send the activation link again',
    description: 'Emails a new activation link; the previous one stops working.',
  })
  @ApiAcceptedResponse({ description: 'The activation email is queued.' })
  @ApiBadRequestResponse({
    description:
      'Invalid body: `message` lists `{ field, code }` items (code: ValidationErrorCode), e.g. INVALID_EMAIL.',
  })
  @ApiNotFoundResponse({
    description: 'errorCode "account_not_found": no account with this email.',
  })
  @ApiConflictResponse({ description: 'errorCode "already_activated": the account is active.' })
  async resendActivation(@Body() body: ResendActivationDto): Promise<void> {
    await this.activation.resend(body.email);
  }
}
