import { requireNativeModule } from 'expo';
import type { URLSessionWebSocketModule } from './URLSessionWebSocket';
import { URLSessionWebSocket } from './URLSessionWebSocket';
import type { WebSocketCompat } from './WebSocket';

const URLSessionWebSocketModule =
  requireNativeModule<URLSessionWebSocketModule>('URLSessionWebSocket');

export function createWebSocket(
  url: string,
  protocols?: string[]
): WebSocketCompat {
  return new URLSessionWebSocket(URLSessionWebSocketModule, url, protocols);
}
