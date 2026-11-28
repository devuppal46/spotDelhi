import type { ExpoConfig } from 'expo/config';
const { validateBuildEnv } = require('./scripts/validate-build-env');

// Preserve the custom scheme so existing OAuth callbacks and event links keep working.
const config: ExpoConfig = {
  "owner": "spot-app",
  "name": "SpotDelhi",
  "slug": "spot",
  "version": "1.0.0",
  "orientation": "portrait",
  "icon": "./assets/images/spot-icon.png",
  "scheme": "spotrn",
  "userInterfaceStyle": "automatic",
  "ios": {
    "icon": "./assets/expo.icon"
  },
  "android": {
    "adaptiveIcon": {
      "backgroundColor": "#B64F35",
      "foregroundImage": "./assets/images/spot-mark.png",
      "monochromeImage": "./assets/images/spot-mark.png"
    },
    "predictiveBackGestureEnabled": false,
    "package": "com.dev.uppal",
    "permissions": [
      "android.permission.ACCESS_COARSE_LOCATION",
      "android.permission.ACCESS_FINE_LOCATION"
    ],
    "blockedPermissions": [
      "android.permission.ACCESS_BACKGROUND_LOCATION",
      "android.permission.RECORD_AUDIO",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
      "android.permission.SYSTEM_ALERT_WINDOW"
    ]
  },
  "web": {
    "output": "static",
    "favicon": "./assets/images/favicon.png"
  },
  "plugins": [
    "./plugins/withRoomKeepRules",
    "expo-router",
    "expo-localization",
    ["@sentry/react-native", { "organization": process.env.SENTRY_ORG, "project": process.env.SENTRY_PROJECT }],
    [
      "expo-splash-screen",
      {
        "backgroundColor": "#F8F5EE",
        "image": "./assets/images/spot-splash.png",
        "imageWidth": 160
      }
    ],
    "expo-font",
    "expo-image",
    "expo-status-bar",
    "expo-web-browser",
    "@react-native-community/datetimepicker"
  ],
  "experiments": {
    "typedRoutes": true,
    "reactCompiler": true
  }
};

export default (): ExpoConfig => {
  validateBuildEnv(process.env);
  const mapsKey = process.env.GOOGLE_MAPS_API_KEY;
  if (process.env.EAS_BUILD_PROFILE === 'production' && !mapsKey) {
    throw new Error('Set GOOGLE_MAPS_API_KEY in the production EAS environment before building.');
  }
  return {
    ...config,
    android: {
      ...config.android,
      config: { googleMaps: { apiKey: mapsKey } },
    },
    extra: {
      eas: {
        projectId: '9ab31c4e-52c6-4c91-b493-8eb6d4f05130',
      },
    },
  };
};
