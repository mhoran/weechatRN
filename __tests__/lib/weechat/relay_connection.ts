import type { ConnectionError } from '../../../src/lib/weechat/connection';
import WeechatRelayConnection from '../../../src/lib/weechat/relay_connection';
import * as WebSocketCompat from '../../../src/native/WebSocket';
import {
  disconnectAction,
  fetchVersionAction
} from '../../../src/store/actions';

const mockWebSocket = jest.fn(function () {
  this.readyState = WebSocket.OPEN;
  this.send = jest.fn();
  this.close = jest.fn(() => {
    this.readyState = WebSocket.CLOSED;
    this.onclose?.({ code: 1000 });
  });
  return this;
});

describe(WeechatRelayConnection, () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest
      .spyOn(WebSocketCompat, 'createWebSocket')
      .mockImplementation(() => new mockWebSocket());
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('calls onError when authentication fails', () => {
    const onSuccess = jest.fn();
    const onError = jest.fn();
    const connection = new WeechatRelayConnection(
      jest.fn(),
      'example.com',
      null,
      'changeme',
      true,
      onSuccess,
      onError
    );
    connection.connect();

    mockWebSocket.mock.instances[0].onopen();

    expect(mockWebSocket.mock.instances[0].send).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('init password=changeme,compression=off')
    );

    expect(mockWebSocket.mock.instances[0].send).toHaveBeenNthCalledWith(
      2,
      '(version) info version\n'
    );

    mockWebSocket.mock.instances[0].onclose({ code: 1001 });

    expect(onError).toHaveBeenCalledWith(
      false,
      expect.objectContaining<ConnectionError>({
        message: expect.any(Function)
      })
    );
    expect(onError.mock.calls[0][1].message()).toMatch(
      /Failed to authenticate with weechat relay/
    );
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it('calls onSuccess when authentication succeeds', () => {
    const dispatch = jest.fn();
    const onSuccess = jest.fn();
    const onError = jest.fn();
    const connection = new WeechatRelayConnection(
      dispatch,
      'example.com',
      null,
      'changeme',
      true,
      onSuccess,
      onError
    );
    connection.connect();

    mockWebSocket.mock.instances[0].onopen();

    expect(mockWebSocket.mock.instances[0].send).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('init password=changeme,compression=off')
    );

    expect(mockWebSocket.mock.instances[0].send).toHaveBeenNthCalledWith(
      2,
      '(version) info version\n'
    );

    mockWebSocket.mock.instances[0].onmessage({
      data: Buffer.from(
        '\x00\x00\x00\x27\x00\x00\x00\x00\x07\x76\x65\x72\x73\x69\x6f\x6e\x69\x6e\x66\x00\x00\x00\x07\x76\x65\x72\x73\x69\x6f\x6e\x00\x00\x00\x05\x34\x2e\x31\x2e\x32'
      )
    });

    expect(onSuccess).toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
    expect(dispatch).toHaveBeenCalledWith(fetchVersionAction('4.1.2'));
  });

  describe('disconnect', () => {
    it('closes the WebSocket', () => {
      const dispatch = jest.fn();
      const connection = new WeechatRelayConnection(
        dispatch,
        'example.com',
        null,
        'changeme',
        true,
        jest.fn(),
        jest.fn()
      );
      connection.connect();

      expect(mockWebSocket.mock.instances).toHaveLength(1);

      mockWebSocket.mock.instances[0].onopen();
      mockWebSocket.mock.instances[0].onmessage({
        data: Buffer.from(
          '\x00\x00\x00\x27\x00\x00\x00\x00\x07\x76\x65\x72\x73\x69\x6f\x6e\x69\x6e\x66\x00\x00\x00\x07\x76\x65\x72\x73\x69\x6f\x6e\x00\x00\x00\x05\x34\x2e\x31\x2e\x32'
        )
      });

      connection.disconnect();

      expect(mockWebSocket.mock.instances[0].onopen).toBeNull();
      expect(mockWebSocket.mock.instances[0].onmessage).toBeNull();
      expect(mockWebSocket.mock.instances[0].onclose).toBeNull();
      expect(mockWebSocket.mock.instances[0].close).toHaveBeenCalled();
      expect(dispatch).toHaveBeenCalledTimes(2);
      expect(dispatch).toHaveBeenNthCalledWith(2, disconnectAction());
      expect(mockWebSocket.mock.instances).toHaveLength(1);
    });

    it('reconnects on error', () => {
      const dispatch = jest.fn();
      const onError = jest.fn();
      const connection = new WeechatRelayConnection(
        dispatch,
        'example.com',
        null,
        'changeme',
        true,
        jest.fn(),
        onError
      );
      connection.connect();

      expect(mockWebSocket.mock.instances).toHaveLength(1);

      mockWebSocket.mock.instances[0].onopen();
      mockWebSocket.mock.instances[0].onmessage({
        data: Buffer.from(
          '\x00\x00\x00\x27\x00\x00\x00\x00\x07\x76\x65\x72\x73\x69\x6f\x6e\x69\x6e\x66\x00\x00\x00\x07\x76\x65\x72\x73\x69\x6f\x6e\x00\x00\x00\x05\x34\x2e\x31\x2e\x32'
        )
      });
      mockWebSocket.mock.instances[0].onclose({ code: 1006 });

      expect(onError).toHaveBeenCalledWith(
        true,
        expect.objectContaining<ConnectionError>({
          message: expect.any(Function)
        })
      );
      expect(onError.mock.calls[0][1].message()).toMatch(
        /Failed to connect to weechat relay/
      );
      expect(dispatch).toHaveBeenCalledTimes(2);
      expect(dispatch).toHaveBeenNthCalledWith(2, disconnectAction());
      expect(mockWebSocket.mock.instances).toHaveLength(2);
    });
  });

  describe('send', () => {
    it('does not send the message when disconnected', () => {
      const dispatch = jest.fn();
      const connection = new WeechatRelayConnection(
        dispatch,
        'example.com',
        null,
        'changeme',
        true,
        jest.fn(),
        jest.fn()
      );
      connection.connect();

      expect(mockWebSocket.mock.instances).toHaveLength(1);

      mockWebSocket.mock.instances[0].onopen();
      mockWebSocket.mock.instances[0].onmessage({
        data: Buffer.from(
          '\x00\x00\x00\x27\x00\x00\x00\x00\x07\x76\x65\x72\x73\x69\x6f\x6e\x69\x6e\x66\x00\x00\x00\x07\x76\x65\x72\x73\x69\x6f\x6e\x00\x00\x00\x05\x34\x2e\x31\x2e\x32'
        )
      });

      connection.disconnect();

      connection.send(
        '(input) input 0x845963200 This message should not be sent.'
      );
      expect(mockWebSocket.mock.instances[0].send).not.toHaveBeenCalledWith(
        '(input) input 0x845963200 This message should not be sent.'
      );
    });
  });
});
