import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { tokens } from '../theme/tokens';
import { Card } from '../ui/Card';
import {
  BagIcon,
  CallIcon,
  ChatIcon,
  CheckIcon,
  ClockIcon,
  DoctorIcon,
  EyeIcon,
  HospitalIcon,
  MedicineIcon,
  TemperatureIcon,
  WaterIcon,
  type SukoonIcon,
} from '../ui/icons';
import { Text } from '../ui/Text';
import type { Section } from './resultSections';
import { stepPicture, type StepPicture } from './stepIcon';

const STEP_ICONS: Record<StepPicture, SukoonIcon> = {
  call: CallIcon,
  medicine: MedicineIcon,
  water: WaterIcon,
  temperature: TemperatureIcon,
  hospital: HospitalIcon,
  doctor: DoctorIcon,
  plain: CheckIcon,
};

const SECTION_ICONS: Record<Section['key'], SukoonIcon> = {
  do: CheckIcon,
  'take-along': BagIcon,
  watch: EyeIcon,
  how: ClockIcon,
  doctor: DoctorIcon,
  // Why: it comes from what was said in the chat.
  why: ChatIcon,
};

/** A picture beside words, or above them when the text is large. */
function Pictured({ icon: Icon, size, children }: { icon: SukoonIcon; size: number; children: ReactNode }) {
  const { c, largeText } = useTheme();
  return (
    <View style={largeText ? styles.stacked : styles.beside}>
      <Icon color={c.accent} size={size} />
      <View style={largeText ? null : styles.words}>{children}</View>
    </View>
  );
}

/** What to do now, all on one leaf: the only panel on the page, so the eye goes there first. */
export function DoNow({ sections }: { sections: Section[] }) {
  const { c, icon } = useTheme();
  const steps = sections.filter((section) => section.now);
  if (steps.length === 0) return null;

  return (
    <Card style={styles.card} testID="result-do-now">
      {steps.map((section, at) => (
        <View
          key={section.key}
          style={[styles.steps, at > 0 && [styles.divided, { borderColor: c.line }]]}
          testID={`result-section-${section.key}`}
        >
          <Text variant="title" accessibilityRole="header">
            {section.title}
          </Text>
          {section.items.map((item, index) => (
            <Pictured
              key={`${index}-${item}`}
              icon={section.key === 'do' ? STEP_ICONS[stepPicture(item)] : SECTION_ICONS[section.key]}
              size={icon.medium}
            >
              <Text>{item}</Text>
            </Pictured>
          ))}
        </View>
      ))}
    </Card>
  );
}

/** The parts to read after that, straight on the page with a line between them. */
export function ReadAfter({ sections }: { sections: Section[] }) {
  const { c, icon } = useTheme();
  const parts = sections.filter((section) => !section.now);

  return (
    <View>
      {parts.map((section, at) => (
        <View
          key={section.key}
          style={[styles.part, at > 0 && [styles.divider, { borderColor: c.line }]]}
          testID={`result-section-${section.key}`}
        >
          <Pictured icon={SECTION_ICONS[section.key]} size={icon.tab}>
            <Text variant={section.key === 'watch' ? 'title' : 'label'} accessibilityRole="header">
              {section.title}
            </Text>
            <View style={styles.lines}>
              {section.items.map((item, index) => (
                <Text key={`${index}-${item}`}>{item}</Text>
              ))}
            </View>
          </Pictured>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: tokens.space[4] },
  steps: { gap: tokens.space[2] },
  divided: { paddingTop: tokens.space[4], borderTopWidth: tokens.border.hair },
  beside: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[2] },
  stacked: { gap: tokens.space[0] },
  words: { flex: 1 },
  part: { paddingVertical: tokens.space[3] },
  divider: { borderTopWidth: tokens.border.hair },
  lines: { gap: tokens.space[1], marginTop: tokens.space[0] },
});
