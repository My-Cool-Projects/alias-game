import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { REDIS_CLIENT } from './../src/redis/redis.module.js';

// PostgreSQL and Redis come from Testcontainers (test/setup/containers.global-setup.ts).
async function startApp(overrideRedis?: object): Promise<INestApplication<App>> {
  const builder = Test.createTestingModule({ imports: [AppModule] });
  if (overrideRedis) {
    builder.overrideProvider(REDIS_CLIENT).useValue(overrideRedis);
  }

  const app = (await builder.compile()).createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return app;
}

describe('Health checks (e2e)', () => {
  describe('with every dependency up', () => {
    let app: INestApplication<App>;

    beforeAll(async () => {
      app = await startApp();
    });

    afterAll(async () => {
      await app.close();
    });

    it('GET /health answers without checking dependencies', async () => {
      const { body } = await request(app.getHttpServer()).get('/health').expect(200);

      expect(body).toMatchObject({ status: 'ok', details: {} });
    });

    it('GET /ready reports PostgreSQL and Redis as up', async () => {
      const { body } = await request(app.getHttpServer()).get('/ready').expect(200);

      expect(body).toMatchObject({
        status: 'ok',
        details: { database: { status: 'up' }, redis: { status: 'up' } },
      });
    });

    it('serves the probes outside the /api/v1 prefix', async () => {
      await request(app.getHttpServer()).get('/api/v1/health').expect(404);
      await request(app.getHttpServer()).get('/api/health').expect(404);
    });
  });

  describe('with Redis down', () => {
    let app: INestApplication<App>;

    beforeAll(async () => {
      const brokenRedis = {
        ping: () => Promise.reject(new Error('Connection is closed.')),
        quit: () => Promise.resolve('OK'),
        disconnect: () => undefined,
      };
      app = await startApp(brokenRedis);
    });

    afterAll(async () => {
      await app.close();
    });

    it('GET /ready answers 503 and names the failing dependency', async () => {
      const { body } = await request(app.getHttpServer()).get('/ready').expect(503);

      expect(body).toMatchObject({
        status: 'error',
        error: { redis: { status: 'down' } },
        info: { database: { status: 'up' } },
      });
    });

    it('GET /health still answers 200', async () => {
      await request(app.getHttpServer()).get('/health').expect(200);
    });
  });
});
