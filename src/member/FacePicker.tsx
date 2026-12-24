import { ScrollView, StyleSheet, View } from 'react-native';

import { useLang } from '../i18n';
import { tokens } from '../theme/tokens';
import { FaceAvatar } from '../ui/FaceAvatar';
import { FACES, faceLabel } from '../ui/faces';
import { Choice } from './Choice';

type FacePickerProps = {
  /** The face picked: its place in FACES. */
  face: number;
  onChange: (face: number) => void;
};

const PREVIEW_SIZE = tokens.touch * 2.5;
const FACE_SIZE = tokens.touch * 1.25;
// Room for the ring around a face: a gap, and the ring itself.
const RING_PAD = tokens.space[0];
const RING_SIZE = FACE_SIZE + (RING_PAD + tokens.border.strong) * 2;
// The side padding of BasicsStep.
const GUTTER = tokens.space[3];

/** The picked face large, and all of them in a row beneath it to swipe through and tap. */
export function FacePicker({ face, onChange }: FacePickerProps) {
  const lang = useLang();
  return (
    <View style={styles.picker}>
      <View style={styles.preview} testID="face-preview">
        <FaceAvatar face={face} size={PREVIEW_SIZE} label={faceLabel(face, lang)} />
      </View>
      <ScrollView
        contentContainerStyle={styles.strip}
        horizontal
        keyboardShouldPersistTaps="handled"
        showsHorizontalScrollIndicator={false}
        style={styles.bleed}
      >
        {FACES.map((_, index) => (
          <Choice
            key={index}
            label={faceLabel(index, lang)}
            onPress={() => onChange(index)}
            selected={index === face}
            style={styles.face}
          >
            <FaceAvatar face={index} size={FACE_SIZE} />
          </Choice>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  picker: { gap: tokens.space[2] },
  preview: { alignItems: 'center' },
  // The step pads its content by one gutter; the strip pulls back out to the screen edges so faces
  // slide off the glass rather than being cut short, then pads its own ends to line up again.
  bleed: { marginHorizontal: -GUTTER },
  strip: { gap: tokens.space[1], paddingHorizontal: GUTTER, paddingVertical: tokens.space[0] },
  face: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RING_SIZE / 2,
  },
});
