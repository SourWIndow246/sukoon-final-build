import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../src/theme/ThemeProvider';

// Temporary landing screen; a later task replaces it with the consent / sign-in gate.
export default function Index() {
  const { c, t } = useTheme();
  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <Text style={[t.h1, { color: c.text }]}>Hello Sukoon</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
