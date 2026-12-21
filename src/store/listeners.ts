import type { ListenerEffectAPI } from '@reduxjs/toolkit';
import { isAnyOf } from '@reduxjs/toolkit';
import type { AppDispatch, StoreState } from '.';
import type RelayClient from '../lib/weechat/client';
import {
  bufferNotificationAction,
  disconnectAction,
  fetchBuffersAction,
  pendingBufferNotificationAction,
  pingAction,
  pongAction,
  pongTimeoutAction
} from './actions';

export const PendingBufferNotificationListener = (client: RelayClient) => ({
  actionCreator: pendingBufferNotificationAction,
  effect: async (
    action: ReturnType<typeof pendingBufferNotificationAction>,
    listenerApi: ListenerEffectAPI<StoreState, AppDispatch>
  ) => {
    listenerApi.cancelActiveListeners();

    let reallyConnected = false;

    if (client.isConnected()) {
      const responsePromise = listenerApi.take(
        isAnyOf(pongAction, pongTimeoutAction, disconnectAction)
      );
      listenerApi.dispatch(pingAction());
      const [responseAction] = await responsePromise;
      reallyConnected = pongAction.match(responseAction);
    }
    if (!reallyConnected) {
      await listenerApi.condition(fetchBuffersAction.match);
    }

    const buffer = Object.values(listenerApi.getState().buffers).find(
      (buffer) => buffer._id === action.payload.bufferId
    );
    if (!buffer) return;

    listenerApi.dispatch(
      bufferNotificationAction({
        ...action.payload,
        bufferId: buffer.id
      })
    );
  }
});

export const PingListener = (client: RelayClient) => ({
  actionCreator: pingAction,
  effect: async (
    action: ReturnType<typeof pingAction>,
    listenerApi: ListenerEffectAPI<StoreState, AppDispatch>
  ) => {
    listenerApi.cancelActiveListeners();

    client.ping();
    const result = await listenerApi.take(
      isAnyOf(pongAction, disconnectAction),
      5000
    );
    if (result === null) {
      listenerApi.dispatch(pongTimeoutAction());
      client.reconnect();
    }
  }
});
