import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

import { EmailModule } from '../email/email.module.js';
import { UsersModule } from '../users/users.module.js';
import { ActivationLinksService } from './activation-links.service.js';
import { AuthController } from './auth.controller.js';
import { EmailToken } from './email-token.entity.js';
import { EmailTokensRepository } from './email-tokens.repository.js';
import { RegistrationService } from './registration.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([EmailToken]), UsersModule, EmailModule],
  controllers: [AuthController],
  providers: [RegistrationService, ActivationLinksService, EmailTokensRepository],
})
export class AuthModule {}
