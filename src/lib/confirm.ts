import { Alert, Platform } from 'react-native';

/** Ask before doing something you can't easily undo. Works on the web too. */
export function confirmAsk(title: string, msg: string, action: string, go: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(`${title}\n\n${msg}`)) go();
    return;
  }
  Alert.alert(title, msg, [
    { text: 'Cancel', style: 'cancel' },
    { text: action, style: 'destructive', onPress: go },
  ]);
}

/** A simple message box that works on the web too. */
export function tell(title: string, msg: string) {
  if (Platform.OS === 'web') globalThis.alert?.(`${title}\n\n${msg}`);
  else Alert.alert(title, msg);
}
