import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';

import { Namespace } from 'socket.io';

export const GAME_NAMESPACE = '/v1/game';

/**
 * Real-time game channel. Transport, Origin check and the Redis adapter come
 * from RedisIoAdapter. Handshake authentication and events are added with the
 * rooms and game features (see the shared contracts package).
 */
@WebSocketGateway({ namespace: GAME_NAMESPACE })
export class GameGateway {
  @WebSocketServer()
  server: Namespace;
}
