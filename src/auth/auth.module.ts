import { AuthenticationModule } from '@nestjs/authentication';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';

import type { AppConfig } from '../config/config.types.js';
import { EmailModule } from '../email/email.module.js';
import { UsersModule } from '../users/users.module.js';
import { AccessTokenAuth } from './access-token.auth.js';
import { ActivationLinksService } from './activation-links.service.js';
import { ActivationService } from './activation.service.js';
import { ActiveSessionService } from './active-session.service.js';
import { ACCESS_TOKEN_TTL, REFRESH_FAMILY_TTL, REFRESH_TOKEN_TTL } from './auth.constants.js';
import { AuthController } from './auth.controller.js';
import { EmailToken } from './email-token.entity.js';
import { EmailTokensRepository } from './email-tokens.repository.js';
import { LoginService } from './login.service.js';
import { PasswordChangeController } from './password-change.controller.js';
import { PasswordChangeService } from './password-change.service.js';
import { PasswordResetLinksService } from './password-reset-links.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { RefreshTokenFamily } from './refresh-token-family.entity.js';
import { RefreshToken } from './refresh-token.entity.js';
import { RefreshTokensStore } from './refresh-tokens.store.js';
import { RegistrationService } from './registration.service.js';
import { SessionTokensService } from './session-tokens.service.js';

@Module({
  imports: [
    // Global: its guard puts every route behind sign-in (open ones carry
    // @Public()), and it provides PasswordHasher (scrypt, the package's
    // defaults: N=2^17, r=8, p=1) and TokenService.
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: AppConfig) => ({
        accessToken: {
          key: config.get('ACCESS_TOKEN_SECRET', { infer: true }),
          ttl: ACCESS_TOKEN_TTL,
        },
        refreshToken: { ttl: REFRESH_TOKEN_TTL, absoluteTtl: REFRESH_FAMILY_TTL },
      }),
    }),
    TypeOrmModule.forFeature([EmailToken, RefreshTokenFamily, RefreshToken]),
    UsersModule,
    EmailModule,
  ],
  controllers: [AuthController, PasswordChangeController],
  providers: [
    RegistrationService,
    ActivationService,
    ActivationLinksService,
    EmailTokensRepository,
    LoginService,
    SessionTokensService,
    PasswordResetService,
    PasswordChangeService,
    PasswordResetLinksService,
    ActiveSessionService,
    AccessTokenAuth,
    RefreshTokensStore,
  ],
})
export class AuthModule {}
