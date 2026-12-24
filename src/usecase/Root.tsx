import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { UnsubscribeListener } from '@reduxjs/toolkit';
import { addListener } from '@reduxjs/toolkit';
import * as Notifications from 'expo-notifications';
import * as SplashScreen from 'expo-splash-screen';
import * as React from 'react';
import type { ColorSchemeName, EventSubscription } from 'react-native';
import { Appearance, AppState } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { registerForPushNotificationsAsync } from '../lib/helpers/push-notifications';
import RelayClient from '../lib/weechat/client';
import { ConnectionError } from '../lib/weechat/connection';
import type { AppDispatch, StoreState } from '../store';
import { store } from '../store';
import * as actions from '../store/actions';
import {
  PendingBufferNotificationListener,
  PingListener
} from '../store/listeners';
import App from './App';
import PersistGate from './PersistGate';
import ConnectionSettings from './settings/ConnectionSettings';
import UploadSettings from './settings/UploadSettings';

void SplashScreen.preventAutoHideAsync();

Notifications.setNotificationHandler({
  // eslint-disable-next-line @typescript-eslint/require-await
  handleNotification: async (notification) => {
    const currentBufferId = store.getState().app.currentBufferId;
    const { bufferId } = notification.request.content.data ?? {};

    return {
      shouldShowBanner: currentBufferId !== bufferId,
      shouldShowList: currentBufferId !== bufferId,
      shouldPlaySound: false,
      shouldSetBadge: false
    };
  }
});

export type RootStackParamList = {
  'Connection Settings': undefined;
  'Media Upload Settings': undefined;
  App: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

interface State {
  connecting: boolean;
  connectionError: ConnectionError | null;
  theme: ColorSchemeName | null | undefined;
}

export default class WeechatNative extends React.Component<null, State> {
  state: State = {
    connecting: false,
    connectionError: null,
    theme: Appearance.getColorScheme()
  };

  connectOnResume = true;

  appStateListener = AppState.addEventListener('change', (nextAppState) => {
    if (nextAppState === 'active') {
      this.onResume();
    }
  });

  notificationHandler = (response: Notifications.NotificationResponse) => {
    const request = response.notification.request;
    const { bufferId, lineId } = request.content.data ?? {};

    if (bufferId === undefined || lineId === undefined) return;

    store.dispatch(
      actions.pendingBufferNotificationAction({
        identifier: request.identifier,
        bufferId: BigInt(bufferId as string).toString(),
        lineId: Number(lineId)
      })
    );

    Notifications.clearLastNotificationResponse();
  };

  responseListener = Notifications.addNotificationResponseReceivedListener(
    this.notificationHandler
  );

  unsubscribeUpgradeListener: UnsubscribeListener;
  unsubscribeFetchScriptsListener: UnsubscribeListener;
  unsubscribePendingBufferNotificationListener: UnsubscribeListener;
  unsubscribePingListener: UnsubscribeListener;
  appearanceSubscription: EventSubscription;

  constructor(props: null) {
    super(props);

    this.unsubscribeUpgradeListener = store.dispatch(
      addListener({
        actionCreator: actions.upgradeAction,
        effect: () => {
          this.disconnect();
        }
      })
    );
    this.unsubscribeFetchScriptsListener = store.dispatch(
      addListener({
        actionCreator: actions.fetchScriptsAction,
        effect: (scripts) => {
          if (scripts.payload.some((s) => /^WeechatRN/.test(s)))
            void this.setNotificationToken();
        }
      })
    );
    this.unsubscribePendingBufferNotificationListener = store.dispatch(
      addListener.withTypes<StoreState, AppDispatch>()(
        PendingBufferNotificationListener(this.client)
      )
    );
    this.unsubscribePingListener = store.dispatch(
      addListener.withTypes<StoreState, AppDispatch>()(
        PingListener(this.client)
      )
    );

    const pendingNotification = Notifications.getLastNotificationResponse();
    if (pendingNotification) this.notificationHandler(pendingNotification);

    this.appearanceSubscription = Appearance.addChangeListener(
      ({ colorScheme }) => {
        this.setState({ theme: colorScheme });
      }
    );
  }

  componentWillUnmount(): void {
    this.client.disconnect();
    this.appStateListener.remove();
    this.unsubscribeUpgradeListener();
    this.unsubscribeFetchScriptsListener();
    this.responseListener.remove();
    this.unsubscribePendingBufferNotificationListener();
    this.appearanceSubscription.remove();
    this.unsubscribePingListener();
  }

  setNotificationToken = async (): Promise<void> => {
    const token = await registerForPushNotificationsAsync();
    if (token)
      this.client.sendMessageToBuffer(
        { bufferName: 'core.weechat' },
        '/weechatrn ' + token
      );
  };

  onConnectionSuccess = (): void => {
    this.connectOnResume = true;
    this.setState({ connecting: false });
  };

  onConnectionError = (
    reconnect: boolean,
    connectionError: ConnectionError | null
  ): void => {
    this.setState({
      connecting: reconnect,
      connectionError: reconnect ? null : connectionError
    });
  };

  client = new RelayClient(
    store.dispatch,
    this.onConnectionSuccess,
    this.onConnectionError
  );

  onConnect = (): void => {
    const { hostname, path, password, ssl, protocol } =
      store.getState().settings;
    if (!hostname || !password) return;

    try {
      this.client.connect(hostname, path, password, ssl, protocol);
      this.setState({ connecting: true, connectionError: null });
    } catch (e) {
      if (e instanceof ConnectionError)
        this.setState({ connecting: false, connectionError: e });
    }
  };

  onBeforeLift = (): void => {
    SplashScreen.hide();

    this.onConnect();
  };

  disconnect = (): void => {
    this.connectOnResume = false;
    this.client.disconnect();
    this.setState({ connecting: false });
  };

  onResume = (): void => {
    if (!this.connectOnResume) return;

    if (this.client.isConnected()) {
      store.dispatch(actions.pingAction());
    } else if (this.client.isDisconnected()) {
      this.client.reconnect();
    }
  };

  render() {
    const { connecting, connectionError, theme } = this.state;

    return (
      <Provider store={store}>
        <SafeAreaProvider>
          <PersistGate onBeforeLift={this.onBeforeLift}>
            <GestureHandlerRootView>
              <NavigationContainer
                theme={theme === 'dark' ? DarkTheme : DefaultTheme}
              >
                <Stack.Navigator
                  screenOptions={{
                    statusBarStyle: theme === 'light' ? 'dark' : 'light'
                  }}
                >
                  <Stack.Screen
                    name="App"
                    options={{
                      headerShown: false,
                      gestureEnabled: false,
                      statusBarStyle: 'light'
                    }}
                  >
                    {(props) => (
                      <App
                        {...props}
                        connect={this.onConnect}
                        disconnect={this.disconnect}
                        client={this.client}
                        connecting={connecting}
                        connectionError={connectionError}
                      />
                    )}
                  </Stack.Screen>
                  <Stack.Screen
                    name="Connection Settings"
                    component={ConnectionSettings}
                  />
                  <Stack.Screen
                    name="Media Upload Settings"
                    component={UploadSettings}
                  />
                </Stack.Navigator>
              </NavigationContainer>
            </GestureHandlerRootView>
          </PersistGate>
        </SafeAreaProvider>
      </Provider>
    );
  }
}
