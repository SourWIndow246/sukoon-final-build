import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, KeyboardAvoidingView, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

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
 * longer shrinks for the keyboard, so this view does: while the keyboard is open it takes the
 * keyboard's height off its own ("height" mode), and once the keyboard closes it lets go entirely,
 * so no stale gap is left where the keyboard was. This is the reference app's fix (sukoon ab5d140,
 * 1d425eb). Put it outermost on a screen, so its top is the top of the window.
 */
export function KeyboardAware({ children, style, testID }: KeyboardAwareProps) {
  const open = useKeyboardOpen();
  // Sukoon is Android only (spec), so there is no iOS branch here.
  return (
    <KeyboardAvoidingView behavior={open ? 'height' : undefined} style={[styles.fill, style]} testID={testID}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
