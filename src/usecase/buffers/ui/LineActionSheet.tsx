import { BottomSheet } from '@expo/ui/community/bottom-sheet';
import { imePadding } from '@expo/ui/jetpack-compose/modifiers';
import { preferredColorScheme } from '@expo/ui/swift-ui/modifiers';
import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { useRef, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { EmojiPicker } from '../../../../modules/emoji-picker';
import { palette } from '../../shared/palette';

const tagEscapes: Record<string, string> = {
  ';': '\\:',
  ' ': '\\s',
  '\\': '\\\\',
  '\r': '\\r',
  '\n': '\\n'
};

function allowsReactions({ irc_caps, irc_clienttagdeny }: Localvariables) {
  if (!irc_caps?.split(',').includes('message-tags')) return false;

  const deniedTags = irc_clienttagdeny?.split(',') ?? [];
  return (
    deniedTags.includes('-draft/react') ||
    (!deniedTags.includes('*') && !deniedTags.includes('draft/react'))
  );
}

const quickReactions = [
  { emoji: '👍', label: 'Thumbs up' },
  { emoji: '🤣', label: 'Rolling on the floor laughing' },
  { emoji: '❤️', label: 'Red heart' },
  { emoji: '👋', label: 'Waving hand' },
  { emoji: '😮', label: 'Surprised face' },
  { emoji: '😂', label: 'Face with tears of joy' },
  { emoji: '🔥', label: 'Fire' },
  { emoji: '🎉', label: 'Party popper' },
  { emoji: '😍', label: 'Heart eyes' },
  { emoji: '🙏', label: 'Folded hands' },
  { emoji: '😊', label: 'Smiling face' },
  { emoji: '👏', label: 'Clapping hands' },
  { emoji: '😭', label: 'Loudly crying face' },
  { emoji: '💯', label: 'Hundred points' },
  { emoji: '✨', label: 'Sparkles' },
  { emoji: '👀', label: 'Eyes' }
] as const;
const reactionMargin = 12;
const reactionGap = 6;
const reactionTileWidth = 44;

const sheetModifiers =
  Platform.OS === 'ios' ? [preferredColorScheme('dark')] : [imePadding()];
const sheetBackground = { backgroundColor: palette.surface };
const pickerSnapPoints = Platform.OS === 'android' ? ['50%', '100%'] : ['75%'];

function reactionCountFor(width: number) {
  const slots = Math.floor(
    (width + reactionGap) / (reactionTileWidth + reactionGap)
  );
  return Math.max(0, slots - 1);
}

function QuickReactionRow({
  onSelect,
  onMoreReactions
}: {
  onSelect: (emoji: string) => void;
  onMoreReactions: () => void;
}) {
  const [reactionCount, setReactionCount] = useState(0);

  return (
    <View
      testID="quick-reaction-row"
      style={styles.quickReactionRow}
      onLayout={({ nativeEvent: { layout } }) => {
        setReactionCount(reactionCountFor(layout.width));
      }}
    >
      {quickReactions.slice(0, reactionCount).map(({ emoji, label }) => (
        <TouchableOpacity
          key={emoji}
          accessibilityRole="button"
          accessibilityLabel={`React with ${label}`}
          onPress={() => onSelect(emoji)}
          style={styles.quickReactionButton}
        >
          <Text
            style={styles.quickReactionEmoji}
            numberOfLines={1}
            adjustsFontSizeToFit
            allowFontScaling={false}
          >
            {emoji}
          </Text>
        </TouchableOpacity>
      ))}
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="More reactions"
        onPress={onMoreReactions}
        style={styles.quickReactionButton}
      >
        <MaterialIcons name="emoji-emotions" size={24} color={palette.text} />
      </TouchableOpacity>
    </View>
  );
}

type Props = {
  line: WeechatLine;
  buffer: WeechatBuffer;
  onCopy: (line: WeechatLine) => void;
  onReact: (emoji: string, msgid: string) => void;
  onClose: () => void;
};

export default function LineActionSheet({
  line,
  buffer,
  onCopy,
  onReact,
  onClose
}: Props) {
  const msgid =
    line.tags_array
      .find((tag) => /^irc_tag_msgid[_=]/.test(tag))
      ?.slice(14)
      .replaceAll(/[; \\\r\n]/g, (c) => tagEscapes[c]) || undefined;
  const canReact =
    msgid !== undefined && allowsReactions(buffer.local_variables);

  const sheetRef = useRef<BottomSheet>(null);
  const isClosing = useRef(false);
  const emojiPickerRequested = useRef(false);

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const closeSheet = () => {
    isClosing.current = true;
    sheetRef.current?.close();
  };

  const selectEmoji = (emoji: string) => {
    if (isClosing.current || !msgid) return;
    onReact(emoji, msgid);
    closeSheet();
  };

  const requestEmojiPicker = () => {
    if (isClosing.current) return;
    emojiPickerRequested.current = true;
    closeSheet();
  };

  const copyLine = () => {
    if (isClosing.current) return;
    onCopy(line);
    closeSheet();
  };

  const handleActionSheetDismissed = () => {
    if (emojiPickerRequested.current) {
      emojiPickerRequested.current = false;
      isClosing.current = false;
      setShowEmojiPicker(true);
    } else {
      onClose();
    }
  };

  return (
    <>
      {!showEmojiPicker && (
        <BottomSheet
          ref={sheetRef}
          enableDynamicSizing
          enablePanDownToClose
          onClose={handleActionSheetDismissed}
          backgroundStyle={sheetBackground}
          modifiers={sheetModifiers}
        >
          {canReact && (
            <QuickReactionRow
              onSelect={selectEmoji}
              onMoreReactions={requestEmojiPicker}
            />
          )}
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Copy Text"
            onPress={copyLine}
            style={styles.lineAction}
          >
            <MaterialIcons name="content-copy" size={24} color={palette.text} />
            <Text style={styles.lineActionLabel}>Copy Text</Text>
          </TouchableOpacity>
        </BottomSheet>
      )}
      {showEmojiPicker && (
        <BottomSheet
          ref={sheetRef}
          enableDynamicSizing={false}
          snapPoints={pickerSnapPoints}
          enablePanDownToClose
          onClose={onClose}
          backgroundStyle={sheetBackground}
          modifiers={sheetModifiers}
        >
          <EmojiPicker
            style={styles.emojiPicker}
            onEmojiSelected={({ nativeEvent }) =>
              selectEmoji(nativeEvent.emoji)
            }
          />
        </BottomSheet>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  quickReactionRow: {
    flexDirection: 'row',
    flexWrap: 'nowrap',
    justifyContent: 'space-evenly',
    gap: reactionGap,
    marginHorizontal: reactionMargin,
    marginBottom: 8
  },
  quickReactionButton: {
    flex: 1,
    maxWidth: reactionTileWidth,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.field,
    borderRadius: 8
  },
  quickReactionEmoji: {
    width: '100%',
    fontSize: 24,
    textAlign: 'center'
  },
  lineAction: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 12,
    paddingHorizontal: 16,
    gap: 16,
    borderRadius: 8,
    backgroundColor: palette.field
  },
  lineActionLabel: {
    color: palette.text,
    fontSize: 15,
    fontWeight: '500'
  },
  emojiPicker: {
    flex: 1
  }
});
