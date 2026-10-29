import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { tokens } from '../theme/tokens';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

/** A heading, announced as one, over a panel holding the part's choices. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      <Card style={styles.card}>{children}</Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[1] },
  card: { gap: tokens.space[2] },
});
