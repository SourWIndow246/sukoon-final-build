import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLang } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { leafCorner, tokens } from '../theme/tokens';
import { LeafAvatar } from '../ui/art';
import { faceLabel } from '../ui/faces';
import { EditIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Sheet } from '../ui/Sheet';
import { Text } from '../ui/Text';
import { Choice } from './Choice';
import { facesFor } from './faces';
import { memberCopy } from './memberCopy';

type FacePickerProps = {
  /** The face as it stands: the one picked, or the one that fits their age and gender until then. */
  face: number;
  /** How old they are, when that is known: it colours the leaf and puts the fitting faces first. */
  age: number | undefined;
  onChange: (face: number) => void;
};

const PREVIEW = tokens.touch * 2;
const FACE = tokens.touch * 1.5;

/** Their leaf, which opens every face there is to choose from, the ones of their age first. */
export function FacePicker({ face, age, onChange }: FacePickerProps) {
  const { c, icon } = useTheme();
  const lang = useLang();
  const words = memberCopy(lang);
  // The age as the sheet opened: the faces do not change places while somebody is choosing.
  const [open, setOpen] = useState<{ age: number | undefined } | null>(null);
  const { fitting, others } = facesFor(open?.age ?? age);

  const grid = (faces: number[]) => (
    <View style={styles.grid}>
      {faces.map((index) => (
        <Choice
          key={index}
          label={faceLabel(index, lang)}
          onPress={() => {
            onChange(index);
            setOpen(null);
          }}
          selected={index === face}
          style={styles.face}
        >
          <LeafAvatar face={index} age={age} size={FACE} />
        </Choice>
      ))}
    </View>
  );

  return (
    <>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={words.changeFace}
        accessibilityValue={{ text: faceLabel(face, lang) }}
        onPress={() => setOpen({ age })}
        style={styles.preview}
        testID="face-preview"
      >
        <LeafAvatar face={face} age={age} size={PREVIEW} />
        <View style={[styles.pencil, { backgroundColor: c.raised }]}>
          <EditIcon color={c.accent} size={icon.small} />
        </View>
      </PressableScale>
      <Sheet visible={open !== null} onClose={() => setOpen(null)} title={words.chooseFace} testID="face-sheet">
        <View style={styles.sheet}>
          {others.length === 0 ? null : (
            <Text variant="label" accessibilityRole="header">
              {words.facesFit}
            </Text>
          )}
          {grid(fitting)}
          {others.length === 0 ? null : (
            <>
              <Text variant="label" accessibilityRole="header">
                {words.facesOther}
              </Text>
              {grid(others)}
            </>
          )}
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  preview: { alignSelf: 'flex-start' },
  pencil: { position: 'absolute', right: 0, bottom: 0, padding: tokens.space[1], ...leafCorner('chip') },
  sheet: { gap: tokens.space[3] },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[1] },
  face: { padding: tokens.space[0] },
});
