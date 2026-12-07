import { requireNativeView } from 'expo';
import type { ViewProps } from 'react-native';

type Props = ViewProps & {
  onEmojiSelected: (event: { nativeEvent: { emoji: string } }) => void;
};

export const EmojiPicker = requireNativeView<Props>('EmojiPicker');
