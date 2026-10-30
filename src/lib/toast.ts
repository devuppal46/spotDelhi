/**
 * Minimal toast: native ToastAndroid on Android, a simple Alert elsewhere.
 */

import { Alert, Platform, ToastAndroid } from 'react-native';

export function showToast(message: string): void {
  if (Platform.OS === 'android') {
    ToastAndroid.show(message, ToastAndroid.SHORT);
  } else {
    Alert.alert(message);
  }
}
