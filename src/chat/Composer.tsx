import { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { SendHorizontal } from 'lucide-react-native';

import type { Lang } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { composerPlaceholder } from './chatCopy';

type ComposerProps = {
  lang: Lang;
  /** An answer is being sent, so another cannot be. */
  busy: boolean;
  /** Resolves false when nothing was sent, so the words can be put back. */
  onSend: (text: string) => Promise<boolean>;
};

/** A big text field and a Send button with its word on it. Words that were not sent are never lost. */
export function Composer({ lang, busy, onSend }: ComposerProps) {
  const { c, t } = useTheme();
  const [text, setText] = useState('');
  // A ref, so a double tap on Send is already refused before the screen draws again.
  const sending = useRef(false);

  const placeholder = composerPlaceholder(lang);
  const empty = text.trim() === '';

  async function submit() {
    const words = text.trim();
    if (words === '' || sending.current) return;
    sending.current = true;
    setText('');
    try {
      const accepted = await onSend(words);
      // Put them back, unless the person has already started typing something else.
      if (!accepted) setText((now) => (now === '' ? words : now));
    } finally {
      sending.current = false;
    }
  }

  return (
    <View style={styles.row}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={placeholder}
        placeholderTextColor={c.textMuted}
        accessibilityLabel={placeholder}
        multiline
        style={[
          styles.input,
          t.body,
          { color: c.text, backgroundColor: c.surface, borderColor: c.textMuted },
        ]}
        testID="composer-input"
      />
      <Button label="Send" icon={SendHorizontal} disabled={busy || empty} onPress={() => void submit()} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: tokens.space[2] },
  input: {
    flex: 1,
    minHeight: tokens.touch + tokens.space[2],
    maxHeight: tokens.touch * 3,
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.md,
    textAlignVertical: 'top',
  },
});
