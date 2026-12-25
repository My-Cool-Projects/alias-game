import type { AddressInfo } from 'node:net';

import { Logger as NestLogger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';

import { Logger } from 'nestjs-pino';

import { AppModule } from './app.module.js';
import { configureApp, configureWebSockets } from './app.setup.js';
import { EnvironmentVariables } from './config/env.validation.js';
import { setupSwagger, SWAGGER_PATH } from './docs/swagger.setup.js';

async function bootstrap() {
  // Startup messages are held until the pino logger is ready, then written through it.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  configureApp(app);
  await configureWebSockets(app);
  app.enableShutdownHooks();

  const config = app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  const swaggerEnabled = config.get('SWAGGER_ENABLED', { infer: true });
  if (swaggerEnabled) {
    setupSwagger(app);
  }

  await app.listen(config.get('PORT', { infer: true }));

  // The port actually bound: differs from PORT when PORT=0 picks a free one.
  const { port } = app.getHttpServer().address() as AddressInfo;
  const logger = new NestLogger('Bootstrap');
  logger.log(`Listening on http://localhost:${port}`);
  if (swaggerEnabled) {
    logger.log(`Swagger UI on http://localhost:${port}/${SWAGGER_PATH}`);
  }
}
await bootstrap();
