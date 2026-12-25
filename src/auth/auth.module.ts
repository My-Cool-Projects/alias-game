import { PasswordHasher } from '@nestjs/authentication';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { EmailModule } from '../email/email.module.js';
import { UsersModule } from '../users/users.module.js';
import { ActivationLinksService } from './activation-links.service.js';
import { ActivationService } from './activation.service.js';
import { AuthController } from './auth.controller.js';
import { EmailToken } from './email-token.entity.js';
import { EmailTokensRepository } from './email-tokens.repository.js';
import { RefreshTokenFamily } from './refresh-token-family.entity.js';
import { RefreshToken } from './refresh-token.entity.js';
import { RefreshTokensStore } from './refresh-tokens.store.js';
import { RegistrationService } from './registration.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([EmailToken, RefreshTokenFamily, RefreshToken]),
    UsersModule,
    EmailModule,
  ],
  controllers: [AuthController],
  providers: [
    RegistrationService,
    ActivationService,
    ActivationLinksService,
    EmailTokensRepository,
    // Registered with AuthenticationStorage once sign-in adds AuthenticationModule.
    RefreshTokensStore,
    // scrypt with the package's defaults (OWASP: N=2^17, r=8, p=1). Provided here
    // until AuthenticationModule (sign-in) provides it; tests use a cheaper one.
    { provide: PasswordHasher, useFactory: () => new PasswordHasher() },
  ],
})
export class AuthModule {}
