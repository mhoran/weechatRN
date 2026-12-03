import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import type {
  FlashListRef,
  ListRenderItem,
  ViewToken
} from '@shopify/flash-list';
import { FlashList } from '@shopify/flash-list';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  TextInputInstance,
  ViewInstance
} from 'react-native';
import { Button, StyleSheet, Text, View } from 'react-native';
import type { ParseShape } from 'react-native-parsed-text';
import type RelayClient from '../../../lib/weechat/client';
import { palette } from '../../shared/palette';
import BufferLine from './BufferLine';
import { styles as lineStyles } from './themes/Default';

interface Props {
  lines: WeechatLine[];
  buffer: WeechatBuffer;
  onLongPress: (line: WeechatLine) => void;
  parseArgs: ParseShape[];
  client: RelayClient;
  notificationLineId?: number;
  clearNotification: () => void;
  currentBufferLinesFetched: boolean;
}

const keyExtractor = (line: WeechatLine) => String(line.id);

interface HeaderProps {
  buffer: WeechatBuffer;
  lines: WeechatLine[];
  fetchMoreLines: (lines: number) => void;
  unreadButtonHeight: number;
  currentBufferLinesFetched: boolean;
}

const Header: React.FC<HeaderProps> = ({
  buffer,
  lines,
  fetchMoreLines,
  unreadButtonHeight,
  currentBufferLinesFetched
}) => {
  const [desiredLines, setDesiredLines] = useState(
    Buffer.DEFAULT_LINE_INCREMENT
  );
  const [loading, setLoading] = useState(!currentBufferLinesFetched);
  const linesCount = buffer.lines_count;
  const allLinesFetched =
    currentBufferLinesFetched &&
    (linesCount !== undefined
      ? lines.length >= linesCount
      : lines.length < desiredLines);

  const [prevLines, setPrevLines] = useState(lines);

  if (currentBufferLinesFetched && lines !== prevLines) {
    setPrevLines(lines);
    setLoading(false);
  }

  if (!loading && allLinesFetched) return;

  return (
    <View
      style={{
        ...{ paddingTop: unreadButtonHeight }
      }}
    >
      <Button
        title={loading ? 'Loading...' : 'Load more lines'}
        disabled={loading}
        onPress={() => {
          const next = desiredLines + Buffer.DEFAULT_LINE_INCREMENT;
          setLoading(true);
          setDesiredLines(next);
          fetchMoreLines(next);
        }}
      />
    </View>
  );
};

let NICK_WIDTH = 0;

