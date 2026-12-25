import { Public } from '@nestjs/authentication';
import { Body, Controller, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import type { Response } from 'express';

import { ErrorResponseDto } from '../common/index.js';
import { ActivationService } from './activation.service.js';
import {
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE_PATH,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants.js';
import { AccessTokenDto } from './dto/access-token.dto.js';
import { ActivateDto } from './dto/activate.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendActivationDto } from './dto/resend-activation.dto.js';
import { LoginService } from './login.service.js';
import { RegistrationService } from './registration.service.js';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly activation: ActivationService,
    private readonly loginService: LoginService,
  ) {}

  @Public()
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
    type: ErrorResponseDto,
    description:
      'Invalid body: code VALIDATION_FAILED; `details` lists `{ field, code }`, with codes ' +
      'such as INVALID_EMAIL, MIN_STRING_LENGTH_3, INVALID_NICKNAME_CHARACTERS, ' +
      'DATA_CONSENT_REQUIRED, INVALID_LOCALE.',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description:
      'code EMAIL_TAKEN: an activated account has this email. ' +
      'code NICKNAME_TAKEN: another account has this nickname (regardless of case).',
  })
  async register(@Body() body: RegisterDto): Promise<void> {
    await this.registration.register({
      email: body.email,
      nickname: body.nickname,
      uiLocale: body.uiLocale,
    });
  }

  @Public()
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
    type: ErrorResponseDto,
    description:
      'Invalid body: code VALIDATION_FAILED; `details` lists `{ field, code }`, with codes ' +
      'such as MIN_STRING_LENGTH_8, PASSWORDS_DO_NOT_MATCH. code TOKEN_INVALID: unknown or ' +
      'already used link. code TOKEN_EXPIRED: the link is older than 24 hours.',
  })
  async activate(@Body() body: ActivateDto): Promise<void> {
    await this.activation.activate(body.token, body.password);
  }

  @Public()
  @Post('activation/resend')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Send the activation link again',
    description: 'Emails a new activation link; the previous one stops working.',
  })
  @ApiAcceptedResponse({ description: 'The activation email is queued.' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'Invalid body: code VALIDATION_FAILED; `details` lists `{ field, code }`, ' +
      'with codes such as INVALID_EMAIL.',
  })
  @ApiNotFoundResponse({
    type: ErrorResponseDto,
    description: 'code ACCOUNT_NOT_FOUND: no account with this email.',
  })
  @ApiConflictResponse({
    type: ErrorResponseDto,
    description: 'code ALREADY_ACTIVATED: the account is active.',
  })
  async resendActivation(@Body() body: ResendActivationDto): Promise<void> {
    await this.activation.resend(body.email);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Sign in',
    description:
      'Checks the email and password of an activated account. Returns an access token ' +
      '(15 minutes) for `Authorization: Bearer`, and sets the refresh token (14 days; a ' +
      'sign-in lasts at most 30 days) as the cookie `refreshToken` (HttpOnly; Secure; ' +
      'SameSite=Strict; Path=/api/v1/auth), which the browser sends to the auth routes only.',
  })
  @ApiOkResponse({ type: AccessTokenDto, description: 'Signed in; the cookie is set.' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'Invalid body: code VALIDATION_FAILED; `details` lists `{ field, code }`, with codes ' +
      'such as INVALID_EMAIL, MUST_NOT_BE_EMPTY.',
  })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description: 'code INVALID_CREDENTIALS: no account with this email, or a wrong password.',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description:
      'code ACCOUNT_NOT_ACTIVATED: the account exists but is not activated (whatever the ' +
      'password). code ACCOUNT_BLOCKED: the password is right, but the account is blocked.',
  })
  async login(
    @Body() body: LoginDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AccessTokenDto> {
    const { accessToken, expiresIn, refreshToken } = await this.loginService.login(
      body.email,
      body.password,
    );
    response.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      httpOnly: true,
      // Browsers keep Secure cookies from http://localhost too, so this holds in development.
      secure: true,
      sameSite: 'strict',
      path: REFRESH_TOKEN_COOKIE_PATH,
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
    return { accessToken, expiresIn };
  }
}
