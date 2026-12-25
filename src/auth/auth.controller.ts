import { CurrentSession, CurrentUser, Public, type JwtClaims } from '@nestjs/authentication';
import { Body, Controller, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';

import type { CookieOptions, Request, Response } from 'express';

import { ErrorResponseDto, readCookie } from '../common/index.js';
import type { User } from '../users/user.entity.js';
import { ActivationService } from './activation.service.js';
import {
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE_PATH,
  REFRESH_TOKEN_TTL_MS,
} from './auth.constants.js';
import { AccessTokenDto } from './dto/access-token.dto.js';
import { ActivateDto } from './dto/activate.dto.js';
import { ForgotPasswordDto } from './dto/forgot-password.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { RegisterDto } from './dto/register.dto.js';
import { ResendActivationDto } from './dto/resend-activation.dto.js';
import { ResetPasswordDto } from './dto/reset-password.dto.js';
import { LoginService } from './login.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { RegistrationService } from './registration.service.js';
import { SessionTokensService } from './session-tokens.service.js';

/** The refresh token cookie; `clearCookie()` needs the same attributes to remove it. */
const REFRESH_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  // Browsers keep Secure cookies from http://localhost too, so this holds in development.
  secure: true,
  sameSite: 'strict',
  path: REFRESH_TOKEN_COOKIE_PATH,
};

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly activation: ActivationService,
    private readonly loginService: LoginService,
    private readonly sessionTokens: SessionTokensService,
    private readonly passwordReset: PasswordResetService,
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
      ...REFRESH_COOKIE_OPTIONS,
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
    return { accessToken, expiresIn };
  }

  // Public: the access token has usually expired by now; the cookie is the credential.
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(REFRESH_TOKEN_COOKIE)
  @ApiOperation({
    summary: 'Renew the access token',
    description:
      'Spends the refresh token from the `refreshToken` cookie: returns a new access token ' +
      'and sets a new refresh token cookie; the old one stops working. A refresh token sent ' +
      'twice ends the session (it was copied), and the user signs in again. Call it once at ' +
      'a time: two parallel refreshes count as a reuse.',
  })
  @ApiOkResponse({ type: AccessTokenDto, description: 'Renewed; the new cookie is set.' })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description:
      'code REFRESH_TOKEN_INVALID: no cookie, or an unknown, expired, reused or revoked ' +
      'token. code SESSION_REPLACED: the account signed in on another device. ' +
      'code SESSION_ENDED: the session was signed out. The client signs in again.',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'code ACCOUNT_BLOCKED: the account was blocked.',
  })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AccessTokenDto> {
    const { accessToken, expiresIn, refreshToken } = await this.sessionTokens.refresh(
      readCookie(request.headers.cookie, REFRESH_TOKEN_COOKIE),
    );
    response.cookie(REFRESH_TOKEN_COOKIE, refreshToken, {
      ...REFRESH_COOKIE_OPTIONS,
      maxAge: REFRESH_TOKEN_TTL_MS,
    });
    return { accessToken, expiresIn };
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Sign out',
    description:
      'Ends the session: its access and refresh tokens stop working at once, and the ' +
      'refresh token cookie is removed. Needs a valid access token: with an expired one, ' +
      'refresh first.',
  })
  @ApiNoContentResponse({ description: 'Signed out.' })
  @ApiUnauthorizedResponse({
    type: ErrorResponseDto,
    description:
      'code MISSING_CREDENTIALS, UNAUTHORIZED, SESSION_REPLACED or SESSION_ENDED: the ' +
      'session is over already.',
  })
  async logout(
    @CurrentUser() user: User,
    @CurrentSession() claims: JwtClaims,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    // The guard let the token through, so its sid is the active session's.
    await this.sessionTokens.logout(user.id, claims.sid as string);
    response.clearCookie(REFRESH_TOKEN_COOKIE, REFRESH_COOKIE_OPTIONS);
  }

  @Public()
  @Post('password/forgot')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({
    summary: 'Ask for a password reset link',
    description:
      'Emails a link (valid 1 hour, single use) to FRONTEND_URL/reset?token=...; the previous ' +
      'link stops working. An account that is not activated yet gets a new activation link ' +
      'instead, since it has no password to reset.',
  })
  @ApiAcceptedResponse({ description: 'The email is queued.' })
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
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'code ACCOUNT_BLOCKED: the account is blocked; no email is sent.',
  })
  async forgotPassword(@Body() body: ForgotPasswordDto): Promise<void> {
    await this.passwordReset.requestReset(body.email);
  }

  @Public()
  @Post('password/reset')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Set a new password',
    description:
      'Sets the password of the account the reset link belongs to. The link works once. ' +
      'Signs the account out on every device; the user is not signed in: they sign in with ' +
      'the new password.',
  })
  @ApiNoContentResponse({ description: 'Password changed; every session ended.' })
  @ApiBadRequestResponse({
    type: ErrorResponseDto,
    description:
      'Invalid body: code VALIDATION_FAILED; `details` lists `{ field, code }`, with codes ' +
      'such as MIN_STRING_LENGTH_8, PASSWORDS_DO_NOT_MATCH. code TOKEN_INVALID: unknown or ' +
      'already used link. code TOKEN_EXPIRED: the link is older than 1 hour.',
  })
  @ApiForbiddenResponse({
    type: ErrorResponseDto,
    description: 'code ACCOUNT_BLOCKED: the account was blocked after the link was sent.',
  })
  async resetPassword(@Body() body: ResetPasswordDto): Promise<void> {
    await this.passwordReset.resetPassword(body.token, body.password);
  }
}