const Buffer = ({
  lines,
  buffer,
  onLongPress,
  parseArgs,
  client,
  notificationLineId,
  clearNotification,
  currentBufferLinesFetched
}: Props) => {
  const nickWidthMeasurer = useRef<TextInputInstance>(null);
  const linesList = useRef<FlashListRef<WeechatLine>>(null);
  const jumpToUnreadButton = useRef<ViewInstance>(null);

  const [nickWidth, setNickWidth] = useState(NICK_WIDTH);
  const [showScrollToEndButton, setShowScrollToEndButton] = useState(false);
  const [seenLastReadLine, setSeenLastReadLine] = useState(false);
  const [unreadButtonHeight, setUnreadButtonHeight] = useState(0);
  const [listHeight, setListHeight] = useState(0);
  const [visibleIndices, setVisibleIndicies] = useState<(number | null)[]>();

  const bufferId = buffer.id;
  const lastReadLine = buffer.last_read_line;

  const filtered = useMemo(
    () => lines.filter((line) => line.displayed === 1),
    [lines]
  );

  const lastReadLineIndex = useMemo(
    () => filtered.findIndex((line) => line.id === lastReadLine),
    [filtered, lastReadLine]
  );

  let showJumpToUnread = false;
  if (
    currentBufferLinesFetched &&
    visibleIndices !== undefined &&
    lastReadLine !== undefined &&
    !seenLastReadLine
  ) {
    const lastReadLineVisible = visibleIndices.includes(lastReadLineIndex);

    if (lastReadLineVisible) {
      setSeenLastReadLine(true);
    }
    showJumpToUnread = !lastReadLineVisible;
  }

  useLayoutEffect(() => {
    if (nickWidth !== 0) return;

    nickWidthMeasurer.current?.measure((x, y, width) => {
      NICK_WIDTH = width;
      setNickWidth(width);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!showJumpToUnread) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUnreadButtonHeight(0);
      return;
    }

    jumpToUnreadButton.current?.measure((x, y, width, height) =>
      setUnreadButtonHeight(height)
    );
  }, [showJumpToUnread]);

  useEffect(() => {
    if (notificationLineId === undefined) return;

    clearNotification();

    const index = filtered.findIndex((line) => line.id === notificationLineId);
    if (index < 0) return;

    setTimeout(() => {
      void linesList.current?.scrollToIndex({
        index,
        animated: true,
        viewPosition: 0.5
      });
    }, 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notificationLineId]);

  const fetchMoreLines = useCallback(
    (lines: number) => {
      client.fetchBufferLines(bufferId, lines);
    },
    [bufferId, client]
  );

  const renderBuffer: ListRenderItem<WeechatLine> = useCallback(
    ({ item, index }) => {
      const lastMessage = filtered[index + 1];

      return (
        <BufferLine
          line={item}
          onLongPress={onLongPress}
          parseArgs={parseArgs}
          nickWidth={nickWidth}
          lastReadLine={lastReadLine}
          lastMessageDate={lastMessage?.date}
        />
      );
    },
    [lastReadLine, filtered, nickWidth, onLongPress, parseArgs]
  );

  const handleOnScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const {
        nativeEvent: {
          contentOffset: { y: contentOffsetY },
          layoutMeasurement: { height: listHeight }
        }
      } = event;

      if (contentOffsetY > listHeight * 0.2) {
        setShowScrollToEndButton(true);
      } else {
        setShowScrollToEndButton(false);
      }
    },
    []
  );

  const handleViewableItemsChanged: (info: {
    viewableItems: ViewToken<WeechatLine>[];
  }) => void = useCallback(({ viewableItems }) => {
    setVisibleIndicies(viewableItems.map((token) => token.index));
  }, []);

  const handleOnLayout = useCallback((event: LayoutChangeEvent) => {
    setListHeight(event.nativeEvent.layout.height);
  }, []);

  if (!nickWidth) {
    return (
      <View style={{ flex: 1, opacity: 0 }} aria-hidden>
        <Text
          ref={nickWidthMeasurer}
          style={[lineStyles.text, { position: 'absolute' }]}
        >
          aaaaaaaa
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlashList
        ref={linesList}
        accessibilityLabel="Message list"
        style={styles.list}
        data={filtered}
        inverted
        key={bufferId}
        onLayout={handleOnLayout}
        maintainVisibleContentPosition={{
          autoscrollToTopThreshold: listHeight * 0.2
        }}
        scrollsToTop={false}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        keyExtractor={keyExtractor}
        renderItem={renderBuffer}
        ListFooterComponent={
          <Header
            buffer={buffer}
            lines={lines}
            fetchMoreLines={fetchMoreLines}
            unreadButtonHeight={unreadButtonHeight}
            currentBufferLinesFetched={currentBufferLinesFetched}
          />
        }
        onScroll={handleOnScroll}
        onViewableItemsChanged={handleViewableItemsChanged}
      />
      {showJumpToUnread && (
        <View style={styles.jumpToUnreadWrapper}>
          <View ref={jumpToUnreadButton} style={styles.jumpToUnread}>
            <Text
              style={{ color: palette.text }}
              accessibilityLabel="Scroll to unread"
              onPress={() => {
                if (lastReadLineIndex < 0) {
                  linesList.current?.scrollToEnd({ animated: true });
                  return;
                }
                void linesList.current?.scrollToIndex({
                  index: lastReadLineIndex,
                  animated: true,
                  viewPosition: 1
                });
              }}
            >
              Scroll to unread
            </Text>
          </View>
        </View>
      )}
      {showScrollToEndButton && (
        <View style={styles.scrollToEndButton}>
          <MaterialIcons
            name="keyboard-arrow-down"
            size={44}
            color={palette.text}
            onPress={() => {
              linesList.current?.scrollToTop({ animated: true });
            }}
            accessibilityLabel="Scroll to end"
          />
        </View>
      )}
    </View>
  );
};

Buffer.DEFAULT_LINE_INCREMENT = 300;

export default Buffer;

const styles = StyleSheet.create({
  container: {
    flex: 1
  },
  list: {
    backgroundColor: palette.background
  },
  scrollToEndButton: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    marginBottom: 10,
    marginRight: 10,
    width: 44,
    height: 44,
    borderRadius: '50%',
    backgroundColor: palette.surface,
    overflow: 'hidden'
  },
  jumpToUnreadWrapper: {
    position: 'absolute',
    top: 0,
    width: '100%',
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center'
  },
  jumpToUnread: {
    backgroundColor: palette.surface,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
    padding: 10,
    shadowColor: palette.shadow,
    shadowOffset: {
      width: 0,
      height: 2
    },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5
  }
});
