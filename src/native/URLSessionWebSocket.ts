interface NativeEvents {
  readonly open: { readonly id: number };
  readonly message: {
    readonly id: number;
    readonly text?: string;
    readonly data?: Uint8Array;
  };
  readonly close: {
    readonly id: number;
    readonly code: number;
    readonly reason: string;
    readonly wasClean: boolean;
  };
}

export interface URLSessionWebSocketModule {
  connect(url: string, protocols: ReadonlyArray<string>): number;
  sendText(id: number, text: string): void;
  close(id: number, code: number, reason: string): void;
  addListener<K extends keyof NativeEvents>(
    event: K,
    listener: (event: NativeEvents[K]) => void
  ): { remove(): void };
}

export class URLSessionWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  readyState: 0 | 1 | 2 | 3 = URLSessionWebSocket.CONNECTING;
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose:
    | ((event: { code: number; reason: string; wasClean: boolean }) => void)
    | null = null;

  readonly #id: number;
  readonly #native: URLSessionWebSocketModule;
  readonly #subscriptions: ReadonlyArray<{ remove(): void }>;

  constructor(
    native: URLSessionWebSocketModule,
    url: string,
    protocols: ReadonlyArray<string> = []
  ) {
    this.#native = native;
    this.#id = native.connect(url, protocols);

    this.#subscriptions = [
      native.addListener('open', (event) => {
        if (event.id !== this.#id) return;
        this.handleOpen();
      }),
      native.addListener('message', (event) => {
        if (event.id !== this.#id) return;
        this.handleMessage(event);
      }),
      native.addListener('close', (event) => {
        if (event.id !== this.#id) return;
        this.handleClose(event);
      })
    ];
  }

  send(data: string): void {
    if (this.readyState === URLSessionWebSocket.CONNECTING) {
      throw new Error('InvalidStateError: WebSocket is still connecting');
    }
    if (this.readyState !== URLSessionWebSocket.OPEN) return;
    this.#native.sendText(this.#id, data);
  }

  close(code = 1000, reason = ''): void {
    if (this.readyState >= URLSessionWebSocket.CLOSING) return;
    this.readyState = URLSessionWebSocket.CLOSING;
    this.#native.close(this.#id, code, reason);
  }

  handleOpen(): void {
    if (this.readyState !== URLSessionWebSocket.CONNECTING) return;
    this.readyState = URLSessionWebSocket.OPEN;
    this.onopen?.();
  }

  handleMessage(event: NativeEvents['message']): void {
    if (this.readyState !== URLSessionWebSocket.OPEN) return;
    const bytes = event.data;
    const data = event.text ?? (bytes && bytes.buffer);
    this.onmessage?.({ data });
  }

  handleClose({ code, reason, wasClean }: NativeEvents['close']): void {
    if (this.readyState === URLSessionWebSocket.CLOSED) return;
    this.readyState = URLSessionWebSocket.CLOSED;
    this.unregister();
    this.onclose?.({ code, reason, wasClean });
  }

  unregister(): void {
    for (const subscription of this.#subscriptions) subscription.remove();
  }
}
