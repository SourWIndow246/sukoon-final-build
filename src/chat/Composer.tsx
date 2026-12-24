import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Mic, MicOff, SendHorizontal } from 'lucide-react-native';

import type { Lang } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { ListeningRing } from '../ui/ListeningRing';
import { useDictation } from '../voice/dictation';
import { MIC_DENIED, START_VOICE, STOP_VOICE, VOICE_FAILED } from '../voice/voiceCopy';
import { composerPlaceholder } from './chatCopy';

type ComposerProps = {
  lang: Lang;
  /** Resolves false when nothing was sent, so the words can be put back. */
  onSend: (text: string) => Promise<boolean>;
  /** A short line for the person, such as the microphone being refused. */
  onNotice?: (text: string) => void;
  /** Voice typing has begun listening. */
  onVoiceStart?: () => void;
};

const MIC_SIZE = tokens.space[4];

/**
 * A big text field and a Send button with its word on it. Words that were not sent are never lost. Send
 * is off only while the box is empty, never while a reply is on its way or has failed: the next words
 * may be an emergency. `onSend` says which words it could not take, and those come back to the box.
 */
export function Composer({ lang, onSend, onNotice, onVoiceStart }: ComposerProps) {
  const { c, t } = useTheme();
  const [text, setText] = useState('');
  // A ref, so a double tap on Send is already refused before the screen draws again.
  const sending = useRef(false);
  const dictation = useDictation();
  // What was in the box when listening began: what is heard goes after it.
  const before = useRef('');

  const placeholder = composerPlaceholder(lang);
  const empty = text.trim() === '';

  async function toggleVoice() {
    if (dictation.listening) return dictation.stop();
    before.current = text.trim();
    const started = await dictation.start(
      lang,
      (heard) => setText(before.current === '' ? heard : `${before.current} ${heard}`),
      () => onNotice?.(VOICE_FAILED),
    );
    if (started === 'busy') return;
    if (started === 'ok') onVoiceStart?.();
    else onNotice?.(started === 'denied' ? MIC_DENIED : VOICE_FAILED);
  }

  function type(next: string) {
    // Typing takes over from listening: nothing heard after this replaces what was typed.
    if (dictation.listening) dictation.abort();
    setText(next);
  }

  async function submit() {
    const words = text.trim();
    if (words === '' || sending.current) return;
    if (dictation.listening) dictation.abort();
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

  const field = (wide: boolean) => (
    <TextInput
      value={text}
      onChangeText={type}
      placeholder={placeholder}
      placeholderTextColor={c.textMuted}
      accessibilityLabel={placeholder}
      multiline
      style={[
        styles.input,
        wide ? styles.wide : styles.beside,
        t.body,
        { color: c.text, backgroundColor: c.surface, borderColor: c.textMuted },
      ]}
      testID="composer-input"
    />
  );
  const send = <Button label="Send" icon={SendHorizontal} disabled={empty} onPress={() => void submit()} />;

  // Without a mic, the text box and Send share one row, as before. With one, the text box gets the
  // whole width and the two buttons sit beneath it: three side by side leave the box too narrow to
  // read, above all with Easy reading on.
  if (!dictation.available) {
    return (
      <View style={styles.row}>
        {field(false)}
        {send}
      </View>
    );
  }
  return (
    <View style={styles.column}>
      {field(true)}
      <View style={styles.buttons} testID="composer-buttons">
        {/* While it listens, rings spread out from the button, so it is plain the phone is hearing. */}
        <View style={styles.micSlot}>
          {dictation.listening ? <ListeningRing size={tokens.touch} /> : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dictation.listening ? STOP_VOICE : START_VOICE}
            accessibilityState={{ selected: dictation.listening }}
            onPress={() => void toggleVoice()}
            style={[styles.mic, { borderColor: c.accent, backgroundColor: dictation.listening ? c.accent : 'transparent' }]}
            testID="composer-mic"
          >
            {dictation.listening ? <MicOff color={c.bg} size={MIC_SIZE} /> : <Mic color={c.accent} size={MIC_SIZE} />}
          </Pressable>
        </View>
        {send}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: tokens.space[2] },
  column: { gap: tokens.space[1] },
  buttons: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: tokens.space[2] },
  // Beside Send it takes what is left of the row; on a row of its own, the whole width.
  beside: { flex: 1 },
  wide: { alignSelf: 'stretch' },
  input: {
    minHeight: tokens.touch + tokens.space[2],
    maxHeight: tokens.touch * 3,
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.hair,
    borderRadius: tokens.radius.md,
    textAlignVertical: 'top',
  },
  micSlot: { alignItems: 'center', justifyContent: 'center' },
  mic: {
    width: tokens.touch,
    height: tokens.touch,
    borderRadius: tokens.touch / 2,
    borderWidth: tokens.border.strong,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
