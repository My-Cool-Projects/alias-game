import { createServer, Server } from 'node:http';
import { Writable } from 'node:stream';

import { pinoHttp } from 'pino-http';
import request from 'supertest';

import { Environment } from '../config/env.validation.js';
import { buildPinoHttpOptions } from './logging.options.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type LogEntry = Record<string, any>;

/** A plain HTTP server logged with the real options; entries are collected instead of printed. */
function startLoggedServer(): { server: Server; entries: LogEntry[] } {
  const entries: LogEntry[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, callback) {
      for (const line of chunk.toString().split('\n').filter(Boolean)) {
        entries.push(JSON.parse(line) as LogEntry);
      }
      callback();
    },
  });
  const logger = pinoHttp(buildPinoHttpOptions({ NODE_ENV: Environment.Test }), stream);

  const server = createServer((req, res) => {
    logger(req, res);
    const status = new URL(req.url ?? '/', 'http://localhost').searchParams.get('status');
    res.statusCode = Number(status ?? 200);
    res.setHeader('set-cookie', 'refresh=secret-refresh-token');
    res.end();
  });

  return { server, entries };
}

describe('buildPinoHttpOptions', () => {
  it.each([
    [Environment.Development, 'debug'],
    [Environment.Production, 'info'],
    [Environment.Test, 'info'],
  ])('defaults the level in %s to %s', (nodeEnv, level) => {
    expect(buildPinoHttpOptions({ NODE_ENV: nodeEnv }).level).toBe(level);
  });

  it('uses LOG_LEVEL when it is set', () => {
    expect(
      buildPinoHttpOptions({ NODE_ENV: Environment.Development, LOG_LEVEL: 'warn' }).level,
    ).toBe('warn');
  });

  it('prints readable logs only in development', () => {
    expect(buildPinoHttpOptions({ NODE_ENV: Environment.Development }).transport).toMatchObject({
      target: 'pino-pretty',
    });
    expect(buildPinoHttpOptions({ NODE_ENV: Environment.Production }).transport).toBeUndefined();
  });

  describe('request logging', () => {
    let server: Server;
    let entries: LogEntry[];

    beforeEach(() => {
      ({ server, entries } = startLoggedServer());
    });

    async function logOf(
      test: request.Test,
    ): Promise<{ entry: LogEntry; response: request.Response }> {
      const response = await test;
      await vi.waitFor(() => expect(entries).toHaveLength(1));
      return { entry: entries[0], response };
    }

    it('redacts credentials in headers', async () => {
      const { entry } = await logOf(
        request(server)
          .get('/')
          .set('Authorization', 'Bearer secret-access-token')
          .set('Cookie', 'refresh=secret-refresh-token'),
      );

      const line = JSON.stringify(entry);
      expect(line).not.toContain('secret-access-token');
      expect(line).not.toContain('secret-refresh-token');
      expect(entry.req.headers.authorization).toBe('[Redacted]');
      expect(entry.req.headers.cookie).toBe('[Redacted]');
      expect(entry.res.headers['set-cookie']).toBe('[Redacted]');
    });

    it('keeps a UUID request ID sent by the client and returns it', async () => {
      const id = '0b7f2b8e-6c1d-4f5a-9e3b-2a1c4d5e6f70';
      const { entry, response } = await logOf(request(server).get('/').set('X-Request-Id', id));

      expect(entry.req.id).toBe(id);
      expect(response.headers['x-request-id']).toBe(id);
    });

    it('replaces a request ID that is not a UUID', async () => {
      const { entry, response } = await logOf(
        request(server).get('/').set('X-Request-Id', 'fake" injected'),
      );

      expect(entry.req.id).toMatch(UUID);
      expect(response.headers['x-request-id']).toBe(entry.req.id);
    });

    it.each([
      [200, 30],
      [404, 40],
      [503, 50],
    ])('logs a %i response at level %i', async (status, level) => {
      const { entry } = await logOf(request(server).get(`/?status=${status}`));

      expect(entry.level).toBe(level);
    });
  });
});
