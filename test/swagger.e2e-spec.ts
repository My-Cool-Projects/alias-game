import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';
import { setupSwagger } from './../src/docs/swagger.setup.js';

describe('Swagger (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    setupSwagger(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the OpenAPI document with versioned routes and its own route', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/docs-json').expect(200);

    expect(body.info.title).toBe('Alias Online API');
    expect(Object.keys(body.paths)).toEqual(expect.arrayContaining(['/api/v1', '/api/docs-json']));
    expect(body.components.securitySchemes.bearer).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });
  });

  it('serves Swagger UI without inline scripts, so the default CSP does not block it', async () => {
    const response = await request(app.getHttpServer()).get('/api/docs').expect(200);

    expect(response.headers['content-type']).toContain('text/html');
    expect(response.text).not.toMatch(/<script>(?!\s*<\/script>)/);
  });

  it.each(['/docs', '/docs-json', '/api/v1/docs'])(
    'does not serve the docs at %s',
    async (path) => {
      await request(app.getHttpServer()).get(path).expect(404);
    },
  );
});
