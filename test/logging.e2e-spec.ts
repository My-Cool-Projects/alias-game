import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Log output itself is covered by src/logging/logging.options.spec.ts;
// LOG_LEVEL=silent in vitest.config.e2e.ts keeps it out of the test output.
describe('Request logging (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(['/api/v1', '/health', '/ready', '/api/v1/missing'])(
    'returns a generated X-Request-Id for %s',
    async (path) => {
      const response = await request(app.getHttpServer()).get(path);

      expect(response.headers['x-request-id']).toMatch(UUID);
    },
  );

  it('returns the request ID sent by the client', async () => {
    const id = '0b7f2b8e-6c1d-4f5a-9e3b-2a1c4d5e6f70';
    const response = await request(app.getHttpServer()).get('/health').set('X-Request-Id', id);

    expect(response.headers['x-request-id']).toBe(id);
  });
});
