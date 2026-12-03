import { createReducer } from '@reduxjs/toolkit';
import {
  bufferClosedAction,
  updateAllLinesFetchedAction,
  bufferNotificationAction,
  changeCurrentBufferAction,
  clearBufferNotificationAction,
  disconnectAction,
  fetchBuffersAction,
  fetchLinesAction,
  fetchVersionAction
} from './actions';

export type AppState = {
  connected: boolean;
  currentBufferId: string | null;
  notification: { bufferId: string; lineId: number; identifier: string } | null;
  initialLinesFetched: boolean;
  version: string;
  allLinesFetched: boolean;
};

const initialState: AppState = {
  connected: false,
  currentBufferId: null,
  notification: null,
  initialLinesFetched: false,
  allLinesFetched: false,
  version: ''
};

export const app = createReducer(initialState, (builder) => {
  builder.addCase(disconnectAction, (state) => {
    return {
      ...state,
      connected: false,
      initialLinesFetched: false,
      allLinesFetched: false
    };
  });
  builder.addCase(fetchVersionAction, (state, action) => {
    return {
      ...state,
      connected: true,
      version: action.payload
    };
  });
  builder.addCase(changeCurrentBufferAction, (state, action) => {
    return {
      ...state,
      currentBufferId: action.payload,
      initialLinesFetched: false,
      allLinesFetched: false
    };
  });
  builder.addCase(fetchLinesAction, (state, action) => {
    return {
      ...state,
      initialLinesFetched:
        (state.currentBufferId &&
          action.payload.bufferId === state.currentBufferId) ||
        state.initialLinesFetched
    };
  });
  builder.addCase(updateAllLinesFetchedAction, (state, action) => {
    return {
      ...state,
      allLinesFetched:
        state.currentBufferId &&
        action.payload.bufferId === state.currentBufferId
          ? action.payload.fetched
          : state.allLinesFetched
    };
  });
  builder.addCase(bufferNotificationAction, (state, action) => {
    return {
      ...state,
      notification: action.payload
    };
  });
  builder.addCase(clearBufferNotificationAction, (state) => {
    return {
      ...state,
      notification: null
    };
  });
  builder.addCase(bufferClosedAction, (state, action) => {
    return {
      ...state,
      currentBufferId:
        action.payload === state.currentBufferId ? null : state.currentBufferId
    };
  });
  builder.addCase(fetchBuffersAction, (state, action) => {
    return {
      ...state,
      currentBufferId:
        state.currentBufferId && state.currentBufferId in action.payload
          ? state.currentBufferId
          : null
    };
  });
});
