import { BottomSheet } from '@expo/ui/community/bottom-sheet';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactNode, Ref } from 'react';
import { useImperativeHandle as mockUseImperativeHandle } from 'react';
import { EmojiPicker } from '../../../../modules/emoji-picker';
import LineActionSheet from '../../../../src/usecase/buffers/ui/LineActionSheet';

const mockClose = jest.fn();

jest.mock('@expo/ui/community/bottom-sheet', () => ({
  BottomSheet: jest.fn(function MockBottomSheet({
    children,
    ref
  }: {
    children: ReactNode;
    ref: Ref<Pick<BottomSheet, 'close'>>;
  }) {
    mockUseImperativeHandle(ref, () => ({ close: mockClose }));
    return children;
  })
}));
jest.mock('../../../../modules/emoji-picker', () => ({
  EmojiPicker: jest.fn(() => null)
}));

describe(LineActionSheet, () => {
  const press = (name: string) =>
    fireEvent.press(screen.getByRole('button', { name }));

  const finishDismissal = () =>
    act(() => jest.mocked(BottomSheet).mock.lastCall?.[0].onClose?.());

  const props = (
    { irc_caps, irc_clienttagdeny }: Localvariables = {
      irc_caps: 'message-tags'
    }
  ) => ({
    line: { tags_array: ['irc_tag_msgid=msgid'] } as WeechatLine,
    buffer: {
      local_variables: { irc_caps, irc_clienttagdeny }
    } as WeechatBuffer,
    onCopy: jest.fn(),
    onReact: jest.fn(() => true),
    onClose: jest.fn()
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const layoutReactionRow = (width: number) =>
    fireEvent(screen.getByTestId('quick-reaction-row'), 'layout', {
      nativeEvent: { layout: { width } }
    });

  it('fits quick reactions to the sheet width and updates on resize', async () => {
    await render(<LineActionSheet {...props()} />);

    expect(
      screen.queryAllByRole('button', { name: /^React with / })
    ).toHaveLength(0);
    expect(
      screen.getByRole('button', { name: 'More reactions' })
    ).toBeOnTheScreen();

    await layoutReactionRow(400);

    expect(
      screen.getAllByRole('button', { name: /^React with / })
    ).toHaveLength(7);

    await layoutReactionRow(236);

    expect(
      screen.getAllByRole('button', { name: /^React with / })
    ).toHaveLength(3);
    expect(
      screen.getByRole('button', { name: 'More reactions' })
    ).toBeOnTheScreen();
  });

  it('dismisses line actions before showing the emoji picker', async () => {
    const sheetProps = props();
    await render(<LineActionSheet {...sheetProps} />);

    await press('More reactions');

    expect(mockClose).toHaveBeenCalledTimes(1);
    expect(EmojiPicker).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Copy Text' })).toBeOnTheScreen();
    await finishDismissal();
    expect(screen.queryByRole('button', { name: 'Copy Text' })).toBeNull();
    expect(EmojiPicker).toHaveBeenCalled();
    expect(sheetProps.onClose).not.toHaveBeenCalled();

    await act(() => {
      jest.mocked(EmojiPicker).mock.lastCall?.[0].onEmojiSelected({
        nativeEvent: { emoji: '🔥' }
      });
    });

    expect(sheetProps.onReact).toHaveBeenCalledWith('🔥', 'msgid');
    expect(mockClose).toHaveBeenCalledTimes(2);
    await finishDismissal();
    expect(sheetProps.onClose).toHaveBeenCalledTimes(1);
  });

  it('presents an option to copy text', async () => {
    const sheetProps = props();
    await render(<LineActionSheet {...sheetProps} />);

    await press('Copy Text');

    expect(sheetProps.onCopy).toHaveBeenCalledTimes(1);
    expect(mockClose).toHaveBeenCalledTimes(1);
    await finishDismissal();
    expect(sheetProps.onClose).toHaveBeenCalledTimes(1);
  });

  it('sends a quick reaction without opening the picker', async () => {
    const sheetProps = props();
    await render(<LineActionSheet {...sheetProps} />);

    await layoutReactionRow(296);
    await press('React with Thumbs up');

    expect(sheetProps.onReact).toHaveBeenCalledWith('👍', 'msgid');
    expect(mockClose).toHaveBeenCalledTimes(1);
    expect(EmojiPicker).not.toHaveBeenCalled();
  });

  it.each([
    ['batch,message-tags', undefined],
    ['message-tags', undefined],
    ['message-tags', 'typing'],
    ['message-tags', '*,-typing,-draft/react']
  ])(
    'enables reactions with irc_caps=%s and irc_clienttagdeny=%s',
    async (irc_caps, irc_clienttagdeny) => {
      const sheetProps = props({ irc_caps, irc_clienttagdeny });

      await render(<LineActionSheet {...sheetProps} />);

      await layoutReactionRow(296);
      await press('React with Thumbs up');

      expect(sheetProps.onReact).toHaveBeenCalledTimes(1);
    }
  );

  it.each([
    [undefined, undefined],
    ['batch', undefined],
    ['message-tags', 'typing,draft/react'],
    ['message-tags', '*'],
    ['message-tags', '*,-typing']
  ])(
    'disables reactions with irc_caps=%s and irc_clienttagdeny=%s',
    async (irc_caps, irc_clienttagdeny) => {
      const sheetProps = props({ irc_caps, irc_clienttagdeny });

      await render(<LineActionSheet {...sheetProps} />);

      expect(
        screen.queryByRole('button', { name: 'More reactions' })
      ).toBeNull();
    }
  );
});
