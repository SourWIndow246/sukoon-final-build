import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Lang, Member } from '../domain/types';
import { ageText } from '../domain/dateText';
import { relationLabel } from '../i18n';
import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { LeafAvatar } from '../ui/art';
import { BackIcon, SpeakerOffIcon, SpeakerOnIcon } from '../ui/icons';
import { PressableScale } from '../ui/PressableScale';
import { Text } from '../ui/Text';
import { readMessages } from '../voice/voiceCopy';
import { backLabel } from './chatCopy';

const FACE_SIZE = tokens.touch - tokens.space[1];
/** On a phone narrower than this the word beside the arrow would squeeze the name. */
const NARROW = 360;

/** Reading Sukoon's messages aloud, on or off: a small speaker, crossed out while off. */
export type SpeakerSwitch = { on: boolean; onToggle: () => void };

type ChatHeaderProps = {
  /** Null until they have been read. */
  member: Member | null;
  onBack: () => void;
  speaker?: SpeakerSwitch;
  lang?: Lang;
};

/** "Dadi, 71", or only the age where the name already is the relation. */
function aboutThem(member: Member, lang: Lang): string {
  const age = member.ageMonths === undefined ? String(member.age) : ageText(member.age, lang, member.ageMonths);
  const relation = relationLabel(member.relation, lang).trim();
  return relation === '' || relation === member.name ? ageText(member.age, lang, member.ageMonths) : `${relation}, ${age}`;
}

/**
 * Back, who the chat is about, and the speaker, in one row. With large text or on a narrow phone the
 * room goes to the name: Back is its arrow alone (still "Back" to a screen reader) and the face goes.
 */
export function ChatHeader({ member, onBack, speaker, lang = 'English' }: ChatHeaderProps) {
  const { c, icon, easyReading, largeText } = useTheme();
  const { width } = useWindowDimensions();
  const short = largeText || width < NARROW;
  const target = easyReading ? styles.tall : styles.target;
  const back = backLabel(lang);
  const SpeakerIcon = speaker?.on ? SpeakerOnIcon : SpeakerOffIcon;

  return (
    <View style={styles.header}>
      <PressableScale
        small={short}
        accessibilityRole="button"
        accessibilityLabel={back}
        onPress={onBack}
        style={[styles.back, target]}
      >
        <BackIcon color={c.text} size={icon.medium} />
        {short ? null : <Text variant="label">{back}</Text>}
      </PressableScale>
      <View style={styles.who}>
        {member === null ? null : (
          <>
            {largeText ? null : <LeafAvatar face={member.face} age={member.age} size={FACE_SIZE} />}
            <View style={styles.words}>
              <Text variant="label" numberOfLines={largeText ? 2 : 3} accessibilityRole="header" accessibilityLabel={member.name}>
                {member.name}
              </Text>
              {short ? null : (
                <Text variant="caption" muted>
                  {aboutThem(member, lang)}
                </Text>
              )}
            </View>
          </>
        )}
      </View>
      {speaker === undefined ? null : (
        <PressableScale
          small
          accessibilityRole="switch"
          accessibilityLabel={readMessages(lang)}
          accessibilityState={{ checked: speaker.on }}
          onPress={speaker.onToggle}
          style={[styles.speaker, target]}
        >
          <SpeakerIcon color={speaker.on ? c.accent : c.textMuted} size={icon.medium} />
        </PressableScale>
      )}
    </View>
  );
}

const TALL = tokens.touch + tokens.space[1];

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  target: { minWidth: tokens.touch, minHeight: tokens.touch },
  tall: { minWidth: TALL, minHeight: TALL },
  // The arrow lines up with the page's margin; the target reaches past it.
  back: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[0],
    marginLeft: -tokens.space[1],
    paddingHorizontal: tokens.space[1],
  },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: tokens.space[1] },
  words: { flex: 1 },
  speaker: { alignItems: 'center', justifyContent: 'center', marginRight: -tokens.space[1] },
});
