import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

// Matches CORS_ORIGINS in vitest.config.e2e.ts.
const ALLOWED_ORIGIN = 'http://localhost:5173';
const FOREIGN_ORIGIN = 'https://evil.example.com';

describe('HTTP security (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('security headers', () => {
    it('sets them on regular responses and hides X-Powered-By', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1').expect(200);

      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['content-security-policy']).toBeDefined();
      expect(response.headers['x-powered-by']).toBeUndefined();
    });

    it('sets them on 404 responses', async () => {
      const response = await request(app.getHttpServer()).get('/api/v1/missing').expect(404);

      expect(response.headers['x-content-type-options']).toBe('nosniff');
    });
  });

  describe('CORS', () => {
    it('allows a configured origin with credentials', async () => {
      const response = await request(app.getHttpServer())
        .options('/api/v1')
        .set('Origin', ALLOWED_ORIGIN)
        .set('Access-Control-Request-Method', 'POST')
        .expect(204);

      expect(response.headers['access-control-allow-origin']).toBe(ALLOWED_ORIGIN);
      expect(response.headers['access-control-allow-credentials']).toBe('true');
    });

    it('does not allow a foreign origin', async () => {
      const response = await request(app.getHttpServer())
        .options('/api/v1')
        .set('Origin', FOREIGN_ORIGIN)
        .set('Access-Control-Request-Method', 'POST');

      expect(response.headers['access-control-allow-origin']).toBeUndefined();
    });
  });

  describe('CSRF', () => {
    it('rejects a cross-site state-changing request', async () => {
      await request(app.getHttpServer())
        .post('/api/v1')
        .set('Origin', FOREIGN_ORIGIN)
        .set('Sec-Fetch-Site', 'cross-site')
        .expect(403);
    });

    it('rejects a foreign Origin when Sec-Fetch-Site is missing', async () => {
      await request(app.getHttpServer()).post('/api/v1').set('Origin', FOREIGN_ORIGIN).expect(403);
    });

    it('lets a trusted frontend origin through', async () => {
      // No POST route exists yet: 404 means the request passed the CSRF check.
      await request(app.getHttpServer())
        .post('/api/v1')
        .set('Origin', ALLOWED_ORIGIN)
        .set('Sec-Fetch-Site', 'cross-site')
        .expect(404);
    });

    it('does not block safe methods', async () => {
      await request(app.getHttpServer())
        .get('/api/v1')
        .set('Origin', FOREIGN_ORIGIN)
        .set('Sec-Fetch-Site', 'cross-site')
        .expect(200);
    });
  });
});
