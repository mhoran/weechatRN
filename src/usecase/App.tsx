import MaterialCommunityIcons from '@react-native-vector-icons/material-design-icons/static';
import MaterialIcons from '@react-native-vector-icons/material-icons/static';
import { getDefaultHeaderHeight } from '@react-navigation/elements';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as React from 'react';
import type { EventSubscription } from 'react-native';
import {
  AppState,
  Dimensions,
  Keyboard,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { Drawer } from 'react-native-drawer-layout';
import {
  SafeAreaInsetsContext,
  SafeAreaView
} from 'react-native-safe-area-context';
import type { ConnectedProps } from 'react-redux';
import { legacy_connect as connect } from 'react-redux';
import type RelayClient from '../lib/weechat/client';
import { cof } from '../lib/weechat/colors';
import type { ConnectionError } from '../lib/weechat/connection';
import type { StoreState } from '../store';
import * as actions from '../store/actions';
import BufferGate from './buffers/ui/BufferGate';
import BufferList from './buffers/ui/BufferList';
import type { NicklistModalHandle } from './buffers/ui/NicklistModal';
import NicklistModal from './buffers/ui/NicklistModal';
import type { RootStackParamList } from './Root';
import { palette } from './shared/palette';
import { Snackbar } from './shared/Snackbar';

const mapState = (state: StoreState) => {
  const currentBufferId = state.app.currentBufferId;
  const currentBuffer = currentBufferId
    ? (state.buffers[currentBufferId] ?? null)
    : null;
  const numHighlights = Object.values(state.hotlists).reduce(
    (sum, hlist) => sum + hlist.highlight,
    0
  );

  return {
    currentBufferId,
    currentBuffer,
    hasHighlights: numHighlights > 0,
    notification: state.app.notification,
    connected: state.app.connected
  };
};

const mapDispatch = {
  advanceLastReadLine: actions.advanceLastReadLineAction,
  changeCurrentBuffer: actions.changeCurrentBufferAction
};

const connector = connect(mapState, mapDispatch);

type PropsFromRedux = ConnectedProps<typeof connector>;

type NavigationProps = NativeStackScreenProps<RootStackParamList, 'App'>;

type Props = PropsFromRedux &
  NavigationProps & {
    connect: () => void;
    disconnect: () => void;
    client: RelayClient;
    connecting: boolean;
    connectionError: ConnectionError | null;
  };

interface State {
  showTopic: boolean;
  drawerWidth: number;
  drawerOpen: boolean;
  connectionErrorDismissed: boolean;
  headerHeight: number;
}

class App extends React.PureComponent<Props, State> {
  dimensionsListener: EventSubscription | undefined;
  nicklistRef = React.createRef<NicklistModalHandle>();

  drawerWidth = () => {
    /*
     * Default drawer width is screen width - header height
     * with a max width of 280 on mobile and 320 on tablet
     * https://material.io/guidelines/patterns/navigation-drawer.html
     */
    const { height, width } = Dimensions.get('window');
    const smallerAxisSize = Math.min(height, width);
    const isTablet = smallerAxisSize >= 600;
    const maxWidth = isTablet ? 320 : 280;

    return Math.min(smallerAxisSize - this.headerHeight(), maxWidth);
  };

  headerHeight = () =>
    getDefaultHeaderHeight(Dimensions.get('window'), false, 0);

  state: State = {
    showTopic: false,
    drawerWidth: this.drawerWidth(),
    drawerOpen: this.props.connected && !this.props.currentBufferId,
    connectionErrorDismissed: false,
    headerHeight: this.headerHeight()
  };

  appStateListener = AppState.addEventListener('change', (nextAppState) => {
    if (nextAppState === 'background' && this.props.currentBufferId !== null) {
      this.props.client.clearHotlistForBuffer(this.props.currentBufferId);
      void this.props.advanceLastReadLine(this.props.currentBufferId);
    }
  });

  changeCurrentBuffer = (
    buffer: WeechatBuffer | string,
    clearHotlistForCurrentBuffer = true
  ) => {
    const { currentBufferId, changeCurrentBuffer, client } = this.props;
    const bufferId = typeof buffer === 'string' ? buffer : buffer.id;

    this.closeDrawer();
    if (currentBufferId !== bufferId) {
      if (clearHotlistForCurrentBuffer && currentBufferId)
        client.clearHotlistForBuffer(currentBufferId);
      changeCurrentBuffer(bufferId);
      client.fetchBufferInfo(bufferId);
    }
  };

  toggleShowTopic = () => {
    this.setState((state) => ({
      showTopic: !state.showTopic
    }));
  };

  toggleShowNicklistModal = () => {
    this.nicklistRef.current?.show();
  };

  openDrawer = () => {
    this.setState({ drawerOpen: true });
    Keyboard.dismiss();
  };

  closeDrawer = () => {
    this.setState({ drawerOpen: false });
  };

  updateDimensions = () => {
    this.setState({
      drawerWidth: this.drawerWidth(),
      headerHeight: this.headerHeight()
    });
  };

  dismissConnectionError = () => {
    this.setState({ connectionErrorDismissed: true });
  };

  openSettings = () => this.props.navigation.navigate('Connection Settings');

  componentDidMount() {
    this.dimensionsListener = Dimensions.addEventListener(
      'change',
      this.updateDimensions
    );
  }

  componentWillUnmount() {
    this.dimensionsListener?.remove();
    this.appStateListener?.remove();
  }

  componentDidUpdate(prevProps: Props) {
    const {
      currentBufferId,
      notification,
      connected,
      client,
      connectionError
    } = this.props;

    if (connectionError && connectionError !== prevProps.connectionError) {
      this.setState({ connectionErrorDismissed: false });
    }

    if (
      notification &&
      notification.identifier !== prevProps.notification?.identifier
    ) {
      this.changeCurrentBuffer(notification.bufferId, false);

      return;
    }

    if (connected && connected !== prevProps.connected) {
      if (currentBufferId) {
        client.fetchBufferInfo(currentBufferId);
      } else {
        this.openDrawer();
      }
      return;
    }

    if (currentBufferId !== prevProps.currentBufferId && !currentBufferId) {
      this.openDrawer();
    }
  }

  render() {
    const {
      currentBufferId,
      currentBuffer,
      hasHighlights,
      client,
      connected,
      connect,
      disconnect,
      connecting,
      connectionError
    } = this.props;

    const { showTopic, drawerWidth, connectionErrorDismissed, headerHeight } =
      this.state;

    const sidebar = () => (
      <BufferList
        currentBufferId={currentBufferId}
        onSelectBuffer={this.changeCurrentBuffer}
      />
    );

    return (
      <SafeAreaInsetsContext.Consumer>
        {(insets) => (
          <View style={styles.container}>
            <Drawer
              open={this.state.drawerOpen}
              renderDrawerContent={sidebar}
              keyboardDismissMode={'on-drag'}
              drawerStyle={{
                width: drawerWidth + (insets?.left ?? 0),
                backgroundColor: palette.drawer,
                paddingTop: insets?.top,
                paddingBottom: insets?.bottom,
                paddingLeft: insets?.left
              }}
              onOpen={this.openDrawer}
              onClose={this.closeDrawer}
              swipeEdgeWidth={100}
              drawerPosition={'left'}
              drawerType="slide"
              configureGestureHandler={(gesture) =>
                gesture.enableTrackpadTwoFingerGesture(true)
              }
            >
              <SafeAreaView style={styles.container}>
                <NicklistModal
                  key={currentBufferId}
                  ref={this.nicklistRef}
                  bufferId={currentBufferId}
                />

                <View style={[styles.topbar, { height: headerHeight }]}>
                  <View style={styles.channelsButtonWrapper}>
                    <TouchableOpacity
                      style={styles.topbarButton}
                      onPress={this.openDrawer}
                      accessibilityLabel="Open buffer list"
                    >
                      <Text
                        style={[
                          styles.channelsButtonText,
                          hasHighlights && {
                            color: cof.chat_highlight.color
                          }
                        ]}
                      >
                        #
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.topbarTextWrapper}>
                    <TouchableOpacity onPress={this.toggleShowTopic}>
                      <Text
                        numberOfLines={1}
                        ellipsizeMode="tail"
                        style={[styles.topbarText]}
                      >
                        {currentBuffer && currentBuffer.short_name}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.rightTopbarButtons}>
                    {currentBufferId && (
                      <TouchableOpacity
                        style={styles.topbarButton}
                        onPress={this.toggleShowNicklistModal}
                      >
                        <MaterialIcons
                          name="people-alt"
                          size={22}
                          color={palette.text}
                        />
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      style={styles.topbarButton}
                      onPress={this.openSettings}
                    >
                      <MaterialCommunityIcons
                        name="account-wrench"
                        size={22}
                        color={palette.text}
                      />
                    </TouchableOpacity>
                    {connected ? (
                      <TouchableOpacity
                        style={styles.topbarButton}
                        onPress={disconnect}
                      >
                        <MaterialCommunityIcons
                          name="lan-disconnect"
                          size={22}
                          color={palette.text}
                          accessibilityLabel="Connected"
                          accessibilityHint="Disconnect"
                        />
                      </TouchableOpacity>
                    ) : connecting ? (
                      <TouchableOpacity
                        style={styles.topbarButton}
                        onPress={disconnect}
                      >
                        <MaterialCommunityIcons
                          name="lan-pending"
                          size={22}
                          color={palette.text}
                          accessibilityLabel="Connecting"
                          accessibilityHint="Disconnect"
                        />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={styles.topbarButton}
                        onPress={connect}
                      >
                        <MaterialCommunityIcons
                          name="lan-connect"
                          size={22}
                          color={palette.text}
                          accessibilityLabel="Disconnected"
                          accessibilityHint="Connect"
                        />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>

                <View style={{ flex: 1 }}>
                  {connectionError && !connectionErrorDismissed && (
                    <View style={styles.snackbar}>
                      <Snackbar
                        message={connectionError.message()}
                        onDismiss={this.dismissConnectionError}
                      />
                    </View>
                  )}

                  <BufferGate
                    bufferId={currentBufferId}
                    showTopic={showTopic}
                    client={client}
                  />
                </View>
              </SafeAreaView>
            </Drawer>
          </View>
        )}
      </SafeAreaInsetsContext.Consumer>
    );
  }
}

export default connector(App);

const styles = StyleSheet.create({
  topbar: {
    flexDirection: 'row',
    backgroundColor: palette.surface,
    alignItems: 'center'
  },
  channelsButtonWrapper: {
    paddingLeft: 10,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'flex-start'
  },
  topbarButton: {
    paddingHorizontal: 5
  },
  channelsButtonText: {
    fontSize: 20,
    color: palette.text,
    fontWeight: 'bold'
  },
  topbarTextWrapper: {
    flex: 2,
    alignItems: 'center'
  },
  topbarText: {
    color: palette.text,
    fontWeight: 'bold',
    fontSize: 15
  },
  rightTopbarButtons: {
    flex: 1,
    justifyContent: 'flex-end',
    paddingRight: 10,
    flexDirection: 'row'
  },
  container: {
    flex: 1,
    backgroundColor: palette.surface
  },
  snackbar: {
    alignItems: 'center',
    position: 'absolute',
    width: '100%',
    zIndex: 1,
    padding: 10
  }
});
