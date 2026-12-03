import { configureStore } from '@reduxjs/toolkit';
import { transformToReduxAction } from '../../../src/lib/weechat/action_transformer';
import { reducer } from '../../../src/store';
import type { AppState } from '../../../src/store/app';

describe('transformToReduxAction', () => {
  describe('on buffers', () => {
    it('removes references to buffers that have been closed', () => {
      const preloadedState = {
        hotlists: { '8578d9c00': {} as Hotlist, '83a41cd80': {} as Hotlist },
        nicklists: { '8578d9c00': [], '83a41cd80': [] },
        buffers: {
          '8578d9c00': {} as WeechatBuffer,
          '83a41cd80': {} as WeechatBuffer
        },
        lines: { '8578d9c00': [], '83a41cd80': [] },
        app: {
          currentBufferId: '8578d9c00'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'buffers',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ pointers: ['83a41cd80'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).not.toHaveProperty('8578d9c00');
      expect(store.getState().buffers).toHaveProperty('83a41cd80');

      expect(store.getState().hotlists).not.toHaveProperty('8578d9c00');
      expect(store.getState().hotlists).toHaveProperty('83a41cd80');

      expect(store.getState().nicklists).not.toHaveProperty('8578d9c00');
      expect(store.getState().nicklists).toHaveProperty('83a41cd80');

      expect(store.getState().lines).not.toHaveProperty('8578d9c00');
      expect(store.getState().lines).toHaveProperty('83a41cd80');

      expect(store.getState().app.currentBufferId).toBeNull();
    });

    it('preserves currentBufferId if the buffer is still open', () => {
      const preloadedState = {
        buffers: {
          '8578d9c00': {} as WeechatBuffer,
          '83a41cd80': {} as WeechatBuffer
        },
        app: {
          currentBufferId: '8578d9c00'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'buffers',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ pointers: ['8578d9c00'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().app.currentBufferId).toEqual('8578d9c00');
    });

    it('sets _id to the id provided by the relay', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'buffers',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ id: '1730555173010842', pointers: ['83a41cd80'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer._id).toEqual('1730555173010842');
    });

    it('defaults _id to the buffer pointer', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'buffers',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ pointers: ['83a41cd80'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer._id).toEqual(BigInt('0x83a41cd80').toString());
    });

    it('sets notify to the expected value', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'buffers',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              { id: '1730555173010842', pointers: ['83a41cd80'], notify: 3 }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.notify).toEqual('all');
    });
  });

  describe('on _buffer_opened', () => {
    it('sets _id to the id provided by the relay', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_opened',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ id: '1730555173010842', pointers: ['83a41cd80'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer._id).toEqual('1730555173010842');
    });

    it('defaults _id to the buffer pointer', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_opened',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ pointers: ['83a41cd80'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer._id).toEqual(BigInt('0x83a41cd80').toString());
    });

    it('sets notify to the expected value', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_opened',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              { id: '1730555173010842', pointers: ['83a41cd80'], notify: 3 }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.notify).toEqual('all');
    });
  });

  describe('on _buffer_cleared', () => {
    it('clears lines for the given buffer', () => {
      const preloadedState = {
        buffers: {
          '83a41cd80': {} as WeechatBuffer
        },
        lines: {
          '83a41cd80': [
            {
              id: 0,
              buffer: '83a41cd80',
              pointers: ['83a41cd80', '8493d36c0', '84d806c20', '85d064440'],
              date: new Date('2024-11-09T00:02:07.000Z').toISOString(),
              message: 'Beep boop'
            } as WeechatLine
          ]
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_cleared',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ id: '1730555173010842', pointers: ['83a41cd80'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83a41cd80');
      const lines = store.getState().lines['83a41cd80'];
      expect(lines).toEqual([]);
    });
  });

  describe('on _buffer_closing', () => {
    it('removes references to buffers that have been closed', () => {
      const preloadedState = {
        hotlists: { '8578d9c00': {} as Hotlist, '83a41cd80': {} as Hotlist },
        nicklists: { '8578d9c00': [], '83a41cd80': [] },
        buffers: {
          '8578d9c00': {} as WeechatBuffer,
          '83a41cd80': {} as WeechatBuffer
        },
        lines: { '8578d9c00': [], '83a41cd80': [] },
        app: {
          currentBufferId: '83a41cd80'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_closing',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ pointers: ['83a41cd80'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).not.toHaveProperty('83a41cd80');
      expect(store.getState().buffers).toHaveProperty('8578d9c00');

      expect(store.getState().hotlists).not.toHaveProperty('83a41cd80');
      expect(store.getState().hotlists).toHaveProperty('8578d9c00');

      expect(store.getState().nicklists).not.toHaveProperty('83a41cd80');
      expect(store.getState().nicklists).toHaveProperty('8578d9c00');

      expect(store.getState().lines).not.toHaveProperty('83a41cd80');
      expect(store.getState().lines).toHaveProperty('8578d9c00');

      expect(store.getState().app.currentBufferId).toBeNull();
    });

    it('preserves currentBufferId if the buffer is still open', () => {
      const preloadedState = {
        buffers: {
          '8578d9c00': {} as WeechatBuffer,
          '83a41cd80': {} as WeechatBuffer
        },
        lines: { '8578d9c00': [], '83a41cd80': [] },
        app: {
          currentBufferId: '83a41cd80'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_closing',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [{ pointers: ['8578d9c00'] }]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().app.currentBufferId).toEqual('83a41cd80');
    });
  });

  describe('on _buffer_renamed', () => {
    it('updates the buffer name', () => {
      const preloadedState = {
        buffers: {
          '83a41cd80': {} as WeechatBuffer
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_renamed',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: '1730555173010842',
                pointers: ['83a41cd80'],
                short_name: '#wee'
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.short_name).toEqual('#wee');
    });
  });

  describe('on _buffer_moved', () => {
    it('updates the buffer number', () => {
      const preloadedState = {
        buffers: {
          '83a41cd80': {} as WeechatBuffer
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_moved',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: '1730555173010842',
                pointers: ['83a41cd80'],
                number: 2
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.number).toEqual(2);
    });
  });

  describe('on _buffer_hidden', () => {
    it('sets the buffer to hidden', () => {
      const preloadedState = {
        buffers: {
          '83a41cd80': { hidden: 0 } as WeechatBuffer
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_hidden',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: '1730555173010842',
                pointers: ['83a41cd80'],
                hidden: 1
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.hidden).toEqual(1);
    });
  });

  describe('on _buffer_unhidden', () => {
    it('sets the buffer to unhidden', () => {
      const preloadedState = {
        buffers: {
          '83a41cd80': { hidden: 1 } as WeechatBuffer
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_unhidden',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: '1730555173010842',
                pointers: ['83a41cd80'],
                hidden: 0
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.hidden).toEqual(0);
    });
  });

  describe('on _buffer_localvar_removed', () => {
    it('removes omitted local variables', () => {
      const preloadedState = {
        buffers: {
          '83a41cd80': {
            local_variables: {
              type: 'channel'
            }
          } as WeechatBuffer
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_localvar_removed',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: '1730555173010842',
                pointers: ['83a41cd80'],
                local_variables: {
                  server: 'local',
                  plugin: 'irc',
                  type: 'channel',
                  channel: '#weechat',
                  nick: 'test',
                  name: 'libera.#weechat'
                }
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.local_variables).not.toHaveProperty('test');
    });
  });

  describe('on _buffer_title_changed', () => {
    it('updates the buffer title', () => {
      const preloadedState = {
        buffers: {
          '83a41cd80': {
            title: 'The best channel on Freenode'
          } as WeechatBuffer
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_title_changed',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: '1730555173010842',
                pointers: ['83a41cd80'],
                title: 'The best channel on Libera.Chat'
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.title).toEqual('The best channel on Libera.Chat');
    });
  });

  describe('on _buffer_notify_changed', () => {
    it('updates the buffer notify level', () => {
      const preloadedState = {
        buffers: {
          '83a41cd80': {
            notify: 'all'
          } as WeechatBuffer
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_notify_changed',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: '1730555173010842',
                pointers: ['83a41cd80'],
                notify: 0
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toHaveProperty('83a41cd80');
      const buffer = store.getState().buffers['83a41cd80'];
      expect(buffer.notify).toEqual('none');
    });
  });

  describe('on hotlist', () => {
    it('updates hotlists for all buffers except the current buffer', () => {
      const preloadedState = {
        hotlists: {},
        buffers: {
          '8578d9c00': {} as WeechatBuffer,
          '83a41cd80': {} as WeechatBuffer
        },
        app: {
          currentBufferId: '8578d9c00'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'hotlist',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              { buffer: '8578d9c00', count: [0, 1, 0, 0] },
              { buffer: '83a41cd80', count: [0, 1, 0, 1] }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().hotlists).not.toHaveProperty('8578d9c00');
      expect(store.getState().hotlists).toHaveProperty('83a41cd80');
      const hotlist = store.getState().hotlists['83a41cd80'];
      expect(hotlist.message).toEqual(1);
      expect(hotlist.message).toEqual(1);
      expect(hotlist.sum).toEqual(2);
    });
  });

  describe('on nicklist', () => {
    it('updates nicklists for all buffers', () => {
      const preloadedState = {
        nicklists: {},
        buffers: {
          '8578d9c00': {} as WeechatBuffer
        }
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'nicklist',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                pointers: ['8578d9c00', '83ed4dd40'],
                group: 0,
                visible: 1,
                level: 0,
                name: 'FlashCode',
                color: '142',
                prefix: '@',
                prefix_color: 'lightgreen'
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().nicklists).toHaveProperty('8578d9c00');
      const nicklist = store.getState().nicklists['8578d9c00'];
      expect(nicklist).toHaveLength(1);
      expect(nicklist[0].name).toEqual('FlashCode');
      expect(nicklist[0].id).toEqual('83ed4dd40');
    });
  });

  describe('on last_read_lines', () => {
    it('sets the buffer last read line to the line id', () => {
      const preloadedState = {
        buffers: {
          '83d204d80': { full_name: 'irc.libera.#weechat' } as WeechatBuffer
        },
        app: {
          version: '4.4.0'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'last_read_lines',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: 0,
                buffer: '83d204d80',
                pointers: ['83d204d80', '83c016280', '838a65900', '83c000420']
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toMatchObject({
        '83d204d80': {
          full_name: 'irc.libera.#weechat',
          last_read_line: 0
        }
      });
    });

    it('defaults the buffer last read line to the line pointer', () => {
      const preloadedState = {
        buffers: {
          '83d204d80': { full_name: 'irc.libera.#weechat' } as WeechatBuffer
        },
        app: {
          version: '3.7.0'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'last_read_lines',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                buffer: '83d204d80',
                pointers: ['83d204d80', '83c016280', '838a65900', '83c000420']
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().buffers).toMatchObject({
        '83d204d80': {
          full_name: 'irc.libera.#weechat',
          last_read_line: 35366372384
        }
      });
    });
  });

  describe('on _nicklist_diff', () => {
    it('synchronizes the nicklist state with the provided diff', () => {
      const preloadedState = {
        nicklists: {
          '84ed37600': [
            {
              id: '85139f000',
              name: 'oldnick'
            } as WeechatNicklist
          ]
        }
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_nicklist_diff',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                _diff: 45,
                group: 0,
                name: 'oldnick',
                pointers: ['84ed37600', '85139f000']
              },
              {
                _diff: 43,
                group: 0,
                name: 'newnick',
                pointers: ['84ed37600', '85139f000']
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().nicklists).toMatchObject({
        '84ed37600': [{ name: 'newnick', id: '85139f000' }]
      });
    });
  });

  describe('on lines', () => {
    it('sets id to the id provided by the relay', () => {
      const preloadedState = {
        app: {
          version: '4.4.0'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'lines',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: 0,
                buffer: '83a41cd80',
                pointers: ['83a41cd80', '8493d36c0', '84d806c20', '85d064440'],
                date: new Date('2024-11-09T00:02:07.000Z')
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83a41cd80');
      const lines = store.getState().lines['83a41cd80'];
      expect(lines[0].id).toEqual(0);
    });

    it('defaults id to the line pointer', () => {
      const preloadedState = {
        app: {
          version: '3.7.0'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'lines',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                buffer: '83a41cd80',
                pointers: ['83a41cd80', '8493d36c0', '84d806c20', '85d064440'],
                date: new Date('2024-11-09T00:02:07.000Z')
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83a41cd80');
      const lines = store.getState().lines['83a41cd80'];
      expect(lines[0].id).toEqual(parseInt('85d064440', 16));
    });

    it('sets the buffer last read line to the last displayed line', () => {
      const store = configureStore({
        preloadedState: {
          buffers: {
            '1a75e5089400': { last_read_line: 29093662383424 } as WeechatBuffer
          }
        },
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'lines',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                // 29093662383616
                buffer: '1a75e5089400',
                pointers: [
                  '1a75e5089400',
                  '1a75e54f2b40',
                  '1a75e56983e0',
                  '1a75e5695e00'
                ],
                date: new Date('2024-11-09T00:02:09.000Z'),
                displayed: 1
              },
              {
                // 29093662383424
                buffer: '1a75e5089400',
                pointers: [
                  '1a75e5089400',
                  '1a75e54f2b40',
                  '1a75e56983a0',
                  '1a75e5695d40'
                ],
                date: new Date('2024-11-09T00:02:08.000Z'),
                displayed: 0
              },
              {
                // 29093662383232
                buffer: '1a75e5089400',
                pointers: [
                  '1a75e5089400',
                  '1a75e54f2b40',
                  '1a75e5698380',
                  '1a75e5695c80'
                ],
                date: new Date('2024-11-09T00:02:07.000Z'),
                displayed: 1
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      const buffer = store.getState().buffers['1a75e5089400'];
      expect(buffer.last_read_line).toEqual(29093662383232);
    });

    it('does not set deprecated properties', () => {
      const preloadedState = {
        app: {
          version: '4.4.0'
        } as AppState
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'lines',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                buffer: '83a41cd80',
                pointers: ['83a41cd80', '8493d36c0', '84d806c20', '85d064440'],
                date: new Date('2024-11-09T00:02:07.000Z'),
                date_printed: new Date('2024-11-09T00:02:07.000Z')
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83a41cd80');
      const lines = store.getState().lines['83a41cd80'];
      expect(lines[0]).not.toHaveProperty('date_printed');
    });
  });

  describe('on lines_count', () => {
    it('determines whether all lines have been fetched', () => {
      const store = configureStore({
        preloadedState: {
          app: {
            version: '4.4.0',
            currentBufferId: '1a75e5089400'
          } as AppState
        },
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const linesCountAction = transformToReduxAction({
        id: 'lines_count',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                lines_count: 1,
                pointers: ['1a75e5089400', '1a75e54f2b40']
              }
            ]
          }
        ]
      });
      expect(linesCountAction).toBeDefined();

      store.dispatch(linesCountAction!);

      expect(store.getState().app.allLinesFetched).toEqual(false);

      const linesAction = transformToReduxAction({
        id: 'lines',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                // 29093662383616
                buffer: '1a75e5089400',
                pointers: [
                  '1a75e5089400',
                  '1a75e54f2b40',
                  '1a75e56983e0',
                  '1a75e5695e00'
                ],
                date: new Date('2024-11-09T00:02:09.000Z'),
                displayed: 1
              }
            ]
          }
        ]
      });
      expect(linesAction).toBeDefined();

      store.dispatch(linesAction!);
      store.dispatch(linesCountAction!);

      expect(store.getState().app.allLinesFetched).toEqual(true);
    });
  });

  describe('on _buffer_line_added', () => {
    const createBufferLineAddedAction = ({
      id,
      buffer,
      pointer,
      date,
      tags,
      notify_level,
      highlight,
      displayed = 1
    }: {
      id?: number;
      buffer: string;
      pointer: string;
      date: Date;
      date_printed?: Date;
      tags: string[];
      notify_level?: number;
      highlight?: number;
      displayed?: number;
    }) => {
      return transformToReduxAction({
        id: '_buffer_line_added',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id,
                buffer,
                pointers: [pointer],
                date,
                date_printed: date,
                tags_array: tags,
                ...(notify_level !== undefined && {
                  notify_level: new Uint8Array([notify_level])[0]
                }),
                highlight,
                displayed
              }
            ]
          }
        ]
      });
    };

    it('sets id to the id provided by the relay', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = createBufferLineAddedAction({
        id: 0,
        buffer: '83a41cd80',
        pointer: '85d064440',
        date: new Date('2024-11-09T00:02:07.000Z'),
        tags: []
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83a41cd80');
      const lines = store.getState().lines['83a41cd80'];
      expect(lines[0].id).toEqual(0);
    });

    it('defaults id to the line pointer', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = createBufferLineAddedAction({
        buffer: '83a41cd80',
        pointer: '85d064440',
        date: new Date('2024-11-09T00:02:07.000Z'),
        tags: []
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83a41cd80');
      const lines = store.getState().lines['83a41cd80'];
      expect(lines[0].id).toEqual(parseInt('85d064440', 16));
    });

    it('converts notify_level to a signed integer', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = createBufferLineAddedAction({
        buffer: '83a41cd80',
        pointer: '85d064440',
        date: new Date('2024-11-09T00:02:07.000Z'),
        tags: [],
        notify_level: -1
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83a41cd80');
      const lines = store.getState().lines['83a41cd80'];
      expect(lines[0].notify_level).toEqual(-1);
    });

    it('updates hotlist using notify_level when provided', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      let action = createBufferLineAddedAction({
        buffer: '83a41cd80',
        pointer: '84dc05eb0',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        notify_level: 0,
        highlight: 0
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      action = createBufferLineAddedAction({
        buffer: '83a41cd80',
        pointer: '84dcbf0e0',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        notify_level: 1,
        highlight: 0
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      action = createBufferLineAddedAction({
        buffer: '83a41cd80',
        pointer: '84dcbf150',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        notify_level: 3,
        highlight: 1
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      expect(store.getState().hotlists).toHaveProperty('83a41cd80');
      const hotlist = store.getState().hotlists['83a41cd80'];
      expect(hotlist.sum).toEqual(2);
      expect(hotlist.highlight).toEqual(1);
    });

    it('falls back to updating hotlist using tags', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const bufferId = '1a75e5bfa800';
      let action = createBufferLineAddedAction({
        buffer: bufferId,
        pointer: '1a75e50f7380',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: ['notify_none'],
        highlight: 0
      });

      expect(action).toBeDefined();
      store.dispatch(action!);
      action = createBufferLineAddedAction({
        buffer: bufferId,
        pointer: '1a75e62e2040',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        highlight: 0,
        displayed: 0
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      action = createBufferLineAddedAction({
        buffer: bufferId,
        pointer: '1a75e62e20a0',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        highlight: 0
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      action = createBufferLineAddedAction({
        buffer: bufferId,
        pointer: '1a75e587f8e0',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        highlight: 1
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      expect(store.getState().hotlists).toHaveProperty(bufferId);
      const hotlist = store.getState().hotlists[bufferId];
      expect(hotlist.sum).toEqual(2);
      expect(hotlist.highlight).toEqual(1);
    });

    it('does not set deprecated properties', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = createBufferLineAddedAction({
        buffer: '83a41cd80',
        pointer: '85d064440',
        date: new Date('2024-11-09T00:02:07.000Z'),
        date_printed: new Date('2024-11-09T00:02:07.000Z'),
        tags: [],
        notify_level: -1
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83a41cd80');
      const lines = store.getState().lines['83a41cd80'];
      expect(lines[0]).not.toHaveProperty('date_printed');
    });

    it('respects buffer notify level', () => {
      const preloadedState = {
        buffers: {
          '8578d9c00': { notify: 'none' } as WeechatBuffer,
          '83a41cd80': { notify: 'highlight' } as WeechatBuffer
        }
      };
      const store = configureStore({
        preloadedState,
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      let action = createBufferLineAddedAction({
        buffer: '8578d9c00',
        pointer: '84dc05eb0',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        notify_level: 1,
        highlight: 0
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      action = createBufferLineAddedAction({
        buffer: '83a41cd80',
        pointer: '84dcbf0e0',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        notify_level: 1,
        highlight: 0
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      action = createBufferLineAddedAction({
        buffer: '83a41cd80',
        pointer: '84dcbf150',
        date: new Date('2024-12-08T17:15:36.000Z'),
        tags: [],
        notify_level: 3,
        highlight: 1
      });
      expect(action).toBeDefined();
      store.dispatch(action!);

      expect(store.getState().hotlists).toHaveProperty('8578d9c00');
      let hotlist = store.getState().hotlists['8578d9c00'];
      expect(hotlist.sum).toEqual(0);
      expect(hotlist.highlight).toEqual(0);

      expect(store.getState().hotlists).toHaveProperty('83a41cd80');
      hotlist = store.getState().hotlists['83a41cd80'];
      expect(hotlist.sum).toEqual(1);
      expect(hotlist.highlight).toEqual(1);
    });
  });

  describe('on buffer_line_data_changed', () => {
    it('updates the line', () => {
      const preloadedState = {
        lines: { '83d204d80': [{ id: 0 } as WeechatLine] }
      };
      const store = configureStore({
        reducer,
        preloadedState,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: '_buffer_line_data_changed',
        header: { compression: 0, length: 0 },
        objects: [
          {
            type: 'hda',
            content: [
              {
                id: 0,
                buffer: '83d204d80',
                pointers: ['83d204d80', '83c016280', '838a65900', '83c000420'],
                date: new Date('2024-11-09T00:02:07.000Z'),
                date_printed: new Date('2024-11-09T00:02:07.000Z'),
                message: 'Beep boop'
              }
            ]
          }
        ]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().lines).toHaveProperty('83d204d80');
      const lines = store.getState().lines['83d204d80'];
      expect(lines[0].message).toEqual('Beep boop');
      expect(lines[0]).not.toHaveProperty('date_printed');
    });
  });

  describe('on version', () => {
    it('stores the version', () => {
      const store = configureStore({
        reducer,
        enhancers: (getDefaultEnhancers) =>
          getDefaultEnhancers({ autoBatch: false })
      });

      const action = transformToReduxAction({
        id: 'version',
        header: { compression: 0, length: 0 },
        objects: [{ content: { key: 'version', value: '4.4.3' }, type: 'inf' }]
      });
      expect(action).toBeDefined();

      store.dispatch(action!);

      expect(store.getState().app.version).toEqual('4.4.3');
    });
  });
});
