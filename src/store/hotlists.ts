import { createReducer } from '@reduxjs/toolkit';
import {
  bufferClosedAction,
  bufferLineAddedAction,
  changeCurrentBufferAction,
  fetchBuffersAction,
  fetchHotlistsAction
} from './actions';
import { getHotlistForBufferId } from './selectors';

export type HotListState = { [key: string]: Hotlist };

const initialState: HotListState = {};

const hotlistsReducer = createReducer(initialState, (builder) => {
  builder.addCase(fetchHotlistsAction, (state, action) => {
    if (action.payload.currentBufferId) {
      const { [action.payload.currentBufferId]: _, ...rest } =
        action.payload.hotlists;
      return rest;
    }

    return action.payload.hotlists;
  });
  builder.addCase(changeCurrentBufferAction, (state, action) => {
    const { [action.payload]: _, ...rest } = state;
    return rest;
  });
  builder.addCase(bufferLineAddedAction, (state, action) => {
    const { line, currentBufferId, bufferNotifyLevel } = action.payload;

    if (line.buffer === currentBufferId) {
      return state;
    }

    const hotlist = {
      ...getHotlistForBufferId(state, line.buffer)
    };

    /*
      bufferNotifyLevel indicates whether or not lines should be added to the
      hotlist for this buffer. It was added in WeeChat v5.0.0. Since the value
      is only checked against 'none', this falls back to adding to the hotlist
      for all lines with notify_level greater than 0 (joins/parts).

      notify_level is the most accurate way to determine whether or not to add
      a line to the hotlist. It was missing from buffer_line_added until
      WeeChat v2.9.

      Fall back to adding visible lines not tagged notify_none (e.g. self
      message).

      Only highlight and sum are updated as they are the only hotlist values in
      use.
    */
    const shouldNotify =
      bufferNotifyLevel !== 'none' &&
      (line.notify_level !== undefined
        ? bufferNotifyLevel === 'highlight'
          ? line.notify_level === 3
          : line.notify_level > 0
        : line.displayed === 1 && !line.tags_array.includes('notify_none'));
    if (shouldNotify) {
      if (line.highlight !== 0) {
        hotlist.highlight++;
      }
      hotlist.sum++;
    }

    return {
      ...state,
      [line.buffer]: hotlist
    };
  });
  builder.addCase(bufferClosedAction, (state, action) => {
    const { [action.payload]: _, ...rest } = state;
    return rest;
  });
  builder.addCase(fetchBuffersAction, (state, action) => {
    return Object.fromEntries(
      Object.entries(state).filter(([bufferId]) => bufferId in action.payload)
    );
  });
});

export default hotlistsReducer;
