import { AddressInfo } from 'node:net';

import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';

import { io, Socket } from 'socket.io-client';

import { AppModule } from './../src/app.module.js';
import { configureApp, configureWebSockets } from './../src/app.setup.js';
import { GAME_NAMESPACE, GameGateway } from './../src/game/game.gateway.js';

// Needs a running Redis (npm run docker:local:up). Matches CORS_ORIGINS in vitest.config.e2e.ts.
const ALLOWED_ORIGIN = 'http://localhost:5173';

async function startApp(): Promise<{ app: INestApplication; url: string }> {
  const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleFixture.createNestApplication();
  configureApp(app);
  await configureWebSockets(app);
  await app.listen(0, '127.0.0.1');

  const { port } = app.getHttpServer().address() as AddressInfo;
  return { app, url: `http://127.0.0.1:${port}${GAME_NAMESPACE}` };
}

function connect(url: string, options: Parameters<typeof io>[1] = {}): Socket {
  return io(url, { transports: ['websocket'], reconnection: false, forceNew: true, ...options });
}

function waitFor<T = unknown>(socket: Socket, event: string): Promise<T> {
  return new Promise((resolve) => socket.once(event, resolve));
}

describe('WebSockets (e2e)', () => {
  let first: { app: INestApplication; url: string };
  let second: { app: INestApplication; url: string };
  const sockets: Socket[] = [];

  beforeAll(async () => {
    // Two instances sharing one Redis, as behind a load balancer.
    first = await startApp();
    second = await startApp();
  });

  afterEach(() => {
    sockets.splice(0).forEach((socket) => socket.disconnect());
  });

  afterAll(async () => {
    await first.app.close();
    await second.app.close();
  });

  it('accepts a WebSocket connection from the frontend origin', async () => {
    const socket = connect(first.url, { extraHeaders: { Origin: ALLOWED_ORIGIN } });
    sockets.push(socket);

    await waitFor(socket, 'connect');
    expect(socket.connected).toBe(true);
  });

  it('rejects a handshake from a foreign origin', async () => {
    const socket = connect(first.url, { extraHeaders: { Origin: 'https://evil.example.com' } });
    sockets.push(socket);

    await expect(waitFor<Error>(socket, 'connect_error')).resolves.toBeInstanceOf(Error);
    expect(socket.connected).toBe(false);
  });

  it('rejects the long-polling transport', async () => {
    const socket = connect(first.url, { transports: ['polling'] });
    sockets.push(socket);

    await expect(waitFor<Error>(socket, 'connect_error')).resolves.toBeInstanceOf(Error);
  });

  it('delivers a broadcast from one instance to a client of another through Redis', async () => {
    const socket = connect(second.url);
    sockets.push(socket);
    await waitFor(socket, 'connect');

    const received = waitFor(socket, 'test:broadcast');
    first.app.get(GameGateway).server.emit('test:broadcast', { from: 'first' });

    await expect(received).resolves.toEqual({ from: 'first' });
  });
});
