import type { ReactNode, Ref } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions, type ScrollViewInstance } from 'react-native';

import { useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Foliage } from '../ui/art';
import { Button } from '../ui/Button';
import { CloseIcon } from '../ui/icons';
import { KeyboardAware } from '../ui/KeyboardAware';
import { Screen } from '../ui/Screen';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { formCopy } from './formCopy';

const GUTTER = tokens.space[3];
const LEAVES = tokens.touch * 4;

type FormPageProps = {
  /** The Close button. Send it through useLeaveGuard. */
  onClose: () => void;
  /** Beside Close, such as which step this is. */
  bar?: ReactNode;
  /** One FormScroll, or several side by side. */
  children: ReactNode;
  /** Stays in view under the form, above the keyboard. */
  footer: ReactNode;
  testID: string;
};

/** The part that scrolls. */
export function FormScroll({ children, scrollRef, testID }: { children: ReactNode; scrollRef?: Ref<ScrollViewInstance>; testID?: string }) {
  return (
    <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content} testID={testID}>
      {children}
    </ScrollView>
  );
}

/**
 * The frame of both forms: a way out at the top, the form scrolling under it, and Save always in
 * reach at the bottom, however long the form and whether or not the keyboard is up.
 */
export function FormPage({ onClose, bar, children, footer, testID }: FormPageProps) {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  return (
    <KeyboardAware style={{ backgroundColor: c.bg }} testID={testID}>
      <Screen backdrop={<Foliage variant="corner" width={width} height={LEAVES} />}>
        <View style={styles.bar}>
          <Button label={formCopy(useLang()).close} icon={CloseIcon} variant="ghost" onPress={onClose} style={styles.close} testID="form-close" />
          {bar}
        </View>
        <View style={styles.body}>{children}</View>
        <View style={[styles.footer, { backgroundColor: c.bg, borderColor: c.line }]}>{footer}</View>
      </Screen>
    </KeyboardAware>
  );
}

/** "Leave without saving?", with staying as the easy answer. */
export function LeaveSheet({ visible, onStay, onLeave }: { visible: boolean; onStay: () => void; onLeave: () => void }) {
  const words = formCopy(useLang());
  return (
    <Sheet visible={visible} onClose={onStay} title={words.leaveTitle} testID="leave-sheet">
      <View style={styles.sheet}>
        <Text>{words.leaveWhat}</Text>
        <Button label={words.keepEditing} onPress={onStay} />
        <Button label={words.leave} variant="secondary" onPress={onLeave} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: tokens.space[1] },
  close: { paddingHorizontal: tokens.space[1], marginLeft: -tokens.space[1] },
  // Out to the edges of the screen, so nothing is cut off at the side as it scrolls.
  body: { flex: 1, marginHorizontal: -GUTTER },
  content: { gap: tokens.space[4], paddingHorizontal: GUTTER, paddingTop: tokens.space[1], paddingBottom: tokens.space[4] },
  footer: {
    gap: tokens.space[1],
    marginHorizontal: -GUTTER,
    paddingHorizontal: GUTTER,
    paddingVertical: tokens.space[2],
    borderTopWidth: tokens.border.hair,
  },
  sheet: { gap: tokens.space[2] },
});
