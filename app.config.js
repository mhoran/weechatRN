const IS_PROD = process.env.APP_VARIANT === 'production';

export default {
  name: IS_PROD ? 'WeechatRN' : 'WeechatRN (Dev)',
  description: 'Weechat relay client using websockets',
  slug: 'WeechatRN',
  newArchEnabled: true,
  ios: {
    bundleIdentifier: IS_PROD
      ? 'com.matthoran.weechatrn'
      : 'com.matthoran.weechatrn.dev',
    supportsTablet: true,
    config: {
      usesNonExemptEncryption: false
    },
    infoPlist: {
      NSAppTransportSecurity: {
        NSAllowsArbitraryLoads: true
      }
    },
    privacyManifests: {
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType:
            'NSPrivacyAccessedAPICategorySystemBootTime',
          NSPrivacyAccessedAPITypeReasons: ['35F9.1']
        }
      ]
    },
    buildNumber: '1'
  },
  android: {
    package: IS_PROD
      ? 'com.matthoran.weechatrn'
      : 'com.matthoran.weechatrn.dev',
    googleServicesFile: './google-services.json',
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundColor: '#ffffff'
    }
  },
  platforms: ['ios', 'android'],
  version: '1.8.2',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  plugins: [
    [
      'expo-splash-screen',
      {
        backgroundColor: '#ffffff',
        image: './assets/splash.png',
        imageWidth: 200
      }
    ],
    [
      'expo-notifications',
      {
        icon: './assets/notification-icon.png'
      }
    ],
    'expo-image-picker',
    './plugins/withSceneDelegate.ts',
    [
      'expo-build-properties',
      {
        ios: {
          usePrecompiledModules: false
        }
      }
    ],
    'expo-font',
    '@react-native-vector-icons/material-icons',
    '@react-native-vector-icons/material-design-icons',
    'expo-system-ui'
  ],
  updates: {
    fallbackToCacheTimeout: 0,
    url: 'https://u.expo.dev/5e51d3f0-dc9c-11e8-9dfe-b9e5abc941a4'
  },
  assetBundlePatterns: ['**/*'],
  githubUrl: 'https://github.com/mhoran/weechatRN',
  extra: {
    eas: {
      projectId: '5e51d3f0-dc9c-11e8-9dfe-b9e5abc941a4'
    }
  },
  ...(IS_PROD && {
    runtimeVersion: {
      policy: 'appVersion'
    }
  }),
  experiments: {
    inlineModules: {
      watchedDirectories: ['src/native']
    }
  }
};
