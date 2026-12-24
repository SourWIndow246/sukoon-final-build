import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import type { Lang } from '../domain/types';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { Button } from '../ui/Button';
import { MicIcon, MicOnIcon, SendIcon } from '../ui/icons';
import { ListeningRing } from '../ui/ListeningRing';
import { Text } from '../ui/Text';
import { useDictation } from '../voice/dictation';
import { startVoice, stopVoice } from '../voice/voiceCopy';
import { composerPlaceholder, listeningNow, sendLabel, speakLabel, stopLabel } from './chatCopy';

/** Why voice typing did not work: the microphone is not allowed, or it would not start. */
export type VoiceProblem = 'denied' | 'failed';

/** For the thread to end voice typing when the question is answered another way. */
export type ComposerHandle = { stopListening: () => void };

type ComposerProps = {
  ref?: Ref<ComposerHandle>;
  lang: Lang;
  /** Resolves false when nothing was sent, so the words can be put back. */
  onSend: (text: string) => Promise<boolean>;
  /** Voice typing did not work, for the thread to say so. */
  onNotice?: (problem: VoiceProblem) => void;
  /** Voice typing has begun listening. */
  onVoiceStart?: () => void;
  /** Whether the microphone is open, each time that changes. */
  onListening?: (listening: boolean) => void;
  /** Why the words in the box were not sent, when the thread knows. */
  held?: string | null;
};

/** The small round place the ring spreads from while the phone is hearing. */
const EAR = tokens.space[5];

/**
 * A big text field, Speak and Send, each with its word on it. Words that were not sent are never lost. Send
 * is off only while the box is empty, never while a reply is on its way or has failed: the next words
 * may be an emergency. `onSend` says which words it could not take, and those come back to the box.
 */
export function Composer({ ref, lang, onSend, onNotice, onVoiceStart, onListening, held = null }: ComposerProps) {
  const { c, t, icon, largeText } = useTheme();
  const [text, setText] = useState('');
  // A ref, so a double tap on Send is already refused before the screen draws again.
  const sending = useRef(false);
  const dictation = useDictation();
  // What was in the box when listening began: what is heard goes after it.
  const before = useRef('');

  const { listening, abort } = dictation;
  useEffect(() => {
    if (!listening) return undefined;
    onListening?.(true);
    return () => onListening?.(false);
  }, [listening, onListening]);

  // Counts the times listening was called off, so one that was still starting then does not go on.
  const calledOff = useRef(0);
  useImperativeHandle(
    ref,
    () => ({
      stopListening: () => {
        calledOff.current += 1;
        if (listening) abort(); // what was heard so far stays in the box
      },
    }),
    [abort, listening],
  );

  const placeholder = composerPlaceholder(lang);
  const empty = text.trim() === '';

  async function toggleVoice() {
    if (dictation.listening) return dictation.stop();
    before.current = text.trim();
    const asked = calledOff.current;
    const started = await dictation.start(
      lang,
      (heard) => setText(before.current === '' ? heard : `${before.current} ${heard}`),
      () => onNotice?.('failed'),
    );
    if (started === 'busy') return;
    if (started === 'ok' && calledOff.current !== asked) return dictation.abort();
    if (started === 'ok') onVoiceStart?.();
    else onNotice?.(started);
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

  // With a microphone the text box has the whole width and the two buttons sit beneath it: three side
  // by side leave the box too narrow to read. Large text needs the same without one.
  const beside = !dictation.available && !largeText;

  return (
    <View style={styles.composer}>
      {/* Above the box, so that Stop and Send stay where the finger is when it comes and goes. */}
      {dictation.listening ? (
        <View style={styles.hearing} accessibilityLiveRegion="polite" testID="composer-listening">
          <View style={styles.ear}>
            <ListeningRing size={EAR} />
            <MicOnIcon color={c.accent} size={icon.medium} />
          </View>
          <Text variant="caption" style={styles.line}>
            {listeningNow(lang)}
          </Text>
        </View>
      ) : null}
      {held === null ? null : (
        <Text variant="caption" accessibilityLiveRegion="polite" testID="composer-held">
          {held}
        </Text>
      )}
      <View style={beside ? styles.row : styles.column}>
        <TextInput
          value={text}
          onChangeText={type}
          placeholder={placeholder}
          placeholderTextColor={c.textMuted}
          accessibilityLabel={placeholder}
          multiline
          style={[
            styles.input,
            beside ? styles.beside : styles.wide,
            t.body,
            { color: c.text, backgroundColor: c.bg, borderColor: c.outline },
          ]}
          testID="composer-input"
        />
        <View style={beside ? null : styles.buttons} testID="composer-buttons">
          {dictation.available ? (
            <Button
              label={dictation.listening ? stopLabel(lang) : speakLabel(lang)}
              hint={dictation.listening ? stopVoice(lang) : startVoice(lang)}
              // The icon draws what is happening, never a slash: a slash means off.
              icon={dictation.listening ? MicOnIcon : MicIcon}
              variant={dictation.listening ? 'primary' : 'secondary'}
              onPress={() => void toggleVoice()}
              style={styles.button}
              testID="composer-mic"
            />
          ) : null}
          <Button
            label={sendLabel(lang)}
            icon={SendIcon}
            disabled={empty}
            onPress={() => void submit()}
            style={beside ? styles.compact : styles.button}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  composer: { gap: tokens.space[1] },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: tokens.space[1] },
  column: { gap: tokens.space[1] },
  hearing: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  ear: { width: EAR, height: EAR, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1 },
  // They share the row, and take a row each when large words need it.
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
  button: { flexGrow: 1, paddingHorizontal: tokens.space[2] },
  compact: { paddingHorizontal: tokens.space[2] },
  beside: { flex: 1 },
  wide: { alignSelf: 'stretch' },
  input: {
    minHeight: tokens.touch + tokens.space[0],
    maxHeight: tokens.touch * 2.5,
    paddingVertical: tokens.space[2],
    paddingHorizontal: tokens.space[3],
    borderWidth: tokens.border.strong,
    textAlignVertical: 'top',
    ...leafCorner('input'),
  },
});
