import type { IncomingMessage } from 'node:http';

import { INestApplicationContext, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';

import { createAdapter } from '@socket.io/redis-adapter';
import { Redis } from 'ioredis';
import { Server, ServerOptions } from 'socket.io';

import { RedisConnectionOptions } from '../redis/redis.options.js';

/** Largest message a client may send. Chat messages are at most 1000 characters. */
const MAX_MESSAGE_BYTES = 16 * 1024;

export interface RedisIoAdapterOptions {
  redis: RedisConnectionOptions;
  /** Browser origins allowed to open a socket; the same list as CORS_ORIGINS. */
  allowedOrigins: string[];
}

/**
 * Browsers always send Origin on a WebSocket handshake, and CORS does not apply
 * to WebSockets, so a foreign page could otherwise open a socket. Clients
 * without Origin (not browsers) pass here and are authenticated by token later.
 */
export function isOriginAllowed(origin: string | undefined, allowedOrigins: string[]): boolean {
  return origin === undefined || allowedOrigins.includes(origin);
}

/**
 * Socket.IO adapter that shares rooms and broadcasts between application
 * instances through Redis pub/sub, accepts only the WebSocket transport and
 * checks the Origin of every handshake.
 */
export class RedisIoAdapter extends IoAdapter {
  private readonly redisLogger = new Logger(RedisIoAdapter.name);
  private readonly clients: Redis[] = [];
  private adapterConstructor: ReturnType<typeof createAdapter> | undefined;

  constructor(
    app: INestApplicationContext,
    private readonly options: RedisIoAdapterOptions,
  ) {
    super(app);
  }

  /** Must be awaited before app.useWebSocketAdapter() and app.listen(). */
  async connectToRedis(): Promise<void> {
    const pubClient = new Redis({ ...this.options.redis, lazyConnect: true });
    const subClient = pubClient.duplicate();

    for (const client of [pubClient, subClient]) {
      // Without a listener ioredis reports errors as unhandled; it reconnects on its own.
      client.on('error', (error: Error) => this.redisLogger.error(`Redis error: ${error.message}`));
      this.clients.push(client);
    }

    await Promise.all([pubClient.connect(), subClient.connect()]);
    this.adapterConstructor = createAdapter(pubClient, subClient);
  }

  override createIOServer(port: number | undefined, options?: ServerOptions): Server {
    if (!this.adapterConstructor) {
      throw new Error('RedisIoAdapter.connectToRedis() must be awaited before the server starts');
    }

    const { allowedOrigins } = this.options;
    const server = super.createIOServer(port, {
      ...options,
      // WebSocket only: no long-polling, so no sticky sessions are needed behind a load balancer.
      transports: ['websocket'],
      serveClient: false,
      maxHttpBufferSize: MAX_MESSAGE_BYTES,
      allowRequest: (request: IncomingMessage, callback) => {
        callback(null, isOriginAllowed(request.headers.origin, allowedOrigins));
      },
    } as ServerOptions);

    server.adapter(this.adapterConstructor);
    return server;
  }

  /** Called by Nest when the application closes, after the socket servers are closed. */
  override async dispose(): Promise<void> {
    await super.dispose();
    await Promise.all(this.clients.map((client) => client.quit().catch(() => client.disconnect())));
    this.clients.length = 0;
  }
}
