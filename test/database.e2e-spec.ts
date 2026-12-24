import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';

import { DataSource } from 'typeorm';

import { AppModule } from './../src/app.module.js';

// Needs a running PostgreSQL (npm run docker:local:up) with the DATABASE_* values from .env.
describe('Database (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
    dataSource = app.get<DataSource>(getDataSourceToken());
  });

  afterAll(async () => {
    await app.close();
  });

  it('connects to PostgreSQL', async () => {
    expect(dataSource.isInitialized).toBe(true);
    await expect(dataSource.query('SELECT 1 AS "ok"')).resolves.toEqual([{ ok: 1 }]);
  });

  it('identifies the application to the server', async () => {
    const [row] = await dataSource.query(`SELECT current_setting('application_name') AS "name"`);

    expect(row.name).toBe('alias-game-backend');
  });
});
