import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import * as Clipboard from 'expo-clipboard';
import * as React from 'react';
import type {
  TextInputInstance,
  TextInputSelectionChangeEvent
} from 'react-native';
import {
  ActionSheetIOS,
  Alert,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import ParsedText from 'react-native-parsed-text';
import Animated, {
  FadeInRight,
  FadeOutRight,
  LinearTransition
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import type { ConnectedProps } from 'react-redux';
import { legacy_connect as connect } from 'react-redux';
import { KeyboardAvoidingView } from '../../../../modules/keyboard-avoiding-view';
import { getParseArgs } from '../../../lib/helpers/parse-text-args';
import { formatUrl } from '../../../lib/helpers/url-formatter';
import type RelayClient from '../../../lib/weechat/client';
import { renderWeechatFormat } from '../../../lib/weechat/color-formatter';
import { KeyCommandView } from '../../../native/KeyCommandView';
import type { StoreState } from '../../../store';
import * as actions from '../../../store/actions';
import { palette } from '../../shared/palette';
import Buffer from './Buffer';
import UploadButton from './UploadButton';

const AnimatedIcon = Animated.createAnimatedComponent(MaterialIcons);

const connector = connect((state: StoreState, { bufferId }: OwnProps) => ({
  lines: state.lines[bufferId] ?? [],
  nicklist: state.nicklists[bufferId] ?? [],
  buffer: state.buffers[bufferId],
  mediaUploadOptions: state.settings.mediaUploadOptions,
  notification:
    bufferId === state.app.notification?.bufferId &&
    state.app.initialLinesFetched
      ? state.app.notification
      : null,
  connected: state.app.connected,
  initialLinesFetched: state.app.initialLinesFetched,
  allLinesFetched: state.app.allLinesFetched
}));

type PropsFromRedux = ConnectedProps<typeof connector>;

type OwnProps = {
  bufferId: string;
  showTopic: boolean;
  client: RelayClient;
};

type Props = OwnProps & PropsFromRedux;

interface State {
  showTabButton: boolean;
  needsAnimation: boolean;
  textValue: string;
  selection: { start: number; end: number };
}

class BufferContainer extends React.PureComponent<Props, State> {
  state = {
    showTabButton: false,
    needsAnimation: false,
    textValue: '',
    selection: {
      start: 0,
      end: 0
    }
  };

  textInputRef = React.createRef<TextInputInstance>();

  tabCompleteInProgress = false;
  tabCompleteMatches: string[] = [];
  tabCompleteIndex = 0;
  tabCompleteWordStart = 0;
  tabCompleteAddSpace = false;

  handleLinkOnPress = (type: string, text: string) => {
    void Linking.openURL(formatUrl(type, text));
  };

  copyTextToClipboard = (text: string) => {
    Alert.alert(
      'Copy to clipboard',
      undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Copy',
          onPress: () => void Clipboard.setStringAsync(text)
        }
      ],
      { cancelable: true }
    );
  };

  handleLinkOnLongPress = (type: string, text: string) => {
    if (Platform.OS !== 'ios') {
      this.copyTextToClipboard(formatUrl(type, text));
      return;
    }

    ActionSheetIOS.showShareActionSheetWithOptions(
      {
        url: formatUrl(type, text)
      },
      () => null,
      () => null
    );
  };

  parseArgs = getParseArgs(
    styles.link,
    this.handleLinkOnPress,
    this.handleLinkOnLongPress
  );

  handleOnFocus = () => {
    this.setState({ needsAnimation: true }, () =>
      this.setState({ showTabButton: true })
    );
  };

  handleOnBlur = () => {
    this.setState({ needsAnimation: true }, () =>
      this.setState({ showTabButton: false })
    );
  };

  typing = false;

  handleChangeText = (textValue: string) => {
    this.tabCompleteInProgress = false;
    this.typing = true;
    this.setState({ textValue });
  };

  handleSubmit = () => {
    if (!this.props.connected || !this.typing) return;

    const { textValue } = this.state;
    [textValue]
      .flatMap((v) => {
        return this.props.buffer.input_multiline ? v : v.split('\n');
      })
      .forEach((line) => {
        this.props.client.sendMessageToBuffer(
          { bufferId: this.props.buffer.id },
          line
        );
      });
    this.handleChangeText('');
    this.setState({ selection: { start: 0, end: 0 } });
    this.textInputRef.current?.clear();
    this.typing = false;
  };

  tabCompleteNick = async () => {
    const { textValue, selection } = this.state;

    if (!this.tabCompleteInProgress) {
      if (textValue === '') return;

      const prefix = textValue.slice(0, selection.start);
      const position = [...prefix].length;

      const result = await this.props.client.completion(
        this.props.bufferId,
        textValue,
        position
      );

      if (!result || result.list.length === 0) {
        return;
      }

      this.tabCompleteMatches = result.list;
      this.tabCompleteWordStart = selection.start - result.base_word.length;
      this.tabCompleteIndex = 0;
      this.tabCompleteAddSpace =
        result.add_space && textValue[selection.start] !== ' ';
    } else {
      this.tabCompleteIndex =
        (this.tabCompleteIndex + 1) % this.tabCompleteMatches.length;
    }

    const nick =
      this.tabCompleteMatches[this.tabCompleteIndex] +
      (this.tabCompleteAddSpace ? ' ' : '');

    const next = this.tabCompleteWordStart + nick.length;
    this.setState({
      textValue:
        textValue.slice(0, this.tabCompleteWordStart) +
        nick +
        textValue.slice(selection.start),
      selection: { start: next, end: next }
    });
    this.tabCompleteInProgress = this.tabCompleteMatches.length > 1;
  };

  handleOnUpload = (url: string) => {
    this.tabCompleteInProgress = false;
    this.typing = true;
    this.setState(({ textValue, selection }) => ({
      textValue:
        textValue.slice(0, selection.start) +
        url +
        textValue.slice(selection.start)
    }));
  };

  handleSelectionChange = ({
    nativeEvent: { selection }
  }: TextInputSelectionChangeEvent) => {
    this.setState({ selection });
  };

  handleLineOnLongPress = (line: WeechatLine) => {
    const prefix = renderWeechatFormat(line.prefix).map(
      (value) => value.children as string
    );
    const message = renderWeechatFormat(line.message).map(
      (value) => value.children as string
    );
    const encloseNick =
      line.tags_array.includes('irc_privmsg') &&
      !line.tags_array.includes('irc_action');
    const formatted = `${encloseNick ? '<' : ''}${prefix.join('')}${encloseNick ? '>' : ''} ${message.join('')}`;

    this.copyTextToClipboard(formatted);
  };

  handleShiftEnter = () =>
    this.setState((state) => ({
      textValue:
        state.textValue.slice(0, state.selection.start) +
        '\n' +
        state.textValue.slice(state.selection.start),
      selection: {
        start: state.selection.start + 1,
        end: state.selection.start + 1
      }
    }));

  clearNotification = () => {
    this.props.dispatch(actions.clearBufferNotificationAction());
  };

  disableAnimation = () => this.setState({ needsAnimation: false });

  animationComplete = ((disableAnimation) => () => {
    'worklet';
    scheduleOnRN(disableAnimation);
  })(this.disableAnimation);

  render() {
    const {
      bufferId,
      buffer,
      showTopic,
      lines,
      client,
      mediaUploadOptions,
      notification,
      initialLinesFetched,
      allLinesFetched
    } = this.props;
    const { textValue, selection, showTabButton, needsAnimation } = this.state;

    return (
      <>
        {showTopic && (
          <View style={styles.topic}>
            <Text>
              {renderWeechatFormat(buffer.title).map((props, index) => (
                <ParsedText {...props} key={index} parse={this.parseArgs} />
              ))}
            </Text>
          </View>
        )}
        <KeyboardAvoidingView style={styles.container}>
          <Buffer
            key={bufferId}
            buffer={buffer}
            lines={lines}
            onLongPress={this.handleLineOnLongPress}
            parseArgs={this.parseArgs}
            client={client}
            notificationLineId={notification?.lineId}
            clearNotification={this.clearNotification}
            initialLinesFetched={initialLinesFetched}
            allLinesFetched={allLinesFetched}
          />

          <View style={styles.bottomBox}>
            <KeyCommandView
              style={{ flex: 1 }}
              onShiftEnter={this.handleShiftEnter}
              onTab={this.tabCompleteNick}
            >
              <Animated.View
                layout={
                  needsAnimation
                    ? LinearTransition.withCallback(this.animationComplete)
                    : undefined
                }
                style={styles.inputBoxWrapper}
              >
                <TextInput
                  ref={this.textInputRef}
                  style={styles.inputBox}
                  value={textValue}
                  placeholder={`Message ${buffer.short_name}`}
                  placeholderTextColor={palette.dim}
                  selectionColor={palette.accent}
                  underlineColorAndroid="transparent"
                  keyboardAppearance="dark"
                  onChangeText={this.handleChangeText}
                  onFocus={this.handleOnFocus}
                  onBlur={this.handleOnBlur}
                  onSelectionChange={this.handleSelectionChange}
                  selection={selection}
                  returnKeyType="send"
                  submitBehavior="submit"
                  onSubmitEditing={this.handleSubmit}
                  enablesReturnKeyAutomatically={true}
                  multiline={true}
                  spellCheck={true}
                  accessibilityLabel="Buffer text field"
                />
              </Animated.View>
            </KeyCommandView>
            <Animated.View
              layout={needsAnimation ? LinearTransition : undefined}
            >
              <UploadButton
                onUpload={this.handleOnUpload}
                style={styles.bottomButton}
                uploadOptions={mediaUploadOptions}
              />
            </Animated.View>
            {showTabButton && (
              <TouchableOpacity
                style={styles.bottomButton}
                onPress={this.tabCompleteNick}
                accessibilityRole="button"
                accessibilityLabel="Complete nick"
              >
                <AnimatedIcon
                  entering={FadeInRight}
                  exiting={FadeOutRight}
                  name="keyboard-tab"
                  size={27}
                  color={palette.text}
                />
              </TouchableOpacity>
            )}
          </View>
        </KeyboardAvoidingView>
      </>
    );
  }
}

export default connector(BufferContainer);

const styles = StyleSheet.create({
  topic: {
    backgroundColor: palette.surface,
    paddingHorizontal: 10,
    paddingBottom: 8
  },
  link: {
    textDecorationLine: 'underline'
  },
  text: {
    color: palette.text
  },
  container: {
    flex: 1,
    backgroundColor: palette.background
  },
  main: {
    paddingVertical: 20
  },
  bottomBox: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: palette.surface
  },
  inputBoxWrapper: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: palette.field
  },
  inputBox: {
    maxHeight: 72,
    lineHeight: 18,
    padding: 0,
    color: palette.text,
    fontSize: 14
  },
  bottomButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 10,
    paddingBottom: 6
  }
});
