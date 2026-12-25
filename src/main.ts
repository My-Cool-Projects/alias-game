import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';

import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module.js';
import { configureApp, configureWebSockets } from './app.setup.js';
import { EnvironmentVariables } from './config/env.validation.js';
import { setupSwagger } from './docs/swagger.setup.js';

async function bootstrap() {
  // Startup messages are held until the pino logger is ready, then written through it.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app);
  await configureWebSockets(app);
  app.enableShutdownHooks();

  const config = app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  if (config.get('SWAGGER_ENABLED', { infer: true })) {
    setupSwagger(app);
  }

  await app.listen(config.get('PORT', { infer: true }));
}
await bootstrap();
