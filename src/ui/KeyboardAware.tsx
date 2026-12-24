import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

/** True while the on-screen keyboard is open. */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(() => Keyboard.isVisible?.() ?? false);
  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setOpen(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
}

type KeyboardAwareProps = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/**
 * Keeps a screen's content above the on-screen keyboard. Under Android edge-to-edge the window no
 * longer shrinks for the keyboard, so this view does: it follows the keyboard frame by frame, and
 * once the keyboard has closed it lets go of its height entirely, so no stale gap is left where the
 * keyboard was (the reference app's fix, sukoon ab5d140 and 1d425eb). Needs the KeyboardProvider in
 * the root layout. Put it outermost on a screen, so its top is the top of the window.
 */
export function KeyboardAware({ children, style, testID }: KeyboardAwareProps) {
  return (
    <KeyboardAvoidingView behavior="height" style={[styles.fill, style]} testID={testID}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
