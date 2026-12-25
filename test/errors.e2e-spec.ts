import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';

import request from 'supertest';
import { App } from 'supertest/types.js';

import { AppModule } from './../src/app.module.js';
import { configureApp } from './../src/app.setup.js';

/** Every HTTP error answers { statusCode, code, message, details? } (ApiExceptionFilter). */
describe('Error responses (e2e)', () => {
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

  it('answers an unknown route with NOT_FOUND', async () => {
    const { body } = await request(app.getHttpServer()).get('/api/v1/nowhere').expect(404);

    expect(body).toEqual({
      statusCode: 404,
      code: 'NOT_FOUND',
      message: 'Cannot GET /api/v1/nowhere',
    });
  });

  it('answers malformed JSON with BAD_REQUEST', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('content-type', 'application/json')
      .send('{"email":')
      .expect(400);

    expect(body).toMatchObject({ statusCode: 400, code: 'BAD_REQUEST' });
    expect(Object.keys(body).sort()).toEqual(['code', 'message', 'statusCode']);
  });

  it('answers an invalid body with VALIDATION_FAILED and the field errors in details', async () => {
    const { body } = await request(app.getHttpServer())
      .post('/api/v1/auth/activate')
      .send({ token: '', password: 'short', passwordConfirmation: 'short' })
      .expect(400);

    expect(body).toEqual({
      statusCode: 400,
      code: 'VALIDATION_FAILED',
      message: 'Validation failed',
      details: [
        { field: 'token', code: 'MUST_NOT_BE_EMPTY' },
        { field: 'password', code: 'MIN_STRING_LENGTH_8' },
      ],
    });
  });
});
