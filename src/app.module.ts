import { Module, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_PIPE } from '@nestjs/core';

import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AuthModule } from './auth/auth.module.js';
import { validationExceptionFactory } from './common/index.js';
import { validate } from './config/env.validation.js';
import { DatabaseModule } from './database/database.module.js';
import { EmailModule } from './email/email.module.js';
import { GameModule } from './game/game.module.js';
import { HealthModule } from './health/health.module.js';
import { LoggingModule } from './logging/logging.module.js';
import { QueueModule } from './queue/queue.module.js';
import { RedisModule } from './redis/redis.module.js';
import { UsersModule } from './users/users.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate,
    }),
    LoggingModule,
    DatabaseModule,
    RedisModule,
    QueueModule,
    EmailModule,
    HealthModule,
    UsersModule,
    AuthModule,
    GameModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      // Registered as a provider (not app.useGlobalPipes) so it also applies in e2e tests.
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        // Keep submitted values (passwords included) out of ValidationError objects.
        validationError: { target: false, value: false },
        exceptionFactory: validationExceptionFactory,
      }),
    },
  ],
})
export class AppModule {}
